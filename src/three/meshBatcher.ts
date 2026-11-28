import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getToonGradient, inkLineMat } from './catModels';

let sharedToonVertexMat: THREE.MeshToonMaterial | null = null;
let sharedBasicVertexFront: THREE.MeshBasicMaterial | null = null;
let sharedBasicVertexDouble: THREE.MeshBasicMaterial | null = null;
let sharedBasicVertexBack: THREE.MeshBasicMaterial | null = null;

function getToonVertexMat(): THREE.MeshToonMaterial {
  if (!sharedToonVertexMat) {
    sharedToonVertexMat = new THREE.MeshToonMaterial({
      vertexColors: true,
      gradientMap: getToonGradient(),
    });
  }
  return sharedToonVertexMat;
}

function getBasicVertexMat(side: THREE.Side): THREE.MeshBasicMaterial {
  if (side === THREE.DoubleSide) {
    if (!sharedBasicVertexDouble) {
      sharedBasicVertexDouble = new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.DoubleSide,
      });
    }
    return sharedBasicVertexDouble;
  }
  if (side === THREE.BackSide) {
    if (!sharedBasicVertexBack) {
      sharedBasicVertexBack = new THREE.MeshBasicMaterial({
        vertexColors: true,
        side: THREE.BackSide,
      });
    }
    return sharedBasicVertexBack;
  }
  if (!sharedBasicVertexFront) {
    sharedBasicVertexFront = new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.FrontSide,
    });
  }
  return sharedBasicVertexFront;
}

function prepareMeshGeo(
  src: THREE.BufferGeometry,
  matrixWorld: THREE.Matrix4,
  color: THREE.Color
): THREE.BufferGeometry | null {
  const geo = src.index ? src.toNonIndexed() : src.clone();
  geo.applyMatrix4(matrixWorld);

  const pos = geo.getAttribute('position');
  if (!pos || pos.count === 0) {
    geo.dispose();
    return null;
  }

  // Strip mismatched optional attributes so mergeGeometries always succeeds cleanly
  for (const attrName of Object.keys(geo.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal') {
      geo.deleteAttribute(attrName);
    }
  }
  if (!geo.getAttribute('normal')) {
    geo.computeVertexNormals();
  }

  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const r = color.r;
  const g = color.g;
  const b = color.b;
  for (let i = 0; i < count; i++) {
    const o = i * 3;
    colors[o] = r;
    colors[o + 1] = g;
    colors[o + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function prepareLineGeo(
  src: THREE.BufferGeometry,
  matrixWorld: THREE.Matrix4
): THREE.BufferGeometry | null {
  const geo = src.index ? src.toNonIndexed() : src.clone();
  geo.applyMatrix4(matrixWorld);
  const pos = geo.getAttribute('position');
  if (!pos || pos.count === 0) {
    geo.dispose();
    return null;
  }
  for (const attrName of Object.keys(geo.attributes)) {
    if (attrName !== 'position') {
      geo.deleteAttribute(attrName);
    }
  }
  return geo;
}

/**
 * Bakes an entire static Object3D hierarchy (hundreds or thousands of meshes & ink edges)
 * into just 2–5 vertex-colored merged draw calls!
 * Any transparent meshes or objects with userData.noBatch are preserved cleanly.
 */
export function bakeStaticGroup(
  sourceRoot: THREE.Object3D,
  options?: { disposeSource?: boolean }
): THREE.Group {
  sourceRoot.updateMatrixWorld(true);

  const toonCast: THREE.BufferGeometry[] = [];
  const toonNoCast: THREE.BufferGeometry[] = [];
  const basicFront: THREE.BufferGeometry[] = [];
  const basicDouble: THREE.BufferGeometry[] = [];
  const basicBack: THREE.BufferGeometry[] = [];
  const lineGeos: THREE.BufferGeometry[] = [];
  const keptObjects: THREE.Object3D[] = [];

  const sourceGeosToDispose = new Set<THREE.BufferGeometry>();

  sourceRoot.traverse((obj) => {
    if (obj.userData?.noBatch) return;

    if (obj instanceof THREE.LineSegments) {
      const lg = prepareLineGeo(obj.geometry, obj.matrixWorld);
      if (lg) lineGeos.push(lg);
      if (!obj.geometry.userData?.shared) sourceGeosToDispose.add(obj.geometry);
      return;
    }

    if (obj instanceof THREE.Mesh) {
      const mat = obj.material;
      if (Array.isArray(mat)) return;

      // Preserve transparent meshes (e.g. glass panels, hitboxes) intact in world space
      if (mat.transparent && mat.opacity < 0.99) {
        const clone = obj.clone();
        clone.position.set(0, 0, 0);
        clone.rotation.set(0, 0, 0);
        clone.scale.set(1, 1, 1);
        clone.applyMatrix4(obj.matrixWorld);
        keptObjects.push(clone);
        return;
      }

      const color = (mat as THREE.MeshToonMaterial).color ?? new THREE.Color(0xffffff);
      const pg = prepareMeshGeo(obj.geometry, obj.matrixWorld, color);
      if (!pg) return;

      if (!obj.geometry.userData?.shared) sourceGeosToDispose.add(obj.geometry);

      if (mat instanceof THREE.MeshBasicMaterial) {
        if (mat.side === THREE.DoubleSide) basicDouble.push(pg);
        else if (mat.side === THREE.BackSide) basicBack.push(pg);
        else basicFront.push(pg);
      } else {
        if (obj.castShadow) toonCast.push(pg);
        else toonNoCast.push(pg);
      }
    }
  });

  const out = new THREE.Group();

  const pushMergedMesh = (
    geos: THREE.BufferGeometry[],
    mat: THREE.Material,
    castShadow: boolean,
    receiveShadow: boolean
  ) => {
    if (geos.length === 0) return;
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    out.add(mesh);
  };

  pushMergedMesh(toonCast, getToonVertexMat(), true, true);
  pushMergedMesh(toonNoCast, getToonVertexMat(), false, true);
  pushMergedMesh(basicFront, getBasicVertexMat(THREE.FrontSide), false, false);
  pushMergedMesh(basicDouble, getBasicVertexMat(THREE.DoubleSide), false, false);
  pushMergedMesh(basicBack, getBasicVertexMat(THREE.BackSide), false, false);

  if (lineGeos.length > 0) {
    const mergedLines = mergeGeometries(lineGeos, false);
    for (const g of lineGeos) g.dispose();
    if (mergedLines) {
      const segs = new THREE.LineSegments(mergedLines, inkLineMat);
      out.add(segs);
    }
  }

  for (const k of keptObjects) {
    out.add(k);
  }

  if (options?.disposeSource !== false) {
    for (const g of sourceGeosToDispose) {
      g.dispose();
    }
  }

  return out;
}

/**
 * Safely disposes all non-shared BufferGeometries inside a Three.js Object3D subtree
 * (prevents GPU VRAM leaks on rebuilds without touching cached shared geometries/materials!).
 */
export function disposeGroupGeometries(root: THREE.Object3D): void {
  const seen = new Set<THREE.BufferGeometry>();
  root.traverse((obj) => {
    if (
      (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments || obj instanceof THREE.Line) &&
      obj.geometry &&
      !obj.geometry.userData?.shared
    ) {
      seen.add(obj.geometry);
    }
  });
  for (const g of seen) {
    g.dispose();
  }
}
