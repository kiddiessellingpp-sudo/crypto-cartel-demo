import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { COS, SIN, project } from '../core/iso';
import { halton } from '../core/random';
import type { LightDef, LightId, MapDef } from '../data/types';
import { SCREEN } from './screen';
import { buildRoom, SURFACE } from './room';

/**
 * Pre-renders 3D models into textures while the game loads. Nothing here runs
 * during play: Phaser composites the results.
 *
 * Each light is baked to its own texture, so lamps can be switched, dimmed and
 * tinted live while keeping soft shadows.
 */

/** Baked colour is stored as sqrt(linear / HDR_RANGE). */
export const HDR_RANGE = 4;
/** Nearness is stored as 16 bits over this range, in metres. */
export const DEPTH_RANGE = { min: -2, max: 18 };
const SAMPLES = { fill: 88, beam: 40, point: 34 };
/** Slower GPUs get fewer light samples: softer detail, but a bounded load time. */
const SLOW_SAMPLE_MS = 20;
/** GPUs faster than this per sample get double-width textures. */
const FAST_SAMPLE_MS = 7;

export interface Rect { x: number; y: number; w: number; h: number }
/** Pixel extents of one surface id in the geometry buffer. */
export interface Bounds { x0: number; y0: number; x1: number; y1: number }
export interface Quad { origin: [number, number]; u: [number, number]; v: [number, number] }
export interface RoomBake {
  /** Covered area of the projection plane, in metres. */
  rect: Rect;
  passes: Record<'fill' | 'beam' | LightId, HTMLCanvasElement>;
  geometry: HTMLCanvasElement;
  bounds: Record<number, Bounds>;
  /** Projected position of the monitor's live screen. */
  screen: Quad;
}
type Progress = (fraction: number) => void;

export function roomRect(map: MapDef): Rect {
  const m = 0.12;
  const x0 = project(-m, map.depth + m).x - m;
  const x1 = project(map.width + m, -m).x + m;
  const y0 = project(-m, -m, map.wallHeight).y - m;
  const y1 = project(map.width + m, map.depth + m, -0.24).y + m;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

const nextTask = () => new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });

const QUAD_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export class Baker {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private readonly quadScene = new THREE.Scene();
  private readonly quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly accumulate = new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, weight: { value: 1 } },
    vertexShader: QUAD_VERT,
    fragmentShader: 'varying vec2 vUv; uniform sampler2D map; uniform float weight; void main(){ gl_FragColor = vec4(min(texture2D(map, vUv).rgb, vec3(24.0)) * weight, 1.0); }',
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    depthTest: false, depthWrite: false,
  });
  /** Writes display-ready bytes, top row first. */
  private readonly encode = new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, range: { value: 1 }, mode: { value: 0 } },
    vertexShader: QUAD_VERT,
    fragmentShader: `varying vec2 vUv; uniform sampler2D map; uniform float range; uniform int mode;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        vec4 c = texture2D(map, vec2(vUv.x, 1.0 - vUv.y));
        if (mode == 0) gl_FragColor = vec4(sqrt(clamp(c.rgb / range, 0.0, 1.0)) + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 1.0);
        else if (mode == 1) gl_FragColor = vec4(sqrt(clamp(c.rgb / max(c.a, 0.001), 0.0, 1.0)), c.a);
        else gl_FragColor = vec4(c.rgb / max(c.a, 0.001), 1.0);
      }`,
    blending: THREE.NoBlending, depthTest: false, depthWrite: false,
  });

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.quadScene.add(this.quad);
  }

  dispose(): void {
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }

  private drawQuad(m: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget): void {
    this.quad.material = m;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCamera);
  }

  private read(target: THREE.WebGLRenderTarget): HTMLCanvasElement {
    const { width: w, height: h } = target;
    const data = new Uint8ClampedArray(w * h * 4);
    this.renderer.readRenderTargetPixels(target, 0, 0, w, h, data as unknown as Uint8Array);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    c.getContext('2d', { willReadFrequently: true })!.putImageData(new ImageData(data, w, h), 0, 0);
    return c;
  }

  /** Waits for the GPU, so work never piles up and progress stays honest. */
  private sync(target: THREE.WebGLRenderTarget): void {
    this.renderer.readRenderTargetPixels(target, 0, 0, 1, 1, new Uint16Array(4) as unknown as Uint8Array);
  }

  private camera(rect: Rect): THREE.OrthographicCamera {
    const cam = new THREE.OrthographicCamera(rect.x, rect.x + rect.w, -rect.y, -(rect.y + rect.h), 1, 120);
    const f = 50;
    cam.position.set(COS * Math.SQRT1_2 * f, SIN * f, COS * Math.SQRT1_2 * f);
    cam.lookAt(0, 0, 0);
    cam.updateMatrixWorld(true);
    return cam;
  }

  async bakeRoom(map: MapDef, onProgress: Progress): Promise<RoomBake> {
    const { renderer } = this;
    const rect = roomRect(map);
    // Power-of-two sizes let Phaser build mipmaps, which stops the room from
    // shimmering while the camera moves. Texels need not be square.
    let w = 2048;
    const h = 2048;
    const cam = this.camera(rect);

    const { root, beamBlockers } = buildRoom(map);
    const scene = new THREE.Scene();
    const { meshes, casters, screen } = flatten(root);
    scene.add(...meshes, casters);
    const blockers = flatten(beamBlockers).casters;
    scene.add(blockers);
    blockers.visible = false;

    const beauty = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType });
    const sum = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false });
    const bytes = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false });

    let samples = SAMPLES;
    let total = Infinity; // unknown until the GPU has been timed
    let done = 0;
    const setEmission = (light: LightId | null) => {
      for (const m of meshes) {
        const mm = m.material as THREE.MeshStandardMaterial;
        if (mm.userData.light) mm.emissiveIntensity = mm.userData.light === light ? mm.userData.strength : 0;
      }
    };

    /** Averages many renders with a moving light and sub-pixel camera shifts. */
    const integrate = async (light: THREE.Light, count: number, place: (i: number) => void): Promise<HTMLCanvasElement> => {
      scene.add(light);
      if ('target' in light) scene.add((light as THREE.DirectionalLight).target);
      renderer.setRenderTarget(sum);
      renderer.setClearColor(0x000000, 1);
      renderer.clear();
      this.accumulate.uniforms.map.value = beauty.texture;
      this.accumulate.uniforms.weight.value = 1 / count;
      for (let i = 0; i < count; i++) {
        place(i);
        const jx = ((halton(i + 1, 5) - 0.5) * rect.w) / w;
        const jy = ((halton(i + 1, 7) - 0.5) * rect.h) / h;
        cam.left = rect.x + jx; cam.right = rect.x + rect.w + jx;
        cam.top = -rect.y + jy; cam.bottom = -(rect.y + rect.h) + jy;
        cam.updateProjectionMatrix();
        renderer.setRenderTarget(beauty);
        renderer.clear();
        renderer.render(scene, cam);
        this.drawQuad(this.accumulate, sum);
        done++;
        if (i % 4 === 3) { this.sync(beauty); onProgress(done / total); await nextTask(); }
      }
      scene.remove(light);
      if ('target' in light) scene.remove((light as THREE.DirectionalLight).target);
      light.dispose();
      this.encode.uniforms.map.value = sum.texture;
      this.encode.uniforms.range.value = HDR_RANGE;
      this.encode.uniforms.mode.value = 0;
      this.drawQuad(this.encode, bytes);
      return this.read(bytes);
    };

    const centre = new THREE.Vector3(map.width / 2, 0.8, map.depth / 2);
    const directional = (intensity: number, size: number) => {
      const l = new THREE.DirectionalLight('#ffffff', intensity);
      const r = Math.hypot(map.width, map.depth) / 2 + 1.2;
      Object.assign(l.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 50 });
      l.shadow.mapSize.setScalar(size);
      l.shadow.bias = -0.0006;
      l.shadow.normalBias = 0.02;
      l.castShadow = true;
      l.target.position.copy(centre);
      return l;
    };

    const passes = {} as RoomBake['passes'];
    setEmission(null);

    const sky = directional(2 * Math.PI, 1024);
    const placeSky = (i: number) => {
      const up = 0.08 + 0.92 * halton(i + 1, 2);
      const a = halton(i + 1, 3) * Math.PI * 2;
      const s = Math.sqrt(1 - up * up);
      sky.position.set(centre.x + Math.cos(a) * s * 24, centre.y + up * 24, centre.z + Math.sin(a) * s * 24);
    };
    // First renders compile shaders; time the ones after that.
    const warm = directional(1, 1024);
    await integrate(warm, 2, () => warm.position.set(centre.x, 24, centre.z));
    this.sync(beauty);
    const t0 = performance.now();
    await integrate(directional(1, 1024), 4, () => {});
    const perSample = (performance.now() - t0) / 4;
    if (perSample < FAST_SAMPLE_MS && renderer.capabilities.maxTextureSize >= 8192) {
      w = 4096;
      for (const t of [beauty, sum, bytes]) t.setSize(w, h);
    } else if (perSample > SLOW_SAMPLE_MS) {
      const k = Math.max(0.3, SLOW_SAMPLE_MS / perSample);
      samples = { fill: Math.ceil(SAMPLES.fill * k), beam: Math.ceil(SAMPLES.beam * k), point: Math.ceil(SAMPLES.point * k) };
    }
    done = 0;
    total = samples.fill + samples.beam + samples.point * map.lights.length;
    passes.fill = await integrate(sky, samples.fill, placeSky);

    blockers.visible = true;
    const beam = directional(Math.PI, 2048);
    const [bx, by, bh] = map.beamDir;
    passes.beam = await integrate(beam, samples.beam, (i) => {
      const j = (b: number, k: number) => (halton(i + 1, b) - 0.5) * k;
      beam.position.set(centre.x + (bx + j(2, 0.075)) * 24, centre.y + (bh + j(3, 0.075)) * 24, centre.z + by * 24);
    });
    blockers.visible = false;

    for (const def of map.lights) {
      setEmission(def.id);
      const point = new THREE.PointLight(new THREE.Color(...def.color), def.intensity, 0, 2);
      point.castShadow = true;
      point.shadow.mapSize.setScalar(512);
      point.shadow.camera.near = 0.025;
      point.shadow.camera.far = 14;
      point.shadow.bias = -0.002;
      point.shadow.normalBias = 0.015;
      passes[def.id] = await integrate(point, samples.point, (i) => placeSample(point, def, i));
    }
    setEmission(null);

    // Geometry buffer: nearness in RG, surface id in B.
    const ids = new Map<number, THREE.ShaderMaterial>();
    casters.visible = false;
    for (const m of meshes) {
      if (m.userData.overlay) { m.visible = false; continue; }
      const id = m.userData.id as number;
      if (!ids.has(id)) ids.set(id, geometryMaterial(id));
      m.material = ids.get(id)!;
    }
    cam.left = rect.x; cam.right = rect.x + rect.w; cam.top = -rect.y; cam.bottom = -(rect.y + rect.h);
    cam.updateProjectionMatrix();
    const gbuf = new THREE.WebGLRenderTarget(w, h, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    renderer.setRenderTarget(gbuf);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.render(scene, cam);
    this.encode.uniforms.map.value = gbuf.texture;
    this.encode.uniforms.mode.value = 2;
    this.drawQuad(this.encode, bytes);
    const geometry = this.read(bytes);

    for (const t of [beauty, sum, bytes, gbuf]) t.dispose();
    for (const m of meshes) m.geometry.dispose();
    return { rect, passes, geometry, bounds: surfaceBounds(geometry), screen };
  }

}

function surfaceBounds(geometry: HTMLCanvasElement): Record<number, Bounds> {
  const { width: w, height: h } = geometry;
  const px = geometry.getContext('2d')!.getImageData(0, 0, w, h).data;
  const out: Record<number, Bounds> = {};
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const id = px[(y * w + x) * 4 + 2];
    if (id < SURFACE.firstInteraction) continue;
    const b = (out[id] ??= { x0: x, y0: y, x1: x, y1: y });
    if (x < b.x0) b.x0 = x;
    if (x > b.x1) b.x1 = x;
    if (y > b.y1) b.y1 = y;
  }
  return out;
}

function placeSample(light: THREE.PointLight, def: LightDef, i: number): void {
  const j = (b: number, k: number) => (halton(i + 1, b) * 2 - 1) * k;
  light.position.set(def.x + j(2, def.size[0]), def.h + j(5, def.size[2]), def.y + j(3, def.size[1]));
}

function geometryMaterial(id: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: 'varying float vNear; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); vNear = 50.0 + p.z; gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying float vNear; void main(){
      float v = clamp((vNear - (${DEPTH_RANGE.min.toFixed(1)})) / ${(DEPTH_RANGE.max - DEPTH_RANGE.min).toFixed(1)}, 0.0, 1.0) * 65535.0;
      float hi = floor(v / 256.0);
      gl_FragColor = vec4(hi / 255.0, floor(v - hi * 256.0) / 255.0, ${id.toFixed(1)} / 255.0, 1.0); }`,
  });
}

/** Merges meshes that share a material and id, plus one combined shadow caster. */
function flatten(root: THREE.Object3D): { meshes: THREE.Mesh[]; casters: THREE.Mesh; screen: Quad } {
  root.updateMatrixWorld(true);
  const groups = new Map<string, { mesh: THREE.Mesh; geos: THREE.BufferGeometry[] }>();
  const shadow: THREE.BufferGeometry[] = [];
  let screen: Quad = { origin: [0, 0], u: [1, 0], v: [0, 1] };
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (o.userData.surface === 'screen') {
      const at = (x: number, y: number): [number, number] => {
        const p = o.localToWorld(new THREE.Vector3((x - 0.5) * SCREEN.w, (0.5 - y) * SCREEN.h, 0));
        const s = project(p.x, p.z, p.y);
        return [s.x, s.y];
      };
      const a = at(0, 0), b = at(1, 0), c = at(0, 1);
      screen = { origin: a, u: [b[0] - a[0], b[1] - a[1]], v: [c[0] - a[0], c[1] - a[1]] };
    }
    const src = o.geometry as THREE.BufferGeometry;
    const geo = src.index ? src.toNonIndexed() : src.clone();
    for (const name of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(name)) geo.deleteAttribute(name);
    geo.clearGroups();
    geo.applyMatrix4(o.matrixWorld);
    if (o.castShadow) {
      const s = geo.clone();
      s.deleteAttribute('uv');
      shadow.push(s);
    }
    const key = `${(o.material as THREE.Material).uuid}:${o.userData.id}:${Boolean(o.userData.overlay)}`;
    const g = groups.get(key);
    if (g) g.geos.push(geo);
    else groups.set(key, { mesh: o, geos: [geo] });
  });
  const meshes = [...groups.values()].map(({ mesh, geos }) => {
    const m = new THREE.Mesh(mergeGeometries(geos), mesh.material);
    m.receiveShadow = true;
    m.userData = { id: mesh.userData.id, overlay: mesh.userData.overlay };
    return m;
  });
  const casters = new THREE.Mesh(
    mergeGeometries(shadow),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.DoubleSide }),
  );
  casters.castShadow = true;
  return { meshes, casters, screen };
}

/** Projected quad of a window opening in the y = 0 wall, for the live city view. */
export function windowQuad(map: MapDef): Quad {
  const { x0, x1, h0, h1 } = map.window;
  const a = project(x0, -0.08, h1), b = project(x1, -0.08, h1), c = project(x0, -0.08, h0);
  return { origin: [a.x, a.y], u: [b.x - a.x, b.y - a.y], v: [c.x - a.x, c.y - a.y] };
}

