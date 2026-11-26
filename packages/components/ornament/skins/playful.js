// Playful: a quicker draw, and the mark settles up into place with a small overshoot as it finishes.
// The stroke itself never overshoots (a dash cannot run past its end); only the settle does. Once, never a loop.
export const PROFILE = { total: 900, easing: 'cubic-bezier(0.45, 0.05, 0.25, 1)', rise: { px: 6, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' } };
export function mount(host) {
  return { update() { host.reveal(PROFILE); }, destroy() {} };
}
