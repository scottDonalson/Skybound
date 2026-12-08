/**
 * A room's picture, alive: the painting itself is made to move where its stations are at work.
 *
 * Nothing is drawn over the painting. A small program run for every pixel (a shader) looks at the
 * paint under it and moves or brightens that: where a station burns, the hot colours shiver and
 * throw out tongues of flame; where something hangs in the wind, the paint sways; water ripples,
 * glints and splashes; a wheel turns; lamps and embers swell and fade. So the fire is the painted
 * fire, flickering, and not a light laid on top of it.
 *
 * Each effect finds its own paint by colour (fire is wherever the picture is red and yellow, water
 * wherever it is blue), so it keeps to the furnace or the cask without being told their outlines.
 * What each station does is ROOM_MOTION in look.ts.
 *
 * If the shader cannot be built on a phone, the plain picture is shown and nothing else changes.
 */

import React from 'react';
import { Image } from 'react-native';
import { Canvas, Fill, ImageShader, Shader, Skia, rect, useClock, useImage } from '@shopify/react-native-skia';
import { useDerivedValue } from 'react-native-reanimated';
import type { Motion } from './look';

const KIND: Record<Motion, number> = { none: 0, fire: 1, sway: 2, water: 3, glow: 4, spin: 5 };

const SOURCE = `
uniform shader image;
uniform float time;
uniform float pace;
uniform vec3 kinds;
uniform vec3 xs;
uniform float cy;
uniform float radius;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) { return 0.5 * noise(p) + 0.3 * noise(p * 2.03 + 7.1) + 0.2 * noise(p * 4.01 + 3.7); }
// How much a colour is fire (red and yellow, little blue), and how much it is water.
// Both are strict, so brick and bread are not taken for fire, nor a blue-grey floor for water.
float heat(vec3 c) { return smoothstep(0.45, 0.7, c.r - c.b) * smoothstep(0.7, 0.85, c.r); }
float wet(vec3 c) { return smoothstep(0.26, 0.44, c.b - c.r); }

// How far the paint under a pixel is moved by the station at cx.
vec2 shift(float kind, float cx, vec2 xy) {
  vec2 d = xy - vec2(cx, cy);
  float r = length(d) / radius;
  if (kind < 0.5 || r > 1.5 || pace <= 0.0) return vec2(0.0);
  float strength = min(1.0, pace * 2.0);
  float fall = smoothstep(1.3, 0.7, r);
  if (kind < 1.5) {
    float h = heat(image.eval(xy).rgb);
    vec2 n = vec2(fbm(d / radius * 4.0 + vec2(0.0, time * 2.4)), fbm(d / radius * 4.0 + vec2(5.2, -time * 2.1))) - 0.5;
    return n * radius * 0.07 * h * fall * strength;
  }
  if (kind < 2.5) {
    float gust = 0.6 + 0.4 * sin(time * 0.9 + cx * 0.01);
    float held = smoothstep(0.8, 0.45, r);
    return vec2(sin(d.y / radius * 5.0 + time * 3.2), 0.6 * cos(d.x / radius * 4.0 + time * 2.6)) * radius * 0.055 * gust * held * strength;
  }
  if (kind < 3.5) {
    float w = wet(image.eval(xy).rgb);
    vec2 n = vec2(sin(d.y / radius * 22.0 + time * 4.0), cos(d.x / radius * 22.0 + time * 3.4));
    return n * radius * 0.022 * w * fall * strength;
  }
  if (kind > 4.5) {
    float a = time * 2.2 * pace * smoothstep(0.78, 0.7, r);
    float s = sin(a);
    float c = cos(a);
    return vec2(c * d.x - s * d.y, s * d.x + c * d.y) - d;
  }
  return vec2(0.0);
}

// The light a station adds over what is seen there.
vec3 light(float kind, float cx, vec2 xy, vec3 seen) {
  vec2 d = xy - vec2(cx, cy);
  float len = max(length(d), 0.001);
  float r = len / radius;
  if (kind < 0.5 || r > 1.5 || pace <= 0.0) return vec3(0.0);
  float strength = min(1.0, pace * 2.0);
  float fall = smoothstep(1.3, 0.7, r);
  if (kind < 1.5) {
    // Tongues of flame reach out from the hot paint, further in some directions than others, and never the same twice.
    vec2 dir = d / len;
    float lick = fbm(dir * 2.2 + vec2(time * 0.9, -time * 1.3));
    float h = heat(image.eval(xy - dir * radius * 0.3 * lick).rgb);
    // Separate tongues, with the paint showing between them, and not one sheet of light.
    float flick = fbm(d / radius * 6.0 + vec2(time * 1.1, -time * 3.0));
    float tongue = smoothstep(0.4, 0.62, flick);
    float f = h * tongue * fall;
    vec3 flame = mix(vec3(1.0, 0.3, 0.03), vec3(1.0, 0.85, 0.35), smoothstep(0.45, 0.75, flick));
    return flame * f * 0.5 * strength;
  }
  if (kind > 2.5 && kind < 3.5) {
    float w = wet(seen);
    float ring = fract(time * 0.55 + cx * 0.013);
    float splash = smoothstep(0.06, 0.0, abs(r * 1.4 - ring)) * (1.0 - ring);
    float glint = pow(noise(d / radius * 9.0 + vec2(time * 1.3, time * 0.9)), 6.0) * 2.0;
    return vec3(0.8, 0.93, 1.0) * (splash * 0.8 + glint * 0.5) * w * fall * strength;
  }
  if (kind > 3.5 && kind < 4.5) {
    return seen * heat(seen) * (0.28 + 0.28 * sin(time * 3.2 + cx * 0.02)) * fall * strength;
  }
  return vec3(0.0);
}

half4 main(vec2 xy) {
  vec2 p = xy + shift(kinds.x, xs.x, xy) + shift(kinds.y, xs.y, xy) + shift(kinds.z, xs.z, xy);
  vec3 seen = image.eval(p).rgb;
  vec3 add = light(kinds.x, xs.x, xy, seen) + light(kinds.y, xs.y, xy, seen) + light(kinds.z, xs.z, xy, seen);
  return half4(seen + add, 1.0);
}
`;

let effect: ReturnType<typeof Skia.RuntimeEffect.Make> = null;
try {
  effect = Skia.RuntimeEffect.Make(SOURCE);
} catch {
  effect = null;
}

export function RoomPicture({
  source,
  width,
  height,
  motions,
  xs,
  cy,
  pace,
}: {
  source: number;
  width: number;
  height: number;
  /** What each of the three stations does. */
  motions: readonly [Motion, Motion, Motion];
  /** Where the three stations are, across the picture. */
  xs: readonly [number, number, number];
  cy: number;
  /** How fast the room is working, 0 to 1. At 0 the picture is still. */
  pace: number;
}) {
  const image = useImage(source);
  const clock = useClock();
  const kinds = motions.map(m => KIND[m]);
  const moving = effect !== null && image !== null && pace > 0 && kinds.some(k => k > 0);
  const [x0, x1, x2] = xs;
  const [k0, k1, k2] = kinds;
  const radius = width * 0.1;
  const uniforms = useDerivedValue(() => ({
    // Kept small, so the arithmetic stays exact however long the room is open.
    time: (clock.value / 1000) % 600,
    pace,
    kinds: [k0!, k1!, k2!],
    xs: [x0, x1, x2],
    cy,
    radius,
  }));
  const place = { position: 'absolute' as const, left: 0, top: 0, width, height };
  if (!moving || effect === null) return <Image source={source} style={place} resizeMode="stretch" />;
  return (
    <Canvas style={place}>
      <Fill>
        <Shader source={effect} uniforms={uniforms}>
          <ImageShader image={image} fit="fill" rect={rect(0, 0, width, height)} />
        </Shader>
      </Fill>
    </Canvas>
  );
}
