import * as THREE from 'three';

/** Topes de la naturaleza ribereña por nivel de calidad. */
export const PRESUPUESTO_NATURALEZA = {
  bajo: { moriches: 18, radio: 60, garzas: 3, patos: 4, chiguiros: 2, peces: 8 },
  medio: { moriches: 28, radio: 85, garzas: 5, patos: 7, chiguiros: 4, peces: 14 },
  altoMovil: { moriches: 28, radio: 85, garzas: 5, patos: 7, chiguiros: 4, peces: 14 },
  alto: { moriches: 40, radio: 110, garzas: 8, patos: 11, chiguiros: 6, peces: 24 },
};

export function presupuestoNaturaleza(calidad) {
  if (calidad?.altoMovil) return PRESUPUESTO_NATURALEZA.altoMovil;
  return PRESUPUESTO_NATURALEZA[calidad?.id] || PRESUPUESTO_NATURALEZA.medio;
}

export function azarEn(x, z, k = 0) {
  const h = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453;
  return h - Math.floor(h);
}

/** Moriches de una celda, repartidos por todo el tramo sin pasar el tope de la calidad. */
export function elegirMoriches(lista, calidad) {
  const tope = presupuestoNaturaleza(calidad).moriches;
  if (!lista || lista.length <= tope) return lista || [];
  return lista
    .map((m) => [azarEn(m[0], m[1], 7), m])
    .sort((a, b) => a[0] - b[0])
    .slice(0, tope)
    .map((e) => e[1]);
}

const ALTURA_MORICHE = 10;

/** Palma de moriche: tronco recto y robusto con una corona de hojas en abanico. */
export function crearGeometriasMoriche() {
  const moricheTronco = new THREE.CylinderGeometry(0.2, 0.32, ALTURA_MORICHE, 7, 2, true);
  moricheTronco.translate(0, ALTURA_MORICHE / 2, 0);
  moricheTronco.deleteAttribute('uv');
  moricheTronco.computeBoundingSphere();

  const pos = [];
  const tri = (a, b, c) => pos.push(...a, ...b, ...c);
  const hojas = 13;
  const cy = ALTURA_MORICHE - 0.2;
  for (let i = 0; i < hojas; i++) {
    const ang = i * 2.39996;
    const elev = 1.05 - (i / hojas) * 1.35;
    const dx = Math.cos(ang), dz = Math.sin(ang);
    const dir = new THREE.Vector3(dx * Math.cos(elev), Math.sin(elev), dz * Math.cos(elev));
    const lado = new THREE.Vector3(-dz, 0, dx);
    const base = new THREE.Vector3(0, cy, 0);
    const union = base.clone().addScaledVector(dir, 1.8);
    const ancho = lado.clone().multiplyScalar(0.06);
    const b0 = base.clone().sub(ancho).toArray(), b1 = base.clone().add(ancho).toArray(), u0 = union.toArray(), u1 = union.clone().add(ancho).toArray();
    tri(b0, u0, u1);
    tri(b0, u1, b1);
    // Abanico plegado, continuo en la base y abierto en puntas colgantes.
    const seg = 8;
    const borde = [], punta = [];
    for (let s = 0; s <= seg; s++) {
      const t = (s / seg - 0.5) * 2.5;
      const radial = dir.clone().multiplyScalar(Math.cos(t)).addScaledVector(lado, Math.sin(t));
      const m = union.clone().addScaledVector(radial, 1.25);
      m.y += (s % 2 ? 0.12 : -0.12) - 0.15;
      borde.push(m.toArray());
      if (s < seg) {
        const t2 = t + 2.5 / seg / 2;
        const p = union.clone().addScaledVector(dir, 2.55 * Math.cos(t2)).addScaledVector(lado, 2.55 * Math.sin(t2));
        p.y -= 1.05 + Math.abs(s / seg - 0.5) * 0.75;
        punta.push(p.toArray());
      }
    }
    for (let s = 0; s < seg; s++) {
      tri(u0, borde[s], borde[s + 1]);
      tri(borde[s], punta[s], borde[s + 1]);
    }
  }
  const moricheCopa = new THREE.BufferGeometry();
  moricheCopa.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  moricheCopa.computeVertexNormals();
  moricheCopa.computeBoundingSphere();
  return { moricheTronco, moricheCopa };
}
