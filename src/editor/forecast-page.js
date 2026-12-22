// Forecast tab: rows, shading and precipitation on the chart.
import { html } from 'lit';

export function forecastPage(editor) {
  const forecastConfig = editor._config.forecast || {};
  return html`
        <div class="page-container ${editor.currentPage === 'forecast' ? 'active' : ''}">
          <div class="switch-container">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'forecast.condition_icons')}"
              .checked="${editor._flag('forecast.condition_icons')}"
            ></ha-switch>
            <label class="switch-label">
              Show Condition Icons
            </label>
          </div>
          <div class="switch-container">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'forecast.show_wind_forecast')}"
              .checked="${editor._flag('forecast.show_wind_forecast')}"
            ></ha-switch>
            <label class="switch-label">
              Show Wind Forecast
            </label>
          </div>
          <div class="switch-container">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'forecast.show_wind_direction')}"
              .checked="${editor._flag('forecast.show_wind_direction')}"
            ></ha-switch>
            <label class="switch-label">
              Show Wind Direction Names
            </label>
          </div>
          <div class="switch-container">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'forecast.round_temp')}"
              .checked="${editor._flag('forecast.round_temp')}"
            ></ha-switch>
            <label class="switch-label">
              Rounding Temperatures
            </label>
          </div>
          <div class="switch-container">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'forecast.disable_animation')}"
              .checked="${editor._flag('forecast.disable_animation')}"
            ></ha-switch>
            <label class="switch-label">
              Disable Chart Animation
            </label>
          </div>
          <div class="switch-container">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'forecast.fill_temperature_range')}"
              .checked="${editor._flag('forecast.fill_temperature_range')}"
            ></ha-switch>
            <label class="switch-label">
              Shade Between High and Low Temperatures
            </label>
          </div>
          <div class="switch-container">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'forecast.night_shading')}"
              .checked="${editor._flag('forecast.night_shading')}"
            ></ha-switch>
            <label class="switch-label">
              Shade Night Hours (hourly forecast)
            </label>
          </div>
          <div class="textfield-container">
          <div>
            <label>Precipitation Type (Probability if supported by the weather entity)</label>
            <select
              aria-label="Precipitation Type"
              style="width: 100%; padding: 8px; margin: 10px 0; font-size: 14px; border: 1px solid var(--divider-color); border-radius: 4px; background: var(--card-background-color); color: var(--primary-text-color);"
              .value=${forecastConfig.precipitation_type || 'rainfall'}
              @change=${(e) => {
                const evt = { target: { value: e.target.value } };
                editor._valueChanged(evt, 'forecast.precipitation_type');
              }}
            >
              <option value="rainfall">Rainfall</option>
              <option value="probability">Probability</option>
            </select>
            ${precipitationNote(editor)}
          </div>
         ${probabilitySwitch(editor, 'forecast.show_probability', 'Show precipitation probability')}
         ${probabilitySwitch(editor, 'forecast.show_probability_line', 'Show precipitation probability as a line')}
         <div class="switch-container">
             <ha-switch
               @change="${(e) => editor._valueChanged(e, 'forecast.show_precipitation_labels')}"
               .checked="${editor._flag('forecast.show_precipitation_labels')}"
             ></ha-switch>
             <label class="switch-label">
               Show precipitation values on the chart
             </label>
         </div>
         <div class="switch-container" ?hidden=${!editor._flag('forecast.show_precipitation_labels')}>
             <ha-switch
               @change="${(e) => editor._valueChanged(e, 'forecast.compact_precipitation_labels')}"
               .checked="${editor._flag('forecast.compact_precipitation_labels')}"
             ></ha-switch>
             <label class="switch-label">
               Compact precipitation values (no box or unit, overlapping ones hidden)
             </label>
         </div>
          <div class="textfield-container">
            <div class="flex-container">
              <ha-textfield
                label="Precipitation Bar Size %"
                type="number"
                max="100"
                min="0"
                .value="${editor._value('forecast.precip_bar_size')}"
                @change="${(e) => editor._valueChanged(e, 'forecast.precip_bar_size')}"
              ></ha-textfield>
              <ha-textfield
                label="Labels Font Size"
                type="number"
                .value="${editor._value('forecast.labels_font_size')}"
                @change="${(e) => editor._valueChanged(e, 'forecast.labels_font_size')}"
              ></ha-textfield>
              </div>
            <div class="flex-container">
              <ha-textfield
                label="Chart height"
                type="number"
                .value="${editor._value('forecast.chart_height')}"
                @change="${(e) => editor._valueChanged(e, 'forecast.chart_height')}"
              ></ha-textfield>
              <ha-textfield
                label="Number of forecasts"
                type="number"
                .value="${editor._value('forecast.number_of_forecasts')}"
                @change="${(e) => editor._valueChanged(e, 'forecast.number_of_forecasts')}"
              ></ha-textfield>
              </div>
            </div>
          </div>
        </div>
  `;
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
function probabilitySwitch(editor, key, label) {
  const missing = editor._hasProbability === false;
  return html`
    <div class="switch-container ${missing ? 'locked' : ''}" ?hidden=${editor._value('forecast.precipitation_type') !== 'rainfall'}>
      <ha-switch
        @change="${(e) => editor._valueChanged(e, key)}"
        .checked="${editor._flag(key)}"
        .disabled="${missing && !editor._flag(key)}"
      ></ha-switch>
      <label class="switch-label">
        ${label}${missing ? html`<br><small>This forecast has no precipitation probability</small>` : ''}
      </label>
    </div>
  `;
}
