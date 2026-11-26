// Quiet: the plainest paper. A raised white-ish sheet in light, the raised night ground in dark; the ink is the
// full text colour. The document is the same in every register; only paper and ink differ.

export function mount(host) {
  const set = () => {
    host.style.setProperty('--sg-ic-paper', 'var(--sg-surface-raised)');
    host.style.setProperty('--sg-ic-ink', 'var(--sg-text)');
  };
  set();
  return {
    update() { set(); },
    destroy() { host.style.removeProperty('--sg-ic-paper'); host.style.removeProperty('--sg-ic-ink'); },
  };
}
