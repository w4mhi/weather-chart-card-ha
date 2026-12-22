// Bands drawn behind the chart: the night on hourly forecasts, today on daily ones.

/**
 * Pixel span [start, end] of one category column on the chart's x scale,
 * clipped to the chart area. Works with the reversed (RTL) scale too.
 */
export function columnBounds(chart, index) {
  const xScale = chart.scales.x;
  const area = chart.chartArea;
  const count = (chart.data.labels || []).length;
  const center = xScale.getPixelForValue(index);
  const step = count > 1
    ? Math.abs(xScale.getPixelForValue(1) - xScale.getPixelForValue(0))
    : area.right - area.left;
  return [Math.max(area.left, center - step / 2), Math.min(area.right, center + step / 2)];
}

/**
 * Index of today's column on daily forecasts, or -1. Resolved on every draw:
 * updateChart() reuses the chart instance, so labels and "today" change.
 */
export function todayIndex(card, config, labels) {
  return config.forecast.highlight_today && (config.forecast.type || 'daily') === 'daily'
    ? (labels || []).findIndex((dt) => card.forecastDateKey(dt) === card.forecastDateKey(new Date()))
    : -1;
}

/**
 * Optional: shade the night on hourly forecasts. Columns are night when the
 * slot is, by the same rule as the day and night condition icons.
 */
export function nightShading(card, config) {
  let nightCache = { labels: null, night: [] };
  return {
    id: 'nightShading',
    beforeDatasetsDraw(chart) {
      if (!config.forecast.night_shading || (config.forecast.type || 'daily') !== 'hourly' || !chart.chartArea) {
        return;
      }
      const labels = chart.data.labels || [];
      if (nightCache.labels !== labels) {
        const location = { ...card.getSunLocation(), timeZone: card.getSunTimezone() };
        nightCache = { labels, night: labels.map((dt) => !card.isForecastSlotDaytime(new Date(dt), location)) };
      }
      const area = chart.chartArea;
      const c = chart.ctx;
      c.save();
      c.fillStyle = config.forecast.night_shading_color || 'rgba(100, 120, 160, 0.15)';
      nightCache.night.forEach((isNight, index) => {
        if (isNight) {
          const [start, end] = columnBounds(chart, index);
          // Round outwards so neighbouring night columns join without a seam.
          c.fillRect(Math.floor(start), area.top, Math.ceil(end) - Math.floor(start), area.bottom - area.top);
        }
      });
      c.restore();
    },
  };
}

/** Optional: a soft band behind today's column; its date label is bold too. */
export function highlightToday(card, config) {
  return {
    id: 'highlightToday',
    beforeDatasetsDraw(chart) {
      const labels = chart.data.labels || [];
      const today = todayIndex(card, config, labels);
      if (today < 0) {
        return;
      }
      const area = chart.chartArea;
      if (!chart.scales.x || !area) {
        return;
      }
      const [start, end] = columnBounds(chart, today);
      const c = chart.ctx;
      c.save();
      c.fillStyle = config.forecast.highlight_today_color || 'rgba(127, 127, 127, 0.12)';
      c.fillRect(start, area.top, end - start, area.bottom - area.top);
      c.restore();
    },
  };
}
