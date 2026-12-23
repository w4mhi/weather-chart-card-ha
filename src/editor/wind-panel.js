// Wind, in the current conditions and in the forecast.
import { html } from 'lit';
import { panel, toggle } from './fields.js';

export function windPanel(editor) {
  return panel('wind', 'Wind', html`
    ${toggle(editor, 'show_wind_direction', 'Show Wind Direction')}
    ${toggle(editor, 'show_wind_speed', 'Show Wind Speed')}
    ${editor.hasWindgustspeed ? toggle(editor, 'show_wind_gust_speed', 'Show Wind Gust Speed') : ''}
    ${toggle(editor, 'forecast.show_wind_forecast', 'Show Wind Forecast')}
    ${toggle(editor, 'forecast.show_wind_direction', 'Show Wind Direction Names in the forecast')}
  `);
}
