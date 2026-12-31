// The `decimals` options: how many decimals each kind of value is shown with.

/** Kinds of value, as keys of the `decimals` option, with their editor labels. */
export const DECIMALS_KEYS = {
  temperature: 'Temperature',
  humidity: 'Humidity',
  pressure: 'Pressure',
  wind_speed: 'Wind speed',
  visibility: 'Visibility',
  uv_index: 'UV index',
  precipitation: 'Precipitation',
  precipitation_probability: 'Precipitation probability',
};

export const DECIMALS_CHOICES = [0, 1, 2];

/**
 * A `decimals` option of a single row or entity, or null when it is missing or
 * invalid: toFixed() and toLocaleString() throw outside 0..100, which would
 * break the whole card.
 */
export function parseDecimals(value) {
  const number = Number(value);
  return value != null && value !== '' && Number.isInteger(number) && number >= 0 && number <= 100 ? number : null;
}

/**
 * Decimals to show a kind of value with: its own option, else `decimals.all`.
 * Null when neither is set (or valid), which keeps the card's own rounding.
 * `forecast.round_temp`, the older option, means 0 for temperatures.
 */
export function decimalsFor(config, key) {
  const options = config.decimals || {};
  const read = (value) => {
    const number = parseDecimals(value);
    return DECIMALS_CHOICES.includes(number) ? number : null;
  };
  const roundTemp = key === 'temperature' && config.forecast && config.forecast.round_temp == true ? 0 : null;
  return read(options[key]) ?? roundTemp ?? read(options.all);
}

/**
 * A number as text with a fixed number of decimals, halves rounded away from
 * zero (2.5 is 3, -2.5 is -3). toFixed() alone rounds the binary value, so
 * 1.005 would give 1.00; Math.round() alone turns -2.5 into -2.
 */
export function formatDecimals(value, decimals) {
  const factor = 10 ** decimals;
  const rounded = Math.round(Number((Math.abs(value) * factor).toPrecision(12)));
  // No sign on a value that rounds to zero.
  return ((value < 0 && rounded > 0 ? -rounded : rounded) / factor).toFixed(decimals);
}

/**
 * The config with the decimals of one kind of value (or `all`) changed. An
 * empty choice removes the option. The temperature choice replaces
 * `forecast.round_temp`, so the two cannot contradict each other.
 */
export function withDecimals(config, key, choice) {
  const decimals = { ...config.decimals };
  if (choice === '') {
    delete decimals[key];
  } else {
    decimals[key] = Number(choice);
  }
  const newConfig = { ...config, decimals };
  if (!Object.keys(decimals).length) {
    delete newConfig.decimals;
  }
  if (key === 'temperature' && config.forecast) {
    newConfig.forecast = { ...config.forecast };
    delete newConfig.forecast.round_temp;
  }
  return newConfig;
}
