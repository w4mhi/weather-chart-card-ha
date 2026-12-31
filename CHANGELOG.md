# Changelog

## Unreleased

### Added
- `entities`: your own entities under the current conditions, such as daily, weekly and monthly rain totals. Each has an icon, name and value, and opens its details on a click. Name, icon, unit, decimals and attribute can be set in YAML (#69).
- `decimals`: show values with 0, 1 or 2 decimals, for all of them (`all`) or per kind: temperature, humidity, pressure, wind speed, visibility, UV index, precipitation and precipitation probability. It is in the editor's new Decimals panel. Without it, values look as before.

### Changed
- The editor's "Rounding Temperatures" switch is now the temperature choice in the Decimals panel. `forecast.round_temp` keeps working in existing configs.
- The editor's settings are grouped in collapsible panels: header, current conditions, forecast chart, wind, icons, temperature colors, units, decimals, language and location, and alternative sensors. They replace the tabs and the long list above them.
- The card does nothing when Home Assistant reports a change in an entity it does not use. This saves work on wall tablets and other slow devices.
- The alternative sensors in the editor show a description instead of their option name.

### Fixed
- Humidity from a sensor with a long fraction (45.2999992370605) is rounded to one decimal (#87).

### Deprecated
- The separate `icons`, `icons2` and `icons3` folders in the release zip will be removed in the release after this one. The card does not use them, as its icons are inside the `.js` file. If your `icons` option points at one of them, use `icon_style` instead, or copy the folder to your own path.

## 1.11.0

### Added
- `icon_position: left`: the main icon on the left and the temperature and condition in the center, below any title. The icon is 100px unless `main_icon_size` is set. Without a title (`title: ''`) this also makes a compact header, with no empty band under it. The default, `center`, is unchanged (#76, #79).
- Sizing for Sections dashboards. The card takes the full section width and an automatic height; with a fixed number of rows (the card's Layout tab), the chart grows or shrinks to fill it. The smallest number of rows follows the parts that are shown.

### Changed
- The card reports its real size to Masonry dashboards instead of always 4, so cards there may move to another column.

### Removed
- The card version is no longer shown on the card. It is printed once in the browser console instead. `show_version` is gone; a config that still has it keeps working.

### Fixed
- Custom sensors (`temp`, `feels_like`, `dew_point`, `press`, `windspeed`, `wind_gust_speed`) were read in the weather entity's unit, so a 5 m/s wind sensor could show as 5 km/h. They are now converted from their own unit.
- Wind speed in `ft/s` was shown unconverted under the target unit's label, and skewed the Beaufort force.
- Missing values sent as `null` were shown as real ones: wind as 0, a forecast high as 0°, the current temperature as `NaN`. They are now left out, a gap in the chart, or `--` for the current temperature.
- Without a usable `sun.sun`, the current condition always had its daytime icon. Day or night is now calculated for the home location.
- An invalid `timezone` or `sun_timezone` broke the card. It is now ignored, with a console warning, in favour of the Home Assistant timezone.
- With `precipitation_type: rainfall`, a forecast without any precipitation amount (e.g. Environment Canada) left the bars empty. The bars now show its probability, and the editor says why (#82).
- After a forecast update the temperature axis and the adaptive gradient kept the range of the first forecast, so the label of a new highest day could overlap the date row (#81).
- The temperature gradient was hard to read on light themes, the yellow most of all. Light cards now use darker light blue, green, yellow and orange; dark cards look the same as before (#77).

## 1.10.2

### Added
- `show_version`: hide the card version in the bottom corner (default `true`, shown as before).

### Fixed
- The card version was drawn on top of the card's last row (wind, condition icons or the last-changed line) and could cover it. It now has its own line below the content.

## 1.10.1

### Added
- `last_changed_source`: pick which Home Assistant timestamp the "last changed" line shows: `changed` (default, the condition changed), `updated` (any attribute changed too) or `reported` (HA last received a value). The editor shows it as three radio buttons under the switch.
- `forecast.compact_precipitation_labels`: precipitation values without the box and the rainfall unit, hiding values that would overlap. For many hourly forecasts on a narrow screen (#73). The values keep a 2px gap below the bars.
- `description_attribute`: show an attribute as the description, e.g. `content` from an OpenWeatherMap summary sensor, without a template sensor (#61). The description wraps and stops at three lines.

### Fixed
- Sunrise and sunset came from the card's own approximation even for the Home Assistant home location, so they could differ by a minute or so from `sun.sun` and the rest of Home Assistant. Without a custom card location the card now shows `sun.sun`'s times; its own calculation is kept for a custom location, or when `sun.sun` is missing or unavailable.
- With a custom card location but no `sun.sun` entity, sunrise and sunset were hidden. They are now calculated.
- A weather entity without a valid `last_changed` timestamp made the whole card fail to render, even with `show_last_changed` off.
- The editor's precipitation probability switches looked broken when the forecast has no `precipitation_probability`: they changed nothing on the chart. They are now greyed out with a note in that case.

## 1.10.0

### Added
- `tap_action`, `hold_action` and `double_tap_action` on the current conditions and the chart, with every standard Home Assistant action.
- `forecast.night_shading`: shade sunset to sunrise on the hourly chart.
- `forecast.fill_temperature_range`: shade between the high and low lines.
- `forecast.show_probability_line`: precipitation probability as a line over the rainfall bars.
- Editor switches for the three chart options.
- `icon_style: style3`: the amCharts animated weather icons (CC BY 4.0), bundled like the other two sets.
- `forecast.wind_warning`: colour the wind forecast by Beaufort force (#57).

### Changed
- The animated icons are bundled inside the card. They no longer come from a CDN, so they work offline and always match the installed version.
- Condition names use Home Assistant's own translations when the card shows Home Assistant's language.
- `forecast.round_temp` also rounds the current temperature and feels like (11.3 → 11, 11.6 → 12).
- The bundle is minified: 789 KB before, 473 KB now (118 KB gzipped), icons included.

### Fixed
- On RTL dashboards the temperature gradient of the high line ran in the wrong direction.
- Without coordinates, the `sun.sun` fallback marked every hourly slot as night during the day.
- The editor's forecast type, chart style and icon style choices, and the clock checkboxes, showed only their labels: Home Assistant does not always load `ha-radio` and `ha-checkbox` for card editors. They are now native dropdowns and checkboxes.
- A feels-like temperature of exactly 0° was hidden.
- A forecast day without a low temperature shifted every later low one column left; a missing low was drawn as 0.

### Development
- ESLint 9 flat config, `@rollup/plugin-node-resolve`, terser, Node 22 in CI.
- CI runs `npm audit`, the unit tests, and checks that the committed `dist/` matches the source.

## 1.9.0
- Auto-rotate takes minutes plus seconds (`auto_rotate`, `auto_rotate_seconds`); the daily/hourly button stays clickable and restarts the timer.

## 1.8.0
- Fixed 18 bugs from the 2026-10-21 audit (autoscroll, timezone-aware day and month names, column alignment with autoscroll, unavailable sensors, editor defaults, resize after view changes, Norwegian, units on first load, theme colors, precipitation units, pressure units, and more).
- The card shows its version.
- Since 1.7.4: `forecast.extra_rows`, `forecast.highlight_today`, RTL fixes, Traditional Chinese.
