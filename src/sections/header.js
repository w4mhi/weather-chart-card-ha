// Current conditions: temperature, condition text and the large icon.
import { html } from 'lit';
import { convertTemperature } from '../units.js';
import { renderWeatherIcon } from './icons.js';

export function renderMain(card) {
  const { config, temperature, feels_like, description } = card;
  if (config.show_main === false)
    return html``;

  const showFeelsLike = config.show_feels_like;
  const showDescription = config.show_description;
  const showCurrentCondition = config.show_current_condition !== false;
  const showTemperature = config.show_temperature !== false;

  const round = (value) => roundTemperature(value, config.forecast.round_temp);
  let roundedTemperature = parseFloat(temperature);

  // Temperature conversion
  if (card.unitTemperature && card.unitTemperature !== card.weather.attributes.temperature_unit) {
    roundedTemperature = convertTemperature(
      roundedTemperature,
      card.weather.attributes.temperature_unit,
      card.unitTemperature
    );
  }

  roundedTemperature = round(roundedTemperature);

  let roundedFeelsLike = parseFloat(feels_like);

  // Feels like conversion
  if (card.unitTemperature && card.unitTemperature !== card.weather.attributes.temperature_unit) {
    roundedFeelsLike = convertTemperature(
      roundedFeelsLike,
      card.weather.attributes.temperature_unit,
      card.unitTemperature
    );
  }

  roundedFeelsLike = round(roundedFeelsLike);

  const { condition, sunState } = currentCondition(card);

  return html`
    <div class="main">
      <!-- Left: Temperature and condition info -->
      <div class="temp-info">
        <div class="current-temp">
          ${showTemperature ? html`${Number.isFinite(roundedTemperature) ? roundedTemperature : '--'}<span>${card.unitTemperature || card.getUnit('temperature')}</span>` : ''}
        </div>
        ${showCurrentCondition ? html`
          <div class="current-condition">
            ${card.localizeCondition(condition)}
          </div>
        ` : ''}
        ${showFeelsLike && Number.isFinite(roundedFeelsLike) ? html`
          <div class="feels-like">
            ${card.ll('feelsLike')}
            ${roundedFeelsLike}${card.unitTemperature || card.getUnit('temperature')}
          </div>
        ` : ''}
        ${showDescription ? html`
          <div class="description">
            ${description}
          </div>
        ` : ''}
      </div>

      <!-- Center: Large weather icon -->
      <div class="weather-icon">
        ${renderWeatherIcon(config, condition, sunState)}
      </div>

    </div>
  `;
}

/**
 * Day/night for the current-conditions icon and condition text. When the card
 * explicitly targets a sun location (multi-location dashboards), compute it
 * there instead of using the single home `sun.sun` entity, which only reflects
 * the HA server location.
 * Without a usable `sun.sun` state, compute it for the home location too.
 */
export function currentCondition(card) {
  const { config, sun, weather } = card;
  const sunStateKnown = sun && (sun.state === 'above_horizon' || sun.state === 'below_horizon');
  let sunState = sunStateKnown ? sun.state
    : card.isDaytimeAt(new Date()) === false ? 'below_horizon' : 'above_horizon';
  let condition = weather.state;
  if (config.sun_latitude != null && config.sun_longitude != null) {
    const isDay = card.isDaytimeAt(new Date(), {
      lat: config.sun_latitude,
      lon: config.sun_longitude
    });
    if (isDay != null) {
      sunState = isDay ? 'above_horizon' : 'below_horizon';
      // The weather entity's day/night follows its own integration location, so
      // it can report `clear-night` while it is daytime at the card's location
      // (or `sunny` while it is night). `sunny`⇄`clear-night` is the only HA
      // condition with a night-specific state, so normalise it to match.
      if (isDay && condition === 'clear-night') {
        condition = 'sunny';
      } else if (!isDay && condition === 'sunny') {
        condition = 'clear-night';
      }
    }
  }

  return { condition, sunState };
}

/**
 * Round a current temperature for display: to whole degrees when
 * `forecast.round_temp` is on (like the chart), otherwise to one decimal.
 */
export function roundTemperature(value, wholeDegrees) {
  if (isNaN(value)) {
    return value;
  }
  return wholeDegrees == true
    ? Math.round(value)
    : Math.round(value * 10) / 10;
}
