// Climate tab: how temperatures map to colors.
import { html } from 'lit';

export function climatePage(editor) {
  const forecastConfig = editor._config.forecast || {};
  return html`
        <div class="page-container ${editor.currentPage === 'climate' ? 'active' : ''}">
          <div class="textfield-container">
            <div>
              <div class="field-label-row">
                <label>Temperature Gradient Mode</label>
                <span class="experimental-badge" ?hidden=${(forecastConfig.gradient_mode || 'classic') !== 'adaptive'}>Experimental</span>
              </div>
              <select
                aria-label="Temperature Gradient Mode"
                style="width: 100%; padding: 8px; margin: 10px 0; font-size: 14px; border: 1px solid var(--divider-color); border-radius: 4px; background: var(--card-background-color); color: var(--primary-text-color);"
                .value=${forecastConfig.gradient_mode || 'classic'}
                @change=${(e) => {
                  const evt = { target: { value: e.target.value } };
                  editor._valueChanged(evt, 'forecast.gradient_mode');
                }}
              >
                <option value="classic">Classic</option>
                <option value="climate_preset">Climate Preset</option>
                <option value="adaptive">Adaptive (experimental)</option>
              </select>
            </div>
            <div ?hidden=${(forecastConfig.gradient_mode || 'classic') === 'classic'}>
              <label>Climate Preset Range</label>
              <select
                aria-label="Climate Preset Range"
                style="width: 100%; padding: 8px; margin: 10px 0; font-size: 14px; border: 1px solid var(--divider-color); border-radius: 4px; background: var(--card-background-color); color: var(--primary-text-color);"
                .value=${forecastConfig.gradient_preset || 'temperate'}
                @change=${(e) => {
                  const evt = { target: { value: e.target.value } };
                  editor._valueChanged(evt, 'forecast.gradient_preset');
                }}
              >
                <option value="temperate">Temperate (-10 to 35 C)</option>
                <option value="continental">Continental (-30 to 35 C)</option>
                <option value="subarctic">Subarctic (-45 to 20 C)</option>
                <option value="polar">Polar (-55 to 10 C)</option>
                <option value="hot_arid">Hot/Arid (0 to 50 C)</option>
              </select>
            </div>
            <div class="adaptive-note" ?hidden=${(forecastConfig.gradient_mode || 'classic') !== 'adaptive'}>
              Adaptive is experimental. We welcome feedback on color quality across seasons.
            </div>
          </div>
        </div>
  `;
}
