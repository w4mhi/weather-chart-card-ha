// How many decimals the values are shown with.
import { html } from 'lit';
import { DECIMALS_CHOICES, DECIMALS_KEYS, decimalsFor } from '../decimals.js';
import { panel, select } from './fields.js';

export function decimalsPanel(editor) {
  const { _config: config } = editor;
  const choices = (unset) => [['', unset], ...DECIMALS_CHOICES.map((count) => [String(count), String(count)])];
  // Read each key alone, so an unset one does not show the value of `all`.
  const chosen = (key) => String(decimalsFor({ ...config, decimals: { [key]: (config.decimals || {})[key] } }, key) ?? '');
  const field = (key, label, unset) => select(editor, `decimals.${key}`, label, choices(unset), {
    value: chosen(key),
    onChange: (e) => editor._handleDecimalsChange(key, e.target.value),
  });
  const unset = chosen('all') === '' ? 'Default' : 'Same as all values';
  return panel('decimals', 'Decimals', html`
    ${field('all', 'All values', 'Default')}
    ${Object.entries(DECIMALS_KEYS).map(([key, label]) => field(key, label, unset))}
    <small>0 rounds to the nearest whole number. Wind in Beaufort is always whole.</small>
  `);
}
