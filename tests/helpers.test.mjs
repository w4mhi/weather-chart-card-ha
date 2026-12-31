import assert from 'node:assert/strict';
import { test } from 'node:test';

// main.js registers itself on `window`; Lit's Node build shims the DOM classes.
globalThis.window = globalThis;
const { default: WeatherChartCard } = await import('../src/main.js');
const { DEFAULTS, FORECAST_DEFAULTS, configValue, withIconPosition } = await import('../src/defaults.js');
const actions = await import('../src/actions.js');
const { fillsGridCell } = await import('../src/size.js');
const { renderOwnEntities, withEntityIds } = await import('../src/sections/own-entities.js');
const { renderAttributes, renderSun } = await import('../src/sections/attributes.js');
const { currentCondition, renderMain } = await import('../src/sections/header.js');
const { getWeatherIcon, renderForecastConditionIcons } = await import('../src/sections/icons.js');
const { precipitationNote } = await import('../src/editor/forecast-panel.js');
const { lastChangedTimestamp, renderLastUpdated } = await import('../src/sections/last-changed.js');
const { getWindDirLabel, renderWind } = await import('../src/sections/wind.js');
const { withAlpha } = await import('../src/colors.js');
const { getZonedDateIndices, languageAndScript } = await import('../src/dates.js');
const { convertWindSpeed, getWindDirIcon, getWindWarningColor } = await import('../src/wind.js');
const { decimalsFor, formatDecimals, withDecimals } = await import('../src/decimals.js');
const { precipitationText, probabilityText, temperatureText } = await import('../src/chart/labels.js');
const { formatPressure, getPrecipitationAxisMax } = await import('../src/units.js');

// A card with config and hass applied, without rendering it.
function makeCard(config = {}, hass = {}) {
  const card = new WeatherChartCard();
  card.setConfig({ entity: 'weather.home', ...config });
  card._hass = {
    states: {},
    config: { time_zone: 'UTC', unit_system: { length: 'km', temperature: '°C' } },
    ...hass,
  };
  return card;
}

test('#1 turning autoscroll on starts the timer, turning it off cancels it', async () => {
  const card = makeCard({ autoscroll: true });
  const calls = [];
  card.autoscroll = () => calls.push('start');
  card.cancelAutoscroll = () => calls.push('cancel');
  card.drawChart = () => {};
  card.syncForecastSubscriptions = () => {};
  // updated() awaits updateComplete, which only settles once the card is connected.
  card.getUpdateComplete = async () => true;

  await card.updated(new Map([['config', { ...card.config, autoscroll: false }]]));
  card.config = { ...card.config, autoscroll: false };
  await card.updated(new Map([['config', { ...card.config, autoscroll: true }]]));
  assert.deepEqual(calls, ['start', 'cancel']);
});

test('#2 weekday and month follow the card timezone, not the browser', () => {
  const card = makeCard({ locale: 'en' });
  // 23:30 UTC on Saturday 31 October is already Sunday 1 November in Tokyo.
  const instant = new Date('2026-10-31T23:30:00Z');
  assert.deepEqual(getZonedDateIndices(instant, 'Asia/Tokyo'), { dayIndex: 0, monthIndex: 10 });
  assert.deepEqual(getZonedDateIndices(instant, 'America/Los_Angeles'), { dayIndex: 6, monthIndex: 9 });
  assert.equal(card.getLocalizedDayNameFull(instant, 'Asia/Tokyo'), 'Sunday');
  assert.equal(card.getLocalizedMonthNameShort(instant, 'America/Los_Angeles'), 'OCT');
});

test('#3 autoscroll drops past slots before limiting the column count', () => {
  const card = makeCard({ autoscroll: true, forecast: { type: 'hourly' } });
  const hour = 60 * 60 * 1000;
  const now = Date.now();
  card.forecasts = [-3, -2, 0, 1, 2, 3].map((h) => ({ datetime: new Date(now + h * hour).toISOString(), temperature: 10 }));
  const visible = card.getVisibleForecast(3);
  assert.equal(visible.length, 3);
  assert.equal(visible[0], card.forecasts[2]);
  // The chart is built from the same slice as the icon and wind rows.
  assert.deepEqual(card.computeForecastData({ config: card.config, forecastItems: 3 }).forecast, visible);
});

test('#4 missing or unavailable alternative sensors fall back to the weather entity', () => {
  const card = makeCard();
  const hass = { states: {
    'sensor.ok': { state: '21.5', attributes: {} },
    'sensor.down': { state: 'unavailable', attributes: {} },
  } };
  assert.equal(card.readSensorState(hass, 'sensor.ok', 10), '21.5');
  assert.equal(card.readSensorState(hass, 'sensor.down', 10), 10);
  assert.equal(card.readSensorState(hass, 'sensor.renamed', 10), 10);
  assert.equal(card.readSensorState(hass, undefined, 10), 10);
});

test('#5 #13 the stub and the card share one set of defaults', () => {
  const stub = WeatherChartCard.getStubConfig({}, ['weather.home'], ['weather.home']);
  assert.equal(stub.entity, 'weather.home');
  for (const [key, value] of Object.entries(DEFAULTS)) {
    if (typeof value !== 'object') assert.equal(stub[key], value, key);
  }
  assert.deepEqual(stub.forecast, FORECAST_DEFAULTS);
  assert.equal(typeof stub.forecast.labels_font_size, 'number');
  assert.equal(makeCard().config.show_feels_like, false);
  // The editor reads absent keys from the same defaults.
  assert.equal(configValue({}, 'show_feels_like'), false);
  assert.equal(configValue({}, 'animated_icons'), true);
  assert.equal(configValue({ forecast: {} }, 'forecast.show_wind_forecast'), true);
  assert.equal(configValue({ forecast: { round_temp: true } }, 'forecast.round_temp'), true);
});

test('#79 icon on the left: 100px unless a size is set', () => {
  const size = (config) => makeCard(config).config.main_icon_size;
  assert.equal(size({}), 150);
  assert.equal(size({ icon_position: 'left' }), 100);
  assert.equal(size({ icon_position: 'left', main_icon_size: '' }), 100);
  assert.equal(size({ icon_position: 'left', main_icon_size: 150 }), 150);
  assert.equal(size({ icon_position: 'unknown' }), 150);
  // The editor shows the size the card uses.
  assert.equal(configValue({ icon_position: 'left' }, 'main_icon_size'), 100);
  assert.equal(configValue({}, 'main_icon_size'), 150);
  // Moving the icon drops a stored default size (the card picker writes one), not a chosen one.
  assert.deepEqual(withIconPosition({ main_icon_size: 150 }, 'left'), { icon_position: 'left' });
  assert.deepEqual(withIconPosition({ main_icon_size: 90 }, 'left'), { icon_position: 'left', main_icon_size: 90 });
  assert.deepEqual(withIconPosition({ icon_position: 'left', main_icon_size: 100 }, 'center'), { icon_position: 'center' });
});

test('#7 Norwegian resolves through both nb and no', () => {
  assert.notEqual(makeCard({ locale: 'nb' }).ll('daily'), makeCard({ locale: 'en' }).ll('daily'));
  assert.equal(makeCard({ locale: 'no' }).ll('daily'), makeCard({ locale: 'nb' }).ll('daily'));
  assert.equal(makeCard({ locale: 'no' }).getLocaleArray('days')[0], makeCard({ locale: 'nb' }).getLocaleArray('days')[0]);
});

test('#10 precipitation bars use the display unit, with a matching axis ceiling', () => {
  const card = makeCard({ units: { precipitation: 'mm' } }, {
    states: { 'weather.home': { state: 'rainy', attributes: { precipitation_unit: 'in', supported_features: 1 } } },
  });
  card.forecasts = [{ datetime: '2026-10-21T00:00:00Z', temperature: 10, precipitation: 0.5 }];
  assert.deepEqual(card.computeForecastData({ config: card.config, forecastItems: 1 }).precip, [12.7]);
  assert.equal(getPrecipitationAxisMax('mm', true), 4);
  assert.equal(getPrecipitationAxisMax('mm', false), 20);
  assert.equal(getPrecipitationAxisMax('cm', false), 2);
  assert.equal(getPrecipitationAxisMax('in', false), 1);
});

test('#11 pressure converts between every Home Assistant unit', () => {
  assert.deepEqual(formatPressure(1013.25, 'hPa', 'inHg'), { value: '29.92', unit: 'inHg' });
  assert.deepEqual(formatPressure(1013.25, 'mbar', 'hPa'), { value: 1013, unit: 'hPa' });
  assert.deepEqual(formatPressure(101.325, 'kPa', 'hPa'), { value: 1013, unit: 'hPa' });
  assert.deepEqual(formatPressure(14.696, 'psi', 'mmHg'), { value: 760, unit: 'mmHg' });
  assert.deepEqual(formatPressure(1013.25, 'hPa', 'kPa'), { value: '101.3', unit: 'kPa' });
  // An unknown unit is shown as reported, labelled with its own unit.
  assert.deepEqual(formatPressure(1013.25, 'weird', 'hPa'), { value: 1013, unit: 'weird' });
  assert.deepEqual(formatPressure(undefined, 'hPa', 'hPa'), { value: undefined, unit: 'hPa' });
});

test('#16 unknown and unavailable conditions fall back to Home Assistant translations', () => {
  const card = makeCard({ locale: 'en' }, {
    localize: (key) => ({ 'state.default.unavailable': 'Unavailable' })[key] || '',
  });
  assert.equal(card.localizeCondition('rainy'), 'Rainy');
  assert.equal(card.localizeCondition('unavailable'), 'Unavailable');
  assert.equal(card.localizeCondition('unknown'), 'unknown');
});

test('#17 the card is listed in the picker once', () => {
  assert.equal(window.customCards.filter((card) => card.type === 'weather-chart-card-ha').length, 1);
});

test('#14 README option tables list the defaults the card uses', async () => {
  const { readFileSync } = await import('node:fs');
  const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
  const section = (heading) => readme.split(heading)[1].split('\n### ')[0];
  const tableDefaults = (text) => Object.fromEntries(text.split('\n')
    .filter((line) => /^\| [a-z_0-9]+ *\|/.test(line))
    .map((line) => line.split('|').map((cell) => cell.trim()))
    .map(([, name, , value]) => [name, value.replace(/^'(.*)'$/, '$1')]));

  const tables = [
    [section('### Card Options'), DEFAULTS],
    [section('### Forecast Options'), FORECAST_DEFAULTS],
    [section('### Units of Measurement'), DEFAULTS.units],
  ];
  for (const [text, defaults] of tables) {
    const documented = tableDefaults(text);
    for (const [key, value] of Object.entries(defaults)) {
      if (typeof value === 'object') continue;
      assert.ok(key in documented, `${key} is not documented`);
      assert.equal(documented[key], String(value), `README default for ${key}`);
    }
  }
  assert.ok(!readme.includes('location_name') && !readme.includes('condition_icon_size_multiplier'));
});

test('auto-rotate interval is minutes plus 0/5/10/15/30 seconds, 5 s to 60 min 30 s', () => {
  const ms = (forecast) => makeCard({ forecast }).getAutoRotateMs();
  assert.equal(ms({}), 0);
  assert.equal(ms({ auto_rotate: 0, auto_rotate_seconds: 0 }), 0);
  assert.equal(ms({ auto_rotate: 0, auto_rotate_seconds: 5 }), 5000);
  assert.equal(ms({ auto_rotate: '2', auto_rotate_seconds: 30 }), 150000);
  assert.equal(ms({ auto_rotate: 60, auto_rotate_seconds: 30 }), 3630000);
  // Out of range minutes clamp; seconds outside the dropdown are ignored.
  assert.equal(ms({ auto_rotate: 90, auto_rotate_seconds: 7 }), 3600000);
});

test('auto-rotate keeps both subscriptions, switches instantly, and a click restarts the timer', (t) => {
  let now = 0;
  t.mock.method(Date, 'now', () => now);
  t.mock.timers.enable(['setTimeout']);
  const tick = (ms) => {
    now += ms;
    t.mock.timers.tick(ms);
  };
  const subscribed = [];
  const callbacks = {};
  const supported = { state: 'sunny', attributes: { supported_features: 3 } };
  const card = makeCard({ forecast: { auto_rotate: 0, auto_rotate_seconds: 10, type: 'daily' } }, {
    states: { 'weather.home': supported },
    connection: { subscribeMessage(callback, message) {
      subscribed.push(message.forecast_type);
      callbacks[message.forecast_type] = callback;
      return Promise.resolve(() => {});
    } },
  });
  card.drawChart = () => {};
  card.updateChart = () => {};

  card.syncForecastSubscriptions();
  assert.deepEqual(subscribed.sort(), ['daily', 'hourly']);
  const daily = [{ datetime: '2026-10-21T12:00:00Z', temperature: 20 }];
  const hourly = [{ datetime: '2026-10-21T13:00:00Z', temperature: 18 }];
  callbacks.daily({ forecast: daily });
  callbacks.hourly({ forecast: hourly });
  assert.equal(card.forecasts, daily);

  card.startAutoRotate();
  tick(10000);
  assert.equal(card.config.forecast.type, 'hourly');
  assert.equal(card.forecasts, hourly, 'switches to the cached payload at once');
  assert.equal(subscribed.length, 2, 'no re-subscribe on a rotation');

  // Click 4 s into the next interval: switch now, next auto switch 10 s later.
  tick(4000);
  card.handleForecastToggleClick();
  assert.equal(card.config.forecast.type, 'daily');
  tick(9999);
  assert.equal(card.config.forecast.type, 'daily');
  tick(1);
  assert.equal(card.config.forecast.type, 'hourly');
  card.stopAutoRotate();
});

test('without auto-rotate only the forecast on screen stays subscribed', () => {
  const subscribed = [];
  const card = makeCard({ forecast: { type: 'daily' } }, {
    states: { 'weather.home': { state: 'sunny', attributes: { supported_features: 3 } } },
    connection: { subscribeMessage(callback, message) {
      subscribed.push(message.forecast_type);
      return Promise.resolve(() => {});
    } },
  });
  card.syncForecastSubscriptions();
  card.handleForecastTypeToggle();
  assert.deepEqual(subscribed, ['daily', 'hourly']);
  assert.deepEqual(card._subscriptions.types, ['hourly']);
});

test('a single-point temperature gradient has a valid stop offset', () => {
  const card = makeCard();
  const stops = [];
  const ctx = { createLinearGradient: () => ({ addColorStop(offset, color) {
    // CanvasGradient.addColorStop throws on a non-finite offset.
    if (!Number.isFinite(offset) || offset < 0 || offset > 1) throw new RangeError(`bad offset ${offset}`);
    stops.push([offset, color]);
  } }) };
  const area = { left: 0, right: 100 };
  card.createTemperatureGradient([12], '°C', ctx, area);
  assert.deepEqual(stops.map(([offset]) => offset), [0]);
  stops.length = 0;
  card.createTemperatureGradient([12, 15, 18], '°C', ctx, area);
  assert.deepEqual(stops.map(([offset]) => offset), [0, 0.5, 1]);
});

test('auto-rotate targets the next boundary, so a late timeout does not drift', (t) => {
  // Hand-driven clock and timers, so a timeout can be delivered late.
  let now = 0;
  let pending = null;
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'setTimeout', (callback, delay) => (pending = { callback, at: now + delay }));
  t.mock.method(globalThis, 'clearTimeout', () => { pending = null; });
  const fire = (at) => { now = at; const { callback } = pending; pending = null; callback(); };

  const card = makeCard({ forecast: { auto_rotate: 0, auto_rotate_seconds: 10 } }, {
    states: { 'weather.home': { state: 'sunny', attributes: { supported_features: 3 } } },
  });
  card.handleForecastTypeToggle = () => {};
  card.startAutoRotate();
  assert.equal(pending.at, 10000);
  fire(25000); // throttled: 15 s late
  assert.equal(pending.at, 30000, 'back on the shared boundary, not 35 s');
  fire(29999); // early by 1 ms: must not switch again for the same boundary
  assert.equal(pending.at, 40000);

  // A click 4 s after a boundary: full interval from the click, then that cadence.
  now = 44000;
  card.startAutoRotate({ fromNow: true });
  assert.equal(pending.at, 54000);
  fire(61000);
  assert.equal(pending.at, 64000);
  card.stopAutoRotate();
});

test('config changes select the cached forecast before redrawing', async () => {
  const callbacks = {};
  const supported = { state: 'sunny', attributes: { supported_features: 3 } };
  const card = makeCard({ forecast: { auto_rotate: 1, type: 'daily' } }, {
    states: { 'weather.home': supported },
    connection: { subscribeMessage(callback, message) {
      callbacks[message.forecast_type] = callback;
      return Promise.resolve(() => {});
    } },
  });
  const drawnForecasts = [];
  card.drawChart = () => drawnForecasts.push(card.forecasts);
  card.getUpdateComplete = async () => true;
  card.syncForecastSubscriptions();

  const daily = [{ datetime: '2026-10-21T12:00:00Z', temperature: 20 }];
  const hourly = [{ datetime: '2026-10-21T13:00:00Z', temperature: 18 }];
  callbacks.daily({ forecast: daily });
  callbacks.hourly({ forecast: hourly });

  const oldConfig = card.config;
  card.config = { ...oldConfig, forecast: { ...oldConfig.forecast, type: 'hourly', auto_rotate: 0 } };
  await card.updated(new Map([['config', oldConfig]]));

  assert.equal(card.forecasts, hourly);
  assert.equal(drawnForecasts.at(-1), hourly);
  assert.deepEqual(card._subscriptions.types, ['hourly']);
});

test('animated icons are bundled, in the configured style, with custom icons first', async () => {
  const { readFileSync } = await import('node:fs');
  const { generateIconModule } = await import('../scripts/build-icons.mjs');
  const generated = readFileSync(new URL('../src/icon-data.js', import.meta.url), 'utf8');
  assert.equal(generated, generateIconModule(), 'src/icon-data.js is stale: run npm run icons');

  const decode = (uri) => decodeURIComponent(uri.replace('data:image/svg+xml,', ''));
  const style1 = getWeatherIcon(makeCard().config, 'sunny', 'above_horizon');
  assert.match(style1, /^data:image\/svg\+xml,/);
  assert.equal(decode(style1), readFileSync(new URL('../src/icons/clear-day.svg', import.meta.url), 'utf8').trim());
  const style2 = getWeatherIcon(makeCard({ icon_style: 'style2' }).config, 'sunny', 'below_horizon');
  assert.equal(decode(style2), readFileSync(new URL('../src/icons2/clear-night.svg', import.meta.url), 'utf8').trim());

  const style3 = getWeatherIcon(makeCard({ icon_style: 'style3' }).config, 'rainy', 'below_horizon');
  assert.equal(decode(style3), readFileSync(new URL('../src/icons3/overcast-night-rain.svg', import.meta.url), 'utf8').trim());
  // An unknown style falls back to style1.
  assert.equal(getWeatherIcon(makeCard({ icon_style: 'style9' }).config, 'sunny', 'above_horizon'), style1);
  assert.equal(getWeatherIcon(makeCard({ icons: '/local/w/' }).config, 'rainy', 'below_horizon'), '/local/w/overcast-night-rain.svg');
  assert.equal(getWeatherIcon(makeCard({ animated_icons: false }).config, 'rainy'), 'hass:weather-rainy');
  // A condition with no image (or no MDI icon) still gets an icon.
  assert.equal(getWeatherIcon(makeCard().config, 'unavailable'), 'mdi:weather-cloudy-alert');
  assert.equal(getWeatherIcon(makeCard({ icons: '/local/w/' }).config, 'unknown'), 'mdi:weather-cloudy-alert');
});

test('gestures: tap, hold and double tap, each only when configured', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { GestureDetector, HOLD_MS, DOUBLE_TAP_MS } = actions;
  const fired = [];
  let options = { hold: false, doubleTap: false };
  const g = new GestureDetector((action) => fired.push(action), () => options);

  // Nothing but a tap configured: a long press is still a tap, fired at once.
  g.down(0, 0); t.mock.timers.tick(HOLD_MS + 100); g.up();
  assert.deepEqual(fired, ['tap']);

  options = { hold: true, doubleTap: true };
  fired.length = 0;
  g.down(0, 0); t.mock.timers.tick(HOLD_MS); g.up();
  assert.deepEqual(fired, ['hold'], 'release after a hold is not also a tap');

  fired.length = 0;
  g.down(0, 0); g.up(); g.down(0, 0); g.up();
  assert.deepEqual(fired, ['double_tap']);

  fired.length = 0;
  g.down(0, 0); g.up(); t.mock.timers.tick(DOUBLE_TAP_MS);
  assert.deepEqual(fired, ['tap'], 'a single tap waits for a possible second one');

  fired.length = 0;
  g.down(0, 0); g.move(0, 30); g.up(); t.mock.timers.tick(HOLD_MS + DOUBLE_TAP_MS);
  assert.deepEqual(fired, [], 'a scroll is not a tap');
});

test('card actions fire hass-action with the entity, only for configured gestures', () => {
  const card = makeCard({ tap_action: { action: 'more-info' }, hold_action: { action: 'none' } });
  const events = [];
  card._fire = (type, detail) => events.push({ type, detail });
  assert.equal(card.hasCardActions(), true);
  card.handleCardAction('hold');
  card.handleCardAction('double_tap');
  card.handleCardAction('tap');
  assert.deepEqual(events, [{ type: 'hass-action', detail: {
    config: { entity: 'weather.home', tap_action: { action: 'more-info' }, hold_action: { action: 'none' }, double_tap_action: undefined },
    action: 'tap',
  } }]);
  assert.equal(makeCard().hasCardActions(), false);
});

test('condition names come from Home Assistant when the card shows its language', () => {
  const localize = (key) => ({ 'component.weather.entity_component._.state.rainy': 'Ploios' })[key] || '';
  assert.equal(makeCard({}, { language: 'ro', localize }).localizeCondition('rainy'), 'Ploios');
  assert.equal(makeCard({ locale: 'ro-RO' }, { language: 'ro', localize }).localizeCondition('rainy'), 'Ploios');
  // A card locale other than Home Assistant's keeps the card's own translation.
  assert.equal(makeCard({ locale: 'de' }, { language: 'ro', localize }).localizeCondition('rainy'), makeCard({ locale: 'de' }).ll('rainy'));
  // Without a Home Assistant translation the card's own is used.
  assert.equal(makeCard({ locale: 'en' }, { language: 'en', localize: () => '' }).localizeCondition('sunny'), 'Sunny');
});

test('a missing low leaves a gap instead of shifting later lows', () => {
  const card = makeCard({}, { states: { 'weather.home': { state: 'sunny', attributes: { supported_features: 1 } } } });
  card.forecasts = [
    { datetime: '2026-10-21T00:00:00Z', temperature: 20, precipitation_probability: 40 },
    { datetime: '2026-10-22T00:00:00Z', temperature: 18, templow: 9, precipitation_probability: null },
    { datetime: '2026-10-23T00:00:00Z', temperature: 17, templow: null },
  ];
  const data = card.computeForecastData({ config: card.config, forecastItems: 3 });
  assert.deepEqual(data.tempLow, [null, 9, null]);
  assert.deepEqual(data.probability, [40, null, null]);
});

test('hourly slots are night between sunset and sunrise at the card location', () => {
  const card = makeCard({ sun_latitude: 51.5, sun_longitude: 0, sun_timezone: 'Europe/London' });
  const location = { ...card.getSunLocation(), timeZone: card.getSunTimezone() };
  assert.equal(card.isForecastSlotDaytime(new Date('2026-06-21T12:00:00Z'), location), true);
  assert.equal(card.isForecastSlotDaytime(new Date('2026-06-21T23:00:00Z'), location), false);
  // No coordinates and no sun entity: treat as day rather than shading everything.
  const nowhere = makeCard();
  nowhere._hass.config = { time_zone: 'UTC' };
  assert.equal(nowhere.isForecastSlotDaytime(new Date('2026-06-21T23:00:00Z')), true);
});

test('withAlpha re-tints rgb, rgba and hex colors', () => {
  assert.equal(withAlpha('rgba(255, 152, 0, 1.0)', 0.2), 'rgba(255, 152, 0, 0.2)');
  assert.equal(withAlpha('rgb(1,2,3)', 0.5), 'rgba(1, 2, 3, 0.5)');
  assert.equal(withAlpha('#f80', 0.2), 'rgba(255, 136, 0, 0.2)');
  assert.equal(withAlpha('#4473a0', 0.2), 'rgba(68, 115, 160, 0.2)');
  assert.equal(withAlpha('orange', 0.2), 'rgba(127, 127, 127, 0.2)');
});

test('decimals round halves away from zero, on the decimal value', () => {
  const cases = [
    [11.5, 0, '12'], [11.49, 0, '11'], [-2.5, 0, '-3'], [-0.4, 0, '0'], [0, 2, '0.00'],
    [1.005, 2, '1.01'], [1.45, 1, '1.5'], [21, 1, '21.0'], [1013.25, 1, '1013.3'], [1e-7, 2, '0.00'],
  ];
  for (const [value, decimals, text] of cases) {
    assert.equal(formatDecimals(value, decimals), text, `${value} to ${decimals}`);
  }
});

test('a kind of value uses its own decimals, then round_temp, then all', () => {
  assert.equal(decimalsFor({}, 'humidity'), null);
  assert.equal(decimalsFor({ decimals: null }, 'humidity'), null);
  assert.equal(decimalsFor({ decimals: { all: 2, humidity: '0' } }, 'humidity'), 0);
  assert.equal(decimalsFor({ decimals: { all: 2, humidity: '' } }, 'humidity'), 2);
  for (const invalid of [3, -1, 1.5, 'x']) {
    assert.equal(decimalsFor({ decimals: { all: 1, humidity: invalid } }, 'humidity'), 1);
  }
  const forecast = { round_temp: true };
  assert.equal(decimalsFor({ forecast }, 'temperature'), 0);
  assert.equal(decimalsFor({ forecast, decimals: { all: 2 } }, 'temperature'), 0);
  assert.equal(decimalsFor({ forecast, decimals: { temperature: 1 } }, 'temperature'), 1);
  assert.equal(decimalsFor({ forecast }, 'humidity'), null);
});

test('the editor stores decimals as numbers and drops what is unset', () => {
  const config = { entity: 'weather.home', forecast: { type: 'daily', round_temp: true } };
  const one = withDecimals(config, 'all', '1');
  assert.deepEqual(one, { ...config, decimals: { all: 1 } });
  assert.deepEqual(withDecimals(one, 'all', ''), config);
  assert.deepEqual(withDecimals(one, 'temperature', '2'),
    { entity: 'weather.home', forecast: { type: 'daily' }, decimals: { all: 1, temperature: 2 } });
  assert.equal(config.forecast.round_temp, true);
});

test('decimals apply to every current value', () => {
  const attributes = { temperature: 20.55, apparent_temperature: 19.5, dew_point: 10.25, humidity: 45.5, pressure: 1000.4, uv_index: 3.25, visibility: 9.96, visibility_unit: 'km', wind_speed: 36.5, wind_gust_speed: 72 };
  const text = (decimals, units) => sensorCardText({}, { attributes, units, config: { show_visibility: true, decimals } });
  const values = (shown) => shown.match(/-?\d+(\.\d+)?/g);
  assert.deepEqual(values(text(undefined)), ['20.6', '19.5', '45.5', '1000', '10', '9.96', '3.3', '37', '72']);
  assert.deepEqual(values(text({ all: 0 })), ['21', '20', '46', '1000', '10', '10', '3', '37', '72']);
  assert.deepEqual(values(text({ all: 1 })), ['20.6', '19.5', '45.5', '1000.4', '10.3', '10.0', '3.3', '36.5', '72.0']);
  assert.deepEqual(values(text({ all: 2, humidity: 0 })), ['20.55', '19.50', '46', '1000.40', '10.25', '9.96', '3.25', '36.50', '72.00']);
  // Beaufort forces stay whole.
  assert.deepEqual(values(text({ wind_speed: 2 }, { speed: 'Bft' })).slice(-2), ['5', '8']);
});

test('decimals apply to the chart labels and points', () => {
  const chart = (decimals, forecast = {}) => {
    const card = makeCard({ decimals, forecast: { show_probability: true, ...forecast } });
    card.weather = { attributes: { temperature_unit: '°C', precipitation_unit: 'mm' } };
    card.forecastItems = 1;
    card.forecasts = [{ datetime: '2026-10-31T12:00:00Z', temperature: 11.55, templow: 4, precipitation: 0.449, precipitation_probability: 40.5 }];
    const data = card.computeForecastData();
    const type = card.getPrecipitationType();
    return [temperatureText(card.config, data.tempHigh[0]), temperatureText(card.config, data.tempLow[0]),
      precipitationText(card.config, type, data.precip[0]), probabilityText(card.config, 40.5)];
  };
  assert.deepEqual(chart(undefined), ['11.6', '4', '0.5', '41']);
  assert.deepEqual(chart({ all: 0 }), ['12', '4', '0', '41']);
  // 0.449 is 0.4, not 0.45 rounded again to 0.5.
  assert.deepEqual(chart({ all: 1 }), ['11.6', '4.0', '0.4', '40.5']);
  assert.deepEqual(chart({ all: 2 }), ['11.55', '4.00', '0.45', '40.50']);
  assert.deepEqual(chart({ all: 0 }, { precipitation_type: 'probability' })[2], '41');
});

test('round_temp rounds the current temperature and feels like too', () => {
  const text = sensorCardText({}, { attributes: { temperature: 11.6, apparent_temperature: 11.3 }, config: { forecast: { round_temp: true } } });
  assert.match(text, /^12 °C/);
  assert.match(text, /Feels like 11°C/i);
});

test('the three icon folders hold the same icon names', async () => {
  const { readdirSync } = await import('node:fs');
  const list = (dir) => readdirSync(new URL(`../src/${dir}/`, import.meta.url)).filter((f) => f.endsWith('.svg')).sort();
  assert.deepEqual(list('icons2'), list('icons'));
  assert.deepEqual(list('icons3'), list('icons'));
  const { cleanSvg } = await import('../scripts/import-amcharts.mjs');
  assert.equal(cleanSvg('<svg viewbox="0 0 64 64">\n  -webkit-transform: none;\n  transform: none;\n</svg>', [30, 40]),
    '<svg viewBox="7 17 46 46">\n  transform: none;\n</svg>');
  // amCharts ends some prefixed lines with a comment, and misspells one fill.
  assert.equal(cleanSvg('<svg viewbox="0 0 64 64">\n  -moz-transform-origin: 1px 2px 0; /* TODO FF CENTER ISSUE */\n  <line fifll="none"/>\n</svg>'),
    '<svg viewBox="9 9 46 46">\n  <line fill="none"/>\n</svg>');
  // The shipped icons have no prefixed CSS left.
  const { readFileSync } = await import('node:fs');
  for (const file of readdirSync(new URL('../src/icons3/', import.meta.url))) {
    assert.doesNotMatch(readFileSync(new URL(`../src/icons3/${file}`, import.meta.url), 'utf8'), /-(webkit|moz|ms)-|fifll=/, file);
  }
  const { AMCHARTS_MAPPING, CROP_CENTERS } = await import('../scripts/import-amcharts.mjs');
  for (const file of Object.values(AMCHARTS_MAPPING)) assert.ok(CROP_CENTERS[file], `crop centre for ${file}`);
});

test('review: Traditional and Simplified Chinese are different languages', () => {
  assert.equal(languageAndScript('zh-TW'), languageAndScript('zh-Hant'));
  assert.notEqual(languageAndScript('zh-Hant'), languageAndScript('zh-Hans'));
  assert.equal(languageAndScript('ro-RO'), languageAndScript('ro'));
  const localize = (key) => ({ 'component.weather.entity_component._.state.rainy': '下雨' })[key] || '';
  const traditional = makeCard({ locale: 'zh-Hant' }, { language: 'zh-Hans', localize });
  assert.equal(traditional.localizeCondition('rainy'), traditional.ll('rainy'));
});

test('review: the sun-entity fallback takes the transitions in order', () => {
  // No coordinates, so the sun entity decides. It is day: setting comes first.
  const card = makeCard({ timezone: 'UTC' });
  card._hass.config = { time_zone: 'UTC' };
  card.sun = { state: 'above_horizon', attributes: {
    next_setting: '2026-06-21T20:00:00Z', next_rising: '2026-06-22T04:00:00Z',
  } };
  const at = (iso) => card.isForecastSlotDaytime(new Date(iso), { timeZone: 'UTC' });
  assert.equal(at('2026-06-21T15:00:00Z'), true);
  assert.equal(at('2026-06-21T23:00:00Z'), false);
  assert.equal(at('2026-06-22T10:00:00Z'), true);
  // Beyond both transitions, by time of day.
  assert.equal(at('2026-06-23T02:00:00Z'), false);
  assert.equal(at('2026-06-23T12:00:00Z'), true);
  // Polar day: the next setting is weeks away, so every hourly slot is day.
  card.sun = { state: 'above_horizon', attributes: { next_setting: '2026-07-20T22:00:00Z', next_rising: '2026-07-21T01:00:00Z' } };
  assert.equal(at('2026-06-22T00:00:00Z'), true);
});

test('review: the temperature gradient runs right to left on a reversed scale', () => {
  const card = makeCard();
  const stops = (reverse) => {
    const recorded = [];
    const ctx = { createLinearGradient: () => ({ addColorStop: (offset, color) => recorded.push([offset, color]) }) };
    card.createTemperatureGradient([0, 40], '°C', ctx, { left: 0, right: 100 }, null, 1, reverse);
    return recorded;
  };
  const cold = card.getTemperatureColorWithRange(0, '°C', null);
  assert.deepEqual(stops(false)[0], [0, cold]);
  assert.deepEqual(stops(true)[0], [1, cold]);
});

test('review: keyboard and assistive clicks run the configured action, pointer clicks do not repeat it', () => {
  const card = makeCard({ hold_action: { action: 'more-info' } });
  const fired = [];
  card._fire = (type, detail) => fired.push(detail.action);
  const key = { key: 'Enter', repeat: false, preventDefault() {} };
  card._onActionKeyDown(key);
  card._onActionKeyDown({ ...key, repeat: true });
  assert.deepEqual(fired, ['hold'], 'only a hold action: Enter runs it, key repeat does not');

  fired.length = 0;
  card._onActionClick({ detail: 0 });
  assert.deepEqual(fired, ['hold'], 'a screen-reader click with no pointer events');
  card._lastPointerUp = Date.now();
  card._onActionClick({ detail: 0 });
  card._onActionClick({ detail: 1 });
  assert.deepEqual(fired, ['hold'], 'clicks after a pointer gesture are not doubled');

  assert.equal(makeCard({ tap_action: { action: 'more-info' }, hold_action: { action: 'more-info' } }).primaryAction(), 'tap');
  assert.equal(makeCard({ locale: 'en' }).forecastLabel(), 'Forecast: Daily');
});

test('a compass name gets the same arrow as its bearing in degrees', () => {
  const names = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  names.forEach((name, i) => {
    assert.equal(getWindDirIcon(name), getWindDirIcon(i * 22.5), name);
  });
  // The arrow shows where the wind blows to: a north wind points south.
  assert.equal(getWindDirIcon('N'), 'arrow-down');
  assert.equal(getWindDirIcon('WNW'), 'arrow-bottom-right');
});

test('the wind forecast names the direction under the arrow, unless turned off', () => {
  const card = makeCard({ forecast: { type: 'daily' } });
  card.forecasts = [
    { datetime: '2026-11-03T20:00:00Z', wind_bearing: 344.9, wind_speed: 10 },
    { datetime: '2026-11-04T20:00:00Z', wind_bearing: 95.1 },
    { datetime: '2026-11-05T20:00:00Z', wind_speed: 4 },
  ];
  const labels = (c) => {
    const strings = renderWind(c).strings.join('');
    const values = JSON.stringify(renderWind(c).values, (k, v) => (typeof v === 'function' ? undefined : v));
    return { hasClass: strings.includes('wind-dir-label') || values.includes('wind-dir-label'), values };
  };
  const shown = labels(card);
  assert.ok(shown.hasClass);
  // Compact names: N-NW becomes NNW; the slot without a bearing has no label.
  assert.ok(shown.values.includes('"NNW"') && shown.values.includes('"E"'));
  assert.equal(getWindDirLabel(card, 344.9), 'NNW');
  assert.equal(getWindDirLabel(card, undefined), null);

  const hidden = makeCard({ forecast: { type: 'daily', show_wind_direction: false } });
  hidden.forecasts = card.forecasts;
  assert.ok(!labels(hidden).hasClass);
});

test('review: taps far apart are two taps, not a double tap', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { GestureDetector, DOUBLE_TAP_MS } = actions;
  const fired = [];
  const g = new GestureDetector((action) => fired.push(action), () => ({ hold: false, doubleTap: true }));

  // Current conditions, then the chart: the first tap runs at once, the second
  // still waits for a possible double tap of its own.
  g.down(100, 40); g.up(); g.down(100, 300); g.up();
  assert.deepEqual(fired, ['tap']);
  t.mock.timers.tick(DOUBLE_TAP_MS);
  assert.deepEqual(fired, ['tap', 'tap']);

  fired.length = 0;
  g.down(100, 300); g.up(); g.down(110, 310); g.up();
  assert.deepEqual(fired, ['double_tap'], 'a second tap close by is a double tap');
});

test('review: the bundle keeps the icon license notices', async () => {
  const { readFileSync } = await import('node:fs');
  const bundle = readFileSync(new URL('../dist/weather-chart-card-ha.js', import.meta.url), 'utf8');
  assert.match(bundle, /Copyright \(c\) 2020 Bas Milius/);
  assert.match(bundle, /Permission is hereby granted/);
  assert.match(bundle, /amCharts/);
  assert.match(bundle, /creativecommons\.org\/licenses\/by\/4\.0/);
});

test('review: a failed icon import leaves the existing icons alone', async () => {
  const { mkdtempSync, mkdirSync, writeFileSync, readdirSync, readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  const { importIcons, AMCHARTS_MAPPING } = await import('../scripts/import-amcharts.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'wcc-icons-'));
  const target = join(dir, 'icons3');
  mkdirSync(target);
  writeFileSync(join(target, 'clear-day.svg'), 'kept');

  // A wrong download path, then a download missing one file.
  assert.throws(() => importIcons(join(dir, 'nowhere'), target));
  const source = join(dir, 'amcharts', 'animated');
  mkdirSync(source, { recursive: true });
  const files = [...new Set(Object.values(AMCHARTS_MAPPING))];
  for (const file of files.slice(1)) {
    writeFileSync(join(source, `${file}.svg`), '<svg viewbox="0 0 64 64"></svg>');
  }
  assert.throws(() => importIcons(source, target));
  assert.deepEqual(readdirSync(target), ['clear-day.svg']);
  assert.equal(readFileSync(join(target, 'clear-day.svg'), 'utf8'), 'kept');

  // With every file present the folder is replaced.
  writeFileSync(join(source, `${files[0]}.svg`), '<svg viewbox="0 0 64 64"></svg>');
  importIcons(source, target);
  assert.equal(readdirSync(target).length, Object.keys(AMCHARTS_MAPPING).length);
});

test('last_changed_source picks the Home Assistant timestamp, falling back to last_changed', () => {
  const weather = {
    state: 'sunny',
    last_changed: '2026-11-10T08:00:00Z',
    last_updated: '2026-11-10T11:50:00Z',
    last_reported: '2026-11-10T11:55:00Z',
    attributes: {},
  };
  const stamp = (config, entity = weather) => {
    const card = makeCard(config);
    card.weather = entity;
    return lastChangedTimestamp(card);
  };
  assert.equal(stamp({}), weather.last_changed);
  assert.equal(stamp({ last_changed_source: 'changed' }), weather.last_changed);
  assert.equal(stamp({ last_changed_source: 'updated' }), weather.last_updated);
  assert.equal(stamp({ last_changed_source: 'reported' }), weather.last_reported);
  // Older Home Assistant versions send no last_reported.
  const older = { ...weather };
  delete older.last_reported;
  assert.equal(stamp({ last_changed_source: 'reported' }, older), weather.last_changed);
  assert.equal(stamp({ last_changed_source: 'bogus' }), weather.last_changed);
});

test('sun times come from sun.sun unless the card has its own location', () => {
  const home = { latitude: 52.37, longitude: 4.9, time_zone: 'Europe/Amsterdam', unit_system: { length: 'km', temperature: '°C' } };
  const sun = { state: 'above_horizon', attributes: {
    next_rising: '2026-11-11T06:47:13+00:00', next_setting: '2026-11-10T15:58:41+00:00',
  } };
  const card = (config, sunEntity) => {
    const c = makeCard(config, { config: home });
    c.sun = sunEntity;
    return c;
  };
  const isValidPair = (times) => times
    && times.sunrise instanceof Date && !Number.isNaN(times.sunrise.getTime())
    && times.sunset instanceof Date && !Number.isNaN(times.sunset.getTime());

  // No custom location: Home Assistant's own (astral) times, unchanged.
  const fromHa = card({}, sun).getSunTimes();
  assert.equal(fromHa.sunrise.toISOString(), '2026-11-11T06:47:13.000Z');
  assert.equal(fromHa.sunset.toISOString(), '2026-11-10T15:58:41.000Z');

  // A custom location keeps the card's own calculation, even with sun.sun present.
  const tokyo = { sun_latitude: 35.68, sun_longitude: 139.69, sun_timezone: 'Asia/Tokyo' };
  const custom = card(tokyo, sun).getSunTimes();
  assert.ok(isValidPair(custom));
  assert.notEqual(custom.sunrise.toISOString(), fromHa.sunrise.toISOString());

  // A custom location still renders without a sun.sun entity.
  assert.ok(isValidPair(card(tokyo, null).getSunTimes()));

  // sun.sun unavailable or missing: fall back to the home coordinates, never "Invalid Date".
  assert.ok(isValidPair(card({}, { state: 'unavailable', attributes: {} }).getSunTimes()));
  assert.ok(isValidPair(card({}, { state: 'unavailable' }).getSunTimes()));
  assert.ok(isValidPair(card({}, null).getSunTimes()));

  // Nothing to compute from: no row at all.
  const bare = makeCard({}, { config: { time_zone: 'UTC', unit_system: { length: 'km', temperature: '°C' } } });
  bare.sun = null;
  assert.equal(bare.getSunTimes(), null);
});

test('#61 description_attribute reads an attribute, falling back to the weather description', () => {
  const states = {
    'weather.home': { state: 'sunny', attributes: { description: 'Weather text', summary: 'Own summary' } },
    'sensor.owm_summary': { state: '2026-11-10T12:00:00+00:00', attributes: { content: 'Rain from 15:00, clearing tonight.' } },
    'sensor.plain': { state: 'Plain state text', attributes: {} },
    'sensor.down': { state: 'unavailable', attributes: { content: '' } },
  };
  const read = (config) => {
    const card = makeCard(config, { states });
    return card.readDescription(card._hass, states['weather.home'].attributes.description);
  };
  // Unchanged: no options, or an entity without an attribute.
  assert.equal(read({}), 'Weather text');
  assert.equal(read({ description: 'sensor.plain' }), 'Plain state text');
  // The attribute of the description entity, even when its state is a timestamp.
  assert.equal(read({ description: 'sensor.owm_summary', description_attribute: 'content' }), 'Rain from 15:00, clearing tonight.');
  // No description entity: the attribute comes from the weather entity itself.
  assert.equal(read({ description_attribute: 'summary' }), 'Own summary');
  // Missing entity, missing attribute or empty value: the weather description.
  assert.equal(read({ description: 'sensor.gone', description_attribute: 'content' }), 'Weather text');
  assert.equal(read({ description: 'sensor.owm_summary', description_attribute: 'nope' }), 'Weather text');
  assert.equal(read({ description: 'sensor.down', description_attribute: 'content' }), 'Weather text');
});

test('a missing last_changed timestamp does not break the card', () => {
  for (const show_last_changed of [false, true]) {
    const card = makeCard({ show_last_changed });
    card.weather = { state: 'sunny', attributes: {} };
    assert.doesNotThrow(() => renderLastUpdated(card));
  }
});

test('the editor asks the shown forecast whether it carries precipitation probability', async () => {
  const Editor = customElements.get('weather-chart-card-ha-editor');
  const subscriptions = [];
  const hass = { states: {}, connection: { subscribeMessage(callback, message) {
    const entry = { callback, message, closed: false };
    subscriptions.push(entry);
    return Promise.resolve(() => { entry.closed = true; });
  } } };
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));
  const editor = new Editor();
  editor.setConfig({ entity: 'weather.home', forecast: { type: 'hourly', hourly_entity: 'weather.hourly' } });
  editor.hass = hass;

  editor._probeProbability();
  assert.equal(subscriptions.length, 1);
  assert.deepEqual(subscriptions[0].message, { type: 'weather/subscribe_forecast', forecast_type: 'hourly', entity_id: 'weather.hourly' });
  assert.equal(editor._hasProbability, undefined); // unknown: switches stay usable
  // An empty first push is not an answer yet.
  subscriptions[0].callback({ forecast: [] });
  assert.equal(editor._hasProbability, undefined);
  subscriptions[0].callback({ forecast: [{ precipitation: 1 }, { precipitation_probability: null }] });
  assert.equal(editor._hasProbability, false);
  await flush();
  assert.ok(subscriptions[0].closed, 'one-shot: the subscription closes after the answer');

  // Same entity and type: no new subscription.
  editor._probeProbability();
  assert.equal(subscriptions.length, 1);

  // Another forecast type asks again.
  editor.setConfig({ entity: 'weather.home', forecast: { type: 'daily' } });
  editor._probeProbability();
  assert.equal(subscriptions.length, 2);
  assert.equal(subscriptions[1].message.entity_id, 'weather.home');
  subscriptions[1].callback({ forecast: [{ precipitation_probability: 40 }] });
  assert.equal(editor._hasProbability, true);

  // An entity without that forecast type rejects; the answer stays unknown.
  const rejecting = { states: {}, connection: { subscribeMessage: () => Promise.reject(new Error('not supported')) } };
  const other = new Editor();
  other.setConfig({ entity: 'weather.none' });
  other.hass = rejecting;
  other._probeProbability();
  await flush();
  assert.equal(other._hasProbability, undefined);
});

// Visible text of a Lit template, without rendering it.
function templateText(value) {
  if (Array.isArray(value)) return value.map(templateText).join('');
  if (value && value.strings) {
    return value.strings.map((s, i) => s + (i < value.values.length ? templateText(value.values[i]) : '')).join('');
  }
  return value === null || value === undefined || ['function', 'symbol'].includes(typeof value) ? '' : String(value);
}
const plainText = (template) => templateText(template).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

// A card with a weather entity and forecast, as `set hass` leaves it.
function makeWeatherCard({ config = {}, attributes = {}, forecasts = [], hass = {} } = {}) {
  const card = makeCard(config, hass);
  card.weather = { state: 'partlycloudy', attributes: { temperature_unit: '°C', wind_speed_unit: 'km/h', pressure_unit: 'hPa', ...attributes } };
  card.unitSpeed = card.config.units.speed || card.weather.attributes.wind_speed_unit;
  card.unitTemperature = card.config.units.temperature || '°C';
  card.unitPressure = 'hPa';
  card.language = 'en';
  card.forecasts = forecasts;
  card.forecastItems = forecasts.length;
  return card;
}

test('wind speed in ft/s is converted', () => {
  assert.equal(convertWindSpeed(100, 'km/h', 'ft/s'), 110);
  assert.equal(convertWindSpeed(100, 'm/s', 'ft/s'), 30);
  assert.equal(convertWindSpeed(100, 'ft/s', 'km/h'), 91);
  assert.equal(convertWindSpeed(100, 'Bft', 'ft/s'), 11);
  assert.match(getWindWarningColor(100, 'ft/s', true), /error-color/);
});

test('a forecast without wind values (null) shows no wind', () => {
  const none = { datetime: '2026-12-22T11:00:00Z', wind_speed: null, wind_bearing: null };
  assert.equal(plainText(renderWind(makeWeatherCard({ forecasts: [none] }))), '');
  // A single gap keeps its empty column.
  const mixed = templateText(renderWind(makeWeatherCard({ forecasts: [none, { ...none, wind_speed: 0 }] })));
  assert.equal(mixed.match(/class="wind-detail"/g).length, 2);
  assert.equal(mixed.match(/class="wind-speed"/g).length, 1);
});

test('a missing forecast high is a gap, not 0', () => {
  const forecasts = [{ temperature: null, templow: 1 }, { templow: 1 }, { temperature: 0, templow: -1 }];
  assert.deepEqual(makeWeatherCard({ forecasts }).computeForecastData().tempHigh, [null, null, 0]);
  const fahrenheit = makeWeatherCard({ forecasts, config: { units: { temperature: '°F' } } });
  assert.deepEqual(fahrenheit.computeForecastData().tempHigh, [null, null, 32]);
});

test('a missing high adds no color to the temperature gradient', () => {
  const stops = [];
  const ctx = { createLinearGradient: () => ({ addColorStop: (position) => stops.push(position) }) };
  makeCard().createTemperatureGradient([20, null, 30], '°C', ctx, { left: 0, right: 100 });
  assert.deepEqual(stops, [0, 1]);
});

test('missing current values are not shown as 0 or NaN', () => {
  const card = makeWeatherCard({ config: { show_dew_point: true, show_wind_gust_speed: true, show_visibility: true, show_sun: false } });
  for (const key of ['temperature', 'humidity', 'pressure', 'uv_index', 'windSpeed', 'windDirection', 'dew_point', 'wind_gust_speed', 'visibility']) {
    card[key] = null;
  }
  assert.match(plainText(renderMain(card)), /^-- °C/);
  assert.equal(plainText(renderAttributes(card)), '');
  card.temperature = 0;
  assert.match(plainText(renderMain(card)), /^0 °C/);
});

test('the current icon follows the home location when sun.sun has no usable state', () => {
  for (const sun of [null, { state: 'unknown', attributes: {} }, { state: 'unavailable', attributes: {} }]) {
    for (const isDay of [true, false, null]) {
      const card = makeWeatherCard();
      card.sun = sun;
      card.isDaytimeAt = () => isDay;
      assert.equal(currentCondition(card).sunState, isDay === false ? 'below_horizon' : 'above_horizon');
    }
  }
});

test('an invalid timezone falls back to the Home Assistant one', () => {
  const hass = { config: { time_zone: 'Europe/Berlin', latitude: 52, longitude: 13, unit_system: { length: 'km', temperature: '°C' } } };
  const card = makeWeatherCard({ config: { timezone: 'Mars/Base', sun_timezone: 'Nope', forecast: { type: 'hourly' } }, hass,
    forecasts: [{ datetime: '2026-12-22T11:00:00Z', condition: 'sunny' }] });
  assert.equal(card.getTimezone(), 'Europe/Berlin');
  assert.equal(card.getSunTimezone(), 'Europe/Berlin');
  assert.doesNotThrow(() => renderSun(card));
  assert.doesNotThrow(() => renderForecastConditionIcons(card));
  card.config.timezone = 'Asia/Tokyo';
  assert.equal(card.getTimezone(), 'Asia/Tokyo');
  assert.equal(card.getSunTimezone(), 'Asia/Tokyo');
});

test('#82 a forecast without precipitation amounts falls back to probability', () => {
  const chance = { precipitation_probability: 70 };
  const type = (forecasts, forecast = {}) => makeWeatherCard({ forecasts, config: { forecast } }).getPrecipitationType();
  assert.equal(type([chance, { ...chance, precipitation: null }]), 'probability');
  assert.deepEqual(makeWeatherCard({ forecasts: [chance] }).computeForecastData().precip, [70]);
  // Any amount, even 0, means the integration reports amounts.
  assert.equal(type([chance, { ...chance, precipitation: 0 }]), 'rainfall');
  // Nothing to fall back to.
  assert.equal(type([{ temperature: 1 }]), 'rainfall');
  assert.equal(type([]), 'rainfall');
  // The probability is already on the chart as a line.
  assert.equal(type([chance], { show_probability_line: true }), 'rainfall');
  assert.equal(type([{ precipitation: 2 }], { precipitation_type: 'probability' }), 'probability');
});

test('#82 the editor notes a forecast without precipitation amounts', () => {
  const Editor = customElements.get('weather-chart-card-ha-editor');
  const answer = (forecast) => {
    const editor = new Editor();
    editor.setConfig({ entity: 'weather.home' });
    editor.hass = { states: {}, connection: { subscribeMessage(callback) {
      callback({ forecast });
      return Promise.resolve(() => {});
    } } };
    editor._probeProbability();
    return plainText(precipitationNote(editor));
  };
  assert.match(answer([{ precipitation_probability: 40 }]), /no precipitation amount/);
  assert.equal(answer([{ precipitation_probability: 40, precipitation: 0 }]), '');
  assert.equal(plainText(precipitationNote(new Editor())), ''); // not known yet
});

test('#77 gradient colors stay readable on light and dark cards', () => {
  const luminance = (rgb) => {
    const [r, g, b] = rgb.map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a, b) => {
    const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (light + 0.05) / (dark + 0.05);
  };
  const card = makeCard();
  for (const [light, background] of [[true, [255, 255, 255]], [false, [28, 28, 28]]]) {
    card._lightBackground = light;
    for (const range of [null, { min: -10, max: 35 }]) {
      const colors = new Set();
      for (let temp = -15; temp <= 40; temp += 0.5) {
        const color = card.getTemperatureColorWithRange(temp, '°C', range);
        colors.add(color);
        const ratio = contrast(color.match(/[\d.]+/g).slice(0, 3).map(Number), background);
        assert.ok(ratio >= 3, `${temp}°C ${color} on ${background}: ${ratio.toFixed(2)}`);
      }
      if (!range) assert.equal(colors.size, 6);
    }
  }
  // Dark cards keep the original yellow.
  assert.equal(card.getTemperatureColorWithRange(24, '°C', null), 'rgba(255, 241, 118, 1.0)');
});

// Text of the current values with custom sensors, through the real `set hass`.
function sensorCardText(sensors, { units = {}, attributes = {}, config = {} } = {}) {
  const card = new WeatherChartCard();
  card.syncForecastSubscriptions = () => {};
  card.setConfig({
    entity: 'weather.home', units, locale: 'en', show_sun: false, show_feels_like: true, show_dew_point: true, show_wind_gust_speed: true,
    ...Object.fromEntries(Object.keys(sensors).map((key) => [key, `sensor.${key}`])),
    ...config,
  });
  card.hass = {
    language: 'en',
    config: { time_zone: 'UTC', unit_system: { length: 'km', temperature: '°C' } },
    states: {
      'weather.home': { state: 'sunny', attributes: {
        temperature: 20, apparent_temperature: 19, dew_point: 10, temperature_unit: '°C',
        pressure: 1000, pressure_unit: 'hPa', wind_speed: 36, wind_gust_speed: 72, wind_speed_unit: 'km/h', ...attributes,
      } },
      ...Object.fromEntries(Object.entries(sensors).map(([key, [state, unit]]) =>
        [`sensor.${key}`, { state, attributes: unit ? { unit_of_measurement: unit } : {} }])),
    },
  };
  return `${plainText(renderMain(card))} ${plainText(renderAttributes(card))}`;
}

test('custom sensors are converted from their own unit', () => {
  const sensors = {
    temp: ['68', '°F'], feels_like: ['50', '°F'], dew_point: ['41', '°F'],
    press: ['30', 'inHg'], windspeed: ['5', 'm/s'], wind_gust_speed: ['10', 'm/s'],
  };
  const text = sensorCardText(sensors);
  assert.match(text, /^20 °C/);
  assert.match(text, /Feels like 10°C/i);
  assert.match(text, /1016 hPa 5 °C 18 km\/h 36 km\/h$/);

  // With display units set, and already in the sensors' unit: shown unchanged.
  const own = sensorCardText(sensors, { units: { temperature: '°F', pressure: 'inHg', speed: 'm/s' } });
  assert.match(own, /^68 °F/);
  assert.match(own, /Feels like 50°F/i);
  assert.match(own, /30\.00 inHg 41 °F 5 m\/s 10 m\/s$/);
});

test('humidity is rounded to one decimal at most', () => {
  for (const [state, shown] of [['45.2999992370605', '45.3'], ['45.04', '45'], ['45', '45'], ['0', '0']]) {
    assert.ok(sensorCardText({ humid: [state, '%'] }).includes(` ${shown} % `), state);
  }
  // The weather entity's own humidity too, and text that is not a number stays as it is.
  assert.match(sensorCardText({}, { attributes: { humidity: 61.666666 } }), / 61\.7 % /);
  assert.match(sensorCardText({ humid: ['high', undefined] }), / high % /);
});

test('each custom sensor uses its own unit, the other values the weather entity\'s', () => {
  const text = sensorCardText({ windspeed: ['5', 'm/s'] }, { units: { speed: 'mph', temperature: '°F' } });
  assert.match(text, /^68 °F/);
  assert.match(text, /1000 hPa 50 °F 11 mph 45 mph$/);
});

test('without a usable sensor unit the weather entity\'s unit applies', () => {
  const options = { units: { temperature: '°F', speed: 'm/s' } };
  for (const unit of [undefined, 'whatever']) {
    const text = sensorCardText({ temp: ['10', unit], windspeed: ['18', unit], press: ['990', unit] }, options);
    assert.match(text, /^50 °F/);
    assert.match(text, /990 hPa 50 °F 5 m\/s 20 m\/s$/);
  }
  // An unavailable sensor falls back to the entity's value, so to its unit too.
  assert.match(sensorCardText({ windspeed: ['unavailable', 'mph'] }), / 36 km\/h 72 km\/h$/);
});

test('grid options: full width, auto rows, and a minimum that follows the visible parts', () => {
  const minRows = (config) => makeCard(config).getGridOptions().min_rows;
  assert.deepEqual(makeCard().getGridOptions(), { columns: 12, rows: 'auto', min_columns: 6, min_rows: 7 });
  assert.equal(minRows({ title: '', show_main: false }), 4);
  assert.equal(minRows({ title: '', show_forecast: false }), 5);
  assert.ok(minRows({ show_attributes: false }) < minRows({}));
  assert.ok(minRows({ main_icon_size: 400, title: '' }) > minRows({ title: '' }));
  // The chart gives way in a fixed cell, so its configured height does not raise the minimum.
  assert.equal(minRows({ forecast: { chart_height: 600 } }), minRows({}));
  // Values a hand-written config or the editor can leave behind.
  assert.equal(minRows({ main_icon_size: '', icons_size: 'x', forecast: { chart_height: null } }), minRows({}));
});

test('card size follows the visible parts and the chart height', () => {
  const size = (config) => makeCard(config).getCardSize();
  assert.equal(size({}), 11); // about 513px, in units of 50px
  assert.equal(size({ title: '', show_main: false }), 6);
  assert.equal(size({ forecast: { chart_height: 380 } }), size({}) + 4);
});

test('only a fixed row count in a Sections grid makes the card fill its cell', () => {
  const fills = (config, layout = 'grid') => fillsGridCell(makeCard(config).config, layout);
  assert.equal(fills({ grid_options: { rows: 8 } }), true);
  assert.equal(fills({ layout_options: { grid_rows: 8 } }), true);
  assert.equal(fills({}), false);
  assert.equal(fills({ grid_options: { rows: 'auto' } }), false);
  // Home Assistant ignores layout_options once grid_options exists.
  assert.equal(fills({ grid_options: { columns: 6 }, layout_options: { grid_rows: 8 } }), false);
  assert.equal(fills({ grid_options: { rows: 8 } }, null), false);
});

// A connected card's `set hass`, counting the full passes and the forecast syncs.
function makeUpdatingCard(config = {}) {
  const card = new WeatherChartCard();
  card.setConfig({ entity: 'weather.home', ...config });
  const counts = { renders: 0, syncs: 0 };
  // Lit calls this for every property set, then asks hasChanged() whether to render.
  card.requestUpdate = (name, oldValue, options) => {
    if (name === undefined || (options.hasChanged || ((value, old) => value !== old))(card[name], oldValue)) counts.renders += 1;
  };
  card.syncForecastSubscriptions = () => { counts.syncs += 1; };
  const base = {
    states: {
      'weather.home': { state: 'sunny', attributes: { temperature: 20 } },
      'sensor.other': { state: '1', attributes: {} },
      'sensor.rain': { state: '1', attributes: {} },
    },
    language: 'en', config: { time_zone: 'UTC', unit_system: {} }, themes: { theme: 'default' }, connection: {},
  };
  const change = (id, state) => ({ ...base, states: { ...base.states, [id]: { state, attributes: { temperature: 21 } } } });
  return { card, counts, base, change };
}

test('an update that touches none of the card\'s entities does no work', () => {
  const { card, counts, base, change } = makeUpdatingCard();
  card.hass = base;
  assert.equal(counts.syncs, 1);
  counts.renders = 0;
  const unrelated = change('sensor.other', '2');
  card.hass = unrelated;
  assert.deepEqual(counts, { renders: 0, syncs: 1 });
  // The newest object is kept all the same, for later reads.
  assert.equal(card._hass, unrelated);

  card.hass = change('weather.home', 'rainy');
  assert.equal(counts.syncs, 2);
  assert.ok(counts.renders > 0);
  assert.equal(card.temperature, 21);
});

test('every entity in the config, and what Home Assistant sends along, counts as a change', () => {
  const uses = (config) => {
    const { card, counts, base, change } = makeUpdatingCard(config);
    card.hass = base;
    card.hass = change('sensor.rain', '2');
    return counts.syncs === 2;
  };
  assert.equal(uses({}), false);
  for (const key of ['temp', 'feels_like', 'description', 'press', 'humid', 'uv', 'winddir', 'windspeed', 'dew_point', 'wind_gust_speed', 'visibility']) {
    assert.equal(uses({ [key]: 'sensor.rain' }), true, key);
  }
  assert.equal(uses({ entities: ['sensor.rain'] }), true);
  assert.equal(uses({ entities: [{ entity: 'sensor.rain' }] }), true);
  assert.equal(uses({ forecast: { daily_entity: 'sensor.rain' } }), true);
  assert.equal(uses({ forecast: { hourly_entity: 'sensor.rain' } }), true);
  assert.equal(uses({ forecast: { extra_rows: [{ entity: 'sensor.rain' }] } }), true);

  for (const part of [{ language: 'de' }, { themes: { theme: 'dark' } }, { config: { time_zone: 'Asia/Tokyo', unit_system: {} } }, { connection: {} }, { localize: () => '' }]) {
    const { card, counts, base } = makeUpdatingCard();
    card.hass = base;
    card.hass = { ...base, ...part };
    assert.equal(counts.syncs, 2, Object.keys(part)[0]);
  }
});

test('a skipped update never leaves the card stale', (t) => {
  const { card, counts, base } = makeUpdatingCard();
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  card.hass = base;
  card.hass = { ...base };
  assert.equal(counts.syncs, 1);
  // Relative times and day/night move on without any entity changing.
  t.mock.timers.tick(60_000);
  card.hass = { ...base };
  assert.equal(counts.syncs, 2);
  // A new config reads its entities from the next update.
  card.setConfig({ entity: 'weather.home', temp: 'sensor.rain' });
  card.hass = { ...base };
  assert.equal(counts.syncs, 3);
  assert.equal(card.temperature, '1');
  // Leaving the view closes the forecast subscriptions; coming back reopens them.
  card.disconnectedCallback();
  card.hass = { ...base };
  assert.equal(counts.syncs, 4);
});

test('#69 own entities show name, icon and value', () => {
  const states = {
    'sensor.rain_day': { state: '12.345', attributes: { friendly_name: 'Rain today', unit_of_measurement: 'mm', icon: 'mdi:weather-pouring' } },
    'sensor.rain_week': { state: '40', attributes: { friendly_name: 'Rain week', unit_of_measurement: 'mm', last_reset: 'Monday' } },
    'sensor.down': { state: 'unavailable', attributes: { friendly_name: 'Rain month', unit_of_measurement: 'mm' } },
    'binary_sensor.window': { state: 'off', attributes: { friendly_name: 'Window' } },
  };
  const text = (entities, config = {}, hass = {}) => plainText(renderOwnEntities(makeCard({ entities, ...config }, { states, ...hass })));
  assert.equal(text(['sensor.rain_day']), 'Rain today 12.345 mm');
  assert.equal(text([{ entity: 'sensor.rain_day', name: 'Today', decimals: 1 }, 'sensor.rain_week']), 'Today 12.3 mm Rain week 40 mm');
  assert.equal(text([{ entity: 'sensor.rain_day', name: '', unit: 'l/m²' }]), '12.345 l/m²');
  assert.equal(text([{ entity: 'sensor.rain_week', attribute: 'last_reset' }]), 'Rain week Monday');
  // An entity that is down, or misspelled, keeps its place.
  assert.equal(text(['sensor.down', 'sensor.typo']), 'Rain month -- sensor.typo --');
  // Home Assistant's own formatting: precision, translated states.
  assert.equal(text(['binary_sensor.window'], {}, { formatEntityState: () => 'Closed' }), 'Window Closed');
  // Part of the current conditions, but not of their attributes row.
  assert.equal(text(['sensor.rain_week'], { show_main: false }), '');
  assert.equal(text(['sensor.rain_week'], { show_attributes: false }), 'Rain week 40 mm');
  // Nothing usable in the option.
  for (const entities of [undefined, null, [], 'sensor.rain_day', [null, {}, 5]]) assert.equal(text(entities), '');
  assert.equal(text([{ entity: 'sensor.rain_day', decimals: 500 }]), 'Rain today 12.345 mm');
});

test('#69 own entities raise the minimum size', () => {
  const size = (entities) => makeCard({ entities }).getCardSize();
  assert.ok(size(['a.a', 'a.b', 'a.c', 'a.d']) > size([]));
  assert.ok(makeCard({ entities: ['a.a', 'a.b', 'a.c', 'a.d'] }).getGridOptions().min_rows > makeCard().getGridOptions().min_rows);
});

test('#69 picking entities in the editor keeps names and icons written in YAML', () => {
  const named = { entity: 'sensor.a', name: 'A', icon: 'mdi:water' };
  assert.deepEqual(withEntityIds({ entities: [named, 'sensor.b'] }, ['sensor.b', 'sensor.a', 'sensor.c']).entities, ['sensor.b', named, 'sensor.c']);
  // The same entity twice, with different attributes.
  const twice = [{ entity: 'sensor.a', attribute: 'x' }, { entity: 'sensor.a', attribute: 'y' }];
  assert.deepEqual(withEntityIds({ entities: twice }, ['sensor.a', 'sensor.a']).entities, twice);
  assert.equal('entities' in withEntityIds({ entities: ['sensor.b'] }, []), false);
});
