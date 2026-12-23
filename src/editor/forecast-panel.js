// The forecast: its source and type, the chart, precipitation and the rows below it.
import { html } from 'lit';
import { numberField, panel, select, toggle } from './fields.js';

export function forecastPanel(editor) {
  const entities = [['', '-- Use main entity --'], ...editor.entities.map((id) => [id, id])];
  return panel('forecast', 'Forecast chart', html`
    ${select(editor, 'forecast.type', 'Forecast type', [['daily', 'Daily'], ['hourly', 'Hourly']])}
    ${select(editor, 'forecast.daily_entity', 'Daily forecast entity (optional)', entities)}
    ${select(editor, 'forecast.hourly_entity', 'Hourly forecast entity (optional)', entities)}
    ${toggle(editor, 'show_forecast_toggle', 'Show Daily/Hourly toggle button')}
    <div class="input-container">
      <label class="switch-label">
        Auto-rotate interval (0 min 0 s = off)
      </label>
      <input
        type="number"
        aria-label="Auto-rotate minutes"
        min="0"
        max="60"
        step="1"
        .value="${String(editor._value('forecast.auto_rotate'))}"
        @change="${(e) => {
          let val = parseInt(e.target.value, 10);
          if (isNaN(val) || val < 0) val = 0;
          if (val > 60) val = 60;
          e.target.value = String(val);
          editor._setForecastValue('auto_rotate', val);
        }}"
        style="width: 60px; margin-left: 8px;"
      /> min
      <select
        aria-label="Auto-rotate seconds"
        style="margin-left: 8px; padding: 4px; border: 1px solid var(--divider-color); border-radius: 4px; background: var(--card-background-color); color: var(--primary-text-color);"
        .value="${String(editor._value('forecast.auto_rotate_seconds'))}"
        @change="${(e) => editor._setForecastValue('auto_rotate_seconds', parseInt(e.target.value, 10))}"
      >
        ${[0, 5, 10, 15, 30].map((sec) => html`<option value="${sec}" ?selected=${sec === Number(editor._value('forecast.auto_rotate_seconds'))}>${sec}</option>`)}
      </select> s
    </div>
    ${toggle(editor, 'autoscroll', 'Autoscroll')}

    ${select(editor, 'forecast.style', 'Chart style', [['style1', 'Style 1: labels in boxes'], ['style2', 'Style 2: plain labels']], { id: 'chart-style' })}
    <div class="flex-container">
      ${numberField(editor, 'forecast.chart_height', 'Chart height')}
      ${numberField(editor, 'forecast.number_of_forecasts', 'Number of forecasts')}
      ${numberField(editor, 'forecast.labels_font_size', 'Labels Font Size')}
    </div>
    ${toggle(editor, 'forecast.condition_icons', 'Show Condition Icons')}
    ${toggle(editor, 'forecast.round_temp', 'Rounding Temperatures')}
    ${toggle(editor, 'forecast.fill_temperature_range', 'Shade Between High and Low Temperatures')}
    ${toggle(editor, 'forecast.night_shading', 'Shade Night Hours (hourly forecast)')}
    ${toggle(editor, 'forecast.disable_animation', 'Disable Chart Animation')}

    ${select(editor, 'forecast.precipitation_type', 'Precipitation Type (Probability if supported by the weather entity)', [['rainfall', 'Rainfall'], ['probability', 'Probability']])}
    ${precipitationNote(editor)}
    ${probabilitySwitch(editor, 'forecast.show_probability', 'Show precipitation probability')}
    ${probabilitySwitch(editor, 'forecast.show_probability_line', 'Show precipitation probability as a line')}
    ${toggle(editor, 'forecast.show_precipitation_labels', 'Show precipitation values on the chart')}
    ${toggle(editor, 'forecast.compact_precipitation_labels', 'Compact precipitation values (no box or unit, overlapping ones hidden)', {
      hidden: !editor._flag('forecast.show_precipitation_labels'),
    })}
    <div class="flex-container">
      ${numberField(editor, 'forecast.precip_bar_size', 'Precipitation Bar Size %', { min: 0, max: 100 })}
    </div>
  `);
}

// Why a rainfall chart shows percentages, or nothing (#82).
export function precipitationNote(editor) {
  if (editor._hasPrecipitation !== false || editor._value('forecast.precipitation_type') !== 'rainfall') {
    return '';
  }
  return html`<small>This forecast has no precipitation amount${editor._hasProbability ? ', so the card shows the probability' : ''}</small>`;
}

// A probability switch greyed out while the forecast has no probability.
// Still usable when on, so it can be turned off.
function probabilitySwitch(editor, path, label) {
  const missing = editor._hasProbability === false;
  return toggle(editor, path, label, {
    locked: missing,
    disabled: missing && !editor._flag(path),
    hidden: editor._value('forecast.precipitation_type') !== 'rainfall',
    note: missing ? 'This forecast has no precipitation probability' : '',
  });
}
