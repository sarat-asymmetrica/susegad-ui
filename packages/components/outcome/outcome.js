// <sg-outcome>: one-tap outcome chips over a native radio group.
//
//   <sg-outcome>
//     <fieldset>
//       <legend>How did it go</legend>
//       <label><input type="radio" name="result" value="called-back"> Called back</label>
//       <label data-quiet><input type="radio" name="result" value="nothing"> Nothing happened</label>
//     </fieldset>
//   </sg-outcome>
//
// That markup is the whole component with JavaScript off: outcome.css draws the chips and the form posts the
// chosen value. With JavaScript this element adds the quiet mark, the `sg-outcome` event and the `value` property.
// For a page that wants less markup, give the attributes instead and the element builds the same fieldset:
//
//   <sg-outcome name="result" legend="How did it go" options="Called back|Booked|Nothing happened" quiet="Nothing happened">
//
// Attributes: options, name, legend, quiet, value, register. Property: value. Event: sg-outcome { value, quiet }.
// The quiet option is only ever marked data-quiet. outcome.css gives every chip one set of colours.

import { SgElement, defineComponent } from '../../core/component.js';
import { outcomeModel } from './outcome.core.js';

let count = 0;

export class SgOutcome extends SgElement {
  static native = 'fieldset';
  static observedAttributes = ['register', 'options', 'name', 'legend', 'quiet', 'value'];
  static skins = {
    quiet: () => import('./skins/quiet.js'),
    warm: () => import('./skins/warm.js'),
    playful: () => import('./skins/playful.js'),
  };

  #uid = `sgo${++count}`; #built = false; #off = null;

  connected() {
    if (!this.native && this.hasAttribute('options')) this.#build();
    this.#mark();
    const onChange = e => {
      if (e.target.type !== 'radio') return;
      this.emit('sg-outcome', { value: e.target.value, quiet: !!e.target.closest('label')?.hasAttribute('data-quiet') });
    };
    // WebKit drops :focus-visible from a radio focused by an arrow key, so the element notes the keyboard itself (outcome.css reads data-kbd)
    const onKey = e => { if (e.key.startsWith('Arrow') || e.key === 'Tab' || e.key === ' ') this.dataset.kbd = ''; };
    const onPointer = () => delete this.dataset.kbd;
    this.addEventListener('change', onChange);
    this.addEventListener('keydown', onKey, true);
    this.addEventListener('pointerdown', onPointer, true);
    this.#off = () => { this.removeEventListener('change', onChange); this.removeEventListener('keydown', onKey, true); this.removeEventListener('pointerdown', onPointer, true); };
  }
  disconnected() { this.#off?.(); }

  attributeChangedCallback(name, old, now) {
    super.attributeChangedCallback(name, old, now);
    if (name === 'register' || old === now || !this.isConnected) return;
    if (this.#built) this.#build();
    else if (name === 'quiet') this.#mark();
  }

  get radios() { return [...this.querySelectorAll('input[type="radio"]')]; }
  get value() { return this.radios.find(r => r.checked)?.value ?? ''; }
  set value(v) {
    const r = this.radios.find(x => x.value === String(v));
    if (r && !r.checked) { r.checked = true; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); }
  }

  /** Build the fieldset from the attributes. Every string goes in with textContent, so markup in a label is shown as text. */
  #build() {
    const m = outcomeModel({ options: this.getAttribute('options'), name: this.getAttribute('name'), legend: this.getAttribute('legend'), quiet: this.getAttribute('quiet'), value: this.getAttribute('value') });
    this.replaceChildren();
    this.#built = true;
    if (!m.ok) {
      this.dataset.invalid = 'incomplete';
      const p = document.createElement('p');
      p.textContent = m.line;
      this.append(p);
      this.native = null;
      return;
    }
    delete this.dataset.invalid;
    const fs = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = m.legend;
    fs.append(legend);
    for (const o of m.options) {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio'; input.name = m.name; input.value = o.value; input.id = `${this.#uid}-${o.id}`; input.checked = o.checked;
      if (o.quiet) label.dataset.quiet = '';
      label.append(input, document.createTextNode(o.label));
      fs.append(label);
    }
    this.append(fs);
    this.native = fs;
  }

  /** `quiet` on the element names the quiet option when the author wrote the markup by hand. */
  #mark() {
    const q = this.getAttribute('quiet');
    if (!q || this.#built) return;
    const want = q.trim().toLowerCase();
    for (const label of this.querySelectorAll('label:has(> input[type="radio"])')) {
      const input = label.querySelector('input');
      label.toggleAttribute('data-quiet', input.value.toLowerCase() === want || label.textContent.trim().toLowerCase() === want);
    }
  }
}

defineComponent('sg-outcome', SgOutcome);
