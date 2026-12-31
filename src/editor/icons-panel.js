// The icon set, for the main icon and the forecast.
import { html } from 'lit';
import { numberField, panel, select, toggle } from './fields.js';

export function iconsPanel(editor) {
  return panel('icons', 'Icons', html`
    ${toggle(editor, 'animated_icons', 'Use Animated Icons')}
    ${select(editor, 'icon_style', 'Icon style', [['style1', 'Style 1: filled'], ['style2', 'Style 2: outline'], ['style3', 'Style 3: amCharts']], {
      hidden: !editor._flag('animated_icons'),
    })}
    <div class="flex-container">
      ${numberField(editor, 'icons_size', 'Size for daily icons')}
    </div>
  `);
}
