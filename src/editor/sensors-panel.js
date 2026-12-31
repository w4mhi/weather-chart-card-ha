// Sensors used instead of the weather entity's attributes.
import { html } from 'lit';
import { panel } from './fields.js';

const ALT_SCHEMA = [
  { name: "temp", title: "Alternative temperature sensor", selector: { entity: { domain: 'sensor' } } },
  { name: "feels_like", title: "Alternative feels like temperature sensor", selector: { entity: { domain: 'sensor' } } },
  { name: "description", title: "Alternative weather description entity", selector: { entity: {} } },
  { name: "description_attribute", title: "Description attribute (optional; read from the entity above, or the weather entity)", selector: { text: {} } },
  { name: "press", title: "Alternative pressure sensor", selector: { entity: { domain: 'sensor' } } },
  { name: "humid", title: "Alternative humidity sensor", selector: { entity: { domain: 'sensor' } } },
  { name: "uv", title: "Alternative UV index sensor", selector: { entity: { domain: 'sensor' } } },
  { name: "winddir", title: "Alternative wind bearing sensor", selector: { entity: { domain: 'sensor' } } },
  { name: "windspeed", title: "Alternative wind speed sensor", selector: { entity: { domain: 'sensor' } } },
  { name: "dew_point", title: "Alternative dew point sensor", selector: { entity: { domain: 'sensor' } } },
  { name: "wind_gust_speed", title: "Alternative wind gust speed sensor", selector: { entity: { domain: 'sensor' } } },
  { name: "visibility", title: "Alternative visibility sensor", selector: { entity: { domain: 'sensor' } } },
];

export function sensorsPanel(editor) {
  return panel('sensors', 'Alternative sensors', html`
    <small>Used instead of the weather entity's own values.</small>
    <ha-form
      .data=${editor._config}
      .schema=${ALT_SCHEMA}
      .computeLabel=${(field) => field.title}
      .hass=${editor.hass}
      @value-changed=${editor._formValueChanged}
    ></ha-form>
  `);
}
