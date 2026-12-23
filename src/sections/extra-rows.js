// Extra rows of per-day values under the forecast.
import { html } from 'lit';

export function getExtraRows(config) {
  const rows = config.forecast.extra_rows;
  return Array.isArray(rows) ? rows.filter((row) => row && row.entity) : [];
}

/**
 * A `decimals` option, or null when it is missing or invalid: toFixed() and
 * toLocaleString() throw outside 0..100, which would break the whole card.
 */
export function parseDecimals(value) {
  const number = Number(value);
  return value != null && value !== '' && Number.isInteger(number) && number >= 0 && number <= 100 ? number : null;
}

/**
 * Extra rows of per-day values under the forecast (e.g. sunshine hours or a PV
 * yield forecast), read from a list attribute of any entity:
 *   forecast:
 *     extra_rows:
 *       - entity: sensor.sunshine
 *         attribute: days        # list of objects
 *         date_key: date         # YYYY-MM-DD (default "date")
 *         value_key: hours       # (default "value")
 *         unit: h
 *         icon: mdi:weather-sunny
 *         icon_color: '#f6b100'  # optional
 *         decimals: 0
 * Only daily forecasts; values are matched by calendar date, missing days stay empty.
 */
export function renderExtraRows(card) {
  const { config, forecastItems } = card;
  const rows = getExtraRows(config);
  if (!rows.length || config.show_forecast === false || (config.forecast.type || 'daily') !== 'daily' || !card._hass) {
    return html``;
  }

  const forecast = card.getVisibleForecast(forecastItems);
  if (!forecast.length) {
    return html``;
  }
  const dateKeys = forecast.map((item) => card.forecastDateKey(item.datetime));

  return rows.map((row) => {
    const stateObj = card._hass.states[row.entity];
    const list = stateObj && stateObj.attributes ? stateObj.attributes[row.attribute || 'forecast'] : null;
    if (!Array.isArray(list)) {
      return html``;
    }
    const dateKey = row.date_key || 'date';
    const valueKey = row.value_key || 'value';
    const byDate = {};
    list.forEach((entry) => {
      if (entry && entry[dateKey] != null) {
        byDate[String(entry[dateKey]).slice(0, 10)] = entry[valueKey];
      }
    });
    if (!dateKeys.some((key) => key in byDate)) {
      return html``;
    }
    const decimals = parseDecimals(row.decimals);

    return html`
      <div class="extra-row" @click="${() => card.showMoreInfo(row.entity)}">
        ${dateKeys.map((key) => {
          const value = Number(byDate[key]);
          if (byDate[key] === null || byDate[key] === undefined || byDate[key] === '' || !Number.isFinite(value)) {
            return html`<div class="extra-detail"></div>`;
          }
          return html`
            <div class="extra-detail">
              ${row.icon ? html`<ha-icon icon="${row.icon}" style="${row.icon_color ? `color: ${row.icon_color}` : ''}"></ha-icon>` : ''}
              <span class="extra-value">${decimals !== null ? value.toFixed(decimals) : value}</span>
              ${row.unit ? html`<span class="extra-unit">${row.unit}</span>` : ''}
            </div>
          `;
        })}
      </div>
    `;
  });
}
