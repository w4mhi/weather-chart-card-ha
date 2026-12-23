// Home Assistant hands every card a new `hass` object on every state change of
// any entity. These helpers tell whether one of them matters to this card.
import { getExtraRows } from './sections/extra-rows.js';
import { getOwnEntities } from './sections/own-entities.js';

// Options that hold an entity id.
const ENTITY_OPTIONS = [
  'entity', 'temp', 'feels_like', 'description', 'press', 'humid', 'uv',
  'winddir', 'windspeed', 'dew_point', 'wind_gust_speed', 'visibility',
];

/** Every entity the card reads. A new option that names one belongs here. */
export function cardEntityIds(config) {
  const { daily_entity, hourly_entity } = config.forecast;
  return [
    'sun.sun',
    ...ENTITY_OPTIONS.map((option) => config[option]),
    daily_entity,
    hourly_entity,
    ...getExtraRows(config).map((row) => row.entity),
    ...getOwnEntities(config).map((item) => item.entity),
  ].filter(Boolean);
}

/**
 * What the card reads from `hass`. Home Assistant replaces a state object, and
 * the other parts, when they change, so comparing references is enough.
 */
export function hassSnapshot(hass, config) {
  return [
    hass.language,
    hass.selectedLanguage,
    hass.localize,
    hass.formatEntityState,
    hass.config,
    hass.themes,
    hass.connection,
    ...cardEntityIds(config).map((id) => hass.states[id]),
  ];
}

export function sameSnapshot(a, b) {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}
