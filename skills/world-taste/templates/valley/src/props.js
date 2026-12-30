// Props and life: houses, fences, boats, birds, smoke. The valley starts empty on purpose; add one system at a
// time and run the capture after each. Return { update(dt, time) } for anything that moves.
//
// Useful inputs: world.heightAt(x, z) to stand things on the ground, atmosphere.uniforms.lamps (0 by day, 1 when
// lamps are lit) for windows and lanterns, tod.params for the hour.
export function createProps({ THREE, scene, world, atmosphere, tod, terrain }) {
  return { update() {} };
}
