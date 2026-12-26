import { COS, SIN } from '../core/iso';
import { DEPTH_RANGE, HDR_RANGE } from '../art/Baker';

export const LIGHT_COUNT = 5;
export const MAX_ACTORS = 12;

const f = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : String(n));

export const VERTEX = `
precision highp float;
uniform mat4 uProjectionMatrix;
uniform mat4 uViewMatrix;
uniform vec2 uResolution;
attribute vec2 inPosition;
varying vec2 vUv;
void main() {
  vUv = inPosition / uResolution;
  gl_Position = uProjectionMatrix * uViewMatrix * vec4(inPosition, 1.0, 1.0);
}`;

/** Shared by the room and actor shaders so both respond to light identically. */
export const COMMON = `
precision highp float;
#define SIN_E ${f(SIN)}
#define COS_E ${f(COS)}
#define R 0.70710678
#define LIGHTS ${LIGHT_COUNT}
#define ACTORS ${MAX_ACTORS}
#define HDR ${f(HDR_RANGE)}
varying vec2 vUv;
uniform vec3 uFill;
uniform vec3 uBeam;
uniform vec3 uBeamDir;      // toward the source (x, y, h)
uniform vec4 uWindow;       // x0, x1, h0, h1
uniform vec4 uLightPos[LIGHTS];   // x, y, h, brightness
uniform vec4 uLightColor[LIGHTS]; // colour * intensity, halo strength
uniform vec4 uActors[ACTORS];     // x, y, height, strength
uniform vec4 uFeet[ACTORS];       // left x, y, right x, y
uniform float uTime;
uniform float uExposure;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float decodeNear(vec4 g) {
  return ${f(DEPTH_RANGE.min)} + (floor(g.r * 255.0 + 0.5) * 256.0 + floor(g.g * 255.0 + 0.5)) / 65535.0 * ${f(DEPTH_RANGE.max - DEPTH_RANGE.min)};
}

/** Projection plane + nearness to world (x, y, h). */
vec3 toWorld(vec2 s, float n) {
  float a = s.y * SIN_E + n * COS_E;
  return vec3((a + s.x) * R, (a - s.x) * R, n * SIN_E - s.y * COS_E);
}

/** Whether light from outside reaches a point through the window. */
float inBeam(vec3 p) {
  float t = p.y / -uBeamDir.y;
  vec2 q = p.xz + uBeamDir.xz * t;
  float e = 0.015 + 0.045 * t;
  return smoothstep(uWindow.x - e, uWindow.x + e, q.x) * (1.0 - smoothstep(uWindow.y - e, uWindow.y + e, q.x))
       * smoothstep(uWindow.z - e, uWindow.z + e, q.y) * (1.0 - smoothstep(uWindow.w - e, uWindow.w + e, q.y));
}

vec3 tonemap(vec3 c) {
  c *= uExposure;
  c = (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14);
  return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2));
}`;

export const ROOM_FRAGMENT = `
${COMMON}
uniform sampler2D uGeometry;
uniform sampler2D uPassFill;
uniform sampler2D uPassBeam;
uniform sampler2D uPass0;
uniform sampler2D uPass1;
uniform sampler2D uPass2;
uniform sampler2D uPass3;
uniform sampler2D uPass4;
uniform sampler2D uScreen;
uniform sampler2D uCity;
uniform vec4 uRect;     // projection-plane rectangle, metres
uniform vec2 uTexel;
uniform vec4 uScreenInv; // inverse of the projected quad basis
uniform vec2 uScreenOrigin;
uniform vec4 uCityInv;
uniform vec2 uCityOrigin;
uniform float uScreenPower;
uniform float uDay;
uniform float uRain;
uniform float uHighlight;
uniform float uHighlightAlso; // live surface belonging to the object, or -1
uniform vec4 uHighlightBox;   // uv bounds
uniform float uHighlightAmount;
uniform float uOutline;  // outline radius in metres

vec3 baked(sampler2D t) { vec3 c = texture2D(t, vUv).rgb; return c * c * HDR; }

/** Bilinear weights for the four texels around a point. */
void footprint(vec2 uv, out vec2 base, out vec4 w) {
  vec2 t = uv / uTexel - 0.5;
  base = (floor(t) + 0.5) * uTexel;
  vec2 f = fract(t);
  w = vec4((1.0 - f.x) * (1.0 - f.y), f.x * (1.0 - f.y), (1.0 - f.x) * f.y, f.x * f.y);
}
vec4 surfaces(vec2 b) {
  return floor(vec4(texture2D(uGeometry, b).b, texture2D(uGeometry, b + vec2(uTexel.x, 0.0)).b,
                    texture2D(uGeometry, b + vec2(0.0, uTexel.y)).b, texture2D(uGeometry, b + uTexel).b) * 255.0 + 0.5);
}
float isId(vec4 ids, vec4 w, float id) { return dot(w, 1.0 - step(0.5, abs(ids - id))); }
float highlightAt(vec2 uv) {
  vec2 b; vec4 w;
  footprint(uv, b, w);
  vec4 ids = surfaces(b);
  return min(1.0, isId(ids, w, uHighlight) + isId(ids, w, uHighlightAlso));
}

/** Soft shadow of upright actors between a surface point and a light. */
float actorShadow(vec3 p, vec3 l, float size) {
  float lit = 1.0;
  vec3 d = l - p;
  float len2 = max(dot(d.xy, d.xy), 1e-4);
  for (int i = 0; i < ACTORS; i++) {
    vec4 a = uActors[i];
    if (a.w <= 0.0) continue;
    float t = clamp(dot(a.xy - p.xy, d.xy) / len2, 0.0, 0.96);
    vec3 q = p + d * t;
    float travel = t * length(d);
    float pen = 0.045 + size * travel;
    float body = q.z > a.z * 0.82 ? 0.09 : 0.165;
    float side = 1.0 - smoothstep(body - pen, body + pen, distance(q.xy, a.xy));
    float top = 1.0 - smoothstep(a.z - pen, a.z + pen, q.z);
    lit *= 1.0 - side * top * a.w * 0.92;
  }
  return lit;
}

/** Ambient occlusion where actors meet the floor. */
float actorContact(vec3 p) {
  float lit = 1.0;
  for (int i = 0; i < ACTORS; i++) {
    vec4 a = uActors[i];
    if (a.w <= 0.0) continue;
    vec2 d = p.xy - a.xy;
    float low = exp(-max(p.z, 0.0) * 2.6) * a.w;
    lit *= 1.0 - 0.42 * low * exp(-dot(d, d) / 0.07);
    vec2 l = p.xy - uFeet[i].xy, r = p.xy - uFeet[i].zw;
    float feet = exp(-dot(l, l) / 0.011) + exp(-dot(r, r) / 0.011);
    lit *= 1.0 - 0.60 * min(1.0, feet) * exp(-max(p.z, 0.0) * 9.0) * a.w;
  }
  return lit;
}

vec3 cityView(vec2 uv) {
  // Rain on the glass: running drops bend the view.
  vec2 bend = vec2(0.0);
  float wet = 0.0;
  if (uRain > 0.01) {
    for (int k = 0; k < 2; k++) {
      float scale = k == 0 ? 26.0 : 43.0;
      vec2 g = vec2(uv.x * scale, uv.y * scale * 0.26);
      float col = floor(g.x);
      float speed = 0.10 + 0.30 * hash(vec2(col, 3.0 + float(k)));
      g.y -= uTime * speed + hash(vec2(col, 7.0)) * 10.0;
      vec2 cell = vec2(col, floor(g.y));
      vec2 q = fract(g) - vec2(0.3 + 0.4 * hash(cell), 0.75);
      float on = step(hash(cell + 11.0), uRain * 0.75);
      float drop = (1.0 - smoothstep(0.03, 0.17, length(q * vec2(1.0, 2.6)))) * on;
      float trail = (1.0 - smoothstep(0.0, 0.075, abs(q.x))) * smoothstep(-0.75, 0.0, q.y) * step(q.y, 0.0) * on * 0.35;
      bend += q * drop * 0.5;
      wet += drop + trail;
    }
  }
  vec2 c = clamp(uv + bend * 0.35, 0.006, 0.994);
  c = mix(c, vec2(0.5), 0.04);
  vec3 day = texture2D(uCity, vec2(c.x, c.y * 0.5)).rgb;
  vec3 night = texture2D(uCity, vec2(c.x, 0.5 + c.y * 0.5)).rgb;
  day *= day; night *= night;
  // Low sun colours the sky as well as the room.
  vec3 tint = uBeam / max(max(uBeam.r, uBeam.g), max(uBeam.b, 0.001));
  day *= mix(vec3(1.0), tint, 0.8 * (1.0 - smoothstep(0.5, 0.95, uDay)) * (1.0 - uRain * 0.7)) * mix(0.55, 1.0, uDay);
  vec3 v = day * uDay * mix(0.80, 0.42, uRain) + night * mix(0.95, 0.12, uDay);
  // Falling rain beyond the glass.
  float streak = hash(vec2(floor(uv.x * 170.0 + uv.y * 9.0), floor(uv.y * 5.0 - uTime * 7.0)));
  v += (0.02 + 0.10 * uDay) * uRain * smoothstep(0.93, 1.0, streak);
  v += wet * (0.018 + 0.10 * uDay);
  return v;
}

void main() {
  vec4 g = texture2D(uGeometry, vUv);
  float id = floor(g.b * 255.0 + 0.5);
  vec2 s = uRect.xy + vUv * uRect.zw;
  vec3 halo = vec3(0.0);
  for (int i = 0; i < LIGHTS; i++) {
    vec4 l = uLightPos[i];
    if (l.w <= 0.001) continue;
    vec2 d = s - vec2((l.x - l.y) * R, (l.x + l.y) * R * SIN_E - l.z * COS_E);
    float r2 = dot(d, d);
    halo += normalize(uLightColor[i].rgb) * uLightColor[i].a * l.w * (0.10 * exp(-r2 / 0.03) + 0.022 * exp(-r2 / 0.5));
  }
  vec2 fb; vec4 fw;
  footprint(vUv, fb, fw);
  vec4 ids = surfaces(fb);
  float outside = isId(ids, fw, 0.0);
  if (outside > 0.995) {
    float edge = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
    vec3 c = halo * 0.35 * smoothstep(0.0, 0.08, edge);
    float a = clamp(max(c.r, max(c.g, c.b)) * 4.0, 0.0, 1.0);
    gl_FragColor = vec4(tonemap(c) * a, 0.0);
    return;
  }

  vec3 p = toWorld(s, decodeNear(g));
  vec3 bounce = vec3(0.0);
  vec3 c = vec3(0.0);
  vec4 l;
  #define ADD_PASS(I, TEX, SIZE) l = uLightPos[I]; if (l.w > 0.001) { c += baked(TEX) * l.w * actorShadow(p, l.xyz, SIZE); bounce += uLightColor[I].rgb * l.w; }
  ADD_PASS(0, uPass0, 0.05)
  ADD_PASS(1, uPass1, 0.07)
  ADD_PASS(2, uPass2, 0.10)
  ADD_PASS(3, uPass3, 0.16)
  ADD_PASS(4, uPass4, 0.15)
  vec3 fill = uFill + bounce * 0.0085;
  c += baked(uPassFill) * fill * actorContact(p);
  c += baked(uPassBeam) * uBeam * actorShadow(p, p + uBeamDir * 6.0, 0.04);

  float glass = isId(ids, fw, 2.0);
  float screen = isId(ids, fw, 3.0);
  if (glass > 0.001) {
    vec2 q = s - uCityOrigin;
    vec2 uv = vec2(dot(uCityInv.xy, q), dot(uCityInv.zw, q));
    c = mix(c, c * 0.6 + cityView(uv), glass);
  }
  if (screen > 0.001) {
    vec2 q = s - uScreenOrigin;
    vec2 uv = vec2(dot(uScreenInv.xy, q), dot(uScreenInv.zw, q));
    vec3 px = texture2D(uScreen, clamp(uv, 0.004, 0.996)).rgb;
    float corner = 1.0 - smoothstep(0.3, 0.75, length(uv - 0.5));
    c += px * px * uScreenPower * 0.85 * (0.7 + 0.3 * corner) * screen;
  }

  // Dust in the window light, marched toward the camera.
  float shaft = 0.0;
  float n0 = decodeNear(g);
  // Interleaved gradient noise: finer grain than white noise for the same steps.
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < 16; i++) {
    vec3 q = toWorld(s, n0 + (float(i) + jitter) * 0.24);
    if (q.y > 0.0 && q.z < 2.65) shaft += inBeam(q);
  }
  c += uBeam * shaft * 0.0016;
  c += halo;

  // Outline and lift on the object in reach.
  vec2 inBox = step(uHighlightBox.xy, vUv) * step(vUv, uHighlightBox.zw);
  if (uHighlightAmount > 0.001 && inBox.x * inBox.y > 0.5) {
    float self = highlightAt(vUv);
    float near = 0.0;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7853982;
      vec2 o = vec2(cos(a), sin(a)) * uOutline / uRect.zw;
      near = max(near, highlightAt(vUv + o));
    }
    float line = (1.0 - self) * smoothstep(0.1, 0.9, near);
    vec3 warm = vec3(1.0, 0.80, 0.50);
    c = mix(c, warm * 0.60, line * uHighlightAmount * 0.85);
    c += self * uHighlightAmount * (c * 0.30 + warm * 0.010);
  }

  vec3 o = tonemap(c);
  o += (hash(gl_FragCoord.xy + fract(uTime * 7.0) * 113.0) - 0.5) * 0.018;
  gl_FragColor = vec4(o, 1.0) * (1.0 - outside);
}`;

export const ACTOR_FRAGMENT = `
${COMMON}
uniform sampler2D uActor; // albedo on the left, normals on the right
uniform sampler2D uGeometry;
uniform vec4 uFrame;     // atlas rectangle in uv
uniform float uFade;
uniform vec4 uQuad;      // left, top, width, height in metres, relative to the feet
uniform vec2 uGround;    // actor position
uniform vec4 uRect;
uniform vec2 uGeoSize;

float visibleAt(vec2 texel, float n) {
  vec4 g = texture2D(uGeometry, (texel + 0.5) / uGeoSize);
  return step(decodeNear(g), n);
}

void main() {
  vec2 at = uFrame.xy + vUv * uFrame.zw;
  vec4 tex = texture2D(uActor, at);
  if (tex.a < 0.01) discard;
  vec3 albedo = tex.rgb / tex.a;
  albedo *= albedo;
  vec3 m = normalize(texture2D(uActor, at + vec2(0.5, 0.0)).xyz * 2.0 - 1.0);
  vec3 N = vec3(m.x, m.z, m.y); // three.js (x, up, z) -> world (x, y, h)

  // The actor is an upright plane; below the feet it follows the floor.
  vec2 rel = uQuad.xy + vUv * uQuad.zw;
  float base = (uGround.x + uGround.y) * R;
  float h = max(-rel.y, 0.0) / COS_E;
  float n = base * COS_E + h * SIN_E + max(rel.y, 0.0) * COS_E / SIN_E + 0.09;
  vec3 p = vec3(uGround.x + rel.x * R, uGround.y - rel.x * R, h);

  // Bilinear depth test keeps edges smooth against the baked room.
  vec2 s = vec2((uGround.x - uGround.y) * R, base * SIN_E) + rel;
  vec2 t = (s - uRect.xy) / uRect.zw * uGeoSize - 0.5;
  vec2 i0 = floor(t);
  vec2 w = t - i0;
  float vis = mix(mix(visibleAt(i0, n), visibleAt(i0 + vec2(1.0, 0.0), n), w.x),
                  mix(visibleAt(i0 + vec2(0.0, 1.0), n), visibleAt(i0 + vec2(1.0, 1.0), n), w.x), w.y);
  float alpha = tex.a * vis;
  if (alpha < 0.004) discard;

  vec3 bounce = vec3(0.0);
  vec3 light = vec3(0.0);
  for (int i = 0; i < LIGHTS; i++) {
    vec4 l = uLightPos[i];
    if (l.w <= 0.001) continue;
    vec3 d = l.xyz - p;
    float r2 = dot(d, d) + 0.05;
    float wrap = max(0.0, (dot(N, d) / sqrt(r2) + 0.18) / 1.18);
    light += uLightColor[i].rgb * l.w * wrap / r2 / 3.14159;
    bounce += uLightColor[i].rgb * l.w;
  }
  light += uBeam * inBeam(p) * max(0.0, dot(N, uBeamDir));
  light += (uFill + bounce * 0.0085) * (0.62 + 0.48 * N.z);
  // Rim from the camera side of the horizon separates the figure from the room.
  float rim = pow(1.0 - max(0.0, dot(N, vec3(COS_E * R, COS_E * R, SIN_E))), 3.0);
  light *= 1.0 + rim * 0.5;
  vec3 o = tonemap(albedo * light * 1.12);
  o += (hash(gl_FragCoord.xy + fract(uTime * 7.0) * 113.0) - 0.5) * 0.018;
  gl_FragColor = vec4(o, 1.0) * alpha * uFade;
}`;
