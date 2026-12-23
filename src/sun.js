// Sunrise, sunset and day or night for a location.
import { getWallClockMinutes } from './dates.js';

/**
 * Calculate sunrise and sunset times from coordinates using the standard algorithm.
 * Returns UTC Date objects for sunrise and sunset on the given date.
 * @param {Date} date
 * @param {number} latitude
 * @param {number} longitude
 * @returns {{ sunrise: Date|null, sunset: Date|null }}
 */
export function calculateSunriseSunset(date, latitude, longitude) {
  const toRad = d => d * Math.PI / 180;
  const toDeg = r => r * 180 / Math.PI;

  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 0);
  const dayOfYear = Math.floor(
    (Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()) - startOfYear) / 86400000
  );

  const zenith = 90.833;
  const lngHour = longitude / 15;

  const compute = (isSunrise) => {
    const t = dayOfYear + ((isSunrise ? 6 : 18) - lngHour) / 24;
    const M = (0.9856 * t) - 3.289;
    let L = M + 1.916 * Math.sin(toRad(M)) + 0.020 * Math.sin(toRad(2 * M)) + 282.634;
    L = ((L % 360) + 360) % 360;
    let RA = toDeg(Math.atan(0.91764 * Math.tan(toRad(L))));
    RA = ((RA % 360) + 360) % 360;
    const Lq = Math.floor(L / 90) * 90;
    const RAq = Math.floor(RA / 90) * 90;
    RA = (RA + Lq - RAq) / 15;
    const sinDec = 0.39782 * Math.sin(toRad(L));
    const cosDec = Math.cos(Math.asin(sinDec));
    const cosH = (Math.cos(toRad(zenith)) - sinDec * Math.sin(toRad(latitude))) /
                 (cosDec * Math.cos(toRad(latitude)));
    if (cosH > 1 || cosH < -1) return null; // polar day or night
    const H = isSunrise ? 360 - toDeg(Math.acos(cosH)) : toDeg(Math.acos(cosH));
    let UT = (H / 15 + RA - 0.06571 * t - 6.622) - lngHour;
    UT = ((UT % 24) + 24) % 24;
    const hours = Math.floor(UT);
    const minutes = Math.round((UT - hours) * 60);
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), hours, minutes, 0));
  };

  return { sunrise: compute(true), sunset: compute(false) };
}

/**
 * Determine whether a given instant is daytime at the card's sun location.
 * The forecast slot's calendar date is derived in the card's own timezone
 * (not the Home Assistant home timezone), then compared against that date's
 * sunrise/sunset by local wall-clock time.
 *
 * @param {Date} instant
 * @param {{ lat?: number, lon?: number, timeZone: string }} location
 * @returns {boolean|null} true=day, false=night, null when it cannot be computed
 *   (missing coordinates or polar day/night) so the caller can fall back.
 */
export function isDaytime(instant, { lat, lon, timeZone }) {
  if (lat == null || lon == null) return null;

  const dateParts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(instant);
  const year = Number(dateParts.find((p) => p.type === 'year').value);
  const month = Number(dateParts.find((p) => p.type === 'month').value);
  const day = Number(dateParts.find((p) => p.type === 'day').value);

  const { sunrise, sunset } = calculateSunriseSunset(
    new Date(Date.UTC(year, month - 1, day)), lat, lon
  );
  if (!sunrise || !sunset) return null; // polar day/night → let caller fall back

  const nowMinutes = getWallClockMinutes(instant, timeZone);
  const sunriseMinutes = getWallClockMinutes(sunrise, timeZone);
  const sunsetMinutes = getWallClockMinutes(sunset, timeZone);
  return nowMinutes >= sunriseMinutes && nowMinutes < sunsetMinutes;
}

/**
 * Day or night for an hourly forecast slot, at the card's sun location. Falls
 * back to the `sun.sun` entity when there are no coordinates (or at polar day
 * and night), and to daytime when that is missing too.
 * @param {Date} forecastTime
 * @param {{ lat?: number, lon?: number, timeZone: string }} location
 * @param {object|null} sun the `sun.sun` state
 */
export function isSlotDaytime(forecastTime, location, sun) {
  const isDay = isDaytime(forecastTime, location);
  if (isDay != null) {
    return isDay;
  }
  const rising = sun && sun.attributes ? new Date(sun.attributes.next_rising) : null;
  const setting = sun && sun.attributes ? new Date(sun.attributes.next_setting) : null;
  if (!rising || !setting || Number.isNaN(rising.getTime()) || Number.isNaN(setting.getTime())) {
    return true;
  }
  // The sun keeps its current state until the next transition, then flips
  // until the one after. During the day next_setting comes before
  // next_rising, so both have to be taken in order.
  const isUp = sun.state === 'above_horizon';
  const [first, second] = isUp ? [setting, rising] : [rising, setting];
  if (forecastTime < first) {
    return isUp;
  }
  if (forecastTime < second) {
    return !isUp;
  }
  // Past both transitions: compare the time of day with the sunrise and
  // sunset times, which change by only minutes from one day to the next.
  const { timeZone } = location;
  const minutes = getWallClockMinutes(forecastTime, timeZone);
  const sunrise = getWallClockMinutes(rising, timeZone);
  const sunset = getWallClockMinutes(setting, timeZone);
  return sunrise < sunset
    ? minutes >= sunrise && minutes < sunset
    : minutes >= sunrise || minutes < sunset;
}

/**
 * Next sunrise and sunset for the attributes row. Without a custom card
 * location this uses `sun.sun`, which Home Assistant computes with astral, so
 * the card shows the same times as the rest of Home Assistant. The card's own
 * calculation runs for a custom location, or when `sun.sun` is missing or has
 * no valid times (unavailable entity, removed integration).
 * @returns {{ sunrise: Date|null, sunset: Date|null }|null} null when neither
 *   source can provide times; a null field means polar day or night.
 */
export function nextSunTimes(sun, { lat, lon }, hasCustomLocation) {
  if (!hasCustomLocation && sun && sun.attributes) {
    const rising = new Date(sun.attributes.next_rising);
    const setting = new Date(sun.attributes.next_setting);
    if (!Number.isNaN(rising.getTime()) && !Number.isNaN(setting.getTime())) {
      return { sunrise: rising, sunset: setting };
    }
  }

  if (lat == null || lon == null) {
    return null;
  }
  const now = new Date();
  const { sunrise: todaySunrise, sunset: todaySunset } = calculateSunriseSunset(now, lat, lon);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const { sunrise: tomorrowSunrise, sunset: tomorrowSunset } = calculateSunriseSunset(tomorrow, lat, lon);
  return {
    sunrise: todaySunrise > now ? todaySunrise : tomorrowSunrise,
    sunset: todaySunset > now ? todaySunset : tomorrowSunset,
  };
}
