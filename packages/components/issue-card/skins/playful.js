// Playful: a paper tinted a little toward the accent, and ink warmed by a few percent of it. Colour only: the
// document keeps its shape, and the ink stays well past 7:1 on this paper (asserted in issue-card.check.mjs).

export function mount(host) {
  const set = () => {
    host.style.setProperty('--sg-ic-paper', 'color-mix(in oklab, var(--sg-paper) 91%, var(--sg-accent))');
    host.style.setProperty('--sg-ic-ink', 'color-mix(in oklab, var(--sg-text) 95%, var(--sg-accent))');
  };
  set();
  return {
    update() { set(); },
    destroy() { host.style.removeProperty('--sg-ic-paper'); host.style.removeProperty('--sg-ic-ink'); },
  };
}
