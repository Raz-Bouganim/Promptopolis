// The water and the land in it, drawn by one shader. Checked by eye, not by unit tests.

import { BufferImageSource, Mesh, MeshGeometry, Shader, UniformGroup } from "pixi.js";
import { Pixels, type Bitmap } from "../art/pixels.ts";
import { Grid } from "../island/grid.ts";
import type { Point } from "../island/paths.ts";
import { pictureSource } from "../textures.ts";

/** How far the open sea goes on in every direction. */
const HORIZON = 60_000;

/** Steps to one pixel of distance: the chart needs parts of a pixel, and no side needs over 60. */
const DEPTH_STEPS = 2;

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
uniform vec2 uOrigin;
uniform vec2 uSize;
uniform float uScale;
uniform float uBand;
uniform float uPixel;
uniform float uTime;
uniform float uAlpha;

const float DEPTH_STEPS = ${DEPTH_STEPS.toFixed(1)};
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

// q is in the drawing's own pixels, counted from the middle of the sea.
vec3 water(vec2 q, float offshore) {
  float depth = offshore + (noise(q / (19.0 * uBand)) - 0.5) * 9.0 * uBand;
  float beat = floor(uTime * 1.5 + noise(q / (40.0 * uBand)) * 4.0);
  float swell = mod(beat, 2.0);
  float band = depth / uBand;
  vec3 color = band < 7.0 ? SHALLOW : band < 20.0 ? BRIGHT : band < 44.0 ? MIDDLE : DEEP;
  vec3 lighter = band < 7.0 ? FOAM : band < 20.0 ? SHALLOW : band < 44.0 ? BRIGHT : MIDDLE;
  if (offshore <= 1.0 + swell) return FOAM;
  float breaker = 3.0 * uBand + swell;
  bool isBreaker = offshore > breaker && offshore <= breaker + uBand;
  if (isBreaker && noise(q / (7.0 * uBand) + beat * 3.0) > 0.42) return mix(color, FOAM, 0.7);

  // Small waves: a few cells at a time show a short crest.
  vec2 cell = vec2(34.0, 19.0);
  float row = floor(q.y / cell.y);
  float shift = mod(row, 2.0) * 17.0;
  vec2 id = vec2(floor((q.x + shift) / cell.x), row);
  vec2 inCell = q - vec2(id.x * cell.x - shift, id.y * cell.y);
  float roll = hash(id + 7.0);
  float phase = mod(floor(uTime * 1.6 + roll * 12.0), 12.0);
  if (roll > 0.62 && phase < 5.0 && offshore > 9.0 * uBand) {
    vec2 m = floor(inCell - 6.0 - floor(vec2(roll * 15.0, fract(roll * 7.0) * 6.0)));
    float crest = phase < 1.0 || phase > 3.0 ? 3.0 : 7.0;
    float bump = mod(m.x, 3.0) == 0.0 ? 0.0 : 1.0;
    if (m.x >= 0.0 && m.x < crest && m.y == bump) return lighter;
  }
  return color;
}

void main() {
  vec2 p = vWorld / uScale;
  vec2 pixel = floor(p);
  bool isCharted = all(greaterThan(p, vec2(0.0))) && all(lessThan(p, uSize));
  vec4 land = isCharted ? groundAt(p) : vec4(0.0);
  float shore = isCharted ? (texture(uShore, (pixel + 0.5) / uSize).r * 255.0 - 128.0) / DEPTH_STEPS : -99.0;
  vec3 sea = land.a < 0.99 ? water(pixel + uOrigin / uScale, -shore) : vec3(0.0);
  finalColor = vec4(sea * (1.0 - land.a) + land.rgb, 1.0) * uAlpha;
}`;

/** A drawing of land to put in the water. */
export interface Coast {
  readonly ground: Bitmap;
  /** Pixels to the shore, in the drawing's pixels: positive on land. */
  readonly shore: Pick<Grid, "width" | "height" | "cells">;
}

export interface WaterOptions {
  /** The top left corner in the sea, in art pixels. */
  readonly origin: Point;
  /** `null` for open sea in every direction. */
  readonly coast: Coast | null;
  /** Art pixels to one pixel of the drawing. */
  readonly scale: number;
  /** How wide the bands of shallow water are, 1 up close. */
  readonly band: number;
}

export interface Water {
  readonly mesh: Mesh<MeshGeometry, Shader>;
  /**
   * @param seconds - since the map opened
   * @param zoom - screen pixels to one art pixel
   */
  update(seconds: number, zoom: number, alpha: number): void;
  destroy(): void;
}

/** Water, with land in it or open. Pieces side by side join without a seam. */
export function createWater({ origin, coast, scale, band }: WaterOptions): Water {
  const { width, height } = coast?.ground ?? { width: 1, height: 1 };
  const [left, top, right, bottom] = coast
    ? [0, 0, width * scale, height * scale]
    : [-HORIZON, -HORIZON, HORIZON, HORIZON];
  const geometry = new MeshGeometry({
    positions: new Float32Array([left, top, right, top, right, bottom, left, bottom]),
    uvs: new Float32Array(8),
    indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
  });
  const uniforms = new UniformGroup({
    uOrigin: { value: new Float32Array([origin.x, origin.y]), type: "vec2<f32>" },
    // Nothing lies inside a size of zero, so open sea never reads its textures.
    uSize: { value: new Float32Array(coast ? [width, height] : [0, 0]), type: "vec2<f32>" },
    uScale: { value: scale, type: "f32" },
    uBand: { value: band, type: "f32" },
    uPixel: { value: 1, type: "f32" },
    uTime: { value: 0, type: "f32" },
    uAlpha: { value: 1, type: "f32" },
  });
  const groundSource = pictureSource(coast?.ground ?? new Pixels(1, 1), "linear");
  const shoreSource = distanceSource(coast?.shore ?? new Grid(1, 1));
  const shader = Shader.from({
    gl: { vertex: VERTEX, fragment: FRAGMENT },
    resources: { water: uniforms, uGround: groundSource, uShore: shoreSource },
  });
  const mesh = new Mesh({ geometry, shader });
  mesh.position.set(origin.x, origin.y);
  return {
    mesh,
    update(seconds, zoom, alpha) {
      uniforms.uniforms.uTime = seconds;
      uniforms.uniforms.uPixel = 1 / (zoom * scale);
      uniforms.uniforms.uAlpha = alpha;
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

/** Distances from -64 to 63 pixels, fitted to a byte. */
function distanceSource({ width, height, cells }: Coast["shore"]): BufferImageSource {
  const bytes = new Uint8Array(width * height * 4);
  cells.forEach((distance, i) => {
    bytes[i * 4] = Math.max(0, Math.min(255, Math.round(128 + distance * DEPTH_STEPS)));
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
