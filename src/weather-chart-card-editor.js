import { LitElement, html } from 'lit';
import { configValue, withIconPosition } from './defaults.js';
import { alternatePage } from './editor/alternate-page.js';
import { climatePage } from './editor/climate-page.js';
import { forecastPage } from './editor/forecast-page.js';
import { generalSettings } from './editor/general.js';
import { mainPage } from './editor/main-page.js';
import { editorStyles } from './editor/styles.js';
import { unitsPage } from './editor/units-page.js';

class WeatherChartCardEditor extends LitElement {
  static get properties() {
    return {
      _config: { type: Object },
      currentPage: { type: String },
      entities: { type: Array },
      hass: { type: Object },
      _entity: { type: String },
      _cityInput: { type: String },
      _geoStatus: { type: String },
      _pendingTimezone: { type: String },
    };
  }

  constructor() {
    super();
    this.currentPage = 'card';
    this._entity = '';
    this.entities = [];
    this._cityInput = '';
    this._geoStatus = '';
    this._pendingTimezone = '';
    this._formValueChanged = this._formValueChanged.bind(this);
    
    // Initialize with empty config to prevent crashes
    this._config = {
      forecast: {},
      units: {}
    };
  }

  setConfig(config) {
    if (!config) {
      throw new Error("Invalid configuration");
    }
    this._config = config;
    this._entity = config.entity || '';
    this._cityInput = config.sun_city || '';
    this.hasApparentTemperature = (
      this.hass &&
      this.hass.states[config.entity] &&
      this.hass.states[config.entity].attributes &&
      this.hass.states[config.entity].attributes.apparent_temperature !== undefined
    ) || config.feels_like !== undefined;
    this.hasDewpoint = (
      this.hass &&
      this.hass.states[config.entity] &&
      this.hass.states[config.entity].attributes &&
      this.hass.states[config.entity].attributes.dew_point !== undefined
    ) || config.dew_point !== undefined;
    this.hasWindgustspeed = (
      this.hass &&
      this.hass.states[config.entity] &&
      this.hass.states[config.entity].attributes &&
      this.hass.states[config.entity].attributes.wind_gust_speed !== undefined
    ) || config.wind_gust_speed !== undefined;
    this.hasVisibility = (
      this.hass &&
      this.hass.states[config.entity] &&
      this.hass.states[config.entity].attributes &&
      this.hass.states[config.entity].attributes.visibility !== undefined
    ) || config.visibility !== undefined;
    this.hasDescription = (
      this.hass &&
      this.hass.states[config.entity] &&
      this.hass.states[config.entity].attributes &&
      this.hass.states[config.entity].attributes.description !== undefined
    ) || config.description !== undefined || config.description_attribute !== undefined;
    this.fetchEntities();	  
    this.requestUpdate();
  }

  get config() {
    return this._config;
  }

  // Option value as the card will see it: the configured value, or the shared
  // default when the key is absent. Switches must show what the card does.
  _value(path) {
    return configValue(this._config, path);
  }

  _flag(path) {
    return this._value(path) === true;
  }

  updated(changedProperties) {
    if (changedProperties.has('hass')) {
      this.fetchEntities();
    }
    if (changedProperties.has('_config') && this._config && this._config.entity) {
      this._entity = this._config.entity;
    }
    if (changedProperties.has('hass') || changedProperties.has('_config')) {
      this._probeProbability();
    }
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    this._stopProbabilityProbe();
    this._probabilityKey = null;
  }

  /**
   * Whether the forecast the card shows carries `precipitation_probability`,
   * and whether it carries `precipitation` amounts (`_hasPrecipitation`).
   * Many integrations leave it out, at least for one forecast type, and the
   * probability switches then change nothing on the chart. One subscription
   * per entity and type reads the first forecast and closes again.
   * `_hasProbability` stays undefined until the answer arrives (or when the
   * entity cannot be asked), so the switches remain usable meanwhile.
   */
  _probeProbability() {
    if (!this.hass || !this.hass.connection || !this._config || !this._config.entity) {
      return;
    }
    const type = this._value('forecast.type') || 'daily';
    const forecastConfig = this._config.forecast || {};
    const entityId = (type === 'hourly' ? forecastConfig.hourly_entity : forecastConfig.daily_entity)
      || this._config.entity;
    const key = `${entityId}|${type}`;
    if (key === this._probabilityKey) {
      return;
    }
    this._stopProbabilityProbe();
    this._probabilityKey = key;
    this._hasProbability = undefined;
    this._hasPrecipitation = undefined;

    const unsubscribe = this.hass.connection.subscribeMessage((event) => {
      const forecast = (event && event.forecast) || [];
      if (this._probabilityKey !== key || !forecast.length) {
        return;
      }
      const reports = (key) => forecast.some((item) => item[key] !== null
        && item[key] !== undefined
        && Number.isFinite(Number(item[key])));
      this._hasProbability = reports('precipitation_probability');
      this._hasPrecipitation = reports('precipitation');
      this._stopProbabilityProbe();
      this.requestUpdate();
    }, {
      type: 'weather/subscribe_forecast',
      forecast_type: type,
      entity_id: entityId,
    });
    this._probabilityUnsubscribe = Promise.resolve(unsubscribe);
    // An entity without this forecast type rejects: leave the answer unknown.
    this._probabilityUnsubscribe.catch(() => {});
  }

  _stopProbabilityProbe() {
    const pending = this._probabilityUnsubscribe;
    this._probabilityUnsubscribe = null;
    if (pending) {
      pending.then((unsubscribe) => unsubscribe && unsubscribe()).catch(() => {});
    }
  }

  fetchEntities() {
    if (this.hass) {
      this.entities = Object.keys(this.hass.states).filter((e) => e.startsWith('weather.'));
      this.requestUpdate();
    }
  }

  _EntityChanged(event, key) {
    if (!this._config) {
      return;
    }
    const value = event.detail ? event.detail.value : event.target.value;
    const newConfig = { ...this._config };
    newConfig.entity = value;
    this._entity = value;
    this.configChanged(newConfig);
  }

  configChanged(newConfig) {
    const event = new Event("config-changed", {
      bubbles: true,
      composed: true,
    });
    event.detail = { config: newConfig };
    this.dispatchEvent(event);
  }

  // Native `<input>` elements always expose a `checked` property, `false` for a
  // text or number field, so testing `checked !== undefined` reads a boolean out
  // of every text box. Only ask a real toggle for its checked state.
  _readTargetValue(target) {
    const toggleTags = ['ha-switch', 'ha-checkbox', 'ha-radio', 'mwc-switch'];
    const isToggle = toggleTags.includes(target.localName)
      || target.type === 'checkbox'
      || target.type === 'radio';
    return isToggle ? target.checked : target.value;
  }

  _valueChanged(event, key) {
    if (!this._config) {
      return;
    }

    let newConfig = { ...this._config };

    if (key.includes('.')) {
      const parts = key.split('.');
      let currentLevel = newConfig;

      for (let i = 0; i < parts.length - 1; i++) {
        const part = parts[i];

        currentLevel[part] = { ...currentLevel[part] };

        currentLevel = currentLevel[part];
      }

      const finalKey = parts[parts.length - 1];
      currentLevel[finalKey] = this._readTargetValue(event.target);
    } else {
      newConfig[key] = this._readTargetValue(event.target);
    }

    this.configChanged(newConfig);
    this.requestUpdate();
  }

  _handleStyleChange(event) {
    if (!this._config) {
      return;
    }
    const newConfig = JSON.parse(JSON.stringify(this._config));
    newConfig.forecast = { ...newConfig.forecast, style: event.target.value };
    this.configChanged(newConfig);
    this.requestUpdate();
  }

  _handleIconPositionChange(event) {
    if (!this._config) {
      return;
    }
    this.configChanged(withIconPosition(this._config, event.target.value));
    this.requestUpdate();
  }

  _handleTypeChange(event) {
    if (!this._config) {
      return;
    }
    const newConfig = JSON.parse(JSON.stringify(this._config));
    newConfig.forecast = { ...newConfig.forecast, type: event.target.value };
    this.configChanged(newConfig);
    this.requestUpdate();
  }

  _handleIconStyleChange(event) {
    if (!this._config) {
      return;
    }
    const newConfig = JSON.parse(JSON.stringify(this._config));
    newConfig.icon_style = event.target.value;
    this.configChanged(newConfig);
    this.requestUpdate();
  }

  _handleLastChangedSourceChange(event) {
    if (!this._config || !event.target.checked) {
      return;
    }
    const newConfig = { ...this._config, last_changed_source: event.target.value };
    this.configChanged(newConfig);
    this.requestUpdate();
  }

  _setForecastValue(key, value) {
    const newConfig = JSON.parse(JSON.stringify(this._config));
    newConfig.forecast = newConfig.forecast || {};
    newConfig.forecast[key] = value;
    this.configChanged(newConfig);
    this._config = newConfig;
    this.requestUpdate();
  }

  _handlePrecipitationTypeChange(e) {
    const newValue = e.target.value;
    this.config.forecast.precipitation_type = newValue;
  }

  _formValueChanged(event) {
    if (event.target.tagName.toLowerCase() === 'ha-form') {
      const newConfig = event.detail.value;
      this.configChanged(newConfig);
      this.requestUpdate();
    }
  }

  async _validateCity() {
    const city = this._cityInput && this._cityInput.trim();
    if (!city) {
      this._geoStatus = 'error:Please enter a city name.';
      this.requestUpdate();
      return;
    }
    this._geoStatus = 'loading';
    this.requestUpdate();
    try {
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(city)}&format=json&limit=1`;
      const response = await fetch(url, { headers: { 'Accept-Language': 'en' } });
      const data = await response.json();
      if (!data || data.length === 0) {
        this._geoStatus = 'error:City not found. Try a different name.';
        this.requestUpdate();
        return;
      }
      const lat = parseFloat(data[0].lat);
      const lon = parseFloat(data[0].lon);
      const displayName = data[0].display_name;

      // Auto-detect timezone from coordinates
      let sunTimezone = null;
      try {
        const tzUrl = `https://timeapi.io/api/timezone/coordinate?latitude=${lat}&longitude=${lon}`;
        const tzResponse = await fetch(tzUrl);
        const tzData = await tzResponse.json();
        if (tzData && tzData.timeZone) sunTimezone = tzData.timeZone;
      } catch (_) { /* timezone fetch is best-effort */ }

      const newConfig = {
        ...this._config,
        sun_city: city,
        sun_latitude: lat,
        sun_longitude: lon,
      };
      // A failed lookup must not save `sun_timezone: null`, nor keep the
      // previous city's timezone; the card then falls back to `timezone`.
      delete newConfig.sun_timezone;
      this._pendingTimezone = '';
      if (sunTimezone) {
        newConfig.sun_timezone = sunTimezone;
        // Fill an empty timezone override, but never silently replace one the
        // user set: offer it instead.
        if (!this._config.timezone) {
          newConfig.timezone = sunTimezone;
        } else if (this._config.timezone !== sunTimezone) {
          this._pendingTimezone = sunTimezone;
        }
      }
      this._geoStatus = `ok:${displayName}${sunTimezone ? ` (${sunTimezone})` : ''}`;
      this.configChanged(newConfig);
      this._config = newConfig;
      this.requestUpdate();
    } catch (e) {
      this._geoStatus = 'error:Geocoding failed. Check your internet connection.';
      this.requestUpdate();
    }
  }

  _applyPendingTimezone() {
    const newConfig = { ...this._config, timezone: this._pendingTimezone };
    this._pendingTimezone = '';
    this.configChanged(newConfig);
    this._config = newConfig;
    this.requestUpdate();
  }

  _clearCity() {
    const newConfig = { ...this._config };
    delete newConfig.sun_city;
    delete newConfig.sun_latitude;
    delete newConfig.sun_longitude;
    delete newConfig.sun_timezone;
    this._cityInput = '';
    this._geoStatus = '';
    this._pendingTimezone = '';
    this.configChanged(newConfig);
    this._config = newConfig;
    this.requestUpdate();
  }

  showPage(pageName) {
    this.currentPage = pageName;
    this.requestUpdate();
  }

  render() {
    if (this._config && this._config.entity !== this._entity) {
      this._entity = this._config.entity;
    }

    return html`
      ${editorStyles}
      <div>
      ${generalSettings(this)}

      <div class="buttons-container">
        <button class="page-button ${this.currentPage === 'card' ? 'active' : ''}" @click="${() => this.showPage('card')}">Main</button>
        <button class="page-button ${this.currentPage === 'forecast' ? 'active' : ''}" @click="${() => this.showPage('forecast')}">Forecast</button>
        <button class="page-button ${this.currentPage === 'climate' ? 'active' : ''}" @click="${() => this.showPage('climate')}">Climate</button>
        <button class="page-button ${this.currentPage === 'units' ? 'active' : ''}" @click="${() => this.showPage('units')}">Units</button>
        <button class="page-button ${this.currentPage === 'alternate' ? 'active' : ''}" @click="${() => this.showPage('alternate')}">Alternate entities</button>
      </div>

      ${mainPage(this)}
      ${forecastPage(this)}
      ${climatePage(this)}
      ${unitsPage(this)}
      ${alternatePage(this)}
    `;
  }
}
if (!customElements.get('weather-chart-card-ha-editor')) {
  customElements.define('weather-chart-card-ha-editor', WeatherChartCardEditor);
}
