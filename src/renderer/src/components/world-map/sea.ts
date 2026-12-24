// The water and the land in it, drawn by one shader. Checked by eye, not by unit tests.

import { BufferImageSource, Mesh, MeshGeometry, Shader, UniformGroup } from "pixi.js";
import type { Grid } from "./island/grid.ts";
import type { Island } from "./island/draw-island.ts";
import { pictureSource } from "./textures.ts";

/** How far the open sea goes on around the island. */
const HORIZON = 20_000;

const VERTEX = `#version 300 es
in vec2 aPosition;
out vec2 vWorld;
uniform mat3 uProjectionMatrix;
uniform mat3 uWorldTransformMatrix;
uniform mat3 uTransformMatrix;
void main() {
  vWorld = aPosition;
  mat3 toClip = uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix;
  gl_Position = vec4((toClip * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vWorld;
out vec4 finalColor;
uniform sampler2D uGround;
uniform sampler2D uShore;
uniform vec2 uSize;
uniform float uPixel;
uniform float uTime;

const vec3 FOAM = vec3(1.0, 0.98, 0.92);
const vec3 SHALLOW = vec3(0.561, 0.839, 0.80);
const vec3 BRIGHT = vec3(0.361, 0.729, 0.769);
const vec3 MIDDLE = vec3(0.243, 0.608, 0.714);
const vec3 DEEP = vec3(0.184, 0.525, 0.659);

float hash(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x * 37.0);
}

float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x),
             mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

// Keeps art pixels square and their edges one screen pixel soft at any zoom.
vec4 groundAt(vec2 p) {
  float softness = clamp(uPixel, 0.001, 1.0);
  vec2 edge = floor(p + 0.5);
  p = edge + clamp((p - edge) / softness, -0.5, 0.5);
  return textureLod(uGround, p / uSize, 0.0);
}

vec3 water(vec2 q, float offshore) {
  float depth = offshore + (noise(q / 19.0) - 0.5) * 9.0;
  float beat = floor(uTime * 1.5 + noise(q / 40.0) * 4.0);
  float swell = mod(beat, 2.0);
  vec3 color = depth < 7.0 ? SHALLOW : depth < 20.0 ? BRIGHT : depth < 44.0 ? MIDDLE : DEEP;
  vec3 lighter = depth < 7.0 ? FOAM : depth < 20.0 ? SHALLOW : depth < 44.0 ? BRIGHT : MIDDLE;
  if (offshore <= 1.0 + swell) return FOAM;
  bool isBreaker = offshore > 3.0 + swell && offshore <= 4.0 + swell;
  if (isBreaker && noise(q / 7.0 + beat * 3.0) > 0.42) return mix(color, FOAM, 0.7);

  // Small waves: a few cells at a time show a short crest.
  vec2 cell = vec2(34.0, 19.0);
  float row = floor(q.y / cell.y);
  float shift = mod(row, 2.0) * 17.0;
  vec2 id = vec2(floor((q.x + shift) / cell.x), row);
  vec2 inCell = q - vec2(id.x * cell.x - shift, id.y * cell.y);
  float roll = hash(id + 7.0);
  float phase = mod(floor(uTime * 1.6 + roll * 12.0), 12.0);
  if (roll > 0.62 && phase < 5.0 && offshore > 9.0) {
    vec2 m = floor(inCell - 6.0 - floor(vec2(roll * 15.0, fract(roll * 7.0) * 6.0)));
    float crest = phase < 1.0 || phase > 3.0 ? 3.0 : 7.0;
    float bump = mod(m.x, 3.0) == 0.0 ? 0.0 : 1.0;
    if (m.x >= 0.0 && m.x < crest && m.y == bump) return lighter;
  }
  return color;
}

void main() {
  vec2 pixel = floor(vWorld);
  bool isCharted = all(greaterThan(vWorld, vec2(0.0))) && all(lessThan(vWorld, uSize));
  vec4 land = isCharted ? groundAt(vWorld) : vec4(0.0);
  float shore = isCharted ? texture(uShore, (pixel + 0.5) / uSize).r * 255.0 - 128.0 : -128.0;
  vec3 sea = land.a < 0.99 ? water(pixel, -shore) : vec3(0.0);
  finalColor = vec4(sea * (1.0 - land.a) + land.rgb, 1.0);
}`;

export interface Sea {
  readonly mesh: Mesh<MeshGeometry, Shader>;
  /** @param seconds - since the map opened */
  update(seconds: number, zoom: number): void;
  destroy(): void;
}

export function createSea({ layout, ground, shore }: Island): Sea {
  const { width, height } = layout;
  const left = -HORIZON;
  const right = HORIZON;
  const geometry = new MeshGeometry({
    positions: new Float32Array([left, left, right, left, right, right, left, right]),
    uvs: new Float32Array(8),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  });
  const uniforms = new UniformGroup({
    uSize: { value: new Float32Array([width, height]), type: "vec2<f32>" },
    uPixel: { value: 1, type: "f32" },
    uTime: { value: 0, type: "f32" },
  });
  const groundSource = pictureSource(ground, "linear");
  const shoreSource = distanceSource(shore);
  const shader = Shader.from({
    gl: { vertex: VERTEX, fragment: FRAGMENT },
    resources: { sea: uniforms, uGround: groundSource, uShore: shoreSource },
  });
  const mesh = new Mesh({ geometry, shader });
  return {
    mesh,
    update(seconds, zoom) {
      uniforms.uniforms.uTime = seconds;
      uniforms.uniforms.uPixel = 1 / zoom;
    },
    destroy() {
      mesh.destroy();
      geometry.destroy();
      shader.destroy();
      groundSource.destroy();
      shoreSource.destroy();
    },
  };
}

/** Distances from -128 to 127 pixels, shifted up by 128 to fit a byte. */
function distanceSource({ width, height, cells }: Grid): BufferImageSource {
  const bytes = new Uint8Array(width * height * 4);
  cells.forEach((distance, i) => {
    bytes[i * 4] = Math.max(0, Math.min(255, Math.round(128 + distance)));
    bytes[i * 4 + 3] = 255;
  });
  return new BufferImageSource({
    resource: bytes,
    width,
    height,
    format: "rgba8unorm",
    alphaMode: "no-premultiply-alpha",
    scaleMode: "nearest",
  });
}
