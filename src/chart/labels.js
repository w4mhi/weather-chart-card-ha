// Text helpers shared by the chart's labels and tooltips.
import { decimalsFor, formatDecimals } from '../decimals.js';

/** Keep canvas measurements in LTR order even when an RTL tooltip is visible. */
export function isolateLtr(text) {
  return '\u2066' + text + '\u2069';
}

/** Precipitation as a number, or the raw value when it is not one. */
export function precipitationNumber(rawValue) {
  const numericValue = Number(rawValue);
  return Number.isFinite(numericValue) ? numericValue : rawValue;
}

/** A temperature on the chart, which chartSeries() has already rounded. */
export function temperatureText(config, value) {
  const decimals = decimalsFor(config, 'temperature');
  return decimals === null || !Number.isFinite(value) ? String(value) : formatDecimals(value, decimals);
}

/** A bar's value: a rainfall amount or a probability. By default one decimal up to 9, then none. */
export function precipitationText(config, precipitationType, value) {
  const decimals = decimalsFor(config, precipitationType === 'rainfall' ? 'precipitation' : 'precipitation_probability');
  if (decimals !== null) {
    return formatDecimals(value, decimals);
  }
  return value > 9 ? String(Math.round(value)) : value.toFixed(1);
}

/** A probability printed next to a rainfall amount, or on its line's tooltip. */
export function probabilityText(config, value) {
  return formatDecimals(Number(value), decimalsFor(config, 'precipitation_probability') ?? 0);
}
