// Units the card converts to.
import { html } from 'lit';
import { panel, select } from './fields.js';

const same = (...units) => [['', 'Default'], ...units.map((unit) => [unit, unit])];

export function unitsPanel(editor) {
  // An unset unit shows as "Default", not as the value it falls back to.
  const units = editor._config.units || {};
  const unit = (key, label, choices) => select(editor, `units.${key}`, label, choices, { value: units[key] || '' });
  return panel('units', 'Units', html`
    ${unit('temperature', 'Convert temperature to', [['', 'Default'], ['°C', 'Celsius (°C)'], ['°F', 'Fahrenheit (°F)']])}
    ${unit('pressure', 'Convert pressure to', same('hPa', 'mmHg', 'inHg'))}
    ${unit('speed', 'Convert wind speed to', same('km/h', 'm/s', 'Bft', 'mph', 'kn'))}
    ${unit('precipitation', 'Display precipitation unit', same('mm', 'cm', 'in', 'l/m2', 'kg/m2'))}
  `);
}
