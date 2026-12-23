// Weather condition icons, and the row of them under the chart.
import { html } from 'lit';
import { weatherIcons, weatherIconsDay, weatherIconsNight } from '../const.js';
import iconData from '../icon-data.js';

// Data URIs of the bundled icons, built on first use and shared by every card.
const bundledIconUris = {};

/**
 * Icon for a condition: an image URL (custom `icons` path, or the animated
 * icon bundled with the card) or an MDI icon name. Custom icons win over
 * the bundled ones; a condition with no image falls back to MDI.
 */
export function getWeatherIcon(config, condition, sun) {
  const iconName = (sun === 'below_horizon' ? weatherIconsNight : weatherIconsDay)[condition];
  if (iconName && config.icons) {
    return `${config.icons}${iconName}.svg`;
  }
  if (iconName && config.animated_icons === true) {
    const bundled = getBundledIcon(config, iconName);
    if (bundled) {
      return bundled;
    }
  }
  return weatherIcons[condition] || 'mdi:weather-cloudy-alert';
}

/**
 * Data URI of an animated icon shipped inside the bundle, in the configured
 * `icon_style`. Bundling them means no CDN, no extra files to install and no
 * icons from a different release.
 */
function getBundledIcon(config, iconName) {
  const style = iconData[config.icon_style] ? config.icon_style : 'style1';
  const key = `${style}/${iconName}`;
  if (!(key in bundledIconUris)) {
    const svg = iconData[style][iconName];
    bundledIconUris[key] = svg ? `data:image/svg+xml,${encodeURIComponent(svg)}` : null;
  }
  return bundledIconUris[key];
}

export function renderWeatherIcon(config, condition, sunState) {
  const icon = getWeatherIcon(config, condition, sunState);
  if (/^(mdi|hass):/.test(icon)) {
    return html`<ha-icon icon="${icon}"></ha-icon>`;
  }
  return html`<img src="${icon}"
                   @error="${(e) => handleIconError(config, e, condition, sunState)}"
                   alt="">`;
}

/**
 * A custom icon failed to load: show the bundled animated icon instead, and
 * if that is missing too, the MDI icon.
 */
function handleIconError(config, event, condition, sun) {
  const img = event.target;
  const iconName = (sun === 'below_horizon' ? weatherIconsNight : weatherIconsDay)[condition];
  const bundled = iconName ? getBundledIcon(config, iconName) : null;
  if (bundled && !img.dataset.fallbackAttempted) {
    img.dataset.fallbackAttempted = 'bundled';
    img.src = bundled;
    return;
  }
  const haIcon = document.createElement('ha-icon');
  haIcon.setAttribute('icon', weatherIcons[condition] || 'mdi:weather-cloudy-alert');
  haIcon.style.cssText = img.style.cssText;
  img.parentNode.replaceChild(haIcon, img);
}

export function renderForecastConditionIcons(card) {
  const { config, forecastItems } = card;
  if (config.show_forecast === false || config.forecast.condition_icons === false) {
    return html``;
  }

  const forecast = card.getVisibleForecast(forecastItems);

  return html`
    <div class="conditions" @click="${(e) => card.showMoreInfo(config.entity)}">
      ${(() => {
        const location = { ...card.getSunLocation(), timeZone: card.getSunTimezone() };
        return forecast.map((item) => {
        const isDayTime = config.forecast.type === 'daily'
          || card.isForecastSlotDaytime(new Date(item.datetime), location);

        const sunState = isDayTime ? 'above_horizon' : 'below_horizon';

        return html`
          <div class="forecast-item">
            ${renderWeatherIcon(config, item.condition, sunState)}
          </div>
        `;
      });
      })()}
    </div>
  `;
}
