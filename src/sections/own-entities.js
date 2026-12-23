// The user's own entities under the current conditions, e.g. rain totals (#69).
import { html } from 'lit';
import { parseDecimals } from './extra-rows.js';

const MISSING = '--';

/**
 * The `entities` option as a list of objects. Like in Home Assistant's own
 * cards, an entry is an entity id or an object with more options:
 *   entities:
 *     - sensor.rain_today
 *     - entity: sensor.rain_week
 *       name: Week               # '' hides the name
 *       icon: mdi:weather-pouring
 *       attribute: total         # instead of the state
 *       unit: mm
 *       decimals: 1
 */
export function getOwnEntities(config) {
  const list = Array.isArray(config.entities) ? config.entities : [];
  return list
    .map((item) => (typeof item === 'string' ? { entity: item } : item))
    .filter((item) => item && item.entity);
}

/**
 * The config with the entities picked in the editor, which only knows ids. An
 * id that was in the list keeps its options (name, icon...) written in YAML.
 */
export function withEntityIds(config, ids) {
  const known = [...(Array.isArray(config.entities) ? config.entities : [])];
  const entities = (ids || []).filter(Boolean).map((id) => {
    const index = known.findIndex((item) => item === id || (item && item.entity === id));
    return index === -1 ? id : known.splice(index, 1)[0];
  });
  const newConfig = { ...config, entities };
  if (!entities.length) {
    delete newConfig.entities;
  }
  return newConfig;
}

export function renderOwnEntities(card) {
  const { config } = card;
  const items = getOwnEntities(config);
  if (config.show_main === false || !items.length) {
    return html``;
  }
  return html`
    <div class="own-entities">
      ${items.map((item) => {
        const stateObj = card._hass.states[item.entity];
        const attributes = (stateObj && stateObj.attributes) || {};
        const name = item.name !== undefined && item.name !== null ? item.name : attributes.friendly_name || item.entity;
        return html`
          <button class="own-entity" @click=${() => card.showMoreInfo(item.entity)}>
            ${entityIcon(card, item, stateObj)}
            ${name === '' ? '' : html`<span class="own-name">${name}</span>`}
            <bdi class="own-value">${entityValue(card, item, stateObj)}</bdi>
          </button>
        `;
      })}
    </div>
  `;
}

function entityIcon(card, item, stateObj) {
  const icon = item.icon || (stateObj && stateObj.attributes && stateObj.attributes.icon);
  if (icon) {
    return html`<ha-icon .icon=${icon}></ha-icon>`;
  }
  // Home Assistant's element knows the icon of each device class.
  return stateObj ? html`<ha-state-icon .hass=${card._hass} .stateObj=${stateObj}></ha-state-icon>` : '';
}

function entityValue(card, item, stateObj) {
  const attributes = (stateObj && stateObj.attributes) || {};
  const raw = item.attribute ? attributes[item.attribute] : stateObj && stateObj.state;
  if (raw === undefined || raw === null || raw === '' || raw === 'unavailable' || raw === 'unknown') {
    return MISSING;
  }
  const decimals = parseDecimals(item.decimals);
  const hasUnit = item.unit !== undefined && item.unit !== null;
  const { formatEntityState } = card._hass;
  // Home Assistant's own text: the precision set for the entity, translated states.
  if (!item.attribute && decimals === null && !hasUnit && typeof formatEntityState === 'function') {
    return formatEntityState(stateObj);
  }
  const number = Number(raw);
  const text = decimals !== null && Number.isFinite(number)
    ? number.toLocaleString(card.getDisplayLocale(), { minimumFractionDigits: decimals, maximumFractionDigits: decimals })
    : String(raw);
  const unit = hasUnit ? item.unit : item.attribute ? '' : attributes.unit_of_measurement;
  return unit ? `${text} ${unit}` : text;
}
