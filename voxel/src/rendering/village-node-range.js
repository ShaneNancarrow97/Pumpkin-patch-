import * as GPU from 'three/webgpu';
import { Fn, attribute, cameraPosition, clamp, exp, float, fwidth, length, max, mix, positionGeometry, positionWorld, pow, step, uv, varying, vec3, vec4 } from 'three/tsl';
import { RANGE_AIR as AIR, RANGE_TONES as TONES } from '../village-mountains.js';

/** The mountains' cel paint, as RANGE_FRAGMENT in village-mountains.js has it. Nothing is asked for under a branch, so the
 *  edges' own fineness (fwidth) stays well defined for WGSL. */
export function createVillageRangeNodeMaterial(source, bindUniform) {
  const paint = bindUniform(source.uniforms.rangePaint, 'texture'), scale = bindUniform(source.uniforms.rangeScale, 'float');
  const tone = (hex) => { const c = new GPU.Color(hex); return vec3(c.r, c.g, c.b); };
  const wear = varying(attribute('wear', 'vec2'), 'villageRangeWear'), at = varying(positionGeometry, 'villageRangeAt');
  const edge = (value, line) => clamp(value.sub(line).div(max(fwidth(value), 1e-4)).add(.5), 0, 1);
  const material = new GPU.NodeMaterial(); material.name = `${source.name || 'village-range'}:webgpu`;
  for (const key of ['side', 'depthTest', 'depthWrite', 'depthFunc', 'colorWrite', 'transparent', 'toneMapped']) material[key] = source[key];
  material.fog = false; material.lights = false;
  material.fragmentNode = Fn(() => {
    const field = paint.uv(uv()).rgb.toVar(), isFir = step(.5, wear.y), isLarch = step(2.5, wear.y), facing = wear.y.sub(mix(float(1), float(3), isLarch));
    const full = edge(field.r, .5).mul(mix(float(1), edge(facing, .5), isFir)).toVar(), soft = edge(field.r, AIR.half).mul(mix(float(1), edge(facing, .34), isFir)).toVar();
    const dress = (name) => { const [lit, line, shade] = TONES[name].map(tone); return mix(mix(shade, line, soft), lit, full); };
    const grain = wear.x.sub(.5).mul(.34).add(1), snow = edge(field.g, .5), other = edge(field.b, .5);
    const land = mix(mix(dress('rock'), dress('wood'), other).mul(grain), mix(dress('snow'), dress('ice'), other), snow), tree = mix(dress('fir'), dress('larch'), isLarch).mul(grain);
    const far = length(positionWorld.sub(cameraPosition)).div(scale), high = max(at.y.sub(AIR.rim), 0);
    const clear = float(1).sub(exp(pow(far.div(AIR.reach), AIR.power).negate())), haze = clear.add(float(1).sub(clear).mul(AIR.mist).mul(exp(high.div(-AIR.lift))));
    return vec4(mix(mix(land, tree, isFir), mix(tone(TONES.haze[0]), tone(TONES.haze[1]), exp(high.div(-AIR.glow))), haze), 1);
  })();
  return material;
}
