// Building blocks of the editor. Native controls where possible: Home Assistant
// loads its own components only for its own screens, so in a card editor they
// can be undefined and render nothing.
import { html } from 'lit';

/** A collapsible section. The browser keeps it open or closed by itself. */
export function panel(id, title, content) {
  return html`
    <details class="panel" id="panel-${id}">
      <summary>${title}</summary>
      <div class="panel-content">${content}</div>
    </details>
  `;
}

/** A switch for a boolean option, given by its path, e.g. 'forecast.night_shading'. */
export function toggle(editor, path, label, { disabled = false, locked = disabled, hidden = false, note = '' } = {}) {
  return html`
    <div class="switch-container ${locked ? 'locked' : ''}" ?hidden=${hidden}>
      <ha-switch
        @change=${(e) => editor._valueChanged(e, path)}
        .checked=${editor._flag(path)}
        .disabled=${disabled}
      ></ha-switch>
      <label class="switch-label">${label}${note ? html`<br><small>${note}</small>` : ''}</label>
    </div>
  `;
}

export function checkbox(editor, path, label) {
  return html`
    <label class="check-label">
      <input type="checkbox" class="native-checkbox"
        @change=${(e) => editor._valueChanged(e, path)}
        .checked=${editor._flag(path)}
      >
      ${label}
    </label>
  `;
}

/** A drop-down for an option. `choices` are [value, label] pairs. */
export function select(editor, path, label, choices, { id, value = editor._value(path) || '', onChange, hidden = false } = {}) {
  const change = onChange || ((e) => editor._valueChanged(e, path));
  const fieldId = id || path.replace(/[._]/g, '-');
  return html`
    <div class="field" ?hidden=${hidden}>
      <label for=${fieldId}>${label}</label>
      <select id=${fieldId} class="native-select" @change=${change}>
        ${choices.map(([choice, text]) => html`<option value=${choice} .selected=${choice === value}>${text}</option>`)}
      </select>
    </div>
  `;
}

export function numberField(editor, path, label, { min, max } = {}) {
  return html`
    <ha-textfield
      label=${label}
      type="number"
      .min=${min ?? ''}
      .max=${max ?? ''}
      .value=${editor._value(path)}
      @change=${(e) => editor._valueChanged(e, path)}
    ></ha-textfield>
  `;
}
