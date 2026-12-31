// Language, timezone and the place used for the sun times.
import { html } from 'lit';
import { panel, select } from './fields.js';

const LANGUAGES = [
  ['', 'HA Default'],
  ['bg', '🇧🇬 Bulgarian'],
  ['ca', '🇪🇸 Catalan'],
  ['cs', '🇨🇿 Czech'],
  ['da', '🇩🇰 Danish'],
  ['nl', '🇳🇱 Dutch'],
  ['en', '🇬🇧 English'],
  ['fi', '🇫🇮 Finnish'],
  ['fr', '🇫🇷 French'],
  ['de', '🇩🇪 German'],
  ['el', '🇬🇷 Greek'],
  ['hu', '🇭🇺 Hungarian'],
  ['it', '🇮🇹 Italian'],
  ['lt', '🇱🇹 Lithuanian'],
  ['nb', '🇳🇴 Norwegian'],
  ['pl', '🇵🇱 Polish'],
  ['pt', '🇵🇹 Portuguese'],
  ['ro', '🇷🇴 Romanian'],
  ['ru', '🇷🇺 Russian'],
  ['sk', '🇸🇰 Slovak'],
  ['es', '🇪🇸 Spanish'],
  ['sv', '🇸🇪 Swedish'],
  ['uk', '🇺🇦 Ukrainian'],
  ['ko', '🇰🇷 한국어'],
];

export function locationPanel(editor) {
  return panel('location', 'Language, time zone and location', html`
      ${select(editor, 'locale', 'Language', LANGUAGES)}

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
  `);
}
