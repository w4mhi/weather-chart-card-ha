// Chart.js options: axes, value labels and tooltip.
import { getLocalizedDayNumber } from '../dates.js';
import { temperatureAxisRange } from './data.js';
import { decimalsFor } from '../decimals.js';
import { isolateLtr, precipitationNumber, precipitationText, probabilityText, temperatureText } from './labels.js';
import { todayIndex } from './overlays.js';

/** `view` holds what is fixed until the next drawChart(); see there. */
export function chartOptions(card, view, data) {
  const {
    config, tempUnit, precipUnit, precipitationType, precipMax, xReversed,
    textColor, backgroundColor, dividerColor, labelColor,
  } = view;

  return {
    color: textColor,
    maintainAspectRatio: false,
    animation: config.forecast.disable_animation === true ? { duration: 0 } : {},
    layout: {
      padding: {
        // 2px more for compact precipitation labels, which sit 2px lower.
        bottom: config.forecast.compact_precipitation_labels ? 12 : 10,
      },
    },
    scales: {
      x: {
        position: 'top',
        border: {
          width: 0,
        },
        grid: {
          drawTicks: false,
          color: dividerColor,
        },
        ticks: {
          maxRotation: 0,
          color: config.forecast.chart_datetime_color || textColor,
          font: (context) => (context.index === todayIndex(card, config, context.chart.data.labels) ? { weight: 'bold' } : {}),
          padding: precipitationType === 'rainfall' && config.forecast.show_probability && config.forecast.type !== 'hourly' ? 4 : 10,
          callback: function (value, index, values) {
            var datetime = this.getLabelForValue(value);
            var dateObj = new Date(datetime);
            var timezone = card.getTimezone();
            var locale = config.locale || undefined;

            var timeFormatOptions = {
              hour12: config.use_12hour_format,
              hour: 'numeric',
              ...(config.use_12hour_format ? {} : { minute: 'numeric' }),
              timeZone: timezone,
            };

            var time = dateObj.toLocaleTimeString(locale, timeFormatOptions);

            // Get hours in the target timezone
            var tzHours = parseInt(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: timezone }).format(dateObj));
            var tzMinutes = parseInt(new Intl.DateTimeFormat('en-US', { minute: 'numeric', timeZone: timezone }).format(dateObj));

            if (tzHours === 0 && tzMinutes === 0 && config.forecast.type === 'hourly') {
              var monthShort = card.getLocalizedMonthNameShort(dateObj, timezone);
              var date = monthShort + ' ' + getLocalizedDayNumber(dateObj, locale, timezone);
              time = time.replace('a.m.', 'AM').replace('p.m.', 'PM');
              return [date, time];
            }

            if (config.forecast.type !== 'hourly') {
              var weekday = card.getLocalizedDayName(dateObj, timezone);

              // Add date number if show_date_labels is enabled
              if (config.forecast.show_date_labels) {
                var dayNumber = getLocalizedDayNumber(dateObj, locale, timezone);
                return [weekday, dayNumber];  // Return as array for multi-line display
              }

              return weekday;
            }

            time = time.replace('a.m.', 'AM').replace('p.m.', 'PM');
            return time;
          },
        },
        reverse: xReversed,
      },
      TempAxis: {
        position: 'left',
        beginAtZero: false,
        ...temperatureAxisRange(data),
        grid: {
          display: false,
          drawTicks: false,
        },
        ticks: {
          display: false,
        },
      },
      PrecipAxis: {
        position: 'right',
        suggestedMax: precipMax,
        beginAtZero: true,
        grid: {
          display: true,
          drawOnChartArea: true,
          drawTicks: false,
          lineWidth: (context) => context.tick.value === 0 ? 1 : 0,
          color: (context) => context.tick.value === 0 ? 'rgba(128, 128, 128, 0.2)' : 'transparent',
        },
        ticks: {
          display: false,
        },
      },
      ProbAxis: {
        position: 'right',
        display: false,
        min: 0,
        max: 100,
      },
    },
    plugins: {
      legend: {
        display: false,
      },
      datalabels: {
        textAlign: 'left',
        backgroundColor: backgroundColor,
        borderColor: context => context.dataset.backgroundColor,
        borderRadius: 0,
        borderWidth: 1.5,
        padding: precipitationType === 'rainfall' && config.forecast.show_probability && config.forecast.type !== 'hourly' ? 3 : 4,
        color: labelColor || textColor,
        font: {
          size: config.forecast.labels_font_size,
          lineHeight: 0.7,
        },
        display: (context) => Number.isFinite(context.dataset.data[context.dataIndex]),
        formatter: (value, context) => {
          return isolateLtr(temperatureText(config, context.dataset.data[context.dataIndex]) + '°');
        },
      },
      tooltip: {
        rtl: document.dir === 'rtl',
        textDirection: document.dir === 'rtl' ? 'rtl' : 'ltr',
        caretSize: 0,
        caretPadding: 15,
        callbacks: {
          title: function (TooltipItem) {
            var datetime = TooltipItem[0].label;
            var timezone = card.getTimezone();
            var dateObj = new Date(datetime);

            var monthShort = card.getLocalizedMonthNameShort(dateObj, timezone);
            var dayNumber = getLocalizedDayNumber(dateObj, config.locale, timezone);
            var weekdayShort = card.getLocalizedDayName(dateObj, timezone);

            var timeFormatter = new Intl.DateTimeFormat(config.locale || 'en-US', {
              hour: 'numeric',
              minute: 'numeric',
              hour12: config.use_12hour_format,
              timeZone: timezone
            });
            var timeStr = timeFormatter.format(dateObj);

            return weekdayShort + ', ' + monthShort + ' ' + dayNumber + ', ' + timeStr;
          },
          label: (context) => {
            var label = context.dataset.label;
            var value = context.formattedValue;
            var item = card._chartData.forecast[context.dataIndex];
            var probability = item ? item.precipitation_probability : undefined;
            var unit = context.datasetIndex === 2 ? precipUnit : context.datasetIndex === 3 ? '%' : tempUnit;

            if (precipitationType === 'rainfall' && context.datasetIndex === 2) {
              const rainfallRaw = context.dataset.data[context.dataIndex];
              const rainfallDisplay = precipitationNumber(rainfallRaw);
              if (Number.isFinite(rainfallDisplay)) {
                value = precipitationText(config, precipitationType, rainfallDisplay);
              }
            } else {
              // Without the option, keep the number as Chart.js writes it.
              const raw = context.dataset.data[context.dataIndex];
              const isTemperature = context.datasetIndex < 2;
              if (Number.isFinite(raw) && decimalsFor(config, isTemperature ? 'temperature' : 'precipitation_probability') !== null) {
                value = isTemperature ? temperatureText(config, raw) : probabilityText(config, raw);
              }
            }

            if (precipitationType === 'rainfall' && context.datasetIndex === 2 && config.forecast.show_probability && probability !== undefined && probability !== null) {
              return label + ': ' + isolateLtr(value + ' ' + precipUnit + ' / ' + probabilityText(config, probability) + '%');
            } else {
              return label + ': ' + isolateLtr(value + ' ' + unit);
            }
          },
        },
      },
    },
  };
}
