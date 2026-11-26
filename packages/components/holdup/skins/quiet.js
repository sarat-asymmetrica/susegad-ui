// The opening button is drawn by holdup.css from [data-skin] (corner and edge only). The dialog is the same in every
// register: no motion, no ornament, high contrast. The skin has nothing to mount.
export function mount() {
  return { update() {}, destroy() {} };
}
