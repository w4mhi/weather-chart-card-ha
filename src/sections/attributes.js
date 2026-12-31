// The row of current values: humidity, pressure, sun times, wind and more.
import { html } from 'lit';
import { decimalsFor, formatDecimals } from '../decimals.js';
import { convertTemperature, convertVisibility, formatPressure, hasNumber } from '../units.js';
import { convertWindSpeed, getWindDirIcon } from '../wind.js';
import { getWindDir } from './wind.js';

export function renderAttributes(card) {
  const { config, sun } = card;
  let { humidity, pressure, windSpeed, windDirection, uv_index, dew_point, wind_gust_speed, visibility } = card;
  // The attributes row describes current conditions, so it is part of the main
  // section and is hidden in forecast-only mode (`show_main: false`).
  if (config.show_main === false || config.show_attributes == false)
    return html``;

  // A null value is a missing one: treat it as undefined, which hides its line.
  [humidity, pressure, windSpeed, windDirection, uv_index, dew_point, wind_gust_speed, visibility] =
    [humidity, pressure, windSpeed, windDirection, uv_index, dew_point, wind_gust_speed, visibility]
      .map((value) => (value === null ? undefined : value));

  // A value with its `decimals` option applied, or null to keep the default rounding.
  const fixed = (key, value) => {
    const decimals = decimalsFor(config, key);
    return decimals !== null && hasNumber(value) ? formatDecimals(Number(value), decimals) : null;
  };
  const windDecimals = decimalsFor(config, 'wind_speed');

  let dWindSpeed = convertWindSpeed(windSpeed, card.unitSpeed, card.sourceUnit('windspeed', 'wind_speed_unit'), windDecimals);
  const dewPointNumber = Number(dew_point);
  let dDewPoint = dew_point;
  const dewPointDisplayUnit = card.unitTemperature || card.weather.attributes.temperature_unit;
  if (Number.isFinite(dewPointNumber)) {
    const converted = convertTemperature(dewPointNumber, card.sourceUnit('dew_point', 'temperature_unit'), card.unitTemperature);
    dDewPoint = fixed('temperature', converted) ?? Math.round(converted);
  }
  const dWindGustSpeed = convertWindSpeed(wind_gust_speed, card.unitSpeed, card.sourceUnit('wind_gust_speed', 'wind_speed_unit'), windDecimals);

  const { value: dPressure, unit: pressureUnit } = formatPressure(pressure, card.sourceUnit('press', 'pressure_unit'), card.unitPressure, decimalsFor(config, 'pressure'));

  // Some sensors report a long fraction, such as 45.2999992370605.
  const dHumidity = fixed('humidity', humidity) ?? (hasNumber(humidity) ? Math.round(humidity * 10) / 10 : humidity);

  const showHumidity = config.show_humidity !== false;
  const showPressure = config.show_pressure !== false;
  const showWindDirection = config.show_wind_direction !== false;
  const showWindSpeed = config.show_wind_speed !== false;
  const showSun = config.show_sun !== false;
  // A custom location or the home coordinates can give sun times without sun.sun.
  const showSunTimes = showSun && card.getSunTimes(sun) !== null;
  const showUv = config.show_uv !== false;
  const showDewpoint = config.show_dew_point == true;
  const showWindgustspeed = config.show_wind_gust_speed == true;
  const showVisibility = config.show_visibility == true;
  const visibilityDisplayUnit = card.unitVisibility || card.visibilitySourceUnit || (card.weather && card.weather.attributes.visibility_unit);
  let dVisibility = visibility;
  if (showVisibility && visibility !== undefined) {
    dVisibility = convertVisibility(visibility, card.visibilitySourceUnit, visibilityDisplayUnit, decimalsFor(config, 'visibility'));
  }

  return html`
    <div class="attributes">
      ${((showHumidity && humidity !== undefined) || (showPressure && dPressure !== undefined) || (showDewpoint && dew_point !== undefined) || (showVisibility && dVisibility !== undefined)) ? html`
        <div>
          ${showHumidity && humidity !== undefined ? html`
            <ha-icon icon="hass:water-percent"></ha-icon> <span class="water-percent">${dHumidity} %</span><br>
          ` : ''}
          ${showPressure && dPressure !== undefined ? html`
            <ha-icon icon="hass:gauge"></ha-icon> <span class="pressure">${dPressure} ${card.ll('units')[pressureUnit] || pressureUnit}</span> <br>
          ` : ''}
          ${showDewpoint && dew_point !== undefined ? html`
            <ha-icon icon="hass:thermometer-water"></ha-icon> <span class="dew-point">${dDewPoint} ${dewPointDisplayUnit}</span> <br>
          ` : ''}
          ${showVisibility && dVisibility !== undefined ? html`
            <ha-icon icon="hass:eye"></ha-icon> <span class="visibility">${dVisibility} ${visibilityDisplayUnit}</span>
          ` : ''}
        </div>
      ` : ''}
      ${((showSunTimes) || (showUv && uv_index !== undefined)) ? html`
        <div>
          ${showUv && uv_index !== undefined ? html`
            <div>
              <ha-icon icon="hass:white-balance-sunny"></ha-icon> <span class="uv-index">UV: ${fixed('uv_index', uv_index) ?? Math.round(uv_index * 10) / 10}</span>
            </div>
          ` : ''}
          ${showSunTimes ? html`
            <div>
              ${renderSun(card)}
            </div>
          ` : ''}
        </div>
      ` : ''}
      ${((showWindDirection && windDirection !== undefined) || (showWindSpeed && dWindSpeed !== undefined)) ? html`
        <div>
          ${showWindDirection && windDirection !== undefined && windDirection !== null ? html`
            ${getWindDirIcon(windDirection) ? html`<ha-icon icon="hass:${getWindDirIcon(windDirection)}"></ha-icon> ` : ''}<span class="wind-direction">${getWindDir(card, windDirection)}</span> <br>
          ` : ''}
          ${showWindSpeed && dWindSpeed !== undefined ? html`
            <ha-icon icon="hass:weather-windy"></ha-icon>
            <span class="wind-speed-attribute">${dWindSpeed} ${card.ll('units')[card.unitSpeed] || card.unitSpeed}</span> <br>
          ` : ''}
          ${showWindgustspeed && wind_gust_speed !== undefined ? html`
            <ha-icon icon="hass:weather-windy-variant"></ha-icon>
            <span class="wind-gust-speed">${dWindGustSpeed} ${card.ll('units')[card.unitSpeed] || card.unitSpeed}</span>
          ` : ''}
        </div>
      ` : ''}
    </div>
`;
}

export function renderSun(card) {
  const times = card.getSunTimes();
  if (!times) {
    return html``;
  }

  const use12HourFormat = card.config.use_12hour_format;
  const timezone = card.getSunTimezone();
  const locale = card.config.locale || undefined;

  const timeOptions = {
    hour12: use12HourFormat,
    hour: 'numeric',
    minute: 'numeric',
    timeZone: timezone
  };

  const { sunrise: sunriseDate, sunset: sunsetDate } = times;

  return html`
    <ha-icon icon="mdi:weather-sunset-up"></ha-icon>
      ${sunriseDate ? sunriseDate.toLocaleTimeString(locale, timeOptions) : '--'}<br>
    <ha-icon icon="mdi:weather-sunset-down"></ha-icon>
      ${sunsetDate ? sunsetDate.toLocaleTimeString(locale, timeOptions) : '--'}
  `;
}
