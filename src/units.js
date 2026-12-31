// Unit conversions: temperature, pressure, precipitation and visibility.
import { formatDecimals } from './decimals.js';

// Whether a value holds a number. Number(null) and Number('') are 0, so a plain
// Number.isFinite(Number(value)) would take a missing value for a real zero.
export const hasNumber = (value) => value !== null && value !== undefined && value !== '' && Number.isFinite(Number(value));

const PASCALS = {
  'Pa': 1,
  'hPa': 100,
  'mbar': 100,
  'cbar': 1000,
  'kPa': 1000,
  'bar': 100000,
  'mmHg': 133.322387415,
  'inHg': 3386.389,
  'psi': 6894.757,
};

export const TEMPERATURE_UNITS = ['°C', '°F'];
export const PRESSURE_UNITS = Object.keys(PASCALS);

/**
 * Convert a pressure between any of the units Home Assistant reports, through
 * pascals, and round it for display. An unknown unit is shown unconverted,
 * labelled with its own unit. Without `decimals` each unit has its own number.
 * @returns {{ value: (number|string|undefined), unit: string }}
 */
export function formatPressure(value, fromUnit, toUnit = fromUnit, decimals = null) {
  const numericValue = Number(value);
  if (value === undefined || value === null || value === '' || !Number.isFinite(numericValue)) {
    return { value, unit: toUnit || fromUnit };
  }
  const unitDecimals = { 'kPa': 1, 'cbar': 1, 'bar': 3, 'inHg': 2, 'psi': 2 };
  const fromFactor = PASCALS[fromUnit];
  const toFactor = PASCALS[toUnit];
  const unit = fromFactor && toFactor ? toUnit : fromUnit;
  const converted = fromFactor && toFactor ? numericValue * fromFactor / toFactor : numericValue;
  if (decimals !== null) {
    return { value: formatDecimals(converted, decimals), unit };
  }
  const places = unitDecimals[unit] || 0;
  return { value: places ? converted.toFixed(places) : Math.round(converted), unit };
}

export function convertTemperature(temp, fromUnit, toUnit) {
  if (!toUnit || fromUnit === toUnit) return temp;
  
  if (toUnit === '°C' && fromUnit === '°F') {
    return (temp - 32) * 5/9;
  } else if (toUnit === '°F' && fromUnit === '°C') {
    return (temp * 9/5) + 32;
  }
  
  return temp;
}

export function normalizePrecipitationUnit(unit) {
  if (!unit) {
    return null;
  }

  const normalized = String(unit).trim().toLowerCase();
  const aliases = {
    'mm': 'mm',
    'millimeter': 'mm',
    'millimeters': 'mm',
    'millimetre': 'mm',
    'millimetres': 'mm',
    'cm': 'cm',
    'centimeter': 'cm',
    'centimeters': 'cm',
    'centimetre': 'cm',
    'centimetres': 'cm',
    'in': 'in',
    'inch': 'in',
    'inches': 'in',
    'l/m2': 'l/m2',
    'l/m²': 'l/m2',
    'liter/m2': 'l/m2',
    'liters/m2': 'l/m2',
    'litre/m2': 'l/m2',
    'litres/m2': 'l/m2',
    'kg/m2': 'kg/m2',
    'kg/m²': 'kg/m2',
  };

  return aliases[normalized] || normalized;
}

export function convertPrecipitation(value, fromUnit, toUnit) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return value;
  }

  const normalizedFrom = normalizePrecipitationUnit(fromUnit);
  const normalizedTo = normalizePrecipitationUnit(toUnit);

  if (!normalizedFrom || !normalizedTo || normalizedFrom === normalizedTo) {
    return numericValue;
  }

  const toMillimeters = {
    'mm': 1,
    'cm': 10,
    'in': 25.4,
    'l/m2': 1,
    'kg/m2': 1,
  };

  const fromFactor = toMillimeters[normalizedFrom];
  const toFactor = toMillimeters[normalizedTo];

  if (!fromFactor || !toFactor) {
    return numericValue;
  }

  return numericValue * fromFactor / toFactor;
}

export function convertVisibility(value, fromUnit, toUnit, decimals = null) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return value;
  }
  const unconverted = decimals === null ? numericValue : formatDecimals(numericValue, decimals);
  if (!fromUnit || !toUnit || fromUnit === toUnit) {
    return unconverted;
  }
  // Normalize to meters first
  const toMeters = { 'm': 1, 'km': 1000, 'mi': 1609.344, 'yd': 0.9144, 'ft': 0.3048 };
  const fromFactor = toMeters[fromUnit];
  const toFactor = toMeters[toUnit];
  if (!fromFactor || !toFactor) {
    return unconverted;
  }
  const result = numericValue * fromFactor / toFactor;
  if (decimals !== null) {
    return formatDecimals(result, decimals);
  }
  // Round to 1 decimal place; drop the decimal if the result is a whole number
  return Math.round(result * 10) / 10;
}

/**
 * Suggested ceiling for the precipitation axis in the display unit, so light
 * rain does not fill the chart. Larger values still extend the axis.
 */
export function getPrecipitationAxisMax(displayUnit, isHourly) {
  if (normalizePrecipitationUnit(displayUnit) === 'in') {
    return 1;
  }
  const millimeters = isHourly ? 4 : 20;
  const converted = convertPrecipitation(millimeters, 'mm', displayUnit);
  return Number.isFinite(converted) ? converted : millimeters;
}
