// Main tab: what the current conditions show, and the clock.
import { html } from 'lit';

export function mainPage(editor) {
  return html`
        <div class="page-container ${editor.currentPage === 'card' ? 'active' : ''}">
          <div class="switch-container ${editor._config.show_forecast === false ? 'locked' : ''}">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'show_main')}"
              .checked="${editor._flag('show_main')}"
              .disabled="${editor._config.show_forecast === false}"
            ></ha-switch>
            <label class="switch-label">
              Show Main
            </label>
          </div>
          <div class="switch-container ${editor._config.show_main === false ? 'locked' : ''}">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'show_forecast')}"
              .checked="${editor._flag('show_forecast')}"
              .disabled="${editor._config.show_main === false}"
            ></ha-switch>
            <label class="switch-label">
              Show Forecast
            </label>
          </div>
      <div class="switch-container">
        ${editor.hasApparentTemperature ? html`
          <ha-switch
            @change="${(e) => editor._valueChanged(e, 'show_feels_like')}"
            .checked="${editor._flag('show_feels_like')}"
          ></ha-switch>
          <label class="switch-label">
            Show Feels Like Temperature
          </label>
        ` : ''}
      </div>
      <div class="switch-container">
        ${editor.hasDescription ? html`
          <ha-switch
            @change="${(e) => editor._valueChanged(e, 'show_description')}"
            .checked="${editor._flag('show_description')}"
          ></ha-switch>
          <label class="switch-label">
            Show Weather Description
          </label>
        ` : ''}
      </div>
          <div class="switch-container">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'show_temperature')}"
              .checked="${editor._flag('show_temperature')}"
            ></ha-switch>
            <label class="switch-label">
              Show Current Temperature
            </label>
          </div>
          <div class="switch-container">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'show_current_condition')}"
              .checked="${editor._flag('show_current_condition')}"
            ></ha-switch>
            <label class="switch-label">
              Show Current Weather Condition
            </label>
          </div>
          <div class="switch-container">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'show_attributes')}"
              .checked="${editor._flag('show_attributes')}"
            ></ha-switch>
            <label class="switch-label">
              Show Attributes
            </label>
          </div>
          <div class="switch-container">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'show_humidity')}"
              .checked="${editor._flag('show_humidity')}"
            ></ha-switch>
            <label class="switch-label">
              Show Humidity
            </label>
          </div>
          <div class="switch-container">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'show_pressure')}"
              .checked="${editor._flag('show_pressure')}"
            ></ha-switch>
            <label class="switch-label">
              Show Pressure
            </label>
          </div>
          <div class="switch-container">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'show_uv')}"
              .checked="${editor._flag('show_uv')}"
            ></ha-switch>
            <label class="switch-label">
              Show UV
            </label>
          </div>
          <div class="switch-container">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'show_sun')}"
              .checked="${editor._flag('show_sun')}"
            ></ha-switch>
            <label class="switch-label">
              Show Sun Dawn/Dusk
            </label>
          </div>
          <div class="switch-container">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'show_wind_direction')}"
              .checked="${editor._flag('show_wind_direction')}"
            ></ha-switch>
            <label class="switch-label">
              Show Wind Direction
            </label>
          </div>
          <div class="switch-container">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'show_wind_speed')}"
              .checked="${editor._flag('show_wind_speed')}"
            ></ha-switch>
            <label class="switch-label">
              Show Wind Speed
            </label>
          </div>
      <div class="switch-container">
        ${editor.hasDewpoint ? html`
          <ha-switch
            @change="${(e) => editor._valueChanged(e, 'show_dew_point')}"
            .checked="${editor._flag('show_dew_point')}"
          ></ha-switch>
          <label class="switch-label">
            Show Dew Point
          </label>
        ` : ''}
      </div>
      <div class="switch-container">
        ${editor.hasWindgustspeed ? html`
          <ha-switch
            @change="${(e) => editor._valueChanged(e, 'show_wind_gust_speed')}"
            .checked="${editor._flag('show_wind_gust_speed')}"
          ></ha-switch>
          <label class="switch-label">
            Show Wind Gust Speed
          </label>
        ` : ''}
      </div>
      <div class="switch-container">
        ${editor.hasVisibility ? html`
          <ha-switch
            @change="${(e) => editor._valueChanged(e, 'show_visibility')}"
            .checked="${editor._flag('show_visibility')}"
          ></ha-switch>
          <label class="switch-label">
            Show Visibility
          </label>
        ` : ''}
      </div>
          <div class="switch-container">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'show_last_changed')}"
              .checked="${editor._flag('show_last_changed')}"
            ></ha-switch>
            <label class="switch-label">
              Show when last data changed
            </label>
          </div>
          <div class="select-row radio-group" ?hidden=${!editor._flag('show_last_changed')}>
            <span>The data changed on last:</span>
            ${[['updated', 'update'], ['changed', 'change'], ['reported', 'report']].map(([value, label]) => html`
              <input
                type="radio"
                id="last-changed-source-${value}"
                name="last-changed-source"
                value="${value}"
                .checked="${editor._value('last_changed_source') === value}"
                @change="${editor._handleLastChangedSourceChange}"
              >
              <label for="last-changed-source-${value}">${label}</label>
            `)}
            <span>by HA</span>
          </div>
          <div class="switch-container">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'use_12hour_format')}"
              .checked="${editor._flag('use_12hour_format')}"
            ></ha-switch>
            <label class="switch-label">
              Use 12-Hour Format
            </label>
          </div>
          <div class="switch-container">
            <ha-switch
              @change="${(e) => editor._valueChanged(e, 'autoscroll')}"
              .checked="${editor._flag('autoscroll')}"
            ></ha-switch>
            <label class="switch-label">
              Autoscroll
            </label>
          </div>
          <div class="time-container">
            <div class="switch-right">
              <ha-switch
                @change="${(e) => editor._valueChanged(e, 'show_time')}"
                .checked="${editor._flag('show_time')}"
              ></ha-switch>
              <label class="switch-label">
                Show Current Time
              </label>
            </div>
            <div class="switch-right checkbox-container" style="${editor._flag('show_time') ? 'display: flex;' : 'display: none;'}">
              <input type="checkbox" class="native-checkbox"
                @change="${(e) => editor._valueChanged(e, 'show_time_seconds')}"
                .checked="${editor._flag('show_time_seconds')}"
              />
              <label class="check-label">
                Show Seconds
              </label>
            </div>
            <div class="switch-right checkbox-container" style="${editor._flag('show_time') ? 'display: flex;' : 'display: none;'}">
              <input type="checkbox" class="native-checkbox"
                @change="${(e) => editor._valueChanged(e, 'show_hour_leading_zero')}"
                .checked="${editor._flag('show_hour_leading_zero')}"
              />
              <label class="check-label">
                Leading zero for hour
              </label>
            </div>
            <div class="switch-right checkbox-container" style="${editor._flag('show_time') ? 'display: flex;' : 'display: none;'}">
              <input type="checkbox" class="native-checkbox"
                @change="${(e) => editor._valueChanged(e, 'show_day')}"
                .checked="${editor._flag('show_day')}"
              />
              <label class="check-label">
                Show Day
              </label>
            </div>
            <div class="switch-right checkbox-container" style="${editor._flag('show_time') ? 'display: flex;' : 'display: none;'}">
              <input type="checkbox" class="native-checkbox"
                @change="${(e) => editor._valueChanged(e, 'show_date')}"
                .checked="${editor._flag('show_date')}"
              />
              <label class="check-label">
                Show Date
              </label>
            </div>
          </div>
            <div class="flex-container" style="${editor._flag('show_time') ? 'display: flex;' : 'display: none;'}">
              <ha-textfield
                label="Time Font Size"
                type="number"
                .value="${editor._value('time_size')}"
                @change="${(e) => editor._valueChanged(e, 'time_size')}"
              ></ha-textfield>
              <ha-textfield
                label="Date Font Size"
                type="number"
                .value="${editor._value('day_date_size')}"
                @change="${(e) => editor._valueChanged(e, 'day_date_size')}"
              ></ha-textfield>
              <ha-textfield
                label="Temp Font Size"
                type="number"
                .value="${editor._value('current_temp_size')}"
                @change="${(e) => editor._valueChanged(e, 'current_temp_size')}"
              ></ha-textfield>
              </div>
      </div>
  `;
}
