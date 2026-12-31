import locale from './locale.js';
import { decimalsFor } from './decimals.js';
import { DEFAULTS, FORECAST_DEFAULTS, UNITS_DEFAULTS, defaultMainIconSize, isIconLeft } from './defaults.js';
import {
  getTemperatureRangeC,
  hasLightBackground,
  temperatureColor,
  temperatureGradient,
} from './colors.js';
import {
  isDaytime,
  isSlotDaytime,
  nextSunTimes
} from './sun.js';
import {
  dateKey,
  fullDayName,
  isValidTimezone,
  languageAndScript,
  shortDayName,
  shortMonthName
} from './dates.js';
import {
  getPrecipitationAxisMax,
  normalizePrecipitationUnit,
  PRESSURE_UNITS,
  TEMPERATURE_UNITS
} from './units.js';
import { WIND_SPEED_UNITS } from './wind.js';
import {
  autoRotateMs,
  forecastEntityId,
  ForecastSubscriptions,
  supportsForecast,
  visibleSlots
} from './forecast.js';
import {
  chartSeries,
  shownPrecipitationType,
  temperatureAxisRange
} from './chart/data.js';
import { chartDatasets } from './chart/datasets.js';
import { chartOptions } from './chart/options.js';
import { highlightToday, nightShading } from './chart/overlays.js';
import { renderAttributes } from './sections/attributes.js';
import { renderClock, updateClock } from './sections/clock.js';
import { renderExtraRows } from './sections/extra-rows.js';
import { renderMain } from './sections/header.js';
import { renderOwnEntities } from './sections/own-entities.js';
import { renderForecastConditionIcons } from './sections/icons.js';
import { renderLastUpdated } from './sections/last-changed.js';
import { renderWind } from './sections/wind.js';
import { hassSnapshot, sameSnapshot } from './hass-changes.js';
import { cardSize, fillsGridCell, gridOptions } from './size.js';
import { cardStyles } from './styles.js';
import { GestureDetector, hasAction } from './actions.js';
import {LitElement, html, nothing} from 'lit';
import './weather-chart-card-editor.js';
import {Chart, registerables} from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';
Chart.register(...registerables, ChartDataLabels);

// Units the card can convert from, by the weather entity's unit attribute.
const CONVERTIBLE_UNITS = {
  temperature_unit: TEMPERATURE_UNITS,
  pressure_unit: PRESSURE_UNITS,
  wind_speed_unit: WIND_SPEED_UNITS,
};

// Injected by the rollup build from package.json; 'dev' when run unbundled (tests).
const CARD_VERSION = typeof __CARD_VERSION__ !== 'undefined' ? __CARD_VERSION__ : 'dev';
// Not shown on the card, so bug reports can still name the loaded version.
if (CARD_VERSION !== 'dev') {
  console.info(`weather-chart-card-ha ${CARD_VERSION}`);
}

// How long updates that change nothing for the card may be skipped, in ms. Texts
// like "5 minutes ago" and the day/night icon change with time alone.
const MAX_SKIP_MS = 60 * 1000;

class WeatherChartCard extends LitElement {

static getConfigElement() {
  return document.createElement("weather-chart-card-ha-editor");
}

static getStubConfig(hass, unusedEntities, allEntities) {
  let entity = unusedEntities.find((eid) => eid.split(".")[0] === "weather");
  if (!entity) {
    entity = allEntities.find((eid) => eid.split(".")[0] === "weather");
  }
  return {
    entity,
    ...DEFAULTS,
    forecast: { ...FORECAST_DEFAULTS },
    units: { ...UNITS_DEFAULTS },
  };
}

  static get properties() {
    return {
      // Stored on every update; `set hass` asks for a render when one is due.
      _hass: { hasChanged: () => false },
      config: {},
      language: {},
      sun: {type: Object},
      weather: {type: Object},
      temperature: {type: Object},
      humidity: {type: Object},
      pressure: {type: Object},
      windSpeed: {type: Object},
      windDirection: {type: Number},
      forecastChart: {type: Object},
      forecastItems: {type: Number},
      forecasts: { type: Array },
      // Set by Home Assistant: 'grid' in a Sections view.
      layout: {}
    };
  }

setConfig(config) {
  const cardConfig = {
    ...DEFAULTS,
    ...config,
    forecast: {
      ...FORECAST_DEFAULTS,
      ...config.forecast,
    },
    units: {
      ...UNITS_DEFAULTS,
      ...config.units,
    }
  };

  cardConfig.main_icon_size = config.main_icon_size || defaultMainIconSize(cardConfig);
  cardConfig.units.speed = config.speed ? config.speed : cardConfig.units.speed;

  // An empty title disables the card header. The default 'Weather' is applied
  // above only when no title key is present in the user config. A config saved
  // by an older editor build can carry a non-string title (it wrote the input's
  // `checked` property instead of its value); treat that as no header.
  if (typeof cardConfig.title === 'number') {
    cardConfig.title = String(cardConfig.title);
  } else if (typeof cardConfig.title !== 'string') {
    cardConfig.title = '';
  }
  if (!cardConfig.title.trim()) {
    cardConfig.title = '';
  }

  // `show_main` and `show_forecast` each hide one half of the card, so turning
  // both off would leave nothing behind. The editor disables one switch once the
  // other is off; a hand-written YAML config can still ask for it, so fall back
  // to the forecast rather than rendering an empty card.
  if (cardConfig.show_main === false && cardConfig.show_forecast === false) {
    console.warn('weather-chart-card-ha: show_main and show_forecast cannot both be false; keeping the forecast visible.');
    cardConfig.show_forecast = true;
  }

  this.config = cardConfig;
  this._hassSnapshot = null;
  if (!config.entity) {
    throw new Error('Please, define entity in the card config');
  }
  if (this.isConnected) {
    this.startAutoRotate();
  }
}

set hass(hass) {
  this._hass = hass;
  const snapshot = hassSnapshot(hass, this.config);
  const now = Date.now();
  if (this._hassSnapshot && now - this._hassSnapshotTime < MAX_SKIP_MS && sameSnapshot(snapshot, this._hassSnapshot)) {
    return;
  }
  this._hassSnapshot = snapshot;
  this._hassSnapshotTime = now;
  this.requestUpdate();

  this.language = this.config.locale || hass.selectedLanguage || hass.language;
  this.sun = 'sun.sun' in hass.states ? hass.states['sun.sun'] : null;
  // The weather entity must be assigned before the units are derived from it,
  // or the first update has no unit for wind, visibility and temperature.
  this.weather = this.config.entity in hass.states
    ? hass.states[this.config.entity]
    : null;
  this.unitSpeed = this.config.units.speed ? this.config.units.speed : this.weather && this.weather.attributes.wind_speed_unit;
  this.unitPressure = this.config.units.pressure ? this.config.units.pressure : this.weather && this.weather.attributes.pressure_unit;
  this.unitVisibility = this.config.units.visibility ? this.config.units.visibility : this.weather && this.weather.attributes.visibility_unit;
  this.unitTemperature = this.config.units.temperature ? this.config.units.temperature : this.weather && this.weather.attributes.temperature_unit;

  if (this.weather) {
    const attributes = this.weather.attributes;
    this.temperature = this.readSensorState(hass, this.config.temp, attributes.temperature);
    this.humidity = this.readSensorState(hass, this.config.humid, attributes.humidity);
    this.pressure = this.readSensorState(hass, this.config.press, attributes.pressure);
    this.uv_index = this.readSensorState(hass, this.config.uv, attributes.uv_index);
    this.windSpeed = this.readSensorState(hass, this.config.windspeed, attributes.wind_speed);
    this.dew_point = this.readSensorState(hass, this.config.dew_point, attributes.dew_point);
    this.wind_gust_speed = this.readSensorState(hass, this.config.wind_gust_speed, attributes.wind_gust_speed);
    if (this.hasSensorState(hass, this.config.visibility)) {
      this.visibility = hass.states[this.config.visibility].state;
      this.visibilitySourceUnit = hass.states[this.config.visibility].attributes.unit_of_measurement || attributes.visibility_unit;
    } else {
      this.visibility = attributes.visibility;
      this.visibilitySourceUnit = attributes.visibility_unit;
    }

    if (this.hasSensorState(hass, this.config.winddir)) {
      this.windDirection = parseFloat(hass.states[this.config.winddir].state);
    } else {
      this.windDirection = attributes.wind_bearing;
    }

    this.feels_like = this.readSensorState(hass, this.config.feels_like, attributes.apparent_temperature);
    this.description = this.readDescription(hass, attributes.description);
  }

  // A theme switch changes the CSS variables the chart reads its colors from.
  // Redraw once the new theme has been applied to the page.
  const themes = hass.themes || {};
  const themeKey = `${themes.theme}|${themes.darkMode}`;
  if (this._themeKey !== undefined && themeKey !== this._themeKey && this.forecastChart) {
    requestAnimationFrame(() => this.drawChart());
  }
  this._themeKey = themeKey;

  if (this.weather) {
    this.syncForecastSubscriptions();
    // setConfig and connectedCallback can run before hass arrives, when the
    // forecast entities' features are still unknown.
    if (this.isConnected && this._canAutoRotate && !this.autoRotateTimeout) {
      this.startAutoRotate();
    }
  }
}

/**
 * True when an alternative sensor is configured, exists and reports a usable
 * state. A renamed, removed or unavailable sensor falls back to the weather
 * entity instead of breaking the card.
 */
hasSensorState(hass, entityId) {
  const stateObj = entityId ? hass.states[entityId] : null;
  return Boolean(stateObj)
    && stateObj.state !== undefined
    && stateObj.state !== 'unavailable'
    && stateObj.state !== 'unknown';
}

readSensorState(hass, entityId, fallback) {
  return this.hasSensorState(hass, entityId) ? hass.states[entityId].state : fallback;
}

/**
 * Unit a current value is read in: the custom sensor's own unit when that
 * sensor supplies the value, otherwise the weather entity's. A sensor without a
 * unit, or with one the card cannot convert, is taken to use the weather
 * entity's unit.
 * @param {string} configKey the sensor's config option, e.g. 'windspeed'
 * @param {string} unitAttribute the weather entity's unit attribute
 */
sourceUnit(configKey, unitAttribute) {
  const entityId = this.config[configKey];
  if (this.hasSensorState(this._hass, entityId)) {
    const unit = this._hass.states[entityId].attributes.unit_of_measurement;
    if (CONVERTIBLE_UNITS[unitAttribute].includes(unit)) {
      return unit;
    }
  }
  return this.weather.attributes[unitAttribute];
}

/**
 * Text for the description line. With `description_attribute` it reads that
 * attribute from the `description` entity, or from the weather entity when no
 * description entity is set (summary sensors often keep the text in an
 * attribute while their state is a timestamp). Without it, the description
 * entity's state is used. Either way, a missing entity or empty value falls
 * back to the weather entity's own description.
 */
readDescription(hass, fallback) {
  const attribute = this.config.description_attribute;
  if (!attribute) {
    return this.readSensorState(hass, this.config.description, fallback);
  }
  const entityId = this.config.description || this.config.entity;
  const stateObj = entityId ? hass.states[entityId] : null;
  const value = stateObj && stateObj.attributes ? stateObj.attributes[attribute] : undefined;
  if (value === undefined || value === null || String(value).trim() === '') {
    return fallback;
  }
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

currentForecastType() {
  return (this.config && this.config.forecast && this.config.forecast.type) || 'daily';
}

/**
 * Forecast types that need a live subscription: the one on screen, plus the
 * other one while auto-rotate is on. Keeping both open during rotation makes
 * each switch instant and avoids a websocket re-subscribe every few seconds.
 */
neededForecastTypes() {
  const current = this.currentForecastType();
  if (!this._canAutoRotate) {
    return [current];
  }
  return [current, current === 'daily' ? 'hourly' : 'daily'];
}

/** Open the subscriptions neededForecastTypes() asks for and close the rest. */
syncForecastSubscriptions() {
  if (!this._hass || !this._hass.connection) {
    return;
  }
  this._subscriptions.sync(
    this._hass.connection,
    this.neededForecastTypes(),
    (type) => this.getForecastEntityId(type),
    (type) => this.forecastEntitySupports(type)
  );
}

/** A new forecast arrived: show it when its type is the one on screen. */
onForecast(type, forecast) {
  if (type !== this.currentForecastType()) {
    return;
  }
  this.forecasts = forecast;
  this.requestUpdate();
  // Update the existing chart in place when possible; a full destroy+rebuild
  // (drawChart) is only needed when there is no chart yet.
  if (this.forecastChart) {
    this.updateChart();
  } else {
    this.drawChart();
  }
}

handleForecastTypeToggle() {
  // Toggle between daily and hourly
  const currentType = this.config.forecast.type || 'daily';
  const newType = currentType === 'daily' ? 'hourly' : 'daily';

  // Check if the new type is supported by its resolved forecast entity
  if (!this.forecastEntitySupports(newType)) {
    console.warn(`Weather entity "${this.getForecastEntityId(newType)}" does not support ${newType} forecasts.`);
    return;
  }

  // Update config
  this.config = {
    ...this.config,
    forecast: {
      ...this.config.forecast,
      type: newType
    }
  };

  // Show the other type's forecast at once when its subscription is already
  // open (auto-rotate keeps both); otherwise subscribe and wait for it.
  const cached = this._subscriptions.latest(newType);
  if (cached) {
    this.forecasts = cached;
  }
  this.syncForecastSubscriptions();

  // Request update to re-render
  this.requestUpdate();

  // Restart animated icon SVG animations after re-render
  this.updateComplete.then(() => {
    const icons = this.shadowRoot.querySelectorAll('img');
    icons.forEach((img) => {
      const src = img.src;
      img.src = '';
      img.src = src;
    });
  });
}

  getForecastEntityId(type) {
    return forecastEntityId(this.config, type);
  }

  getForecastEntityState(type) {
    const id = this.getForecastEntityId(type);
    return this._hass && this._hass.states ? (this._hass.states[id] || null) : null;
  }

  getForecastEntityAttributes(type) {
    const state = this.getForecastEntityState(type);
    if (state && state.attributes) {
      return state.attributes;
    }
    return (this.weather && this.weather.attributes) || {};
  }

  forecastEntitySupports(type) {
    return supportsForecast(this.getForecastEntityState(type), type);
  }

  /** Auto-rotate interval in milliseconds; 0 means off. */
  getAutoRotateMs() {
    return autoRotateMs(this.config && this.config.forecast);
  }

  get _canAutoRotate() {
    return this.getAutoRotateMs() > 0
      && this.forecastEntitySupports('daily')
      && this.forecastEntitySupports('hourly');
  }

  constructor() {
    super();
    this.resizeObserver = null;
    this.resizeInitialized = false;
    this._subscriptions = new ForecastSubscriptions((type, forecast) => this.onForecast(type, forecast));
    this._gestures = new GestureDetector(
      (action) => this.handleCardAction(action),
      () => ({
        hold: hasAction(this.config.hold_action),
        doubleTap: hasAction(this.config.double_tap_action),
      })
    );
  }

  connectedCallback() {
    super.connectedCallback();
    if (!this.resizeInitialized) {
      this.delayedAttachResizeObserver();
    }
    // firstUpdated starts autoscroll on the first connect; later reconnects
    // (view changes) restart the timer that disconnectedCallback cancelled.
    if (this.hasUpdated && this.config && this.config.autoscroll) {
      this.autoscroll();
    }
    this.startAutoRotate();
  }

  /**
   * Start (or restart) auto-rotate. Switches land on multiples of the interval
   * since the epoch, so cards with the same interval switch together. After a
   * manual click the boundaries are counted from the click instead, so the
   * full interval runs from now. Each switch targets the next boundary rather
   * than a fixed delay, so a late (throttled) timeout does not shift the rest.
   */
  startAutoRotate({ fromNow = false } = {}) {
    this.stopAutoRotate();
    if (this.config && this.config.show_forecast === false) return;
    if (!this._canAutoRotate) return;
    const interval = this.getAutoRotateMs();
    const anchor = fromNow ? Date.now() : 0;
    const nextBoundary = (after) => anchor + (Math.floor((after - anchor) / interval) + 1) * interval;
    const schedule = (target) => {
      this.autoRotateTimeout = setTimeout(() => {
        this.handleForecastTypeToggle();
        // max() keeps an early timeout from switching twice for one boundary.
        schedule(nextBoundary(Math.max(Date.now(), target)));
      }, Math.max(0, target - Date.now()));
    };
    schedule(nextBoundary(Date.now()));
  }

  stopAutoRotate() {
    if (this.autoRotateTimeout) {
      clearTimeout(this.autoRotateTimeout);
      this.autoRotateTimeout = null;
    }
  }

  // The daily/hourly button. With auto-rotate on it still switches, and the
  // next automatic switch is a full interval after the click.
  handleForecastToggleClick() {
    this.handleForecastTypeToggle();
    if (this._canAutoRotate) {
      this.startAutoRotate({ fromNow: true });
    }
  }

  updateClock() {
    updateClock(this);
  }

  delayedAttachResizeObserver() {
    setTimeout(() => {
      this.attachResizeObserver();
      this.resizeInitialized = true;
    }, 0);
  }

  disconnectedCallback() {
    super.disconnectedCallback();
    // The forecast subscriptions close below; the next `set hass` reopens them.
    this._hassSnapshot = null;
    this.detachResizeObserver();
    // Reattach on the next connect: HA disconnects cards on every view change.
    this.resizeInitialized = false;
    this.cancelAutoscroll();
    this.stopAutoRotate();
    this._subscriptions.closeAll();
    this._gestures.dispose();
    if (this.clockInterval) {
      clearInterval(this.clockInterval);
      this.clockInterval = null;
    }
  }

  attachResizeObserver() {
    this.resizeObserver = new ResizeObserver(() => {
      this.measureCard();
    });
    const card = this.shadowRoot.querySelector('ha-card');
    if (card) {
      this.resizeObserver.observe(card);
    }
  }

  detachResizeObserver() {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = null;
    }
  }

measureCard() {
  const card = this.shadowRoot.querySelector('ha-card');
  let fontSize = this.config.forecast.labels_font_size;
  const numberOfForecasts = this.config.forecast.number_of_forecasts || 0;

  if (!card) {
    return;
  }

  this.forecastItems = numberOfForecasts > 0 ? numberOfForecasts : Math.round(card.offsetWidth / (fontSize * 6));
  this.drawChart();
}

/**
 * Translation blocks to try for the card's language, most specific first:
 * the full locale ('ro-RO'), then its language code ('ro'). Norwegian is keyed
 * `nb`; older configs and some browsers use the macrolanguage code `no`.
 */
getLocaleCandidates() {
  const selectedLocale = this.config.locale || this.language || 'en';
  const languageCode = selectedLocale.split('-')[0];
  const aliases = { no: 'nb', nn: 'nb' };
  return [selectedLocale, languageCode, aliases[languageCode]]
    .filter((key) => key && locale[key]);
}

ll(str) {
  for (const key of this.getLocaleCandidates()) {
    if (locale[key][str]) {
      return locale[key][str];
    }
  }

  // Final fallback to English
  return locale.en[str];
}

/**
 * Condition text for the main section. Home Assistant ships the condition
 * names in every language it supports, so its translation comes first, as
 * long as the card shows the same language as Home Assistant (a card `locale`
 * can differ). The card's own translations come next, then the raw state.
 */
localizeCondition(condition) {
  const localize = this._hass && this._hass.localize;
  const haTranslation = () => {
    if (typeof localize !== 'function') {
      return '';
    }
    return localize(`component.weather.entity_component._.state.${condition}`)
      || localize(`state.default.${condition}`);
  };
  const sameLanguage = !this.config.locale
    || languageAndScript(this.config.locale) === languageAndScript(this._hass && this._hass.language);
  return (sameLanguage && haTranslation())
    || this.ll(condition)
    || haTranslation()
    || condition;
}

getDisplayLocale() {
  return this.config.locale || this.language || 'en';
}

getLocalizedDayName(date, timezone) {
  return shortDayName(date, timezone, this.getDisplayLocale(), this.getLocaleArray('days'));
}

getLocalizedDayNameFull(date, timezone) {
  return fullDayName(date, timezone, this.getDisplayLocale(), this.getLocaleArray('days'));
}

getLocalizedMonthNameShort(date, timezone) {
  return shortMonthName(date, timezone, this.getDisplayLocale(), this.getLocaleArray('months'));
}

/** The card's sun location and timezone, with any of them overridden. */
getSunPlace({ lat, lon, timeZone } = {}) {
  const home = this.getSunLocation();
  return {
    lat: lat != null ? lat : home.lat,
    lon: lon != null ? lon : home.lon,
    timeZone: timeZone || this.getSunTimezone(),
  };
}

/** Day (true) or night (false) at the card's sun location; null when unknown. */
isDaytimeAt(instant, options) {
  return isDaytime(instant, this.getSunPlace(options));
}

/** Day or night for an hourly forecast slot, falling back to `sun.sun`. */
isForecastSlotDaytime(forecastTime, location) {
  return isSlotDaytime(forecastTime, this.getSunPlace(location), this.sun);
}

/** Next sunrise and sunset for the attributes row. */
getSunTimes(sun = this.sun) {
  const hasCustomLocation = this.config.sun_latitude != null && this.config.sun_longitude != null;
  return nextSunTimes(sun, this.getSunLocation(), hasCustomLocation);
}

/** Calendar date of a forecast item where the card's sun location is. */
forecastDateKey(datetime) {
  return dateKey(datetime, this.getSunTimezone());
}

getTimezone() {
  return [this.config.timezone, this._hass && this._hass.config && this._hass.config.time_zone].find(isValidTimezone)
    || Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/**
 * Timezone used for sun/day-night calculations. Mirrors renderSun's resolution
 * so every day/night decision shares one source of truth.
 */
getSunTimezone() {
  return isValidTimezone(this.config.sun_timezone) ? this.config.sun_timezone : this.getTimezone();
}

/**
 * Latitude/longitude used for sun calculations: explicit card config first,
 * otherwise the Home Assistant home coordinates.
 */
getSunLocation() {
  const lat = this.config.sun_latitude != null ? this.config.sun_latitude
    : (this._hass && this._hass.config && this._hass.config.latitude);
  const lon = this.config.sun_longitude != null ? this.config.sun_longitude
    : (this._hass && this._hass.config && this._hass.config.longitude);
  return { lat, lon };
}

/**
 * Get locale data with fallback logic
 * @param {string} key - 'days' or 'months'
 * @returns {Array|null} - locale array or null if not found
 */
getLocaleArray(key) {
  for (const localeKey of this.getLocaleCandidates()) {
    if (locale[localeKey][key] && locale[localeKey][key].length) {
      return locale[localeKey][key];
    }
  }
  
  // English fallback with safety check
  if (locale.en && locale.en[key] && locale.en[key].length) {
    return locale.en[key];
  }
  
  // Ultimate fallback: return null if nothing works
  return null;
}

  getCardSize() {
    return cardSize(this.config);
  }

  getGridOptions() {
    return gridOptions(this.config);
  }

  getUnit(unit) {
    return this._hass.config.unit_system[unit] || '';
  }

getSourcePrecipitationUnit() {
  const forecastType = this.config && this.config.forecast ? (this.config.forecast.type || 'daily') : 'daily';
  const forecastAttrs = this.getForecastEntityAttributes(forecastType);
  const attrUnit = forecastAttrs ? forecastAttrs.precipitation_unit : null;
  const normalizedAttrUnit = normalizePrecipitationUnit(attrUnit);
  if (normalizedAttrUnit) {
    return normalizedAttrUnit;
  }

  const lengthUnit = this._hass && this._hass.config && this._hass.config.unit_system
    ? this._hass.config.unit_system.length
    : null;
  return lengthUnit === 'km' ? 'mm' : 'in';
}

getDisplayPrecipitationUnit(sourceUnit = this.getSourcePrecipitationUnit()) {
  const configuredUnit = this.config && this.config.units ? this.config.units.precipitation : null;
  const normalizedConfiguredUnit = normalizePrecipitationUnit(configuredUnit);
  return normalizedConfiguredUnit || sourceUnit;
}

async firstUpdated(changedProperties) {
  super.firstUpdated(changedProperties);
  this.measureCard();
  await new Promise(resolve => setTimeout(resolve, 0));
  this.drawChart();

  if (this.config.autoscroll) {
    this.autoscroll();
  }
}


async updated(changedProperties) {
  await this.updateComplete;

  if (changedProperties.has('config')) {
    const oldConfig = changedProperties.get('config');

    const autoscrollChanged = oldConfig && this.config.autoscroll !== oldConfig.autoscroll;

    if (oldConfig) {
      this.syncForecastSubscriptions();
      const cached = this._subscriptions.latest(this.currentForecastType());
      if (cached) {
        this.forecasts = cached;
      }
    }

    if (this.forecasts && this.forecasts.length) {
      this.drawChart();
    }

    if (autoscrollChanged) {
      if (this.config.autoscroll) {
        this.autoscroll();
      } else {
        this.cancelAutoscroll();
      }
    }
  }

  if (changedProperties.has('weather')) {
    this.updateChart();
  }
}

autoscroll() {
  if (this.autoscrollTimeout) {
    // Autscroll already set, nothing to do
    return;
  }

  const updateChartOncePerHour = () => {
    const now = new Date();
    const nextHour = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate(),
        now.getHours()+1,
    );
    this.autoscrollTimeout = setTimeout(() => {
      this.autoscrollTimeout = null;
      // Re-render too, so the icon and wind rows drop the same past slot.
      this.requestUpdate();
      this.updateChart();
      updateChartOncePerHour();
    }, nextHour - now);
  };

  updateChartOncePerHour();
}

cancelAutoscroll() {
  if (this.autoscrollTimeout) {
    clearTimeout(this.autoscrollTimeout);
    this.autoscrollTimeout = null;
  }
}

// Gradient colors for the card's own background.
getTemperatureColorWithRange(temp, unit, rangeC) {
  return temperatureColor(temp, unit, rangeC, this._lightBackground);
}

createTemperatureGradient(data, unit, ctx, chartArea, rangeC = null, alpha = 1, reverse = false) {
  return temperatureGradient(data, unit, ctx, chartArea, { rangeC, alpha, reverse, light: this._lightBackground });
}

drawChart({ config, language, weather, forecastItems } = this) {
  // No canvas is rendered when the forecast is hidden, so bail out before the
  // lookup below reports a missing element.
  if (config.show_forecast === false) {
    if (this.forecastChart) {
      this.forecastChart.destroy();
      this.forecastChart = null;
    }
    return;
  }

  if (!this.forecasts || !this.forecasts.length) {
    return [];
  }

  const chartCanvas = this.renderRoot && this.renderRoot.querySelector('#forecastChart');
  if (!chartCanvas) {
    console.error('Canvas element not found:', this.renderRoot);
    return;
  }

  if (this.forecastChart) {
    this.forecastChart.destroy();
  }
  var tempUnit = this.unitTemperature || this._hass.config.unit_system.temperature;
  const displayPrecipUnit = this.getDisplayPrecipitationUnit();
  const precipitationType = this.getPrecipitationType();
  this._chartPrecipitationType = precipitationType;
  const precipUnit = precipitationType === 'probability'
    ? '%'
    : this.ll('units')[displayPrecipUnit] || displayPrecipUnit;
  const data = this.computeForecastData();
  // updateChart() swaps the data on this chart instance without rebuilding the
  // callbacks below, so they read the current slice from here, not `data`.
  this._chartData = data;
  // updateChart() refreshes this too, so the color callbacks read it from the card.
  this._tempColorRange = getTemperatureRangeC(data.tempHigh, tempUnit, config.forecast);
  // Matches the x scale's `reverse` below.
  const xReversed = document.dir === 'rtl';

  // Read theme variables from the card itself, so view- and card-level themes
  // (and card-mod) apply, not only the page theme set on <body>.
  var style = getComputedStyle(this);
  var backgroundColor = style.getPropertyValue('--card-background-color');
  var textColor = style.getPropertyValue('--primary-text-color');
  var dividerColor = style.getPropertyValue('--divider-color');
  const canvas = this.renderRoot.querySelector('#forecastChart');
  if (!canvas) {
    requestAnimationFrame(() => this.drawChart());
    return;
  }

  const ctx = canvas.getContext('2d');
  this._lightBackground = hasLightBackground(style, ctx, this._hass.themes && this._hass.themes.darkMode);

  const precipMax = precipitationType === 'probability'
    ? 100
    : getPrecipitationAxisMax(displayPrecipUnit, config.forecast.type === 'hourly');

  Chart.defaults.elements.line.fill = false;
  Chart.defaults.elements.line.tension = 0.3;
  Chart.defaults.elements.line.borderWidth = 1.5;
  Chart.defaults.elements.point.radius = 2;
  Chart.defaults.elements.point.hitRadius = 10;

  const view = {
    config, tempUnit, precipUnit, precipitationType, precipMax, xReversed,
    textColor, backgroundColor, dividerColor,
    labelColor: config.forecast.chart_text_color === 'auto' ? textColor : config.forecast.chart_text_color,
  };
  this.forecastChart = new Chart(ctx, {
    type: 'bar',
    plugins: [nightShading(this, config), highlightToday(this, config)],
    data: {
      labels: data.dateTime,
      datasets: chartDatasets(this, view, data),
    },
    options: chartOptions(this, view, data),
  });
}

/**
 * The forecast slots on screen. The chart, the icon row, the wind row and the
 * extra rows all use this, so their columns stay aligned.
 */
getVisibleForecast(forecastItems = this.forecastItems) {
  const { autoscroll, forecast: { type } } = this.config;
  return visibleSlots(this.forecasts, { autoscroll, type, count: forecastItems });
}

/** What the precipitation bars show: 'rainfall' or 'probability'. */
getPrecipitationType() {
  return shownPrecipitationType(this.forecasts || [], this.config.forecast);
}

computeForecastData({ config, forecastItems } = this) {
  const forecastType = config.forecast.type || 'daily';
  const sourcePrecipUnit = this.getSourcePrecipitationUnit();
  return chartSeries(this.getVisibleForecast(forecastItems), {
    precipitationType: this.getPrecipitationType(),
    temperatureDecimals: decimalsFor(config, 'temperature'),
    precipitationDecimals: decimalsFor(config, 'precipitation'),
    temperatureUnits: {
      from: this.getForecastEntityAttributes(forecastType).temperature_unit
        || (this.weather && this.weather.attributes.temperature_unit),
      to: this.unitTemperature,
    },
    precipitationUnits: { from: sourcePrecipUnit, to: this.getDisplayPrecipitationUnit(sourcePrecipUnit) },
  });
}

updateChart({ forecasts, forecastChart } = this) {
  if (!forecasts || !forecasts.length) {
    return [];
  }

  // The unit, axis and labels are fixed when the chart is built.
  if (forecastChart && this._chartPrecipitationType !== this.getPrecipitationType()) {
    this.drawChart();
    return;
  }

  const data = this.computeForecastData();
  this._chartData = data;

  if (forecastChart) {
    forecastChart.data.labels = data.dateTime;
    forecastChart.data.datasets[0].data = data.tempHigh;
    forecastChart.data.datasets[1].data = data.tempLow;
    forecastChart.data.datasets[2].data = data.precip;
    if (forecastChart.data.datasets[3]) {
      forecastChart.data.datasets[3].data = data.probability;
    }
    Object.assign(forecastChart.options.scales.TempAxis, temperatureAxisRange(data));
    this._tempColorRange = getTemperatureRangeC(data.tempHigh, this.unitTemperature || this._hass.config.unit_system.temperature, this.config.forecast);
    forecastChart.update();
  }
}

  render({config, _hass, weather} = this) {
    if (!config || !_hass) {
      return html``;
    }
    // Forecast-only mode: with the main section, clock and attributes gone, the
    // absolutely positioned daily/hourly button would land on top of the chart,
    // so the chart needs to be pushed clear of it.
    const forecastOnly = config.show_main === false;
    const showForecast = config.show_forecast !== false;
    const actionable = this.hasCardActions();

    if (!weather || !weather.attributes) {
      return html`
        <style>
          .card {
            padding-top: ${config.title ? '0px' : '16px'};
            padding-right: 16px;
            padding-bottom: 16px;
            padding-left: 16px;
          }
        </style>
        <ha-card header="${config.title}">
          <div class="card">
            Please, check your weather entity
          </div>
        </ha-card>
      `;
    }
    return html`
      ${cardStyles(config, fillsGridCell(config, this.layout))}

      <ha-card header="${config.title}">
        <div class="card">
          ${isIconLeft(config) && !forecastOnly ? '' : renderClock(this)}
          ${forecastOnly ? '' : html`
            <div class="current ${actionable ? 'actionable' : ''}"
              role=${actionable ? 'button' : nothing}
              tabindex=${actionable ? '0' : nothing}
              @pointerdown=${this._onActionPointerDown}
              @pointermove=${this._onActionPointerMove}
              @pointerup=${this._onActionPointerUp}
              @pointercancel=${this._onActionPointerCancel}
              @pointerleave=${this._onActionPointerCancel}
              @contextmenu=${this._onActionContextMenu}
              @keydown=${this._onActionKeyDown}
              @click=${this._onActionClick}>
              ${renderMain(this)}
              ${renderAttributes(this)}
            </div>
            ${renderOwnEntities(this)}
          `}
          ${showForecast ? html`
            <div class="chart-container ${actionable ? 'actionable' : ''}"
              role=${actionable ? 'button' : nothing}
              tabindex=${actionable ? '0' : nothing}
              aria-label=${actionable ? this.forecastLabel() : nothing}
              @pointerdown=${this._onActionPointerDown}
              @pointermove=${this._onActionPointerMove}
              @pointerup=${this._onActionPointerUp}
              @pointercancel=${this._onActionPointerCancel}
              @pointerleave=${this._onActionPointerCancel}
              @contextmenu=${this._onActionContextMenu}
              @keydown=${this._onActionKeyDown}
              @click=${this._onActionClick}>
              <canvas id="forecastChart"></canvas>
            </div>
          ` : ''}
          ${renderForecastConditionIcons(this)}
          ${renderWind(this)}
          ${renderExtraRows(this)}
          ${renderLastUpdated(this)}
        </div>
      </ha-card>
    `;
  }

  _fire(type, detail, options) {
    const node = this.shadowRoot;
    options = options || {};
    detail = (detail === null || detail === undefined) ? {} : detail;
    const event = new Event(type, {
      bubbles: options.bubbles === undefined ? true : options.bubbles,
      cancelable: Boolean(options.cancelable),
      composed: options.composed === undefined ? true : options.composed
    });
    event.detail = detail;
    node.dispatchEvent(event);
    return event;
  }

  showMoreInfo(entity) {
    this._fire('hass-more-info', { entityId: entity });
  }

  hasCardActions() {
    const { tap_action, hold_action, double_tap_action } = this.config;
    return hasAction(tap_action) || hasAction(hold_action) || hasAction(double_tap_action);
  }

  /**
   * Run a configured tap, hold or double-tap action. Home Assistant handles
   * `hass-action` itself, using `entity` for more-info and toggle.
   */
  handleCardAction(action) {
    const key = { tap: 'tap_action', hold: 'hold_action', double_tap: 'double_tap_action' }[action];
    if (!key || !hasAction(this.config[key])) {
      return;
    }
    const { entity, tap_action, hold_action, double_tap_action } = this.config;
    this._fire('hass-action', { config: { entity, tap_action, hold_action, double_tap_action }, action });
  }

  // Pointer and key handlers for the actionable areas (current conditions and
  // chart). Lit calls them with the card as `this`.
  _onActionPointerDown(ev) {
    if (ev.button === 0 && this.hasCardActions()) {
      this._gestures.down(ev.clientX, ev.clientY);
    }
  }

  _onActionPointerMove(ev) {
    this._gestures.move(ev.clientX, ev.clientY);
  }

  _onActionPointerUp() {
    this._lastPointerUp = Date.now();
    this._gestures.up();
  }

  _onActionPointerCancel() {
    this._gestures.cancel();
  }

  _onActionContextMenu(ev) {
    // A long press on touch opens the context menu; it belongs to hold_action.
    if (hasAction(this.config.hold_action)) {
      ev.preventDefault();
    }
  }

  _onActionKeyDown(ev) {
    if ((ev.key === 'Enter' || ev.key === ' ') && !ev.repeat && this.hasCardActions()) {
      ev.preventDefault();
      this.handleCardAction(this.primaryAction());
    }
  }

  // Screen readers and voice control can activate a button with a bare click
  // (detail 0) and no pointer events. Mouse and touch clicks (detail >= 1)
  // already went through the gesture detector, so they are ignored here.
  _onActionClick(ev) {
    const afterPointer = this._lastPointerUp && Date.now() - this._lastPointerUp < 1000;
    if (ev.detail === 0 && !afterPointer && this.hasCardActions()) {
      this.handleCardAction(this.primaryAction());
    }
  }

  /**
   * The gesture keyboard and assistive-technology activation stand for: tap
   * when it is configured, otherwise hold, otherwise double tap, so a card
   * with only a hold action is still usable without a pointer.
   */
  primaryAction() {
    if (hasAction(this.config.tap_action)) return 'tap';
    if (hasAction(this.config.hold_action)) return 'hold';
    return 'double_tap';
  }

  // Accessible name of the chart when it acts as a button.
  forecastLabel() {
    const localize = this._hass && this._hass.localize;
    const translated = typeof localize === 'function' ? localize('ui.card.weather.forecast') : '';
    const type = this.ll(this.currentForecastType() === 'hourly' ? 'hourly' : 'daily');
    return `${translated || 'Forecast'}: ${type}`;
  }

}

export default WeatherChartCard;

if (!customElements.get('weather-chart-card-ha')) {
  customElements.define('weather-chart-card-ha', WeatherChartCard);
}

window.customCards = window.customCards || [];
// A resource loaded twice (HACS plus a manual entry) must not list the card twice.
if (!window.customCards.some((card) => card.type === 'weather-chart-card-ha')) {
  window.customCards.push({
    type: "weather-chart-card-ha",
    name: "Enhanced Weather Chart Card",
    description: "Enhanced custom weather card with charts.",
    preview: true,
    documentationURL: "https://github.com/w4mhi/weather-chart-card-ha",
  });
}
