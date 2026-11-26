// Warm: a faint pencil hatch under pencil lines, started at a seeded offset so neighbouring lines do not repeat
// one another. hand.css draws the hatch (a still background); this only moves where it starts.

import { grainOffset } from '../hand.core.js';

export function mount(host) {
  return {
    update(s) {
      if (s.hand !== 'pencil') { host.style.removeProperty('--sg-hand-grain-x'); host.style.removeProperty('--sg-hand-grain-y'); return; }
      const { x, y } = grainOffset(s.seed);
      host.style.setProperty('--sg-hand-grain-x', `${x}px`);
      host.style.setProperty('--sg-hand-grain-y', `${y}px`);
    },
    destroy() { host.style.removeProperty('--sg-hand-grain-x'); host.style.removeProperty('--sg-hand-grain-y'); },
  };
}
