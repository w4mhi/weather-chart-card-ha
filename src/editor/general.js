// Settings above the tabs: entities, title, language, place, forecast type and icons.
import { html } from 'lit';

export function generalSettings(editor) {
  return html`
      <div class="textfield-container">
<label class="switch-label">Entity</label>
<select
  aria-label="Entity"
  style="width: 100%; padding: 8px; margin-bottom: 8px; border: 1px solid var(--divider-color, #ccc); border-radius: 4px; background: var(--card-background-color, #fff); color: var(--primary-text-color, #000); font-size: 14px;"
  .value=${editor._entity}
  @change=${(e) => editor._EntityChanged(e, 'entity')}
>
  <option value="">-- Select entity --</option>
  ${editor.entities.map((entity) => html`<option value=${entity} ?selected=${entity === editor._entity}>${entity}</option>`)}
</select>
      <label class="switch-label">Daily forecast entity (optional)</label>
<select
  aria-label="Daily forecast entity"
  style="width: 100%; padding: 8px; margin-bottom: 8px; border: 1px solid var(--divider-color, #ccc); border-radius: 4px; background: var(--card-background-color, #fff); color: var(--primary-text-color, #000); font-size: 14px;"
  .value=${(editor._config.forecast && editor._config.forecast.daily_entity) || ''}
  @change=${(e) => editor._valueChanged(e, 'forecast.daily_entity')}
>
  <option value="">-- Use main entity --</option>
  ${editor.entities.map((entity) => html`<option value=${entity} ?selected=${entity === ((editor._config.forecast && editor._config.forecast.daily_entity) || '')}>${entity}</option>`)}
</select>
      <label class="switch-label">Hourly forecast entity (optional)</label>
<select
  aria-label="Hourly forecast entity"
  style="width: 100%; padding: 8px; margin-bottom: 8px; border: 1px solid var(--divider-color, #ccc); border-radius: 4px; background: var(--card-background-color, #fff); color: var(--primary-text-color, #000); font-size: 14px;"
  .value=${(editor._config.forecast && editor._config.forecast.hourly_entity) || ''}
  @change=${(e) => editor._valueChanged(e, 'forecast.hourly_entity')}
>
  <option value="">-- Use main entity --</option>
  ${editor.entities.map((entity) => html`<option value=${entity} ?selected=${entity === ((editor._config.forecast && editor._config.forecast.hourly_entity) || '')}>${entity}</option>`)}
</select>
      <label class="switch-label">Title</label>
      <input
        type="text"
        aria-label="Title"
        placeholder="Weather (leave empty to hide the title)"
        style="width: 100%; padding: 8px; margin-bottom: 4px; border: 1px solid var(--divider-color, #ccc); border-radius: 4px; background: var(--card-background-color, #fff); color: var(--primary-text-color, #000); font-size: 14px; box-sizing: border-box;"
        .value="${editor._config.title || ''}"
        @input="${(e) => editor._valueChanged(e, 'title')}"
      />
      <div class="adaptive-note">Leave empty to hide the card title.</div>

      <div>
        <label>Select custom language</label>
        <select
          aria-label="Select custom language"
          style="width: 100%; padding: 8px; margin: 10px 0; font-size: 14px; border: 1px solid var(--divider-color); border-radius: 4px; background: var(--card-background-color); color: var(--primary-text-color);"
          .value=${editor._config.locale || ''}
          @change=${(e) => {
            const evt = { target: { value: e.target.value } };
            editor._valueChanged(evt, 'locale');
          }}
        >
          <option value="">HA Default</option>
          <option value="bg">🇧🇬 Bulgarian</option>
          <option value="ca">🇪🇸 Catalan</option>
          <option value="cs">🇨🇿 Czech</option>
          <option value="da">🇩🇰 Danish</option>
          <option value="nl">🇳🇱 Dutch</option>
          <option value="en">🇬🇧 English</option>
          <option value="fi">🇫🇮 Finnish</option>
          <option value="fr">🇫🇷 French</option>
          <option value="de">🇩🇪 German</option>
          <option value="el">🇬🇷 Greek</option>
          <option value="hu">🇭🇺 Hungarian</option>
          <option value="it">🇮🇹 Italian</option>
          <option value="lt">🇱🇹 Lithuanian</option>
          <option value="nb">🇳🇴 Norwegian</option>
          <option value="pl">🇵🇱 Polish</option>
          <option value="pt">🇵🇹 Portuguese</option>
          <option value="ro">🇷🇴 Romanian</option>
          <option value="ru">🇷🇺 Russian</option>
          <option value="sk">🇸🇰 Slovak</option>
          <option value="es">🇪🇸 Spanish</option>
          <option value="sv">🇸🇪 Swedish</option>
          <option value="uk">🇺🇦 Ukrainian</option>
          <option value="ko">🇰🇷 한국어</option>
        </select>
      </div>

      <ha-textfield
        label="Timezone override"
        .value="${editor._config.timezone || ''}"
        @change="${(e) => editor._valueChanged(e, 'timezone')}"
        helperpersistent
        helper="Optional IANA timezone for forecast labels/clock (for example: Europe/Bucharest). Leave empty to use the default behavior."
      ></ha-textfield>

      <div>
        <label>Sunrise/Sunset city <small style="color:var(--secondary-text-color)">(optional — if not set, uses HA server location)</small></label>
        <div style="display:flex; gap:8px; margin-top:8px; align-items:center;">
          <input
            type="text"
            placeholder="e.g. Bucharest, Romania"
            style="flex:1; padding:8px; font-size:14px; border:1px solid var(--divider-color); border-radius:4px; background:var(--card-background-color); color:var(--primary-text-color);"
            .value="${editor._cityInput || ''}"
            @input="${(e) => { editor._cityInput = e.target.value; editor.requestUpdate(); }}"
            @keydown="${(e) => { if (e.key === 'Enter') editor._validateCity(); }}"
          />
          <button
            style="padding:8px 14px; background:var(--primary-color); color:var(--text-primary-color, #fff); border:none; border-radius:4px; cursor:pointer; font-size:14px; white-space:nowrap;"
            @click="${() => editor._validateCity()}"
          >Validate</button>
          ${editor._config.sun_city ? html`
            <button
              style="padding:8px 10px; background:var(--error-color, #c62828); color:#fff; border:none; border-radius:4px; cursor:pointer; font-size:14px;"
              @click="${() => editor._clearCity()}"
              title="Clear city, use HA server location"
            >✕</button>
          ` : ''}
        </div>
        ${(editor._cityInput || '').trim() && (editor._cityInput || '').trim() !== (editor._config.sun_city || '') && !editor._geoStatus.startsWith('ok:') && editor._geoStatus !== 'loading' ? html`
          <div style="margin-top:6px; padding:6px 10px; background:var(--error-color, #c62828); color:#fff; border-radius:4px; font-size:13px;">
            ⚠ City not validated — click Validate before saving.
          </div>
        ` : ''}
        ${editor._geoStatus === 'loading' ? html`<div style="margin-top:6px; color:var(--secondary-text-color); font-size:13px;">Looking up coordinates...</div>` : ''}
        ${editor._geoStatus.startsWith('ok:') ? html`<div style="margin-top:6px; color:var(--success-color, #388e3c); font-size:13px;">✓ ${editor._geoStatus.slice(3)}<br><small>lat: ${editor._config.sun_latitude}, lon: ${editor._config.sun_longitude}</small></div>` : ''}
        ${editor._pendingTimezone ? html`
          <div style="margin-top:6px; font-size:13px; color:var(--secondary-text-color);">
            The timezone override is ${editor._config.timezone}; this city is in ${editor._pendingTimezone}.
            <button
              style="margin-left:6px; padding:4px 10px; background:var(--primary-color); color:var(--text-primary-color, #fff); border:none; border-radius:4px; cursor:pointer; font-size:13px;"
              @click="${() => editor._applyPendingTimezone()}"
            >Use ${editor._pendingTimezone}</button>
          </div>
        ` : ''}
        ${editor._geoStatus.startsWith('error:') ? html`<div style="margin-top:6px; color:var(--error-color, #c62828); font-size:13px;">✗ ${editor._geoStatus.slice(6)}</div>` : ''}
        ${!editor._geoStatus && editor._config.sun_city ? html`<div style="margin-top:6px; color:var(--success-color, #388e3c); font-size:13px;">✓ ${editor._config.sun_city}<br><small>lat: ${editor._config.sun_latitude}, lon: ${editor._config.sun_longitude}${editor._config.sun_timezone ? `, tz: ${editor._config.sun_timezone}` : ''}</small></div>` : ''}
      </div>
       </div>

      <div class="select-row group-spacing">
        <label for="forecast-type">Forecast type</label>
        <select id="forecast-type" class="native-select" @change="${editor._handleTypeChange}">
          <option value="daily" ?selected=${editor._value('forecast.type') === 'daily'}>Daily</option>
          <option value="hourly" ?selected=${editor._value('forecast.type') === 'hourly'}>Hourly</option>
        </select>
      </div>

      <div class="switch-container">
        <div class="switch-right">
          <ha-switch
            @change="${(e) => editor._valueChanged(e, 'show_forecast_toggle')}"
            .checked="${editor._flag('show_forecast_toggle')}"
          ></ha-switch>
          <label class="switch-label">
            Show Daily/Hourly toggle button
          </label>
        </div>
      </div>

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

      <div class="select-row group-spacing">
        <label for="chart-style">Chart style</label>
        <select id="chart-style" class="native-select" @change="${editor._handleStyleChange}">
          <option value="style1" ?selected=${editor._value('forecast.style') === 'style1'}>Style 1: labels in boxes</option>
          <option value="style2" ?selected=${editor._value('forecast.style') === 'style2'}>Style 2: plain labels</option>
        </select>
      </div>

      <div class="select-row">
        <label for="icon-position">Main icon position</label>
        <select id="icon-position" class="native-select" @change="${editor._handleIconPositionChange}">
          <option value="center" ?selected=${editor._value('icon_position') !== 'left'}>Center</option>
          <option value="left" ?selected=${editor._value('icon_position') === 'left'}>Left, temperature in the center</option>
        </select>
      </div>

      <h5>Icons settings:</h5>
      <div class="icon-container">
        <div class="switch-right">
          <ha-switch
            @change="${(e) => editor._valueChanged(e, 'animated_icons')}"
            .checked="${editor._flag('animated_icons')}"
          ></ha-switch>
          <label class="switch-label">
            Use Animated Icons
          </label>
        </div>
        <div class="select-row" ?hidden=${!editor._flag('animated_icons')}>
          <label for="icon-style">Icon style</label>
          <select id="icon-style" class="native-select" @change="${editor._handleIconStyleChange}">
            <option value="style1" ?selected=${editor._value('icon_style') === 'style1'}>Style 1: filled</option>
            <option value="style2" ?selected=${editor._value('icon_style') === 'style2'}>Style 2: outline</option>
            <option value="style3" ?selected=${editor._value('icon_style') === 'style3'}>Style 3: amCharts</option>
          </select>
        </div>
      </div>
      <div class="flex-container">
        <ha-textfield
          label="Size for daily icons"
          type="number"
          .value="${editor._value('icons_size')}"
          @change="${(e) => editor._valueChanged(e, 'icons_size')}"
        ></ha-textfield>
        <ha-textfield
          label="Main Weather Icon Size"
          type="number"
          .value="${editor._value('main_icon_size')}"
          @change="${(e) => editor._valueChanged(e, 'main_icon_size')}"
        ></ha-textfield>
      </div>
  `;
}
