// Forecast values as the chart draws them: converted, rounded, one per column.
import { convertPrecipitation, convertTemperature, hasNumber } from '../units.js';

/**
 * What the precipitation bars show. Some integrations (Environment Canada)
 * send a probability but never an amount, which would leave a rainfall chart
 * empty: show the probability instead, unless its line is already on. A single
 * amount, even 0, means the integration does report them.
 */
export function shownPrecipitationType(forecasts, { precipitation_type: configured, show_probability_line: hasLine }) {
  if (configured === 'rainfall' && !hasLine
    && !forecasts.some((item) => hasNumber(item.precipitation))
    && forecasts.some((item) => hasNumber(item.precipitation_probability))) {
    return 'probability';
  }
  return configured;
}

/**
 * Chart series for the visible forecast slots.
 * @param {object[]} forecast
 * @param {object} options
 * @param {string} options.precipitationType - 'rainfall' or 'probability'
 * @param {boolean} options.roundTemp - whole degrees instead of one decimal
 * @param {{ from: string, to: string }} options.temperatureUnits
 * @param {{ from: string, to: string }} options.precipitationUnits
 */
export function chartSeries(forecast, { precipitationType, roundTemp, temperatureUnits, precipitationUnits }) {
  var dateTime = [];
  var tempHigh = [];
  var tempLow = [];
  var precip = [];
  var probability = [];

  for (var i = 0; i < forecast.length; i++) {
    var d = forecast[i];
    dateTime.push(d.datetime);

    let highTemp = d.temperature;
    let lowTemp = d.templow;

    // Convert temperatures if needed
    if (temperatureUnits.to && temperatureUnits.to !== temperatureUnits.from) {
      if (highTemp != null) {
        highTemp = convertTemperature(highTemp, temperatureUnits.from, temperatureUnits.to);
      }
      if (lowTemp != null) {
        lowTemp = convertTemperature(lowTemp, temperatureUnits.from, temperatureUnits.to);
      }
    }

    // ALWAYS round temperatures for chart display (whether roundTemp is on or not)
    if (highTemp != null) {
      highTemp = roundTemp ? Math.round(highTemp) : Math.round(highTemp * 10) / 10;
    }
    if (lowTemp != null) {
      lowTemp = roundTemp ? Math.round(lowTemp) : Math.round(lowTemp * 10) / 10;
    }

    // A gap keeps later values under their own day when one item has none.
    tempHigh.push(Number.isFinite(highTemp) ? highTemp : null);
    tempLow.push(Number.isFinite(lowTemp) ? lowTemp : null);
    probability.push(Number.isFinite(Number(d.precipitation_probability)) && d.precipitation_probability !== null
      ? Number(d.precipitation_probability)
      : null);

    if (precipitationType === 'probability') {
      precip.push(d.precipitation_probability);
    } else {
      // Bars are drawn in the display unit, the same unit as the labels and
      // the axis ceiling.
      const numericPrecipitation = Number(convertPrecipitation(d.precipitation, precipitationUnits.from, precipitationUnits.to));
      if (d.precipitation !== null && d.precipitation !== undefined && Number.isFinite(numericPrecipitation)) {
        precip.push(Math.round(numericPrecipitation * 100) / 100);
      } else {
        precip.push(d.precipitation);
      }
    }
  }

  return {
    forecast,
    dateTime,
    tempHigh,
    tempLow,
    precip,
    probability,
  }
}

/**
 * Range of the temperature axis, with room for the labels above the highest
 * and below the lowest point. Gaps (null) are left out.
 */
export function temperatureAxisRange({ tempHigh, tempLow }) {
  const temperatures = [...tempHigh, ...tempLow].filter(Number.isFinite);
  if (!temperatures.length) {
    return {};
  }
  return { suggestedMin: Math.min(...temperatures) - 5, suggestedMax: Math.max(...temperatures) + 3 };
}
