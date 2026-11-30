// Maad: coconut palms on a Goan shore at dusk. Importing this registers the scene.
//
//   <sg-scene name="maad" register="warm" seed="3"></sg-scene>
//   <sg-scene name="maad" register="playful" wind="1.4">…slotted text…</sg-scene>

import { defineScene } from '../../core/index.js';
import { meta } from './meta.js';
import { model } from './model.js';
import { createRenderer } from './render.js';

export { meta, model, createRenderer };
export { layout, shoreWind, calmWind, LOOKS } from './model.js';

export default defineScene({
  name: 'maad',
  meta,
  params: { wind: { type: 'number', default: 1, min: 0, max: 2 } },
  model,
  createRenderer,
  kind: 'canvas2d',
  interactive: [],
  status: () => '',
});
