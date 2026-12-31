// Wind: speed units, the Beaufort scale, arrows and warning colors.
import { cardinalDirectionsIcon } from './const.js';
import { formatDecimals } from './decimals.js';

export function getWindDirIcon(deg) {
  if (typeof deg === 'number') {
    return cardinalDirectionsIcon[parseInt((deg + 22.5) / 45.0)];
  } else {
    var i = 9;
    switch (deg) {
      case "NNW":
      case "N":
        i = 0;
        break;
      case "NNE":
      case "NE":
        i = 1;
        break;
      case "ENE":
      case "E":
        i = 2;
        break;
      case "ESE":
      case "SE":
        i = 3;
        break;
      case "SSE":
      case "S":
        i = 4;
        break;
      case "SSW":
      case "SW":
        i = 5;
        break;
      case "WSW":
      case "W":
        i = 6;
        break;
      case "WNW":
      case "NW":
        i = 7;
        break;
      default:
        // Unknown or missing bearing: there is no arrow to point.
        return null;
    }
    return cardinalDirectionsIcon[i];
  }
}

export const WIND_SPEED_UNITS = ['km/h', 'm/s', 'mph', 'kn', 'ft/s', 'Bft', 'Beaufort'];

export function calculateBeaufortScale(windSpeed, sourceUnit) {
  const numericWindSpeed = Number(windSpeed);
  if (!Number.isFinite(numericWindSpeed)) {
    return windSpeed;
  }

  // The source is already on the Beaufort scale. Home Assistant reports this
  // unit as 'Beaufort'; some setups/sensors use the short 'Bft'. Either way the
  // value is already a Beaufort number, so return it unchanged (rounded).
  if (sourceUnit === 'Bft' || sourceUnit === 'Beaufort') {
    return Math.round(numericWindSpeed);
  }

  const unitConversion = {
    'km/h': 1,
    'm/s': 3.6,
    'mph': 1.60934,
    'kn': 1.852,
    'ft/s': 1.09728,
  };

  const conversionFactor = sourceUnit ? unitConversion[sourceUnit] : undefined;

  // Unknown/missing source unit: we can't compute Beaufort, but throwing here
  // would bubble out of render() and blank the whole card. Degrade gracefully
  // by returning the value unchanged instead.
  if (typeof conversionFactor !== 'number') {
    console.warn(`weather-chart-card-ha: cannot convert wind speed from "${sourceUnit}" to Beaufort; showing the value unchanged.`);
    return Math.round(numericWindSpeed);
  }

  const windSpeedInKmPerHour = numericWindSpeed * conversionFactor;

  if (windSpeedInKmPerHour < 1) return 0;
  else if (windSpeedInKmPerHour < 6) return 1;
  else if (windSpeedInKmPerHour < 12) return 2;
  else if (windSpeedInKmPerHour < 20) return 3;
  else if (windSpeedInKmPerHour < 29) return 4;
  else if (windSpeedInKmPerHour < 39) return 5;
  else if (windSpeedInKmPerHour < 50) return 6;
  else if (windSpeedInKmPerHour < 62) return 7;
  else if (windSpeedInKmPerHour < 75) return 8;
  else if (windSpeedInKmPerHour < 89) return 9;
  else if (windSpeedInKmPerHour < 103) return 10;
  else if (windSpeedInKmPerHour < 118) return 11;
  else return 12;
}

/**
 * Representative wind speed (m/s) for a Beaufort force number, using the
 * accepted empirical relationship v = 0.836 * B^1.5. Beaufort is a range-based
 * scale, so this returns a typical mid-range speed for the force rather than an
 * exact value.
 */
export function beaufortToMetersPerSecond(beaufort) {
  const b = Number(beaufort);
  if (!Number.isFinite(b) || b <= 0) {
    return 0;
  }
  return 0.836 * Math.pow(b, 1.5);
}

/** Wind speed in the target unit: whole, or with a fixed number of `decimals`. */
export function convertWindSpeed(windSpeed, targetUnit, sourceUnit, decimals = null) {
  const numericWindSpeed = Number(windSpeed);

  if (!Number.isFinite(numericWindSpeed)) {
    return windSpeed;
  }

  // Beaufort forces are whole by definition, whatever `decimals` says.
  const isBeaufort = (unit) => unit === 'Bft' || unit === 'Beaufort';
  const round = (speed) => (decimals === null || isBeaufort(targetUnit || sourceUnit)
    ? Math.round(speed)
    : formatDecimals(speed, decimals));

  if (!targetUnit || !sourceUnit || targetUnit === sourceUnit) {
    return round(numericWindSpeed);
  }

  // Home Assistant reports Beaufort-scale wind as 'Beaufort'; some sensors use
  // the short 'Bft'. Treat both as the same scale.
  const sourceIsBeaufort = isBeaufort(sourceUnit);

  if (isBeaufort(targetUnit)) {
    return calculateBeaufortScale(numericWindSpeed, sourceUnit);
  }

  const metersPerSecondToTarget = {
    'm/s': 1,
    'km/h': 3.6,
    'mph': 2.2369362920544,
    'kn': 1.9438444924406,
    'ft/s': 3.2808398950131,
  };

  const fromMetersPerSecond = metersPerSecondToTarget[targetUnit];

  // Beaufort is a scale, not an exact speed, so map each force to a
  // representative wind speed (m/s) before converting to the target unit.
  if (sourceIsBeaufort) {
    if (!fromMetersPerSecond) {
      return round(numericWindSpeed);
    }
    const metersPerSecond = beaufortToMetersPerSecond(numericWindSpeed);
    return round(metersPerSecond * fromMetersPerSecond);
  }

  const sourceToMetersPerSecond = {
    'm/s': 1,
    'km/h': 1 / 3.6,
    'mph': 0.44704,
    'kn': 0.514444,
    'ft/s': 0.3048,
  };

  const toMetersPerSecond = sourceToMetersPerSecond[sourceUnit];

  if (!toMetersPerSecond || !fromMetersPerSecond) {
    return round(numericWindSpeed);
  }

  return round(numericWindSpeed * toMetersPerSecond * fromMetersPerSecond);
}

/**
 * Optional warning colour for the wind forecast, by Beaufort force:
 *   forecast:
 *     wind_warning: true          # default levels: 6 (strong wind) and 8 (gale)
 *     wind_warning: [6, 8]        # or explicit levels [warning, danger]
 * Returns null below the first level or when disabled.
 */
export function getWindWarningColor(windSpeed, sourceUnit, option) {
  if (!option) {
    return null;
  }
  // Without a known unit calculateBeaufortScale() returns the raw value, which
  // would be compared as if it were a Beaufort force; skip colouring instead.
  if (!WIND_SPEED_UNITS.includes(sourceUnit)) {
    return null;
  }
  const levels = Array.isArray(option) ? option.map(Number) : [6, 8];
  const beaufort = Number(calculateBeaufortScale(windSpeed, sourceUnit));
  if (!Number.isFinite(beaufort)) {
    return null;
  }
  if (Number.isFinite(levels[1]) && beaufort >= levels[1]) {
    return 'var(--error-color, #db4437)';
  }
  if (Number.isFinite(levels[0]) && beaufort >= levels[0]) {
    return 'var(--warning-color, #ff9800)';
  }
  return null;
}
