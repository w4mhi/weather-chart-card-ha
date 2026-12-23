// Stylesheet of the card. Sizes and spacing follow the card's config.
import { html } from 'lit';
import { isIconLeft } from './defaults.js';
import { MIN_FILL_CHART_HEIGHT } from './size.js';

export function cardStyles(config, fillsCell = false) {
  return html`
  <style>
    ha-card {
      ${config.title ? 'padding-bottom: 8px;' : ''}
      position: relative;
      overflow: hidden;
    }
    ha-icon {
      color: var(--paper-item-icon-color);
    }
    img {
      width: ${config.icons_size}px;
      height: ${config.icons_size}px;
    }
    .card {
      padding-top: ${config.title ? '0px' : '16px'};
      padding-right: 16px;
      padding-bottom: ${config.show_last_changed === true ? '2px' : '16px'};
      padding-left: 16px;
    }
    .main {
      display: flex;
      align-items: ${config.title ? 'center' : 'flex-start'};
      justify-content: space-between;
      font-size: ${config.current_temp_size}px;
      margin-bottom: 10px;
      position: ${config.title ? 'relative' : 'static'};
      ${config.title ? '' : `min-height: ${59 + (parseInt(config.main_icon_size, 10) || 150) / 2}px;`}
    }
    .main .weather-icon {
      position: absolute;
      left: 50%;
      top: ${config.title ? '10px' : '75px'};
      transform: translate(-50%, -50%);
      z-index: 1;
    }
    .main .weather-icon ha-icon {
      --mdc-icon-size: ${config.main_icon_size || 150}px;
    }
    .main .weather-icon img {
      width: ${config.main_icon_size || 150}px;
      height: ${config.main_icon_size || 150}px;
    }
    .main .temp-info {
      display: flex;
      flex-direction: column;
      z-index: 2;
    }
    .main .temp-info > div {
      line-height: 1.2;
    }
    .main .current-temp {
      font-size: ${config.current_temp_size}px;
      font-weight: 300;
      direction: ltr;
      unicode-bidi: isolate;
    }
    .main .current-condition {
      font-size: 18px;
      margin-top: 4px;
    }
    .current-time {
      position: absolute;
      top: 24px;
      right: 16px;
      inset-inline-start: initial;
      inset-inline-end: 16px;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      z-index: 1;
      font-size: ${config.time_size}px;
    }
    .date-text {
      font-size: ${config.day_date_size}px;
      color: var(--secondary-text-color);
      direction: var(--direction, inherit);
    }
    ${isIconLeft(config) && config.show_main !== false ? iconLeftStyles(config) : ''}
    .main span {
      font-size: 18px;
      color: var(--secondary-text-color);
    }
    .attributes {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;
  	  font-weight: 300;
    }
    .own-entities {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr));
      column-gap: 16px;
      margin-bottom: 6px;
    }
    .own-entity {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
      height: 28px;
      padding: 0;
      border: none;
      background: none;
      color: inherit;
      font: inherit;
      font-weight: 300;
      text-align: start;
      cursor: pointer;
    }
    .own-entity:focus-visible {
      outline: 2px solid var(--primary-color);
    }
    .own-entity ha-icon,
    .own-entity ha-state-icon {
      flex: none;
      --mdc-icon-size: 18px;
      color: var(--paper-item-icon-color);
    }
    /* A long name wraps, and stops at two lines: names like "Rain this week"
       and "Rain this month" differ only at the end. The value keeps its room. */
    .own-name {
      min-width: 0;
      font-size: 12px;
      line-height: 14px;
      overflow: hidden;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 2;
      line-clamp: 2;
      color: var(--secondary-text-color);
    }
    .own-value {
      flex: none;
      max-width: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .chart-container {
      position: relative;
      height: ${config.forecast.chart_height}px;
      width: 100%;
      direction: ltr;
      margin-top: ${config.show_main === false && config.show_forecast_toggle ? '40px' : '0px'};
    }
    .conditions {
      display: flex;
      justify-content: space-around;
      align-items: center;
      margin: 0px 5px 0px 5px;
  	  cursor: pointer;
    }
    .forecast-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      margin: 1px;
    }
    .extra-row {
      display: flex;
      justify-content: space-around;
      align-items: center;
      margin: 0px 5px;
      font-weight: 300;
      cursor: pointer;
    }
    .extra-detail {
      display: flex;
      flex: 1 1 0;
      justify-content: center;
      align-items: center;
      margin: 1px;
      min-width: 0;
    }
    .extra-detail ha-icon {
      --mdc-icon-size: 15px;
      margin-inline-end: 1px;
    }
    .extra-value {
      font-size: 11px;
    }
    .extra-unit {
      font-size: 9px;
      margin-inline-start: 1px;
    }
    .wind-details {
      display: flex;
      justify-content: space-around;
      align-items: center;
      font-weight: 300;
    }
    .wind-detail {
      display: flex;
      flex-direction: column;
      align-items: center;
      margin: 1px;
    }
    .wind-main {
      display: flex;
      align-items: center;
    }
    .wind-details.with-direction {
      margin-top: ${config.forecast.condition_icons === false ? '0px' : '-4px'};
    }
    .wind-dir-label {
      font-size: 9px;
      line-height: 10px;
      opacity: 0.7;
      white-space: nowrap;
    }
    .wind-detail ha-icon {
      --mdc-icon-size: 15px;
      margin-right: 1px;
      margin-inline-start: initial;
      margin-inline-end: 1px;
    }
    .wind-icon {
      margin-right: 1px;
      margin-inline-start: initial;
      margin-inline-end: 1px;
      position: relative;
	        bottom: 1px;
    }
    .wind-speed {
      font-size: 11px;
      margin-right: 1px;
      margin-inline-start: initial;
      margin-inline-end: 1px;
    }
    .wind-unit {
      font-size: 9px;
      margin-left: 1px;
      margin-inline-start: 1px;
      margin-inline-end: initial;
    }
    .main .feels-like {
      font-size: 13px;
      margin-top: 5px;
      font-weight: 400;
    }
    .main .description {
	        font-style: italic;
      font-size: 13px;
      margin-top: 5px;
      font-weight: 400;
      /* Summary attributes can be whole sentences: wrap, and stop at three lines. */
      overflow-wrap: anywhere;
      display: -webkit-box;
      -webkit-box-orient: vertical;
      -webkit-line-clamp: 3;
      line-clamp: 3;
      overflow: hidden;
    }
    .updated {
      font-size: 13px;
      align-items: right;
      font-weight: 300;
      margin-bottom: 1px;
    }
    .forecast-toggle {
      cursor: pointer;
      background: var(--primary-color);
      color: var(--text-primary-color);
      border: none;
      border-radius: 4px;
      padding: 6px 10px;
      font-size: 12px;
      font-weight: 700;
      opacity: 0.9;
      transition: opacity 0.2s;
      margin-top: 4px;
    }
    .forecast-toggle:hover {
      opacity: 1;
    }
    .attributes .water-percent,
    .attributes .pressure,
    .attributes .dew-point,
    .attributes .visibility,
    .attributes .uv-index,
    .attributes .wind-speed-attribute,
    .attributes .wind-gust-speed {
      direction: ltr;
      unicode-bidi: isolate;
    }
    .forecast-toggle {
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .forecast-toggle .auto-rotate-icon {
      --mdc-icon-size: 14px;
      color: inherit;
    }
    .actionable {
      cursor: pointer;
      -webkit-user-select: none;
      user-select: none;
      -webkit-touch-callout: none;
    }
    .actionable:focus-visible {
      outline: 2px solid var(--primary-color);
      outline-offset: 2px;
    }
    ${fillsCell ? fillCellStyles() : ''}
  </style>
  `;
}

function fillCellStyles() {
  return `
    /* A fixed number of rows in a Sections view: the chart takes the height
       the other parts leave. Its flex basis is 0, so the canvas inside
       cannot push the container and start a resize loop. */
    :host {
      display: block;
      height: 100%;
    }
    ha-card {
      display: flex;
      flex-direction: column;
      box-sizing: border-box;
      height: 100%;
    }
    .card {
      display: flex;
      flex-direction: column;
      flex: 1 1 auto;
      min-height: 0;
      box-sizing: border-box;
    }
    .card > * {
      flex-shrink: 0;
    }
    .card > .chart-container {
      flex: 1 1 0;
      height: auto;
      min-height: ${MIN_FILL_CHART_HEIGHT}px;
    }
  `;
}

/**
 * The icon on the left, the temperature and condition in the centre, the clock
 * on the right: three columns, so that nothing overlaps on a narrow card.
 */
function iconLeftStyles(config) {
  const size = Number(config.main_icon_size) || 100;
  // The bundled icons have empty space around the drawing; pull it into the
  // card's padding. Custom and MDI icons may not have any.
  const bundled = config.animated_icons === true && !config.icons;
  const shift = bundled ? Math.min(16, Math.round(size * 0.12)) : 0;
  return `
    .main.icon-left {
      display: grid;
      /* Equal sides centre the text. On a narrow card the icon gives way first. */
      grid-template-columns: minmax(min(${size - shift}px, 24%), 1fr) minmax(min-content, auto) minmax(min-content, 1fr);
      column-gap: 8px;
      align-items: center;
      position: static;
      min-height: 0;
    }
    .main.icon-left .weather-icon {
      grid-column: 1;
      grid-row: 1;
      position: static;
      transform: none;
      line-height: 0;
      margin-inline-start: -${shift}px;
    }
    .main.icon-left .weather-icon img {
      max-width: 100%;
      height: auto;
    }
    .main.icon-left .temp-info {
      grid-column: 2;
      grid-row: 1;
      text-align: center;
    }
    .main.icon-left .current-temp {
      white-space: nowrap;
    }
    .main.icon-left .current-time {
      grid-column: 3;
      grid-row: 1;
      position: static;
      align-self: start;
      line-height: 1.2;
      text-align: end;
      /* Where the default layout has it: 24px from the top of the card. The
         title above the row is 76px tall. */
      margin-top: ${config.title ? '-52px' : '8px'};
    }
  `;
}
