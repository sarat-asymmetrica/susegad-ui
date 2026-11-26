// Quiet: the mark is shown complete. Nothing is revealed: a calm state that draws itself is not calm, and quiet
// motion is only what a state requires. The hairline is the whole register.
export function mount(host) {
  return { update() { host.reveal(null); }, destroy() {} };
}
