// Stylesheet of the editor.
import { html } from 'lit';

export const editorStyles = html`
  <style>
    [hidden] {
      display: none !important;
    }
    small {
      color: var(--secondary-text-color);
    }
    .general,
    .panel-content {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .general {
      margin-bottom: 16px;
    }
    .panel {
      margin-bottom: 8px;
      border: 1px solid var(--divider-color, #ccc);
      border-radius: 6px;
    }
    .panel summary {
      padding: 12px 16px;
      cursor: pointer;
      font-weight: 500;
    }
    .panel summary:focus-visible {
      outline: 2px solid var(--primary-color);
    }
    .panel-content {
      padding: 4px 16px 16px;
    }
    .switch-container {
      display: flex;
      align-items: center;
    }
    .switch-label {
      padding-inline-start: 14px;
    }
    .switch-container.locked .switch-label {
      opacity: 0.5;
    }
    .field {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .native-select,
    .native-input {
      width: 100%;
      box-sizing: border-box;
      padding: 8px;
      font-size: 14px;
      border: 1px solid var(--divider-color, #ccc);
      border-radius: 4px;
      background: var(--card-background-color, #fff);
      color: var(--primary-text-color, #000);
    }
    .native-checkbox {
      width: 18px;
      height: 18px;
      margin: 8px;
      accent-color: var(--primary-color);
    }
    .check-label,
    .radio-group {
      display: flex;
      align-items: center;
    }
    .sub-options {
      display: flex;
      flex-wrap: wrap;
      column-gap: 16px;
    }
    .radio-group {
      flex-wrap: wrap;
      gap: 4px;
    }
    .flex-container {
      display: flex;
      flex-wrap: wrap;
      gap: 12px 20px;
    }
    .flex-container ha-textfield {
      flex: 1 1 140px;
    }
  </style>
`;
