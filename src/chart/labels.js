// Text helpers shared by the chart's labels and tooltips.

/** Keep canvas measurements in LTR order even when an RTL tooltip is visible. */
export function isolateLtr(text) {
  return '\u2066' + text + '\u2069';
}

/** Precipitation as a number, or the raw value when it is not one. */
export function precipitationNumber(rawValue) {
  const numericValue = Number(rawValue);
  return Number.isFinite(numericValue) ? numericValue : rawValue;
}
