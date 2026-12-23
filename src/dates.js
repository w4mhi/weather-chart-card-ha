// Dates, times and timezones: names, numbers and keys in a given timezone.

// Latin script only: other scripts have no uppercase.
const LATIN_SCRIPT_REGEX = /^\p{Script=Latin}+$/u;

// Validity of each timezone name seen, so a typo is checked and reported once.
const timezoneValidity = {};
export const isValidTimezone = (timezone) => {
  if (!timezone) {
    return false;
  }
  if (!(timezone in timezoneValidity)) {
    try {
      new Intl.DateTimeFormat('en', { timeZone: timezone });
      timezoneValidity[timezone] = true;
    } catch (e) {
      timezoneValidity[timezone] = false;
      console.warn(`weather-chart-card-ha: ignoring invalid timezone "${timezone}".`);
    }
  }
  return timezoneValidity[timezone];
};

/**
 * Language plus script of a locale ('zh-TW' and 'zh-Hant' both give
 * 'zh-Hant', 'ro-RO' gives 'ro-Latn'), so Traditional and Simplified Chinese,
 * or Latin and Cyrillic Serbian, do not count as the same language.
 */
export function languageAndScript(code) {
  try {
    const { language, script } = new Intl.Locale(String(code)).maximize();
    return `${language}-${script || ''}`;
  } catch (e) {
    return String(code || '').split('-')[0].toLowerCase();
  }
}

/**
 * Weekday (0 = Sunday) and month (0 = January) of an instant in the given
 * timezone. `Date#getDay` and `Date#getMonth` use the browser's timezone, which
 * differs from the card's on a dual-location dashboard.
 */
export function getZonedDateIndices(date, timezone) {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'numeric',
      timeZone: timezone
    }).formatToParts(date);
    const weekday = parts.find((p) => p.type === 'weekday').value;
    const month = Number(parts.find((p) => p.type === 'month').value);
    const dayIndex = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(weekday);
    if (dayIndex >= 0 && month >= 1 && month <= 12) {
      return { dayIndex, monthIndex: month - 1 };
    }
  } catch (e) {
    // Invalid timezone: fall through to the browser's own calendar.
  }
  return { dayIndex: date.getDay(), monthIndex: date.getMonth() };
}

/**
 * Minutes-since-midnight of an instant, evaluated as wall-clock time in the
 * given IANA timezone. Comparing wall-clock minutes is immune to the UTC-day
 * that calculateSunriseSunset pins its results to, so it works correctly for
 * both eastern and western longitudes.
 */
export function getWallClockMinutes(instant, timeZone) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(instant);
  const hour = Number(parts.find((p) => p.type === 'hour').value);
  const minute = Number(parts.find((p) => p.type === 'minute').value);
  return hour * 60 + minute;
}

export function formatLocalizedShortDateLabel(label, locale) {
  const normalizedLabel = label.replace(/[.\s]+$/u, '');
  if (!LATIN_SCRIPT_REGEX.test(normalizedLabel)) return normalizedLabel;
  try {
    return normalizedLabel.toLocaleUpperCase(locale);
  } catch (e) {
    return normalizedLabel.toUpperCase();
  }
}

/**
 * Get localized day number
 */
export function getLocalizedDayNumber(date, locale, timezone) {
  try {
    return date.toLocaleString(locale, { day: 'numeric', timeZone: timezone });
  } catch (error) {
    return date.getDate().toString();
  }
}

/**
 * Get localized day name (short)
 */
export function shortDayName(date, timezone, selectedLocale, days) {
  const { dayIndex } = getZonedDateIndices(date, timezone);
  
  // Priority 1: Browser Intl localized short weekday name
  try {
    const dayFormatter = new Intl.DateTimeFormat(selectedLocale, {
      weekday: document.dir === 'rtl' ? 'long' : 'short',
      timeZone: timezone
    });
    const formatted = dayFormatter.format(date);
    if (formatted && formatted.length > 0) {
      return formatLocalizedShortDateLabel(formatted, selectedLocale);
    }
  } catch (e) {
    // Intl failed, continue to translation-array fallback
  }

  // Priority 2: Try full day translation array from locale.js
  if (days && days[dayIndex] && typeof days[dayIndex] === 'string' && days[dayIndex].length > 0) {
    const dayName = document.dir === 'rtl' ? days[dayIndex] : days[dayIndex].substring(0, 3);
    return formatLocalizedShortDateLabel(dayName, selectedLocale);
  }
  
  // Priority 3: Hardcoded English fallback
  const englishDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return englishDays[dayIndex].substring(0, 3).toUpperCase();
}

/**
 * Get localized day name (full)
 */
export function fullDayName(date, timezone, selectedLocale, days) {
  const { dayIndex } = getZonedDateIndices(date, timezone);
  
  // Priority 1: Try translation array from locale.js
  if (days && days[dayIndex] && typeof days[dayIndex] === 'string' && days[dayIndex].length > 0) {
    return days[dayIndex];
  }
  
  // Priority 2: Browser Intl fallback
  try {
    const dayFormatter = new Intl.DateTimeFormat(selectedLocale, {
      weekday: 'long',
      timeZone: timezone
    });
    const formatted = dayFormatter.format(date);
    if (formatted && formatted.length > 0) {
      return formatted;
    }
  } catch (e) {
    // Intl failed, continue to ultimate fallback
  }
  
  // Priority 3: Hardcoded English fallback
  const englishDays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return englishDays[dayIndex];
}

/**
 * Get localized month name (short - 3 letters uppercase)
 */
export function shortMonthName(date, timezone, selectedLocale, months) {
  const { monthIndex } = getZonedDateIndices(date, timezone);
  
  // Priority 1: Try translation array from locale.js
  if (months && months[monthIndex] && typeof months[monthIndex] === 'string' && months[monthIndex].length > 0) {
    const monthName = months[monthIndex].substring(0, 3);
    // Only uppercase for Latin-script languages
    return LATIN_SCRIPT_REGEX.test(monthName) ? monthName.toUpperCase() : monthName;
  }
  
  // Priority 2: Browser Intl fallback
  try {
    const monthFormatter = new Intl.DateTimeFormat(selectedLocale, {
      month: 'long',
      timeZone: timezone
    });
    const formatted = monthFormatter.format(date);
    if (formatted && formatted.length > 0) {
      const monthName = formatted.substring(0, 3);
      // Only uppercase for Latin-script languages
      return LATIN_SCRIPT_REGEX.test(monthName) ? monthName.toUpperCase() : monthName;
    }
  } catch (e) {
    // Intl failed, continue to ultimate fallback
  }
  
  // Priority 3: Hardcoded English fallback
  const englishMonths = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  return englishMonths[monthIndex].substring(0, 3).toUpperCase();
}

/**
 * Calendar date (YYYY-MM-DD) of a forecast item in the card's time zone, so it
 * can be matched against per-day values that a sensor provides.
 */
export function dateKey(datetime, timeZone) {
  const date = new Date(datetime);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  try {
    // Build the key from parts: the formatted string of a locale is not a stable format.
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone, year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(date);
    const part = (type) => (parts.find((p) => p.type === type) || {}).value;
    return `${part('year')}-${part('month')}-${part('day')}`;
  } catch (e) {
    return date.toISOString().slice(0, 10);
  }
}
