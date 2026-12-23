// Temperature colors, gradients and color helpers for the chart.

// Gradient colors from cold to very hot: below 5, 15, 22, 26 and 32 °C, and
// above. Pale colors vanish on a white card, so light cards get darker ones,
// each with at least 3:1 contrast to white (#77).
const GRADIENT_COLORS = {
  dark: [[30, 136, 229], [129, 212, 250], [129, 199, 132], [255, 241, 118], [255, 167, 38], [244, 67, 54]],
  light: [[30, 136, 229], [0, 151, 167], [67, 160, 71], [173, 140, 0], [239, 108, 0], [244, 67, 54]],
};
const GRADIENT_LIMITS_C = [5, 15, 22, 26, 32];
// Where each color sits on a continuous scale (climate preset and adaptive).
const GRADIENT_STOPS = [0, 0.25, 0.5, 0.68, 0.84, 1];

/**
 * Whether the card has a light background. Reads the variables ha-card takes
 * its background from, not its computed color, which is still fading right
 * after a theme switch. Without one opaque color (a gradient, a translucent or
 * missing value) the theme's dark mode decides.
 */
export function hasLightBackground(style, ctx, darkMode) {
  const value = (style.getPropertyValue('--ha-card-background') || style.getPropertyValue('--card-background-color')).trim();
  // The canvas turns any opaque CSS color into #rrggbb and ignores invalid ones.
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0)';
  ctx.fillStyle = value;
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(ctx.fillStyle);
  ctx.restore();
  if (!hex) {
    return !darkMode;
  }
  const [red, green, blue] = hex.slice(1).map((part) => (parseInt(part, 16) / 255) ** 2.2);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue > 0.45;
}

/**
 * Color of a temperature: interpolated over `rangeC` when given, otherwise one
 * of six fixed bands. `light` picks the palette for light cards.
 */
export function temperatureColor(temp, unit, rangeC, light) {
  // Convert to Celsius for consistent thresholds
  let tempC = temp;
  if (unit === '°F') {
    tempC = (temp - 32) * 5/9;
  }

  const colors = light ? GRADIENT_COLORS.light : GRADIENT_COLORS.dark;

  if (rangeC && Number.isFinite(rangeC.min) && Number.isFinite(rangeC.max) && rangeC.max > rangeC.min) {
    const palette = colors.map((rgb, index) => ({ stop: GRADIENT_STOPS[index], rgb }));

    const normalized = Math.max(0, Math.min(1, (tempC - rangeC.min) / (rangeC.max - rangeC.min)));

    for (let i = 0; i < palette.length - 1; i++) {
      const start = palette[i];
      const end = palette[i + 1];
      if (normalized >= start.stop && normalized <= end.stop) {
        const localT = (normalized - start.stop) / (end.stop - start.stop || 1);
        const r = Math.round(start.rgb[0] + (end.rgb[0] - start.rgb[0]) * localT);
        const g = Math.round(start.rgb[1] + (end.rgb[1] - start.rgb[1]) * localT);
        const b = Math.round(start.rgb[2] + (end.rgb[2] - start.rgb[2]) * localT);
        return `rgba(${r}, ${g}, ${b}, 1.0)`;
      }
    }
  }
  
  // 6-level color spectrum
  const level = GRADIENT_LIMITS_C.findIndex((limit) => tempC < limit);
  const [r, g, b] = colors[level < 0 ? colors.length - 1 : level];
  return `rgba(${r}, ${g}, ${b}, 1.0)`;
}

export function getGradientPresetRangeC(preset = 'temperate') {
  const presetRanges = {
    temperate: { min: -10, max: 35 },
    continental: { min: -30, max: 35 },
    subarctic: { min: -45, max: 20 },
    polar: { min: -55, max: 10 },
    hot_arid: { min: 0, max: 50 },
  };

  return presetRanges[preset] || presetRanges.temperate;
}

export function getAdaptiveTemperatureRangeC(data, unit) {
  const values = (data || [])
    .map((value) => {
      if (!Number.isFinite(value)) {
        return null;
      }
      return unit === '°F' ? ((value - 32) * 5 / 9) : value;
    })
    .filter((value) => value !== null)
    .sort((a, b) => a - b);

  if (values.length < 4) {
    return null;
  }

  const low = values[Math.floor((values.length - 1) * 0.1)];
  const high = values[Math.ceil((values.length - 1) * 0.9)];
  let min = low;
  let max = high;

  if (max - min < 8) {
    const center = (min + max) / 2;
    min = center - 4;
    max = center + 4;
  }

  const padding = Math.max(1.5, (max - min) * 0.1);
  min = Math.max(-60, min - padding);
  max = Math.min(55, max + padding);

  if (max - min < 2) {
    return null;
  }

  return { min, max };
}

export function getTemperatureRangeC(data, unit, { gradient_mode, gradient_preset }) {
  const gradientMode = gradient_mode || 'classic';
  const gradientPreset = gradient_preset || 'temperate';

  if (gradientMode === 'climate_preset') {
    return getGradientPresetRangeC(gradientPreset);
  }

  if (gradientMode === 'adaptive') {
    const adaptiveRange = getAdaptiveTemperatureRangeC(data, unit);
    if (adaptiveRange) {
      return adaptiveRange;
    }
    return getGradientPresetRangeC(gradientPreset);
  }

  return null;
}

export function temperatureGradient(data, unit, ctx, chartArea, { rangeC, alpha, reverse, light }) {
  if (!chartArea) {
    return null;
  }
  
  const gradient = ctx.createLinearGradient(chartArea.left, 0, chartArea.right, 0);
  const dataLength = data.length;
  
  for (let i = 0; i < dataLength; i++) {
    if (!Number.isFinite(data[i])) {
      continue; // a gap has no color
    }
    // A reversed (RTL) x scale puts the first forecast on the right.
    const offset = dataLength === 1 ? 0 : i / (dataLength - 1);
    const position = reverse ? 1 - offset : offset;
    const color = temperatureColor(data[i], unit, rangeC, light);
    gradient.addColorStop(position, alpha === 1 ? color : withAlpha(color, alpha));
  }
  
  return gradient;
}

/**
 * The same color at another opacity, for rgb(), rgba() and hex colors. Other
 * CSS colors (names, hsl, variables) come back as a neutral translucent grey.
 */
export function withAlpha(color, alpha) {
  const value = String(color || '').trim();
  const rgb = value.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
  if (rgb) {
    return `rgba(${rgb[1]}, ${rgb[2]}, ${rgb[3]}, ${alpha})`;
  }
  const hex = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (hex) {
    const digits = hex[1].length === 3 ? hex[1].replace(/./g, '$&$&') : hex[1];
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(digits.slice(i, i + 2), 16));
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  return `rgba(127, 127, 127, ${alpha})`;
}
