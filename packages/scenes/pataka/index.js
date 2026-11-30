// Pataka: a feast banner or a string of pennants between two palms. Importing this registers the scene.
//
//   <sg-scene name="pataka" register="warm" captions="Welcome to the feast|Mass at nine, music after"></sg-scene>
//   <sg-scene name="pataka" register="playful" carrier="pennants" captions="Welcome|Come in"></sg-scene>

import { defineScene } from '../../core/index.js';
import { meta } from './meta.js';
import { model, DEFAULT_CAPTIONS, MAX_CAPTIONS } from './model.js';
import { createRenderer } from './render.js';

export { meta, model, createRenderer };
export { LOOKS, captionsOf, rigFor, frameOf, setMeasure } from './model.js';

export default defineScene({
  name: 'pataka',
  meta,
  params: {
    captions: { type: 'string', default: DEFAULT_CAPTIONS.join('|') },
    carrier: { type: 'enum', default: 'auto', values: ['auto', 'banner', 'pennants'] },
    pace: { type: 'enum', default: 'read', values: ['read', 'demo'] },
    show: { type: 'int', default: 0, min: 0, max: MAX_CAPTIONS - 1 },
    wind: { type: 'number', default: 1, min: 0, max: 2 },
  },
  model,
  createRenderer,
  kind: 'canvas2d',
  interactive: [],
  // the whole playlist, once, for assistive technology: the cloth shows one caption at a time
  status: p => `reads ${String(p.captions ?? DEFAULT_CAPTIONS.join('|')).split('|').map(s => s.trim()).filter(Boolean).slice(0, MAX_CAPTIONS).join('; ')}`,
});
