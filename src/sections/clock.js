// Clock, day and date, and the daily/hourly button.
import { html, nothing } from 'lit';
import { isIconLeft } from '../defaults.js';

const stopPropagation = (event) => event.stopPropagation();

export function renderClock(card) {
  const { config } = card;
  // `show_main: false` is the card's forecast-only mode. The clock, day and date
  // belong to the main section and go with it; the daily/hourly button stays,
  // since it drives the forecast that is still on screen.
  const showMain = config.show_main !== false;
  const showTime = showMain && config.show_time;
  const showDay = config.show_day;
  const showDate = config.show_date;
  const showForecastToggle = config.show_forecast_toggle && config.show_forecast !== false;

  // Clock update logic
  if (showTime) {
    if (!card.clockInterval) {
      card.clockInterval = setInterval(() => card.updateClock(), 1000);
      // Initial update
      setTimeout(() => card.updateClock(), 0);
    }
  } else if (card.clockInterval) {
    clearInterval(card.clockInterval);
    card.clockInterval = null;
  }

  // Nothing to render in this container if neither the clock nor the toggle is enabled
  if (!showTime && !showForecastToggle) {
    return html``;
  }

  // With the icon on the left the clock is inside the area with the card's tap
  // and hold actions, so the button keeps its own events from reaching them.
  const inActionArea = isIconLeft(config) && showMain;
  const stop = inActionArea ? stopPropagation : nothing;

  return html`
    <div class="current-time">
      ${showTime ? html`
        <div id="digital-clock"></div>
        ${showDay ? html`<div class="date-text day"></div>` : ''}
        ${showDay && showDate ? html` ` : ''}
        ${showDate ? html`<div class="date-text date"></div>` : ''}
      ` : ''}
      ${showForecastToggle ? html`
        <button class="forecast-toggle"
          @pointerdown=${stop}
          @pointerup=${stop}
          @keydown=${stop}
          @contextmenu=${stop}
          @click="${(event) => {
            if (inActionArea) event.stopPropagation();
            card.handleForecastToggleClick();
          }}"
          title="${card._canAutoRotate ? card.ll('auto') : ''}">
          ${card.config.forecast.type === 'daily' ? card.ll('hourly') : card.ll('daily')}
          ${card._canAutoRotate ? html`<ha-icon class="auto-rotate-icon" icon="mdi:autorenew" aria-label="${card.ll('auto')}"></ha-icon>` : ''}
        </button>
      ` : ''}
    </div>
  `;
}

export function updateClock(card) {
  const timezone = card.getTimezone();
  const use12HourFormat = card.config.use_12hour_format;
  const showSeconds = card.config.show_time_seconds === true;
  const showHourLeadingZero = card.config.show_hour_leading_zero !== false;
  const showDay = card.config.show_day;
  const showDate = card.config.show_date;
  const currentDate = new Date();

  // Build the full time string using Intl.DateTimeFormat, then fix the hour for leading zero control
  const locale = card.config.locale || 'en-US';
  const timeFormatter = new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: showSeconds ? '2-digit' : undefined,
    hour12: use12HourFormat,
    timeZone: timezone
  });
  const parts = timeFormatter.formatToParts(currentDate);

  // Rebuild the time string, adjusting the hour part for leading zero preference
  var currentTime = '';
  for (var i = 0; i < parts.length; i++) {
    var part = parts[i];
    if (part.type === 'hour') {
      var h = part.value;
      if (showHourLeadingZero && h.length === 1) {
        h = '0' + h;
      } else if (!showHourLeadingZero && h.length === 2 && h[0] === '0') {
        h = h.slice(1);
      }
      currentTime += h;
    } else {
      currentTime += part.value;
    }
  }

  const currentDayOfWeek = card.getLocalizedDayNameFull(currentDate, timezone);
  const selectedLocale = card.config.locale || card.language || 'en';
  const currentDateFormatted = new Intl.DateTimeFormat(selectedLocale, {
    day: 'numeric', month: 'long', timeZone: timezone
  }).format(currentDate);

  // Intl joins AM/PM to the time with a non-breaking space. Beside a left icon
  // there is no room to spare on a narrow card, so let AM/PM wrap there.
  if (isIconLeft(card.config)) {
    currentTime = currentTime.replace(/[\u00a0\u202f]/g, ' ');
  }

  const cardDiv = card.shadowRoot.querySelector('.card');
  if (cardDiv) {
    const clockElement = cardDiv.querySelector('#digital-clock');
    if (clockElement) {
      clockElement.textContent = currentTime;
    }
    if (showDay) {
      const dayElement = cardDiv.querySelector('.date-text.day');
      if (dayElement) {
        dayElement.textContent = currentDayOfWeek;
      }
    }
    if (showDate) {
      const dateElement = cardDiv.querySelector('.date-text.date');
      if (dateElement) {
        dateElement.textContent = currentDateFormatted;
      }
    }
  }
}
