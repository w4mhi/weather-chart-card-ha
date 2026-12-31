// Current conditions: the attributes row, the user's own entities and the last-changed line.
import { html } from 'lit';
import { getOwnEntities } from '../sections/own-entities.js';
import { panel, toggle } from './fields.js';

const OWN_ENTITIES_SCHEMA = [
  { name: 'entities', title: 'Your own entities, shown under the attributes', selector: { entity: { multiple: true } } },
];

export function conditionsPanel(editor) {
  return panel('conditions', 'Current conditions', html`
    ${toggle(editor, 'show_attributes', 'Show Attributes')}
    ${toggle(editor, 'show_humidity', 'Show Humidity')}
    ${toggle(editor, 'show_pressure', 'Show Pressure')}
    ${toggle(editor, 'show_uv', 'Show UV')}
    ${toggle(editor, 'show_sun', 'Show Sun Dawn/Dusk')}
    ${editor.hasDewpoint ? toggle(editor, 'show_dew_point', 'Show Dew Point') : ''}
    ${editor.hasVisibility ? toggle(editor, 'show_visibility', 'Show Visibility') : ''}
    <ha-form
      id="own-entities"
      .data=${{ entities: getOwnEntities(editor._config).map((item) => item.entity) }}
      .schema=${OWN_ENTITIES_SCHEMA}
      .computeLabel=${(field) => field.title}
      .hass=${editor.hass}
      @value-changed=${editor._handleOwnEntitiesChange}
    ></ha-form>
    <small>Set a name, icon, unit or decimals for each one in YAML.</small>
    ${toggle(editor, 'show_last_changed', 'Show when last data changed')}
    <div class="radio-group" ?hidden=${!editor._flag('show_last_changed')}>
      <span>The data changed on last:</span>
      ${[['updated', 'update'], ['changed', 'change'], ['reported', 'report']].map(([value, label]) => html`
        <input
          type="radio"
          id="last-changed-source-${value}"
          name="last-changed-source"
          value="${value}"
          .checked="${editor._value('last_changed_source') === value}"
          @change="${editor._handleLastChangedSourceChange}"
        >
        <label for="last-changed-source-${value}">${label}</label>
      `)}
      <span>by HA</span>
    </div>
  `);
}
