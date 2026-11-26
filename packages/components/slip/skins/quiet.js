// Quiet: the slip as slip.css sets it. A document has no motion and no ornament in any register; the registers
// differ only in paper and ink, and slip.css does that from [data-skin]. The skins have nothing to add.
export function mount() {
  return { update() {}, destroy() {} };
}
