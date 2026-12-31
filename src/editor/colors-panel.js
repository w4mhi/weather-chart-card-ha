// How temperatures map to colors.
import { html } from 'lit';
import { panel, select } from './fields.js';

export function colorsPanel(editor) {
  const mode = editor._value('forecast.gradient_mode');
  return panel('colors', 'Temperature colors', html`
    ${select(editor, 'forecast.gradient_mode', 'Temperature Gradient Mode', [
      ['classic', 'Classic'], ['climate_preset', 'Climate Preset'], ['adaptive', 'Adaptive (experimental)'],
    ])}
    ${select(editor, 'forecast.gradient_preset', 'Climate Preset Range', [
      ['temperate', 'Temperate (-10 to 35 C)'], ['continental', 'Continental (-30 to 35 C)'],
      ['subarctic', 'Subarctic (-45 to 20 C)'], ['polar', 'Polar (-55 to 10 C)'], ['hot_arid', 'Hot/Arid (0 to 50 C)'],
    ], { hidden: mode === 'classic' })}
    <small ?hidden=${mode !== 'adaptive'}>Adaptive is experimental. We welcome feedback on color quality across seasons.</small>
  `);
}
