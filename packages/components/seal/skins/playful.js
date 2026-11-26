// playful: the seal is a still document mark in every register; this skin only chooses how the ring is inked.
// (quiet: flat laterite; warm: seeded ink starvation; playful: heavier rule, starvation and a small tilt. See seal.core.js.)

export const mount = host => ({
  update() { host.draw('playful'); },
  destroy() {},
});
