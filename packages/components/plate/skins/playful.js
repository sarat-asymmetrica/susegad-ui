import { mountAtmosphere } from './atmosphere.js';
export default {
  mount(host, ctx) {
    return mountAtmosphere(host, ctx, { intensity: 1.2 });
  },
};
