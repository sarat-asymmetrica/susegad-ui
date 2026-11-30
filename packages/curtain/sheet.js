// The sheet the curtain stage is drawn on: 1200 x 800 units, the proscenium's opening and the apron.
// These are the Kantar scene's numbers (packages/scenes/kantar/model.js). They are copied, not imported, because
// the Kantar scene imports this package and a manifest loop would result; sheet.test.js holds the two together.
export const W = 1200;
export const H = 800;
export const OPEN = { x0: 150, x1: 1050, y0: 150, y1: 610 };
export const APRON = 640;
