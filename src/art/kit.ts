import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { LightId } from '../data/types';

/** Rewrites UVs as a box projection in metres, so textures keep real-world scale. */
export function metricUv(geo: THREE.BufferGeometry, offset = 0): THREE.BufferGeometry {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    if (ay >= ax && ay >= az) { uv[i * 2] = x; uv[i * 2 + 1] = z; }
    else if (ax >= az) { uv[i * 2] = z; uv[i * 2 + 1] = y; }
    else { uv[i * 2] = x; uv[i * 2 + 1] = y; }
    uv[i * 2] += offset;
    uv[i * 2 + 1] += offset * 0.7;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

export interface MatOptions { /** Relief taken from the texture; 0 disables it. */ bump?: number; rough?: number; metal?: number; map?: THREE.Texture; side?: THREE.Side }

export function mat(color: string | number, o: MatOptions = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0, map: o.map ?? null,
    bumpMap: o.map ?? null, bumpScale: o.bump ?? 1.2, side: o.side ?? THREE.FrontSide,
  });
}

/** A material that glows only while its light group is on. */
export function emitter(light: LightId, color: string, strength: number, base = '#d8d0c0'): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: base, emissive: color, emissiveIntensity: 0, roughness: 0.7 });
  m.userData = { light, strength };
  return m;
}

export class Builder {
  readonly group = new THREE.Group();

  add(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  /** Box standing on height y, centred on x and z. */
  box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0, r = 0.008): THREE.Mesh {
    const radius = Math.min(r, w / 2.05, h / 2.05, d / 2.05);
    const geo = radius > 0.001 ? new RoundedBoxGeometry(w, h, d, radius > 0.03 ? 4 : 2, radius) : new THREE.BoxGeometry(w, h, d);
    return this.add(metricUv(geo, w * 3.1 + x), m, x, y + h / 2, z);
  }

  /** Vertical cylinder standing on height y. */
  cyl(r0: number, r1: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 24): THREE.Mesh {
    return this.add(new THREE.CylinderGeometry(r1, r0, h, seg), m, x, y + h / 2, z);
  }

  sphere(r: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
    return this.add(new THREE.SphereGeometry(r, 24, 16), m, x, y, z);
  }

  /** Round bar between two points. */
  bar(a: [number, number, number], b: [number, number, number], r: number, m: THREE.Material): THREE.Mesh {
    const p = new THREE.Vector3(...a);
    const q = new THREE.Vector3(...b);
    const mesh = this.add(new THREE.CylinderGeometry(r, r, p.distanceTo(q), 12), m);
    mesh.position.copy(p).lerp(q, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.sub(p).normalize());
    return mesh;
  }

  /** Flexible tube through points: cables, pipes. */
  tube(points: [number, number, number][], r: number, m: THREE.Material): THREE.Mesh {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return this.add(new THREE.TubeGeometry(curve, points.length * 8, r, 8), m);
  }

  /** Flat artwork facing +z, bottom edge at height y. */
  plane(w: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
    return this.add(new THREE.PlaneGeometry(w, h), m, x, y + h / 2, z);
  }

  /** Flat artwork lying on a surface at height y. */
  decal(w: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0, turn = 0): THREE.Mesh {
    const geo = new THREE.PlaneGeometry(w, d);
    geo.rotateX(-Math.PI / 2);
    const mesh = this.add(geo, m, x, y, z);
    mesh.rotation.y = turn;
    return mesh;
  }
}

/** Displaces a subdivided surface to look like soft, rumpled cloth. */
export function rumple(geo: THREE.BufferGeometry, amount: number, scale: number, seed: number): THREE.BufferGeometry {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * scale + seed, y = p.getY(i) * scale, z = p.getZ(i) * scale - seed;
    const f = Math.sin(x * 1.7 + Math.sin(z * 2.3) * 1.4) * 0.5 + Math.sin(z * 3.1 + x * 1.3 + y) * 0.32 + Math.sin(x * 5.3 - z * 4.1) * 0.18;
    p.setXYZ(i, p.getX(i) + n.getX(i) * f * amount, p.getY(i) + n.getY(i) * f * amount, p.getZ(i) + n.getZ(i) * f * amount);
  }
  geo.computeVertexNormals();
  return geo;
}
