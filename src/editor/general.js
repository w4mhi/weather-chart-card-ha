// The settings that are always in view: the entity, the title and the two halves of the card.
import { html } from 'lit';
import { select, toggle } from './fields.js';

export function generalSettings(editor) {
  const { _config: config } = editor;
  return html`
    <div class="general">
      ${select(editor, 'entity', 'Weather entity', [['', '-- Select entity --'], ...editor.entities.map((id) => [id, id])], {
        value: editor._entity,
        onChange: (e) => editor._EntityChanged(e, 'entity'),
      })}
      <div class="field">
        <label for="title">Title</label>
        <input
          type="text"
          id="title"
          class="native-input"
          placeholder="Weather (leave empty to hide the title)"
          .value=${config.title || ''}
          @input=${(e) => editor._valueChanged(e, 'title')}
        >
        <small>Leave empty to hide the card title.</small>
      </div>
      ${toggle(editor, 'show_main', 'Show Main', { disabled: config.show_forecast === false })}
      ${toggle(editor, 'show_forecast', 'Show Forecast', { disabled: config.show_main === false })}
    </div>
  `;
}
