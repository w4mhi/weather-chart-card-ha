// How long ago the weather data changed.
import { html } from 'lit';

// Which Home Assistant timestamp the "last changed" line shows:
// 'changed'  - the condition (state) changed, e.g. sunny to cloudy
// 'updated'  - the state or any attribute changed (temperature, wind...)
// 'reported' - the integration wrote a value, even an identical one (HA 2024.3+)
// Falls back to last_changed when the chosen field is missing.
export function lastChangedTimestamp(card) {
  const field = {
    updated: 'last_updated',
    reported: 'last_reported',
  }[card.config.last_changed_source] || 'last_changed';
  return card.weather[field] || card.weather.last_changed;
}

export function renderLastUpdated(card) {
  if (card.config.show_last_changed !== true) {
    return html``;
  }
  const lastUpdatedString = lastChangedTimestamp(card);
  const lastUpdatedTimestamp = new Date(lastUpdatedString).getTime();
  // A missing or unparseable timestamp would make Intl.RelativeTimeFormat throw
  // and take the whole card down with it.
  if (!Number.isFinite(lastUpdatedTimestamp)) {
    return html``;
  }
  const currentTimestamp = Date.now();
  const timeDifference = currentTimestamp - lastUpdatedTimestamp;

  const minutesAgo = Math.floor(timeDifference / (1000 * 60));
  const hoursAgo = Math.floor(minutesAgo / 60);

  const locale = card.language;

  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });

  let formattedLastUpdated;

  if (hoursAgo > 0) {
    formattedLastUpdated = formatter.format(-hoursAgo, 'hour');
  } else {
    formattedLastUpdated = formatter.format(-minutesAgo, 'minute');
  }

  return html`
    <div class="updated">
      <div>
        ${formattedLastUpdated}
      </div>
    </div>
  `;
}
