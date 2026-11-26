// Warm: handmade cream paper (the theme's own paper) and the theme's ink. These are the stylesheet's defaults, so the
// skin only clears anything another skin left behind.

export function mount(host) {
  const clear = () => { host.style.removeProperty('--sg-ic-paper'); host.style.removeProperty('--sg-ic-ink'); };
  clear();
  return { update() { clear(); }, destroy() { clear(); } };
}
