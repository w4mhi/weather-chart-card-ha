// Size the card reports to Home Assistant, estimated from the config alone:
// Home Assistant asks for it before the card has rendered.
import { DEFAULTS, FORECAST_DEFAULTS, isIconLeft } from './defaults.js';
import { getExtraRows } from './sections/extra-rows.js';
import { getOwnEntities } from './sections/own-entities.js';

// The Sections grid: rows of 56px with 8px between them.
const GRID_ROW_HEIGHT = 56;
const GRID_ROW_GAP = 8;
// The smallest chart, in px, when the card fills a fixed number of rows. Below
// this the precipitation labels cover the low temperatures.
export const MIN_FILL_CHART_HEIGHT = 100;

// An option used as a size: a usable number, or its default.
const positiveNumber = (value, fallback) => (Number(value) > 0 ? Number(value) : fallback);
const count = (...flags) => flags.filter(Boolean).length;

/** Size in a Masonry view, which balances its columns by it, in units of 50px. */
export function cardSize(config) {
  const chart = config.show_forecast === false ? 0 : positiveNumber(config.forecast.chart_height, FORECAST_DEFAULTS.chart_height);
  return Math.ceil((heightWithoutChart(config) + chart) / 50);
}

/**
 * Size in a Sections view. Rows stay automatic until the user picks a number;
 * the minimum leaves room for the visible parts and a small chart.
 */
export function gridOptions(config) {
  const chart = config.show_forecast === false ? 0 : MIN_FILL_CHART_HEIGHT;
  return {
    columns: 12,
    rows: 'auto',
    min_columns: 6,
    min_rows: Math.ceil((heightWithoutChart(config) + chart + GRID_ROW_GAP) / (GRID_ROW_HEIGHT + GRID_ROW_GAP)),
  };
}

/**
 * Whether the card has a fixed height to fill: a row count chosen in a Sections
 * view. With automatic rows the cell can still be taller than the card (next to
 * a taller one), and there `chart_height` has to hold.
 */
export function fillsGridCell(config, layout) {
  const { grid_options, layout_options } = config;
  const rows = grid_options ? grid_options.rows : layout_options && layout_options.grid_rows;
  return layout === 'grid' && typeof rows === 'number';
}

/** Approximate height, in px, of everything but the chart. */
function heightWithoutChart(config) {
  const { forecast } = config;
  let height = config.title ? 76 + 16 + 8 : 32; // header and padding

  if (config.show_main !== false) {
    height += mainHeight(config) + 10;
    if (config.show_attributes !== false) {
      // The attributes are three columns side by side; the longest one counts.
      const lines = Math.max(
        count(config.show_humidity !== false, config.show_pressure !== false, config.show_dew_point, config.show_visibility),
        count(config.show_uv !== false) + (config.show_sun !== false ? 2 : 0),
        count(config.show_wind_direction !== false, config.show_wind_speed !== false, config.show_wind_gust_speed)
      );
      height += lines * 29 + 6;
    }
    // At least two fit side by side, except on a very narrow card.
    const ownRows = Math.ceil(getOwnEntities(config).length / 2);
    if (ownRows) height += ownRows * 28 + 6;
  }

  if (config.show_forecast !== false) {
    if (config.show_main === false && config.show_forecast_toggle) height += 40;
    if (forecast.condition_icons !== false) height += positiveNumber(config.icons_size, DEFAULTS.icons_size) + 2;
    if (forecast.show_wind_forecast !== false) height += forecast.show_wind_direction !== false ? 28 : 22;
    height += getExtraRows(config).length * 22;
  }
  if (config.show_last_changed === true) height += 7;
  return height;
}

function mainHeight(config) {
  const size = (option) => positiveNumber(config[option], DEFAULTS[option]);
  const text = size('current_temp_size') * 1.2
    + (config.show_current_condition !== false ? 26 : 0)
    + (config.show_feels_like ? 21 : 0)
    + (config.show_description ? 21 : 0);
  if (isIconLeft(config)) {
    // One row, as tall as the tallest of the text, the icon and the clock. The
    // clock starts 8px down, or beside the title, 52px above the row.
    const dateLines = config.show_time ? count(config.show_day, config.show_date) : 0;
    const clock = (config.title ? -52 : 8)
      + (config.show_time ? size('time_size') * 1.2 : 0)
      + dateLines * size('day_date_size') * 1.2
      + (config.show_forecast_toggle && config.show_forecast !== false ? 32 : 0);
    return Math.max(text, size('main_icon_size'), clock);
  }
  // The default header reserves room for the icon only when there is no title.
  return Math.max(text, config.title ? 0 : 59 + size('main_icon_size') / 2);
}
