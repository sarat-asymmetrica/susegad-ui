// playful: a month grid has no motion and no drawing of its own. Its registers differ in paper and the head rule, and month-grid.css does that from [data-skin].
export function mount() {
  return { update() {}, destroy() {} };
}
