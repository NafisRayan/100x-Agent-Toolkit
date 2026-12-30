// Global uniforms live in the render group. Plain uniform() values read by scene.fogNode or by static meshes
// are uploaded once and then freeze (seen on r187), so create every shared uniform with g().
// MIT. From The Golden Line (sonnet-next).
import { uniform, renderGroup } from 'three/tsl';

export const g = (value) => uniform(value).setGroup(renderGroup);

export const LAYER = {
  MAIN: 0,
  NO_REFLECT: 1,   // skipped by the water's mirror (grass, the water itself, particles)
};
