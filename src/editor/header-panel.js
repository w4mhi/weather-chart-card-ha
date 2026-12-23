// The header: temperature, condition, main icon and clock.
import { html } from 'lit';
import { checkbox, numberField, panel, select, toggle } from './fields.js';

export function headerPanel(editor) {
  return panel('header', 'Header', html`
    ${toggle(editor, 'show_temperature', 'Show Current Temperature')}
    ${toggle(editor, 'show_current_condition', 'Show Current Weather Condition')}
    ${editor.hasApparentTemperature ? toggle(editor, 'show_feels_like', 'Show Feels Like Temperature') : ''}
    ${editor.hasDescription ? toggle(editor, 'show_description', 'Show Weather Description') : ''}
    ${select(editor, 'icon_position', 'Main icon position', [['center', 'Center'], ['left', 'Left, temperature in the center']], {
      value: editor._value('icon_position') === 'left' ? 'left' : 'center',
      onChange: editor._handleIconPositionChange,
    })}
    <div class="flex-container">
      ${numberField(editor, 'main_icon_size', 'Main Weather Icon Size')}
      ${numberField(editor, 'current_temp_size', 'Temp Font Size')}
    </div>
    ${toggle(editor, 'show_time', 'Show Current Time')}
    <div class="sub-options" ?hidden=${!editor._flag('show_time')}>
      ${checkbox(editor, 'show_time_seconds', 'Show Seconds')}
      ${checkbox(editor, 'show_hour_leading_zero', 'Leading zero for hour')}
      ${checkbox(editor, 'show_day', 'Show Day')}
      ${checkbox(editor, 'show_date', 'Show Date')}
    </div>
    <div class="flex-container" ?hidden=${!editor._flag('show_time')}>
      ${numberField(editor, 'time_size', 'Time Font Size')}
      ${numberField(editor, 'day_date_size', 'Date Font Size')}
    </div>
    ${toggle(editor, 'use_12hour_format', 'Use 12-Hour Format')}
  `);
}
