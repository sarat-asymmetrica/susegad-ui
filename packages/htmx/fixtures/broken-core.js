// A deliberately broken copy of htmx.core.js, for htmx.fixtures.test.js: the core's tests must go red
// against it. Each export below carries one planted fault; everything else is the real module.
// Never import this from the adapter.

export * from '../htmx.core.js';
import { diffEntries as realDiff, treatmentTable as realTable, shapeKey } from '../htmx.core.js';

// fault 1: the morph strips whatever the piece added for itself (aria-selected, role, class)
export const attrVerdict = (server, incoming) => (incoming == null ? 'remove' : incoming === server ? 'keep' : 'set');

// fault 2: skeletons are not compared, so a changed structure is patched node by node
export const diffEntries = (base, next) => {
  if (shapeKey(base ?? []) !== shapeKey(next ?? [])) return { same: false, shape: false, ops: [] };
  return realDiff(base, next);
};

// fault 3: a shadow-DOM piece is treated like a light-DOM one
export const treatmentTable = cem => {
  const table = realTable(cem);
  for (const t of Object.values(table)) { t.shadow = false; t.mode = 'patch'; }
  return table;
};

// fault 5: reset is ignored (the person's place is carried over whatever the server says)
export const hostOverride = attrs => { const v = attrs?.['data-sg-morph']; return v === 'keep' || v === 'renew' ? v : null; };

// fault 4: a piece the adapter never saw is left alone instead of rebuilt
export const planHost = ({ baseline, next }) => (baseline ? { action: 'skip', reason: 'x' } : { action: 'skip', reason: 'no baseline' });
