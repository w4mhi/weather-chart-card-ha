import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { after, before, test } from 'node:test';
import { chromium } from 'playwright';

const localeSource = readFileSync(new URL('../src/locale.js', import.meta.url), 'utf8');
const { default: locale } = await import('data:text/javascript;base64,' + Buffer.from(localeSource).toString('base64'));
const bundle = readFileSync(new URL('../dist/weather-chart-card-ha.js', import.meta.url), 'utf8');
let browser;
before(async () => {
  browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined) });
});
after(async () => { await browser?.close(); });

for (const {name, forecast, expected} of [
  {name:'defaults', forecast:{}, expected:[[], [5, 5]]},
  {name:'solid', forecast:{temperature1_line_style:'solid', temperature2_line_style:'solid'}, expected:[[], []]},
  {name:'dashed', forecast:{temperature1_line_style:'dashed', temperature2_line_style:'dashed'}, expected:[[5, 5], [5, 5]]},
  {name:'independent', forecast:{temperature1_line_style:'dashed', temperature2_line_style:'solid'}, expected:[[5, 5], []]},
  {name:'invalid values', forecast:{temperature1_line_style:'unknown', temperature2_line_style:null}, expected:[[], [5, 5]]},
]) {
  test('temperature line styles: ' + name, async () => {
    const page = await browser.newPage();
    page.on('pageerror', error => console.error(error.message));
    try {
      await page.route('**/*', route => route.fulfill({contentType:'text/html', body:'<!doctype html><html></html>'}));
      await page.goto('http://line-style.test/');
      await page.addScriptTag({content:bundle});
      await page.evaluate(forecast => {
        const card = document.createElement('weather-chart-card-ha');
        card.setConfig({entity:'weather.home', show_main:false, forecast:{condition_icons:false, show_wind_forecast:false, disable_animation:true, ...forecast}});
        card.hass = {
          language:'en', config:{time_zone:'UTC', unit_system:{temperature:'°C'}},
          states:{'weather.home':{state:'sunny', last_changed:'2026-10-18T11:00:00Z', attributes:{temperature:20, temperature_unit:'°C', supported_features:3}}},
          connection:{subscribeMessage(callback) {
            setTimeout(() => callback({forecast:[{datetime:'2026-10-18T12:00:00Z', temperature:20, templow:10, precipitation:0}]}), 0);
            return Promise.resolve(() => {});
          }},
        };
        document.body.append(card);
        window.card = card;
      }, forecast);
      await page.waitForFunction(() => window.card.forecastChart);
      const actual = await page.evaluate(() => window.card.forecastChart.data.datasets.slice(0, 2).map(dataset => dataset.borderDash || []));
      assert.deepEqual(actual, expected);
    } finally { await page.close(); }
  });
}

for (const {name, forecast, expected} of [
  {name:'default', forecast:{}, expected:{display:'true', text:'0.4 mm', box:true}},
  {name:'compact', forecast:{compact_precipitation_labels:true}, expected:{display:'auto', text:'0.4', box:false}},
  {name:'compact keeps probability %', forecast:{compact_precipitation_labels:true, precipitation_type:'probability'}, expected:{display:'auto', text:'60 %', box:false}},
]) {
  test('compact precipitation labels: ' + name, async () => {
    const page = await browser.newPage();
    page.on('pageerror', error => console.error(error.message));
    try {
      await page.route('**/*', route => route.fulfill({contentType:'text/html', body:'<!doctype html><html></html>'}));
      await page.goto('http://precip-labels.test/');
      await page.addScriptTag({content:bundle});
      await page.evaluate(forecast => {
        const card = document.createElement('weather-chart-card-ha');
        card.setConfig({entity:'weather.home', show_main:false, forecast:{condition_icons:false, show_wind_forecast:false, disable_animation:true, ...forecast}});
        card.hass = {
          language:'en', config:{time_zone:'UTC', unit_system:{temperature:'°C', length:'km'}},
          states:{'weather.home':{state:'rainy', last_changed:'2026-10-18T11:00:00Z', attributes:{temperature:10, temperature_unit:'°C', precipitation_unit:'mm', supported_features:3}}},
          connection:{subscribeMessage(callback) {
            setTimeout(() => callback({forecast:[{datetime:'2026-10-18T12:00:00Z', temperature:10, templow:5, precipitation:0.4, precipitation_probability:60}]}), 0);
            return Promise.resolve(() => {});
          }},
        };
        document.body.append(card);
        window.card = card;
      }, forecast);
      await page.waitForFunction(() => window.card.forecastChart);
      const actual = await page.evaluate(() => {
        const dataset = window.card.forecastChart.data.datasets[2];
        const context = {dataset, dataIndex:0};
        const labels = dataset.datalabels;
        return {
          display: labels.display(context),
          text: labels.formatter(dataset.data[0], context),
          box: labels.backgroundColor !== 'transparent',
        };
      });
      assert.deepEqual(actual, expected);
    } finally { await page.close(); }
  });
}

test('card version: in the console, not on the card', async () => {
  const page = await browser.newPage();
  page.on('pageerror', error => console.error(error.message));
  const logged = [];
  page.on('console', message => logged.push(message.text()));
  const { version } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  try {
    await page.route('**/*', route => route.fulfill({contentType:'text/html', body:'<!doctype html><html></html>'}));
    await page.goto('http://card-version.test/');
    await page.addScriptTag({content:bundle});
    const text = await page.evaluate(async () => {
      const card = document.createElement('weather-chart-card-ha');
      // A config saved with the removed show_version option still works.
      card.setConfig({entity:'weather.home', show_version:true});
      card.hass = {
        language:'en', config:{time_zone:'UTC', unit_system:{temperature:'°C'}},
        states:{'weather.home':{state:'sunny', attributes:{temperature:20, temperature_unit:'°C', supported_features:3}}},
        connection:{subscribeMessage: () => Promise.resolve(() => {})},
      };
      document.body.append(card);
      await card.updateComplete;
      return card.shadowRoot.querySelector('ha-card').textContent;
    });
    assert.match(text, /20/);
    assert.ok(!text.includes(version), text);
    assert.equal(logged.filter(line => line.includes('weather-chart-card-ha') && line.includes(version)).length, 1);
  } finally { await page.close(); }
});

test('Hebrew covers every existing translation and unit, including Auto', () => {
  for (const key of Object.keys(locale.en)) assert.ok(locale.he[key], key);
  for (const key of Object.keys(locale.en.units)) assert.ok(locale.he.units[key], key);
  for (const strings of Object.values(locale)) {
    assert.ok(strings.daily);
    assert.ok(strings.hourly);
    assert.ok(strings.auto);
  }
});

for (const width of [390, 1200]) {
  for (const language of ['en', 'he-IL', 'zh-Hant']) {
    test('shipped card: ' + language + ', width ' + width, async () => {
      const direction = language.startsWith('he') ? 'rtl' : 'ltr';
      const strings = locale[language] || locale[language.split('-')[0]];
      const page = await browser.newPage({ viewport: { width, height: 844 } });
      const errors = [];
      page.on('pageerror', error => { errors.push(error.message); console.error('Browser error:', error.message); });
      try {
        await page.clock.setFixedTime(new Date('2026-10-18T12:00:00Z'));
        await page.route('**/*', route => {
          const path = new URL(route.request().url()).pathname;
          if (path === '/card.js') return route.fulfill({ contentType:'text/javascript', body:bundle });
          if (path === '/') return route.fulfill({ contentType:'text/html', body:'<!doctype html><html dir="' + direction + '" style="--direction:' + direction + '"><meta charset="utf-8"><style>body{margin:0}weather-chart-card-ha{display:block;max-width:600px;margin:auto}ha-card{display:block;background:#fff}</style><script src="/card.js"></script></html>' });
          return route.abort();
        });
        await page.goto('http://rtl.test/');
        await page.evaluate(({ language }) => {
          // Home Assistant's ha-card is a block; page CSS cannot reach it in the card's shadow root.
          customElements.define('ha-card', class extends HTMLElement {
            constructor() { super(); this.attachShadow({mode:'open'}).innerHTML = '<style>:host{display:block}</style><slot></slot>'; }
          });
          const card = document.createElement('weather-chart-card-ha');
          const forecasts = Array.from({length:5}, (_, i) => ({
            datetime: new Date(Date.UTC(2026, 9, 18 + i, 12)).toISOString(),
            temperature: 24, templow: 17, condition: 'sunny', precipitation: 2.5,
            precipitation_probability: 65, wind_speed: 15, wind_bearing: 90,
          }));
          const hass = {
            language, config: { time_zone:'UTC', unit_system:{ temperature:'\u00b0C', length:'km', wind_speed:'km/h', pressure:'hPa' } },
            states: { 'weather.home': { state:'sunny', last_changed:'2026-10-18T11:00:00Z', attributes:{
              temperature:-3, temperature_unit:'\u00b0C', humidity:65,
              pressure:1000, pressure_unit:'hPa', dew_point:-5, uv_index:4.2,
              visibility:10, visibility_unit:'km', wind_speed:15,
              wind_speed_unit:'km/h', wind_gust_speed:30, wind_bearing:90, supported_features:3,
            } } },
            connection: { subscribeMessage(callback) {
              setTimeout(() => callback({forecast:forecasts}), 0);
              return Promise.resolve(() => {});
            } },
          };
          card.setConfig({
            entity:'weather.home', title:'Weather', animated_icons:false,
            show_time:true, show_day:true, show_date:true, show_forecast_toggle:true,
            show_dew_point:true, show_visibility:true, show_wind_gust_speed:true, show_sun:false,
            units:{temperature:'\u00b0F', pressure:'mmHg', speed:'mph', visibility:'mi'},
            forecast:{condition_icons:false, disable_animation:true, show_probability:true},
          });
          card.hass = hass;
          document.body.append(card);
          window.fixture = {card, hass};
        }, {language});
        await page.waitForFunction(() => window.fixture.card.forecastChart, null, {timeout:10000});
        const result = await page.evaluate(() => {
          const card = window.fixture.card;
          card.updateClock();
          const root = card.shadowRoot;
          const rain = card.forecastChart.data.datasets[2];
          const directions = Object.fromEntries(['current-temp', 'water-percent', 'pressure', 'dew-point', 'visibility', 'uv-index', 'wind-speed-attribute', 'wind-gust-speed', 'attributes', 'chart-container', 'date-text'].map(name => [name, getComputedStyle(root.querySelector('.' + name)).direction]));
          const text = name => root.querySelector('.' + name).textContent.trim();
          return {
            directions, day:card.getLocalizedDayName(new Date('2026-10-18T12:00:00Z'), 'UTC'),
            zonedDay:card.getLocalizedDayName(new Date('2026-10-18T23:30:00Z'), 'Asia/Jerusalem'),
            date:root.querySelector('.date-text.date').textContent,
            humidity:text('water-percent'), pressure:text('pressure'), dewPoint:text('dew-point'),
            wind:text('wind-speed-attribute'), gust:text('wind-gust-speed'), visibility:text('visibility'),
            rainLabel:rain.datalabels.formatter(2.5, {dataset:rain, dataIndex:0}),
            overflow:document.documentElement.scrollWidth > innerWidth,
          };
        });
        for (const [name, actual] of Object.entries(result.directions)) {
          assert.equal(actual, ['attributes', 'date-text'].includes(name) ? direction : 'ltr', name);
        }
        const weekday = direction === 'rtl' ? 'long' : 'short';
        const formatDay = (date, timeZone) => new Intl.DateTimeFormat(language, {weekday, timeZone}).format(new Date(date)).replace(/[.\s]+$/u, '');
        const expectedDay = formatDay('2026-10-18T12:00:00Z', 'UTC');
        assert.equal(result.day, direction === 'rtl' ? expectedDay : expectedDay.toLocaleUpperCase(language));
        const zonedDay = formatDay('2026-10-18T23:30:00Z', 'Asia/Jerusalem');
        assert.equal(result.zonedDay, direction === 'rtl' ? zonedDay : zonedDay.toLocaleUpperCase(language));
        assert.equal(result.date, new Intl.DateTimeFormat(language, {day:'numeric', month:'long', timeZone:'UTC'}).format(new Date('2026-10-18T12:00:00Z')));
        assert.equal(result.humidity, '65 %');
        assert.equal(result.pressure, '750 ' + strings.units.mmHg);
        assert.equal(result.dewPoint, '23 \u00b0F');
        assert.equal(result.wind, '9 ' + strings.units.mph);
        assert.equal(result.gust, '19 ' + strings.units.mph);
        assert.equal(result.visibility, '6.2 mi');
        assert.equal(result.overflow, false);
        const lines = result.rainLabel.split('\n');
        assert.ok(lines.includes(''), 'preserve blank line between rain and probability');
        for (const line of lines.filter(Boolean)) {
          if (direction === 'rtl') assert.match(line, /^\u202B.*\u202C$/);
          else assert.doesNotMatch(line, /[\u202B\u202C]/);
        }
        const toggle = page.locator('weather-chart-card-ha .forecast-toggle');
        assert.equal((await toggle.textContent()).trim(), strings.hourly);
        await toggle.click();
        await page.waitForFunction(() => window.fixture.card.config.forecast.type === 'hourly');
        assert.equal((await toggle.textContent()).trim(), strings.daily);
        await toggle.click();
        await page.waitForFunction(() => window.fixture.card.config.forecast.type === 'daily');
        assert.equal((await toggle.textContent()).trim(), strings.hourly);
        if (direction === 'rtl') {
          const fallback = await page.evaluate(() => {
            const card = window.fixture.card;
            card.config.locale = 'he-invalid!'; // Force Intl to use the translation fallback.
            return card.getLocalizedDayName(new Date('2026-10-18T12:00:00Z'), 'UTC');
          });
          assert.equal(fallback, strings.days[0]);
        }
        await page.evaluate(async () => {
          const card = window.fixture.card;
          card.config = {...card.config, locale:undefined, show_main:false};
          await card.updateComplete;
        });
        assert.equal(await page.locator('weather-chart-card-ha .attributes').count(), 0);
        assert.equal(await toggle.count(), 1);
        await page.evaluate(async () => {
          const card = window.fixture.card;
          card.config = {...card.config, forecast:{...card.config.forecast, auto_rotate:10}};
          await card.updateComplete;
        });
        // Auto-rotate keeps the manual label and button, marked with an icon.
        assert.equal((await toggle.textContent()).trim(), strings.hourly);
        assert.equal(await toggle.isDisabled(), false);
        assert.equal(await toggle.getAttribute('title'), strings.auto);
        assert.equal(await page.locator('weather-chart-card-ha .forecast-toggle .auto-rotate-icon').count(), 1);
        await toggle.click();
        await page.waitForFunction(() => window.fixture.card.config.forecast.type === 'hourly');
        assert.equal((await toggle.textContent()).trim(), strings.daily);
        assert.deepEqual(errors, []);
      } finally { await page.close(); }
    });
  }
}

test('animated icons render from the bundle with the network blocked', async () => {
  const page = await browser.newPage({ viewport: { width: 600, height: 844 } });
  const errors = [];
  const blocked = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.route('**/*', route => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/card.js') return route.fulfill({ contentType:'text/javascript', body:bundle });
      if (path === '/') return route.fulfill({ contentType:'text/html', body:'<!doctype html><html><meta charset="utf-8"><style>ha-card{display:block}</style><script src="/card.js"></script></html>' });
      blocked.push(route.request().url());
      return route.abort();
    });
    await page.goto('http://icons.test/');
    await page.evaluate(() => {
      const forecasts = Array.from({length:5}, (_, i) => ({
        datetime: new Date(Date.UTC(2026, 9, 18 + i, 12)).toISOString(),
        temperature: 20, templow: 10, condition: ['sunny', 'rainy', 'cloudy', 'snowy', 'fog'][i],
      }));
      const card = document.createElement('weather-chart-card-ha');
      card.setConfig({ entity:'weather.home', icon_style:'style2' });
      card.hass = {
        language:'en', config:{ time_zone:'UTC', unit_system:{ temperature:'°C', length:'km' } },
        states:{ 'weather.home':{ state:'sunny', last_changed:'2026-10-18T11:00:00Z', attributes:{ temperature:20, temperature_unit:'°C', supported_features:3 } } },
        connection:{ subscribeMessage(callback) { setTimeout(() => callback({forecast:forecasts}), 0); return Promise.resolve(() => {}); } },
      };
      document.body.append(card);
      window.card = card;
    });
    await page.waitForFunction(() => window.card.shadowRoot.querySelectorAll('.forecast-item img').length === 5, null, {timeout:10000});
    await page.waitForFunction(() => [...window.card.shadowRoot.querySelectorAll('img')].every(img => img.complete));
    const icons = await page.evaluate(() => [...window.card.shadowRoot.querySelectorAll('img')]
      .map(img => ({ scheme:img.src.split(':')[0], width:img.naturalWidth })));
    assert.equal(icons.length, 6);
    for (const icon of icons) {
      assert.equal(icon.scheme, 'data');
      assert.ok(icon.width > 0, 'icon decoded');
    }
    assert.deepEqual(blocked, []);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('chart overlays render and gestures fire hass-action', async () => {
  const page = await browser.newPage({ viewport: { width: 600, height: 844 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.clock.setFixedTime(new Date('2026-06-21T12:00:00Z'));
    await page.route('**/*', route => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/card.js') return route.fulfill({ contentType:'text/javascript', body:bundle });
      if (path === '/') return route.fulfill({ contentType:'text/html', body:'<!doctype html><html><meta charset="utf-8"><style>ha-card{display:block;background:#fff}</style><script src="/card.js"></script></html>' });
      return route.abort();
    });
    await page.goto('http://overlays.test/');
    await page.evaluate(() => {
      const hourly = Array.from({length:24}, (_, i) => ({
        datetime: new Date(Date.UTC(2026, 5, 21, 12 + i)).toISOString(),
        temperature: 15 + 5 * Math.sin(i / 4), condition: 'rainy', precipitation: (i % 3) * 0.5, precipitation_probability: (i * 13) % 100,
      }));
      const daily = Array.from({length:5}, (_, i) => ({
        datetime: new Date(Date.UTC(2026, 5, 21 + i, 12)).toISOString(),
        temperature: 24 + i, templow: i === 0 ? undefined : 14 + i, condition: 'sunny', precipitation: 1,
      }));
      const card = document.createElement('weather-chart-card-ha');
      card.setConfig({
        entity:'weather.home', animated_icons:false, sun_latitude:51.5, sun_longitude:0, sun_timezone:'Europe/London',
        tap_action:{ action:'more-info' }, hold_action:{ action:'navigate', navigation_path:'/radar' },
        forecast:{ type:'hourly', number_of_forecasts:24, disable_animation:true, night_shading:true, show_probability_line:true, fill_temperature_range:true },
      });
      card.hass = {
        language:'en', config:{ time_zone:'Europe/London', unit_system:{ temperature:'°C', length:'km' } },
        states:{ 'weather.home':{ state:'rainy', last_changed:'2026-06-21T11:00:00Z', attributes:{ temperature:15, temperature_unit:'°C', supported_features:3 } } },
        connection:{ subscribeMessage(callback, message) {
          setTimeout(() => callback({ forecast: message.forecast_type === 'hourly' ? hourly : daily }), 0);
          return Promise.resolve(() => {});
        } },
      };
      window.actions = [];
      card.addEventListener('hass-action', (e) => window.actions.push(e.detail.action));
      document.body.append(card);
      window.card = card;
    });
    await page.waitForFunction(() => window.card.forecastChart, null, {timeout:10000});
    const hourly = await page.evaluate(() => {
      const chart = window.card.forecastChart;
      // Count the night columns the plugin paints: sample the canvas at the top of each column.
      const ctx = chart.canvas.getContext('2d', { willReadFrequently: true });
      const ratio = chart.currentDevicePixelRatio;
      const shaded = chart.data.labels.map((_, i) => {
        const x = Math.round(chart.scales.x.getPixelForValue(i) * ratio);
        // Any pixel of the bare night band colour, rgba(100, 120, 160, 0.15), in the
        // column; lines, labels and bars cover parts of it.
        const { top, bottom } = chart.chartArea;
        const column = ctx.getImageData(x, Math.round(top * ratio), 1, Math.round((bottom - top) * ratio)).data;
        for (let p = 0; p < column.length; p += 4) {
          const [r, g, b, a] = column.slice(p, p + 4);
          if (Math.abs(r - 100) < 4 && Math.abs(g - 120) < 4 && Math.abs(b - 160) < 4 && Math.abs(a - 38) < 3) return true;
        }
        return false;
      });
      return { datasets: chart.data.datasets.length, probability: chart.data.datasets[3].data.slice(0, 3), shaded };
    });
    if (process.env.WCC_SCREENSHOT) await page.screenshot({ path: process.env.WCC_SCREENSHOT.replace('.png', '-hourly.png') });
    assert.equal(hourly.datasets, 4);
    assert.deepEqual(hourly.probability, [0, 13, 26]);
    // Slots start at 13:00 BST; London sunset is 21:21 and sunrise 04:43 BST, so 22:00 to 04:00 are night.
    assert.deepEqual(hourly.shaded.map(Number).join(''), '000000000111111100000000');

    // Tap and hold on the current conditions, with real pointer events.
    const current = page.locator('weather-chart-card-ha .current');
    assert.equal(await current.getAttribute('role'), 'button');
    assert.equal(await page.locator('weather-chart-card-ha .chart-container').getAttribute('aria-label'), 'Forecast: Hourly');
    await current.click();
    const box = await current.boundingBox();
    await page.mouse.move(box.x + 20, box.y + 20);
    await page.mouse.down();
    await page.waitForTimeout(700);
    await page.mouse.up();
    await page.waitForFunction(() => window.actions.length >= 2);
    assert.deepEqual(await page.evaluate(() => window.actions), ['tap', 'hold']);

    // Daily view: range fill, with a gap where the first day has no low.
    await page.evaluate(() => window.card.handleForecastTypeToggle());
    await page.waitForFunction(() => window.card.forecastChart.data.labels.length === 5);
    const daily = await page.evaluate(() => {
      const chart = window.card.forecastChart;
      return { lows: chart.data.datasets[1].data, fill: chart.getDatasetMeta(0).dataset.options.fill };
    });
    assert.deepEqual(daily.lows, [null, 15, 16, 17, 18]);
    assert.equal(daily.fill.target, 1);
    assert.ok(daily.fill.above, 'fill colour resolved');
    await page.screenshot({ path: process.env.WCC_SCREENSHOT || '/dev/null' }).catch(() => {});
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('editor choices render without Home Assistant components and update the config', async () => {
  const page = await browser.newPage({ viewport: { width: 600, height: 1600 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.route('**/*', route => {
      const path = new URL(route.request().url()).pathname;
      if (path === '/card.js') return route.fulfill({ contentType:'text/javascript', body:bundle });
      if (path === '/') return route.fulfill({ contentType:'text/html', body:'<!doctype html><meta charset="utf-8"><script src="/card.js"></script>' });
      return route.abort();
    });
    await page.goto('http://editor.test/');
    // No ha-radio, ha-checkbox or ha-switch is defined here, as in a dashboard
    // where Home Assistant has not loaded them.
    const result = await page.evaluate(async () => {
      const editor = document.createElement('weather-chart-card-ha-editor');
      editor.hass = { states: { 'weather.home': { state: 'sunny', attributes: {} } }, config: {}, language: 'en' };
      editor.setConfig({ entity: 'weather.home' });
      const changes = [];
      editor.addEventListener('config-changed', (e) => changes.push(e.detail.config));
      document.body.append(editor);
      await editor.updateComplete;
      const root = editor.shadowRoot;
      const ids = ['forecast-type', 'chart-style', 'icon-style'];
      // Closed to begin with; open them all to measure every select.
      const panels = [...root.querySelectorAll('details.panel')];
      const closed = panels.every(panel => !panel.open);
      panels.forEach(panel => { panel.open = true; });
      const shown = {};
      for (const id of ids) {
        const select = root.getElementById(id);
        shown[id] = { width: select.getBoundingClientRect().width, value: select.value, options: select.options.length };
      }
      const icon = root.getElementById('icon-style');
      icon.value = 'style3';
      icon.dispatchEvent(new Event('change'));
      const chart = root.getElementById('chart-style');
      chart.value = 'style1';
      chart.dispatchEvent(new Event('change'));
      const decimals = root.getElementById('decimals-humidity');
      decimals.value = '0';
      decimals.dispatchEvent(new Event('change'));
      const zero = changes.pop().decimals;
      const checkboxes = root.querySelectorAll('input.native-checkbox').length;
      // Home Assistant hands every change back; the panels stay as they were.
      panels[0].open = false;
      editor.setConfig({ ...changes.at(-1), decimals: zero });
      await editor.updateComplete;
      const kept = [root.getElementById('decimals-humidity').value, root.getElementById('decimals-all').value];
      const open = [...root.querySelectorAll('details.panel')].map(panel => panel.open);
      const form = root.getElementById('own-entities');
      form.dispatchEvent(new CustomEvent('value-changed', { detail: { value: { entities: ['sensor.rain'] } } }));
      return { zero, kept, shown, closed, open, last: changes.at(-2), own: changes.at(-1).entities, first: changes[0], checkboxes };
    });
    for (const [id, select] of Object.entries(result.shown)) assert.ok(select.width > 50, `${id} is visible`);
    assert.deepEqual(result.shown['icon-style'], { ...result.shown['icon-style'], value: 'style1', options: 3 });
    assert.equal(result.shown['forecast-type'].value, 'daily');
    assert.equal(result.first.icon_style, 'style3');
    assert.equal(result.last.forecast.style, 'style1');
    assert.deepEqual(result.zero, { humidity: 0 });
    assert.deepEqual(result.kept, ['0', '']);
    assert.equal(result.checkboxes, 4);
    assert.equal(result.closed, true);
    assert.deepEqual(result.open, [false, ...Array(result.open.length - 1).fill(true)]);
    assert.deepEqual(result.own, ['sensor.rain']);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('a missing high and an invalid timezone still draw the chart', async () => {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.route('**/*', route => route.fulfill({contentType:'text/html', body:'<!doctype html><html></html>'}));
    await page.goto('http://missing-high.test/');
    await page.addScriptTag({content:bundle});
    await page.evaluate(() => {
      const card = document.createElement('weather-chart-card-ha');
      card.setConfig({entity:'weather.home', timezone:'Mars/Base', forecast:{type:'hourly', disable_animation:true, number_of_forecasts:3}});
      card.hass = {
        language:'en', config:{time_zone:'UTC', latitude:52, longitude:13, unit_system:{temperature:'°C', length:'km'}},
        states:{'weather.home':{state:'sunny', last_changed:'2026-10-18T11:00:00Z', attributes:{temperature:20, temperature_unit:'°C', wind_speed_unit:'km/h', supported_features:3}}},
        connection:{subscribeMessage(callback) {
          setTimeout(() => callback({forecast:[20, null, 22].map((temperature, i) => ({datetime:`2026-10-18T1${i}:00:00Z`, temperature, condition:'sunny', wind_speed:null, wind_bearing:null}))}), 0);
          return Promise.resolve(() => {});
        }},
      };
      document.body.append(card);
      window.card = card;
    });
    await page.waitForFunction(() => window.card.forecastChart);
    const actual = await page.evaluate(() => {
      const chart = window.card.forecastChart;
      const dataset = chart.data.datasets[0];
      return {
        high: dataset.data,
        labels: dataset.data.map((_, dataIndex) => Boolean(dataset.datalabels.display({dataset, dataIndex}))),
        hours: chart.scales.x.ticks.map(tick => parseInt(tick.label, 10)),
        wind: window.card.shadowRoot.querySelectorAll('.wind-detail').length,
      };
    });
    assert.deepEqual(actual, {high:[20, null, 22], labels:[true, false, true], hours:[10, 11, 12], wind:0});
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('#82 bars switch between probability and amounts with the forecast', async () => {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.route('**/*', route => route.fulfill({contentType:'text/html', body:'<!doctype html><html></html>'}));
    await page.goto('http://no-amounts.test/');
    await page.addScriptTag({content:bundle});
    await page.evaluate(() => {
      const card = document.createElement('weather-chart-card-ha');
      card.setConfig({entity:'weather.home', forecast:{disable_animation:true, show_probability:true}});
      card.hass = {
        language:'en', config:{time_zone:'UTC', unit_system:{temperature:'°C', length:'km'}},
        states:{'weather.home':{state:'snowy', attributes:{temperature:-2, temperature_unit:'°C', precipitation_unit:'mm', supported_features:3}}},
        connection:{subscribeMessage(callback) {
          window.push = extra => callback({forecast:[{datetime:'2026-12-22T12:00:00Z', temperature:-2, templow:-9, precipitation_probability:70, condition:'snowy', ...extra}]});
          setTimeout(() => window.push({}), 0);
          return Promise.resolve(() => {});
        }},
      };
      document.body.append(card);
      window.card = card;
    });
    await page.waitForFunction(() => window.card.forecastChart);
    const read = () => page.evaluate(() => {
      const chart = window.card.forecastChart;
      const dataset = chart.data.datasets[2];
      const tooltip = chart.options.plugins.tooltip.callbacks.label({dataset, datasetIndex:2, dataIndex:0, formattedValue:String(dataset.data[0])});
      return {data:dataset.data, label:dataset.datalabels.formatter(dataset.data[0], {dataset, dataIndex:0}), max:chart.scales.PrecipAxis.max, tooltip:tooltip.replace(/[\u2066\u2069]/g, '')};
    });
    assert.deepEqual(await read(), {data:[70], label:'70 %', max:100, tooltip:'Precipitations: 70 %'});
    await page.evaluate(() => window.push({precipitation:2.5}));
    assert.deepEqual(await read(), {data:[2.5], label:'2.5 mm\n\n70%', max:20, tooltip:'Precipitations: 2.5 mm / 70%'});
    await page.evaluate(() => window.push({}));
    assert.equal((await read()).label, '70 %');
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('#81 the temperature axis and colors follow a forecast update', async () => {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.route('**/*', route => route.fulfill({contentType:'text/html', body:'<!doctype html><html></html>'}));
    await page.goto('http://stale-axis.test/');
    await page.addScriptTag({content:bundle});
    await page.evaluate(() => {
      const card = document.createElement('weather-chart-card-ha');
      card.setConfig({entity:'weather.home', forecast:{style:'style2', gradient_mode:'adaptive', disable_animation:true, number_of_forecasts:4}});
      card.hass = {
        language:'en', config:{time_zone:'UTC', unit_system:{temperature:'°C', length:'km'}},
        states:{'weather.home':{state:'sunny', attributes:{temperature:10, temperature_unit:'°C', supported_features:3}}},
        connection:{subscribeMessage(callback) {
          window.push = highs => callback({forecast:highs.map((temperature, i) => ({datetime:`2026-12-2${i}T12:00:00Z`, temperature, templow:temperature - 8, precipitation:0, condition:'sunny'}))});
          setTimeout(() => window.push([10, 11, 12, 13]), 0);
          return Promise.resolve(() => {});
        }},
      };
      document.body.append(card);
      window.card = card;
    });
    await page.waitForFunction(() => window.card.forecastChart);
    const read = () => page.evaluate(() => {
      const chart = window.card.forecastChart;
      const dataset = chart.data.datasets[0];
      const {min, max} = chart.scales.TempAxis;
      return {
        room: [Math.min(...chart.data.datasets[1].data) - min, max - Math.max(...dataset.data)],
        colors: dataset.data.map((_, dataIndex) => dataset.datalabels.color({dataset, dataIndex})),
      };
    });
    for (const highs of [[20, 24, 28, 33], [-9, -6, -4, -1]]) {
      const updated = await page.evaluate(highs => {
        const chart = window.card.forecastChart;
        window.push(highs);
        return chart === window.card.forecastChart;
      }, highs);
      assert.ok(updated, 'updates the chart in place');
      const after = await read();
      assert.ok(after.room[0] >= 5 && after.room[1] >= 3, `room below and above: ${after.room}`);
      // The same picture as a chart built from this forecast.
      await page.evaluate(() => window.card.drawChart());
      assert.deepEqual(after, await read());
    }
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('#77 the gradient follows the card background', async () => {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.route('**/*', route => route.fulfill({contentType:'text/html', body:'<!doctype html><html></html>'}));
    await page.goto('http://card-background.test/');
    await page.addScriptTag({content:bundle});
    await page.evaluate(() => {
      const card = document.createElement('weather-chart-card-ha');
      card.setConfig({entity:'weather.home', forecast:{disable_animation:true}});
      window.setHass = darkMode => { card.hass = {
        language:'en', themes:{darkMode}, config:{time_zone:'UTC', unit_system:{temperature:'°C', length:'km'}},
        states:{'weather.home':{state:'sunny', attributes:{temperature:24, temperature_unit:'°C', supported_features:3}}},
        connection:{subscribeMessage(callback) {
          setTimeout(() => callback({forecast:[{datetime:'2026-12-22T12:00:00Z', temperature:24, templow:15, precipitation:0, condition:'sunny'}]}), 0);
          return Promise.resolve(() => {});
        }},
      }; };
      window.setHass(false);
      document.body.append(card);
      window.card = card;
    });
    await page.waitForFunction(() => window.card.forecastChart);
    const yellow = 'rgba(255, 241, 118, 1.0)';
    const labelColor = (vars, darkMode) => page.evaluate(async ({vars, darkMode}) => {
      window.card.removeAttribute('style');
      for (const [name, value] of Object.entries(vars)) window.card.style.setProperty(name, value);
      window.setHass(darkMode);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      window.card.drawChart();
      const dataset = window.card.forecastChart.data.datasets[0];
      return dataset.datalabels.color({dataset, dataIndex:0});
    }, {vars, darkMode});
    const card = '--card-background-color';
    const haCard = '--ha-card-background';
    for (const [vars, darkMode, light] of [
      [{[card]:'#fff'}, false, true],
      [{[card]:'white'}, true, true], // the card itself wins over the theme's mode
      [{[card]:'#1c1c1c'}, false, false],
      [{[card]:'hsl(210, 20%, 12%)'}, false, false],
      [{[card]:'#fff', [haCard]:'rgb(20, 20, 20)'}, false, false],
      // No single opaque color to judge: go by the theme's mode.
      [{[haCard]:'linear-gradient(red, blue)'}, false, true],
      [{[haCard]:'rgba(255, 255, 255, 0.1)'}, true, false],
      [{}, false, true],
      [{}, true, false],
      [{}, undefined, true], // Home Assistant's own default is light
    ]) {
      const color = await labelColor(vars, darkMode);
      assert.equal(color !== yellow, light, JSON.stringify({vars, darkMode, color}));
    }
    // Switching the theme redraws in the other palette by itself.
    const switched = await page.evaluate(async () => {
      window.setHass(true);
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const dataset = window.card.forecastChart.data.datasets[0];
      return dataset.datalabels.color({dataset, dataIndex:0});
    });
    assert.equal(switched, yellow);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

test('Sections grid: the chart fills a fixed row count and keeps chart_height otherwise', async () => {
  const page = await browser.newPage({ viewport: { width: 600, height: 1200 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.route('**/*', route => route.fulfill({ contentType:'text/html', body:'<!doctype html><html><meta charset="utf-8"></html>' }));
    await page.goto('http://sections.test/');
    await page.evaluate(() => {
      // Like Home Assistant's: the header is in the shadow root, above the slot.
      customElements.define('ha-card', class extends HTMLElement {
        static observedAttributes = ['header'];
        attributeChangedCallback() {
          const header = this.getAttribute('header');
          const root = this.shadowRoot || this.attachShadow({ mode:'open' });
          root.innerHTML = `<style>:host{display:block;box-sizing:border-box;border:1px solid #ccc}h1{font:400 24px/48px sans-serif;padding:12px 16px 16px;margin:0}</style>${header ? `<h1>${header}</h1>` : ''}<slot></slot>`;
        }
      });
    });
    await page.addScriptTag({ content:bundle });
    // The cell as hui-grid-section and hui-card build it: 56px rows, 8px gaps.
    const measure = (config, rows, layout = 'grid') => page.evaluate(async ({ config, rows, layout }) => {
      const daily = Array.from({ length:7 }, (_, i) => ({
        datetime: new Date(Date.UTC(2026, 5, 21 + i, 12)).toISOString(),
        temperature: 24 + i, templow: 14 + i, condition:'sunny', precipitation: 1, wind_speed: 12, wind_bearing: 120,
      }));
      const card = document.createElement('weather-chart-card-ha');
      card.setConfig({ entity:'weather.home', animated_icons:false, ...config, ...(rows ? { grid_options:{ rows } } : {}), forecast:{ disable_animation:true, ...config.forecast } });
      const minRows = card.getGridOptions().min_rows;
      card.hass = {
        language:'en', config:{ time_zone:'UTC', latitude:51, longitude:0, unit_system:{ temperature:'°C', length:'km' } },
        states:{ 'weather.home':{ state:'sunny', last_changed:'2026-06-21T11:00:00Z', attributes:{ temperature:20, humidity:50, pressure:1010, wind_speed:12, wind_bearing:120, wind_speed_unit:'km/h', temperature_unit:'°C', supported_features:3 } } },
        connection:{ subscribeMessage(callback) { setTimeout(() => callback({ forecast:daily }), 0); return Promise.resolve(() => {}); } },
      };
      card.layout = layout;
      const cell = document.createElement('div');
      const applied = rows === 'min' ? minRows : rows;
      if (rows === 'min') card.setConfig({ ...card.config, grid_options:{ rows:minRows } });
      if (typeof applied === 'number') cell.style.height = `${applied * 64 - 8}px`;
      cell.append(card);
      document.body.append(cell);
      // Wait until the chart is drawn and then left alone for half a second. A
      // slow machine only takes longer; a resize loop never goes quiet.
      let lastDraw = performance.now();
      const draw = card.drawChart;
      card.drawChart = function (...args) { lastDraw = performance.now(); return draw.apply(this, args); };
      const deadline = performance.now() + 15000;
      const quiet = () => card.forecastChart && performance.now() - lastDraw > 500;
      while (!quiet() && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 50));
      const looping = !quiet();
      const box = selector => card.shadowRoot.querySelector(selector).getBoundingClientRect();
      const content = card.shadowRoot.querySelector('.card');
      return {
        cell: cell.getBoundingClientRect().height, card: box('ha-card').height,
        chart: box('.chart-container').height, canvas: box('canvas').height,
        overflow: content.lastElementChild.getBoundingClientRect().bottom - box('ha-card').bottom,
        looping,
      };
    }, { config, rows, layout });

    // The cells do not affect each other, so all of them settle at the same time.
    const configs = [{}, { title:'' }, { show_main:false }, { title:'', show_main:false, show_forecast_toggle:true },
      { icon_position:'left', show_time:true, show_day:true, show_date:true }, { title:'', icon_position:'left', show_time:true, show_day:true, show_date:true, show_forecast_toggle:true },
      { entities:['sensor.a', 'sensor.b', 'sensor.c', 'sensor.d'] }];
    const [outsideGrid, ...measured] = await Promise.all([
      measure({}, 12, null),
      ...configs.map(config => Promise.all([measure(config), measure(config, 12), measure(config, 'min')])),
    ]);
    for (const [index, [auto, tall, short]] of measured.entries()) {
      const name = JSON.stringify(configs[index]);
      assert.equal(auto.chart, 180, name);
      assert.equal(tall.card, tall.cell, name);
      assert.ok(tall.chart > 250, `${name}: ${tall.chart}`);
      assert.equal(short.card, short.cell, name);
      assert.ok(short.chart >= 100, `${name}: ${short.chart}`);
      for (const result of [auto, tall, short]) {
        assert.ok(result.overflow <= 0, `${name}: content ends ${result.overflow}px below the card`);
        assert.ok(Math.abs(result.canvas - result.chart) <= 1, name);
        assert.equal(result.looping, false, name);
      }
    }
    // The same option outside a Sections grid changes nothing.
    assert.equal(outsideGrid.chart, 180);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});

async function openIconLeftCard({ config = {}, width = 500, direction = 'ltr', condition = 'partlycloudy' }) {
  const page = await browser.newPage({ viewport: { width, height: 844 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/*', route => route.fulfill({ contentType:'text/html', body:`<!doctype html><html dir="${direction}" style="--direction:${direction}"><meta charset="utf-8"><style>body{margin:0;font-family:Arial}</style></html>` }));
  await page.goto('http://icon-left.test/');
  await page.evaluate(() => customElements.define('ha-card', class extends HTMLElement {
    static observedAttributes = ['header'];
    attributeChangedCallback() {
      const header = this.getAttribute('header');
      const root = this.shadowRoot || this.attachShadow({ mode:'open' });
      root.innerHTML = `<style>:host{display:block}h1{font:400 24px/48px Arial;padding:12px 16px 16px;margin:0}</style>${header ? `<h1><span>${header}</span></h1>` : ''}<slot></slot>`;
    }
  }));
  await page.addScriptTag({ content:bundle });
  await page.evaluate(({ config, direction, condition }) => {
    const forecast = Array.from({ length:5 }, (_, i) => ({ datetime:new Date(Date.UTC(2026, 5, 22 + i, 12)).toISOString(), temperature:24, templow:14, condition:'sunny' }));
    const card = document.createElement('weather-chart-card-ha');
    card.setConfig({ entity:'weather.home', title:'', icon_position:'left', show_time:true, show_day:true, show_date:true, ...config, forecast:{ disable_animation:true } });
    card.hass = {
      language:direction === 'rtl' ? 'he' : 'en', config:{ time_zone:'UTC', unit_system:{ temperature:'°C', length:'km' } },
      states:{ 'weather.home':{ state:condition, last_changed:'2026-06-22T11:00:00Z', attributes:{
        temperature:-21.5, temperature_unit:'°C', apparent_temperature:-25, humidity:50, supported_features:3,
        description:'Light snow in the morning, then long sunny spells until the evening',
      } } },
      connection:{ subscribeMessage(callback) { setTimeout(() => callback({ forecast }), 0); return Promise.resolve(() => {}); } },
    };
    window.actions = [];
    card.addEventListener('hass-action', event => window.actions.push(event.detail.action));
    document.body.append(card);
    window.card = card;
  }, { config, direction, condition });
  await page.waitForFunction(() => window.card.forecastChart
    && [...window.card.shadowRoot.querySelectorAll('img')].every(img => img.complete)
    && window.card.shadowRoot.querySelector('#digital-clock')?.textContent !== '');
  return { page, errors };
}

for (const { name, icon = 100, ...options } of [
  { name:'without a title' },
  { name:'with a title', config:{ title:'Weather' } },
  { name:'without the clock', config:{ show_time:false } },
  { name:'every line and the button', width:370, config:{ show_feels_like:true, show_description:true, show_forecast_toggle:true } },
  { name:'every line, with a title', width:370, config:{ title:'Weather', show_feels_like:true, show_description:true, show_forecast_toggle:true } },
  { name:'narrow, 12-hour clock with seconds', width:300, config:{ use_12hour_format:true, show_time_seconds:true } },
  { name:'right-to-left', direction:'rtl' },
  { name:'chosen size', icon:150, config:{ main_icon_size:150 } },
]) {
  test('#79 icon on the left: ' + name, async () => {
    const { page, errors } = await openIconLeftCard(options);
    try {
      const m = await page.evaluate(() => {
        const root = window.card.shadowRoot;
        const rect = (target) => { const { left, right, top, bottom, width } = target.getBoundingClientRect(); return { left, right, top, bottom, width }; };
        const box = (selector) => root.querySelector(selector) && rect(root.querySelector(selector));
        // Reach of the text itself, not of its box.
        const text = (selector) => {
          const range = document.createRange();
          range.selectNodeContents(root.querySelector(selector));
          return rect(range);
        };
        const title = root.querySelector('ha-card').shadowRoot.querySelector('h1');
        return { main:box('.main'), image:box('.weather-icon img'), info:text('.temp-info'), clock:box('.current-time') && text('.current-time'), attributes:box('.attributes'), title:title && rect(title) };
      });
      // A crowded row takes room from the icon, down to about a quarter of the card.
      if (options.width) assert.ok(m.image.width >= 70 && m.image.width <= icon, `icon is ${m.image.width}px`);
      else assert.equal(m.image.width, icon);
      const rtl = options.direction === 'rtl';
      const width = options.width || 500;
      const order = [m.image, m.info, m.clock].filter(Boolean);
      if (rtl) order.reverse();
      for (let i = 1; i < order.length; i++) {
        assert.ok(order[i].left >= order[i - 1].right - 0.5, `part ${i} starts at ${order[i].left}, the one before ends at ${order[i - 1].right}`);
      }
      assert.ok(order[0].left >= 0 && order.at(-1).right <= width, 'inside the card');
      if (width === 500) {
        const offCentre = Math.abs((m.info.left + m.info.right) / 2 - width / 2);
        assert.ok(offCentre <= (icon === 150 ? 20 : 2), `temperature is ${offCentre}px off centre`);
      }
      // The clock stays level with the title, where the default layout has it.
      if (m.clock) assert.ok(Math.abs(m.clock.top - 24) <= 4, `clock starts at ${m.clock.top}`);
      if (m.title) assert.ok(m.image.top >= m.title.bottom - 0.5, 'icon below the title');
      const lowest = Math.max(...[m.image, m.info, m.clock].filter(Boolean).map(part => part.bottom));
      assert.ok(m.attributes.top >= lowest - 0.5, `attributes start at ${m.attributes.top}, the header ends at ${lowest}`);
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  });
}

test('#79 icon on the left: the daily/hourly button does not trigger the card actions', async () => {
  const { page } = await openIconLeftCard({ config:{ show_forecast_toggle:true, tap_action:{ action:'more-info' }, hold_action:{ action:'more-info' } } });
  try {
    await page.locator('.forecast-toggle').click();
    await page.waitForTimeout(400); // past the double-tap window
    assert.deepEqual(await page.evaluate(() => [window.card.config.forecast.type, window.actions]), ['hourly', []]);
    await page.locator('.current-temp').click();
    await page.waitForFunction(() => window.actions.length === 1);
  } finally { await page.close(); }
});

test('#69 own entities: laid out in columns, open more-info, and unrelated updates render nothing', async () => {
  for (const { width, columns } of [{ width:600, columns:3 }, { width:360, columns:2 }, { width:200, columns:1 }]) {
    const { page, errors } = await openIconLeftCard({ width, config:{
      icon_position:'center', tap_action:{ action:'more-info' },
      entities:['sensor.day', { entity:'sensor.week', name:'Rain this week' }, 'sensor.month', 'sensor.missing'],
    } });
    try {
      const result = await page.evaluate(async () => {
        const { card } = window;
        const states = { ...card._hass.states };
        for (const [id, state] of [['day', '2.5'], ['week', '14'], ['month', '1024.75']]) {
          states[`sensor.${id}`] = { state, attributes:{ friendly_name:`Rain this ${id}`, unit_of_measurement:'mm' } };
        }
        const hass = { ...card._hass, states };
        card.hass = hass;
        await card.updateComplete;
        const root = card.shadowRoot;
        const buttons = [...root.querySelectorAll('.own-entity')];
        const rect = (el) => el.getBoundingClientRect();
        const layout = {
          columns: new Set(buttons.map(button => Math.round(rect(button).left))).size,
          inside: buttons.every(button => rect(button.querySelector('.own-value')).right <= rect(button).right + 0.5 && rect(button).right <= innerWidth - 15),
          // Short enough names are shown in full.
          cut: buttons.filter(button => { const name = button.querySelector('.own-name'); return name.scrollHeight > name.clientHeight + 1; }).length,
          values: buttons.map(button => button.querySelector('.own-value').textContent.trim()),
          belowAttributes: rect(buttons[0]).top >= rect(root.querySelector('.attributes')).bottom - 0.5,
          aboveChart: rect(buttons.at(-1)).bottom <= rect(root.querySelector('.chart-container')).top + 0.5,
        };
        const opened = [];
        card.addEventListener('hass-more-info', event => opened.push(event.detail.entityId));
        buttons[1].click();
        let renders = 0;
        const update = card.performUpdate;
        card.performUpdate = function () { renders += 1; return update.call(this); };
        card.hass = { ...hass, states:{ ...states, 'light.kitchen':{ state:'on', attributes:{} } } };
        await new Promise(resolve => setTimeout(resolve, 50));
        const idle = renders;
        card.hass = { ...hass, states:{ ...states, 'sensor.day':{ state:'3', attributes:{ friendly_name:'Rain day', unit_of_measurement:'mm' } } } };
        await new Promise(resolve => setTimeout(resolve, 50));
        return { layout, opened, idle, renders, updated:buttons[0].querySelector('.own-value').textContent.trim(), actions:window.actions };
      });
      assert.deepEqual(result.layout, { columns, inside:true, cut:0, values:['2.5 mm', '14 mm', '1024.75 mm', '--'], belowAttributes:true, aboveChart:true }, `${width}px`);
      assert.deepEqual(result.opened, ['sensor.week']);
      assert.deepEqual(result.actions, []);
      assert.equal(result.idle, 0);
      assert.ok(result.renders > 0);
      assert.equal(result.updated, '3 mm');
      assert.deepEqual(errors, []);
    } finally { await page.close(); }
  }
});
