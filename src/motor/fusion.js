import * as THREE from 'three';

/**
 * Fusiona en una sola malla con color por vértice las mallas hijas directas de cada
 * grupo de una jerarquía. Los grupos conservan su animación y el número de llamadas
 * de dibujo baja a una por grupo rígido.
 */
export function fusionarJerarquia(raiz, material) {
  const grupos = [];
  raiz.traverse((o) => {
    if (!o.isMesh && o.children.some((c) => c.isMesh && !c.isSkinnedMesh)) grupos.push(o);
  });
  const geos = [];
  for (const grupo of grupos) {
    const piezas = grupo.children.filter((c) => c.isMesh && !c.isSkinnedMesh && !c.material.transparent && c.children.length === 0);
    if (piezas.length === 0) continue;
    const pos = [], nor = [], col = [];
    let sombras = false, recibe = false;
    for (const o of piezas) {
      o.updateMatrix();
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(o.matrix);
      if (!g.attributes.normal) g.computeVertexNormals();
      const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color;
      const c = o.material.color || new THREE.Color(1, 1, 1);
      for (let i = 0; i < P.count; i++) {
        pos.push(P.getX(i), P.getY(i), P.getZ(i));
        nor.push(N.getX(i), N.getY(i), N.getZ(i));
        if (C && o.material.vertexColors) col.push(c.r * C.getX(i), c.g * C.getY(i), c.b * C.getZ(i));
        else col.push(c.r, c.g, c.b);
      }
      sombras ||= o.castShadow;
      recibe ||= o.receiveShadow;
      g.dispose();
      o.geometry.dispose();
      grupo.remove(o);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeBoundingSphere();
    const malla = new THREE.Mesh(geo, material);
    malla.castShadow = sombras;
    malla.receiveShadow = recibe;
    grupo.add(malla);
    geos.push(geo);
  }
  return geos;
}
