import * as THREE from 'three';

/**
 * Catálogo visual y sistema de kits reflectivos / balizas para vehículos y
 * patrullas de la Policía Nacional y unidades SWAT.
 */

export const ESPEC_POLICIA = {
  patrulla: {
    tipo: 1, // pickup
    flota: 'pickup',
    color: 0xf7f9fb,
    esSwat: false,
    baliza: { x: 0, y: 1.79, z: -0.18, ancho: 1.16, alto: 0.11, prof: 0.24 },
    calcaLat: { x: 1.07, y: 0.86, z: -0.08, largo: 2.55, alto: 0.36 },
    calcaCapo: { y: 1.12, z: -1.85, ancho: 1.18, largo: 0.56, rotX: -0.16 },
  },
  moto_policia: {
    tipo: 3, // moto
    flota: 'moto',
    color: 0xf7f9fb,
    esSwat: false,
    baliza: { x: 0, y: 1.38, z: 0.72, ancho: 0.32, alto: 0.11, prof: 0.14, mastil: true },
    calcaLat: { x: 0.33, y: 0.76, z: -0.1, largo: 0.86, alto: 0.18 },
    calcaCapo: null,
  },
  bus_policia: {
    tipo: 5, // bus
    flota: 'bus',
    color: 0xf7f9fb,
    esSwat: false,
    baliza: { x: 0, y: 2.76, z: -3.7, ancho: 1.48, alto: 0.14, prof: 0.28 },
    calcaLat: { x: 1.25, y: 1.18, z: 0.1, largo: 6.8, alto: 0.52 },
    calcaCapo: null,
  },
  swat: {
    tipo: 4, // furgon blindado
    flota: 'furgon',
    color: 0x1c2229,
    esSwat: true,
    baliza: { x: 0, y: 2.37, z: -1.35, ancho: 1.28, alto: 0.13, prof: 0.26 },
    calcaLat: { x: 1.14, y: 1.28, z: 0.32, largo: 3.1, alto: 0.48 },
    calcaCapo: { y: 1.52, z: -2.25, ancho: 1.22, largo: 0.52, rotX: -0.25 },
  },
};

export function esVehiculoPolicia(v) {
  return Boolean(v && v.policia && ESPEC_POLICIA[v.policia]);
}

function crearTexturaPolicia(esSwat = false, esCapo = false) {
  const c = document.createElement('canvas');
  c.width = esCapo ? 512 : 1024;
  c.height = 256;
  const ctx = c.getContext('2d');

  if (esSwat) {
    ctx.fillStyle = '#1a2027';
    ctx.fillRect(0, 0, c.width, c.height);

    // Franja reflectiva verde/blanca inferior
    ctx.fillStyle = '#18a650';
    ctx.fillRect(0, 198, c.width, 28);
    ctx.fillStyle = '#e8eef5';
    ctx.fillRect(0, 226, c.width, 14);

    if (!esCapo) {
      // Chevrones tácticos en los extremos
      ctx.fillStyle = '#2c3642';
      for (let x = 24; x < 140; x += 34) {
        ctx.beginPath();
        ctx.moveTo(x, 36);
        ctx.lineTo(x + 20, 36);
        ctx.lineTo(x + 42, 180);
        ctx.lineTo(x + 22, 180);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#f2f6fa';
      ctx.font = '900 104px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SWAT', c.width * 0.44, 108);

      ctx.fillStyle = '#23c965';
      ctx.font = '800 54px system-ui, -apple-system, sans-serif';
      ctx.fillText('POLICÍA', c.width * 0.78, 112);
    } else {
      ctx.fillStyle = '#f2f6fa';
      ctx.font = '900 96px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('SWAT', c.width * 0.5, 115);
    }
  } else {
    // Blanco institucional con rayas verdes y texto POLICÍA en verde
    ctx.fillStyle = '#f7f9fb';
    ctx.fillRect(0, 0, c.width, c.height);

    // Raya verde superior e inferior
    ctx.fillStyle = '#0c7a38';
    ctx.fillRect(0, 18, c.width, 26);
    ctx.fillRect(0, 196, c.width, 40);

    // Franja reflectiva verde lima
    ctx.fillStyle = '#5be33c';
    ctx.fillRect(0, 180, c.width, 14);

    if (!esCapo) {
      // Chevrones reflectivos laterales
      ctx.fillStyle = '#0c7a38';
      for (let x = 22; x < 130; x += 34) {
        ctx.beginPath();
        ctx.moveTo(x, 56);
        ctx.lineTo(x + 18, 56);
        ctx.lineTo(x + 38, 172);
        ctx.lineTo(x + 20, 172);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#5be33c';
      for (let x = c.width - 135; x < c.width - 25; x += 34) {
        ctx.beginPath();
        ctx.moveTo(x + 20, 56);
        ctx.lineTo(x + 38, 56);
        ctx.lineTo(x + 18, 172);
        ctx.lineTo(x, 172);
        ctx.closePath();
        ctx.fill();
      }
    }

    ctx.fillStyle = '#0c7a38';
    ctx.font = `900 ${esCapo ? 88 : 112}px system-ui, -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('POLICÍA', c.width * 0.5, 116);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Crea un grupo 3D ligero con las calcas verdes "POLICÍA" / "SWAT" y la barra
 * de luces reflectivas (azul / rojo) para un vehículo policial.
 */
function construirKitPolicia(clave, mats) {
  const esp = ESPEC_POLICIA[clave] || ESPEC_POLICIA.patrulla;
  const g = new THREE.Group();
  const matCalca = esp.esSwat ? mats.calcaSwat : mats.calcaPolicia;
  const matCapo = esp.esSwat ? mats.capoSwat : mats.capoPolicia;

  // Calcas laterales (izquierda -X y derecha +X)
  const { x, y, z, largo, alto } = esp.calcaLat;
  const geoLat = new THREE.PlaneGeometry(largo, alto);
  const izq = new THREE.Mesh(geoLat, matCalca);
  izq.position.set(-x, y, z);
  izq.rotation.y = -Math.PI * 0.5;
  const der = new THREE.Mesh(geoLat, matCalca);
  der.position.set(x, y, z);
  der.rotation.y = Math.PI * 0.5;
  g.add(izq, der);

  // Calca de capó si aplica
  if (esp.calcaCapo) {
    const c = esp.calcaCapo;
    const capo = new THREE.Mesh(new THREE.PlaneGeometry(c.ancho, c.largo), matCapo);
    capo.position.set(0, c.y, c.z);
    capo.rotation.x = -Math.PI * 0.5 + (c.rotX || 0);
    g.add(capo);
  }

  // Barra de luces / baliza reflectiva azul y roja
  const b = esp.baliza;
  if (b.mastil) {
    const mastil = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.34, 6), mats.soporte);
    mastil.position.set(b.x, b.y - 0.17, b.z);
    g.add(mastil);
  }
  const base = new THREE.Mesh(new THREE.BoxGeometry(b.ancho, 0.035, b.prof), mats.soporte);
  base.position.set(b.x, b.y, b.z);
  const centro = new THREE.Mesh(new THREE.BoxGeometry(b.ancho * 0.24, b.alto, b.prof * 0.92), mats.blanco);
  centro.position.set(b.x, b.y + b.alto * 0.5, b.z);

  const fAz = new THREE.Mesh(new THREE.BoxGeometry(b.ancho * 0.36, b.alto, b.prof * 0.92), mats.azul);
  fAz.position.set(b.x - b.ancho * 0.31, b.y + b.alto * 0.5, b.z);
  const fRo = new THREE.Mesh(new THREE.BoxGeometry(b.ancho * 0.36, b.alto, b.prof * 0.92), mats.rojo);
  fRo.position.set(b.x + b.ancho * 0.31, b.y + b.alto * 0.5, b.z);

  g.add(base, centro, fAz, fRo);
  g.userData.esSwat = esp.esSwat;
  return g;
}

/**
 * Pool de kits policiales compartidos para patrullas en movimiento y estacionadas.
 */
export class SistemaKitsPolicia {
  constructor(padre) {
    this.grupo = new THREE.Group();
    this.grupo.name = 'kits_policia';
    padre.add(this.grupo);

    const texPol = crearTexturaPolicia(false, false);
    const texCapoPol = crearTexturaPolicia(false, true);
    const texSwat = crearTexturaPolicia(true, false);
    const texCapoSwat = crearTexturaPolicia(true, true);

    this.mats = {
      calcaPolicia: new THREE.MeshStandardMaterial({
        map: texPol,
        roughness: 0.35,
        metalness: 0.15,
        emissive: 0x104020,
        emissiveMap: texPol,
        emissiveIntensity: 0.22,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
      capoPolicia: new THREE.MeshStandardMaterial({
        map: texCapoPol,
        roughness: 0.35,
        metalness: 0.15,
        emissive: 0x104020,
        emissiveMap: texCapoPol,
        emissiveIntensity: 0.18,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
      calcaSwat: new THREE.MeshStandardMaterial({
        map: texSwat,
        roughness: 0.45,
        metalness: 0.2,
        emissive: 0x183828,
        emissiveMap: texSwat,
        emissiveIntensity: 0.22,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
      capoSwat: new THREE.MeshStandardMaterial({
        map: texCapoSwat,
        roughness: 0.45,
        metalness: 0.2,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
      soporte: new THREE.MeshStandardMaterial({ color: 0x1d2228, roughness: 0.5, metalness: 0.6 }),
      blanco: new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0xdff0ff,
        emissiveIntensity: 0.35,
        roughness: 0.2,
      }),
      azul: new THREE.MeshStandardMaterial({
        color: 0x1c68ff,
        emissive: 0x1868ff,
        emissiveIntensity: 1.8,
        roughness: 0.15,
      }),
      rojo: new THREE.MeshStandardMaterial({
        color: 0xff2424,
        emissive: 0xff2222,
        emissiveIntensity: 0.3,
        roughness: 0.15,
      }),
    };

    this._pools = new Map();
    this._usados = new Map();
  }

  iniciar() {
    for (const k of this._usados.keys()) this._usados.set(k, 0);
  }

  colocar(clave, x, y, z, yaw, pitch = 0) {
    if (!ESPEC_POLICIA[clave]) return;
    let lista = this._pools.get(clave);
    if (!lista) {
      lista = [];
      this._pools.set(clave, lista);
    }
    const idx = this._usados.get(clave) || 0;
    let mesh = lista[idx];
    if (!mesh) {
      mesh = construirKitPolicia(clave, this.mats);
      lista.push(mesh);
      this.grupo.add(mesh);
    }
    mesh.visible = true;
    mesh.position.set(x, y, z);
    mesh.rotation.set(pitch, yaw, 0, 'YXZ');
    this._usados.set(clave, idx + 1);
  }

  finalizar(tiempo = 0) {
    // Alternancia realista de baliza azul/roja
    const fase = Math.floor(tiempo * 7.5) % 4;
    const azulAlto = fase === 0 || fase === 2 ? 2.4 : 0.22;
    const rojoAlto = fase === 1 || fase === 3 ? 2.4 : 0.22;
    this.mats.azul.emissiveIntensity = azulAlto;
    this.mats.rojo.emissiveIntensity = rojoAlto;

    for (const [clave, lista] of this._pools.entries()) {
      const n = this._usados.get(clave) || 0;
      for (let i = n; i < lista.length; i++) lista[i].visible = false;
    }
  }

  dispose() {
    for (const m of Object.values(this.mats)) {
      if (m.map) m.map.dispose();
      m.dispose();
    }
  }
}

/**
 * Crea un quepis (gorra policial colombiana) 3D para agentes de policía a pie.
 */
export function crearGorraPolicia3D() {
  const g = new THREE.Group();
  const matVerde = new THREE.MeshStandardMaterial({ color: 0x136336, roughness: 0.55, metalness: 0.05 });
  const matVisera = new THREE.MeshStandardMaterial({ color: 0x12161a, roughness: 0.35, metalness: 0.15 });
  const matOro = new THREE.MeshStandardMaterial({ color: 0xe6be32, roughness: 0.25, metalness: 0.7 });

  const copa = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.105, 0.08, 10), matVerde);
  copa.position.y = 0.03;
  const visera = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.018, 0.09), matVisera);
  visera.position.set(0, -0.005, -0.10);
  visera.rotation.x = 0.14;
  const escudo = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.034, 0.012), matOro);
  escudo.position.set(0, 0.035, -0.108);

  g.add(copa, visera, escudo);
  g.position.set(0, 1.66, 0);
  return g;
}

/**
 * Crea chaleco/cinturón reflectivo verde neón para agentes de policía.
 */
export function crearChalecoPolicia3D() {
  const g = new THREE.Group();
  const matRef = new THREE.MeshStandardMaterial({
    color: 0x5ae63a,
    emissive: 0x267518,
    emissiveIntensity: 0.35,
    roughness: 0.35,
    metalness: 0.15,
  });
  const bandaF = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.025), matRef);
  bandaF.position.set(0, 1.18, -0.125);
  const bandaB = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.055, 0.025), matRef);
  bandaB.position.set(0, 1.18, 0.125);
  const cinturon = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.04, 0.23), new THREE.MeshStandardMaterial({ color: 0x16191d, roughness: 0.5 }));
  cinturon.position.set(0, 0.99, 0);
  g.add(bandaF, bandaB, cinturon);
  return g;
}
