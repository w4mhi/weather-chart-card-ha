// The chart's lines and bars, with the values printed on them.
import { withAlpha } from '../colors.js';
import { isolateLtr, precipitationNumber } from './labels.js';

/**
 * Datasets in a fixed order: high, low, precipitation and, optionally, the
 * probability line. updateChart() swaps their data without rebuilding the
 * callbacks, so those read what can change from the card: `_chartData`,
 * `_tempColorRange` and the light or dark palette.
 */
export function chartDatasets(card, view, data) {
  const { config, tempUnit, precipUnit, precipitationType, xReversed, labelColor } = view;

  var datasets = [
    {
      label: card.ll('tempHi'),
      type: 'line',
      data: data.tempHigh,
      yAxisID: 'TempAxis',
      borderDash: config.forecast.temperature1_line_style === 'dashed' ? [5, 5] : [],
      borderColor: config.forecast.use_color_thresholds
        ? (context) => {
          if (context.chart.chartArea) {
            return card.createTemperatureGradient(context.chart.data.datasets[0].data, tempUnit, context.chart.ctx, context.chart.chartArea, card._tempColorRange, 1, xReversed);
          }
          return config.forecast.temperature1_color;
        }
        : config.forecast.temperature1_color,
      backgroundColor: config.forecast.use_color_thresholds
        ? (context) => {
          if (context.chart.chartArea) {
            return card.createTemperatureGradient(context.chart.data.datasets[0].data, tempUnit, context.chart.ctx, context.chart.chartArea, card._tempColorRange, 1, xReversed);
          }
          return config.forecast.temperature1_color;
        }
        : config.forecast.temperature1_color,
      segment: {
        borderColor: config.forecast.use_color_thresholds
          ? (ctx) => {
            const temp = ctx.p1.parsed.y;
            return card.getTemperatureColorWithRange(temp, tempUnit, card._tempColorRange);
          }
          : undefined,
      },
      // Shade between the high and the low line. Scriptable, because the
      // gradient needs the chart area, which exists only after the first layout.
      fill: config.forecast.fill_temperature_range
        ? (context) => {
          const chart = context.chart;
          let color = config.forecast.temperature_range_color;
          if (!color && config.forecast.use_color_thresholds && chart.chartArea) {
            color = card.createTemperatureGradient(chart.data.datasets[0].data, tempUnit, chart.ctx, chart.chartArea, card._tempColorRange, 0.25, xReversed);
          }
          color = color || withAlpha(config.forecast.temperature1_color, 0.2);
          return { target: 1, above: color, below: color };
        }
        : false,
    },
    {
      label: card.ll('tempLo'),
      type: 'line',
      data: data.tempLow,
      yAxisID: 'TempAxis',
      borderDash: config.forecast.temperature2_line_style === 'solid' ? [] : [5, 5],
      borderColor: config.forecast.temperature2_color,
      backgroundColor: config.forecast.temperature2_color,
    },
    {
      label: card.ll('precip'),
      type: 'bar',
      data: data.precip,
      yAxisID: 'PrecipAxis',
      borderColor: config.forecast.precipitation_color,
      backgroundColor: config.forecast.precipitation_color,
      barPercentage: config.forecast.precip_bar_size / 100,
      categoryPercentage: 1.0,
      datalabels: {
        display: function (context) {
          // Hides the value printed on each bar; the bars themselves stay.
          if (config.forecast.show_precipitation_labels === false) {
            return false;
          }
          if (!(context.dataset.data[context.dataIndex] > 0)) {
            return false;
          }
          // Compact labels: hide the ones that would overlap a neighbour.
          return config.forecast.compact_precipitation_labels ? 'auto' : 'true';
        },
        // Compact labels drop the box, so the value fits within a narrow bar.
        ...(config.forecast.compact_precipitation_labels ? {
          backgroundColor: 'transparent',
          borderColor: 'transparent',
          padding: 0,
        } : {}),
        formatter: function (value, context) {
          const rainfallRaw = context.dataset.data[context.dataIndex];
          const rainfall = precipitationNumber(rainfallRaw);
          const item = card._chartData.forecast[context.dataIndex];
          const probability = item ? item.precipitation_probability : undefined;

          // Compact labels leave out the rainfall unit (mm/in); a probability keeps its %.
          const unit = config.forecast.compact_precipitation_labels && precipitationType === 'rainfall' ? '' : ` ${precipUnit}`;
          let formattedValue;
          if (precipitationType === 'rainfall') {
            if (probability !== undefined && probability !== null && config.forecast.show_probability) {
              formattedValue = `${rainfall > 9 ? Math.round(rainfall) : rainfall.toFixed(1)}${unit}\n${Math.round(probability)}%`;
            } else {
              formattedValue = `${rainfall > 9 ? Math.round(rainfall) : rainfall.toFixed(1)}${unit}`;
            }
          } else {
            formattedValue = `${rainfall > 9 ? Math.round(rainfall) : rainfall.toFixed(1)}${unit}`;
          }

          formattedValue = formattedValue.replace('\n', '\n\n');

          // Canvas labels need explicit bidi context because the chart stays LTR.
          if (document.dir === 'rtl') {
            formattedValue = formattedValue.split('\n')
              .map((line) => line ? `\u202B${line}\u202C` : line)
              .join('\n');
          }

          return formattedValue;
        },
        textAlign: 'center',
        textBaseline: 'middle',
        align: 'top',
        anchor: 'start',
        // Without the box the text would touch the bars' base line: keep a 2px gap.
        offset: config.forecast.compact_precipitation_labels ? -12 : -10,
      },
    },
  ];

  if (config.forecast.style === 'style2') {
    datasets[0].datalabels = {
      display: (context) => Number.isFinite(context.dataset.data[context.dataIndex]),
      formatter: (value, context) => {
        return isolateLtr(context.dataset.data[context.dataIndex] + '°');
      },
      align: 'top',
      anchor: 'center',
      backgroundColor: 'transparent',
      borderColor: 'transparent',
      color: config.forecast.use_color_thresholds
        ? (context) => card.getTemperatureColorWithRange(context.dataset.data[context.dataIndex], tempUnit, card._tempColorRange)
        : (labelColor || config.forecast.temperature1_color),
      font: {
        size: parseInt(config.forecast.labels_font_size) + 1,
        lineHeight: 0.7,
      },
    };

    datasets[1].datalabels = {
      display: (context) => Number.isFinite(context.dataset.data[context.dataIndex]),
      formatter: (value, context) => {
        return isolateLtr(context.dataset.data[context.dataIndex] + '°');
      },
      align: 'bottom',
      anchor: 'center',
      backgroundColor: 'transparent',
      borderColor: 'transparent',
      color: labelColor || config.forecast.temperature2_color,
      font: {
        size: parseInt(config.forecast.labels_font_size) + 1,
        lineHeight: 0.7,
      },
    };
  }

  // Optional: precipitation probability as a line over the rainfall bars, on
  // its own hidden 0-100 % axis.
  if (config.forecast.show_probability_line && precipitationType !== 'probability') {
    datasets.push({
      label: card.ll('precip'),
      type: 'line',
      data: data.probability,
      yAxisID: 'ProbAxis',
      borderColor: config.forecast.probability_line_color || 'rgba(25, 118, 210, 0.9)',
      backgroundColor: config.forecast.probability_line_color || 'rgba(25, 118, 210, 0.9)',
      borderDash: [3, 3],
      pointRadius: 0,
      // Monotone curves never overshoot, so the line stays within 0-100 %.
      cubicInterpolationMode: 'monotone',
      // Above the bars, which share its blue and would otherwise hide it.
      order: -1,
      datalabels: { display: false },
    });
  }

  return datasets;
}
