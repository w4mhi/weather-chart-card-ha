// Wind speed and direction under the chart.
import { html } from 'lit';
import { decimalsFor } from '../decimals.js';
import { hasNumber } from '../units.js';
import { convertWindSpeed, getWindDirIcon, getWindWarningColor } from '../wind.js';

export function renderWind(card) {
  const { config, forecastItems } = card;
  const showWindForecast = config.show_forecast !== false && config.forecast.show_wind_forecast !== false;

  if (!showWindForecast) {
    return html``;
  }

  const forecast = card.getVisibleForecast(forecastItems);

  const hasWindData = (item) => hasNumber(item.wind_speed)
    || (item.wind_bearing !== undefined && item.wind_bearing !== null);

  // Not every forecast provider reports wind. Rendering the row regardless left
  // a strip of bare unit labels under the chart, so drop it entirely when no
  // forecast item carries wind.
  if (!forecast.some(hasWindData)) {
    return html``;
  }

  const showDirection = config.forecast.show_wind_direction !== false;
  const decimals = decimalsFor(config, 'wind_speed');
  const forecastType = config.forecast.type || 'daily';
  const forecastWindUnit = card.getForecastEntityAttributes(forecastType).wind_speed_unit
    || (card.weather && card.weather.attributes.wind_speed_unit);

  return html`
    <div class="wind-details ${showDirection ? 'with-direction' : ''}">
      ${forecast.map((item) => {
        const hasSpeed = hasNumber(item.wind_speed);
        const bearingIcon = item.wind_bearing !== undefined && item.wind_bearing !== null
          ? getWindDirIcon(item.wind_bearing)
          : null;

        // An individual gap still needs its column, or the row stops lining up
        // with the chart and the condition icons above it.
        if (!hasSpeed && !bearingIcon) {
          return html`<div class="wind-detail"></div>`;
        }

        const dWindSpeed = convertWindSpeed(item.wind_speed, card.unitSpeed, forecastWindUnit, decimals);
        const warningColor = hasSpeed ? getWindWarningColor(item.wind_speed, forecastWindUnit, config.forecast.wind_warning) : null;
        // The arrow shows where the wind blows to; the name says where it comes
        // from, as forecasts word it. Together they cannot be misread.
        const directionLabel = showDirection && bearingIcon ? getWindDirLabel(card, item.wind_bearing) : null;

        return html`
          <div class="wind-detail" style="${warningColor ? `color: ${warningColor}; font-weight: 500;` : ''}">
            <div class="wind-main">
              ${bearingIcon ? html`<ha-icon class="wind-icon" icon="hass:${bearingIcon}"></ha-icon>` : ''}
              ${hasSpeed ? html`
                <span class="wind-speed">${dWindSpeed}</span>
                <span class="wind-unit">${card.ll('units')[card.unitSpeed] || card.unitSpeed}</span>
              ` : ''}
            </div>
            ${directionLabel ? html`<div class="wind-dir-label">${directionLabel}</div>` : ''}
          </div>
        `;
      })}
    </div>
  `;
}

// Compact direction name for the narrow forecast columns: N-NW becomes NNW.
export function getWindDirLabel(card, deg) {
  if (deg === undefined || deg === null || deg === '') {
    return null;
  }
  const name = getWindDir(card, typeof deg === 'string' ? deg : Number(deg));
  return typeof name === 'string' ? name.replace(/-/g, '') : null;
}

export function getWindDir(card, deg) {
  if (typeof deg === 'number') {
    return card.ll('cardinalDirections')[parseInt((deg + 11.25) / 22.5)];
  } else {
    return deg;
  }
}
