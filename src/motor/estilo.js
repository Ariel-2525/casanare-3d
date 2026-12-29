import * as THREE from 'three';

export const PALETA = {
  // Atmósfera cálida del Llano
  cieloExplorador: 0xd9e8e6,
  cieloAereo: 0xcbe0e6,
  solLuz: 0xfff4df,
  hemisferioCielo: 0xdfefff,
  hemisferioSuelo: 0x5c6d4d,

  // Terreno rural / periurbano (sabana, piedemonte y orillas)
  pastoSabana: 0x769654,
  sabanaDorada: 0xa6a35e,
  piedemonte: 0x547946,
  piedemonteAlto: 0x406037,
  orillaRio: 0xc2af86,

  // Tejido urbano realista (calzada, bordillo, andén, paramento de manzana)
  asfaltoPrincipal: 0x31363d,
  asfaltoLocal: 0x3e444c,
  viaPeatonal: 0xcbbda3,
  acera: 0xe3dcd0,
  sardinel: 0xc5bba8,
  pasoCebra: 0xf4f0e6,
  manzana: 0xd4ccc0,
  parque: 0x5b8e4b,
  plaza: 0xded0b8,
  cancha: 0x427c53,
  verdeNatural: 0x678d4a,
  agua: 0x388ea8,

  // Vegetación
  tronco: 0x614632,
  troncoPalma: 0x7a6248,
  copaArbol: 0x356e39,
  copaArbolClaro: 0x538c46,
  copaPalma: 0x3c7d3b,

  // Mobiliario urbano
  posteMetal: 0x384148,
  luminariaDia: 0xeff4f8,
  luminariaNoche: 0xf2f7ff,
  bancaMadera: 0x855533,
  equipoTecho: 0xc7c4bc,

  // Resaltado de edificio seleccionado
  resaltadoContorno: 0xf5c548,
  resaltadoRelleno: 0xf7d26a,

  // Zócalos, muros medianeros y cubiertas realistas (sin rojo plástico)
  zocalo: 0x9b907e,
  medianera: 0xded6c7,
  tejaTerracota: 0x9f5a3e,
  tejaOcre: 0x966343,
  tejaEnvejecida: 0x814d38,
  cubiertaZinc: 0x9aa0a6,
  techoModerno: 0xcfc8ba,
  cornisaModerna: 0xe4ded2,
};

export const AMBIENTES = {
  dia: {
    id: 'dia',
    nombre: 'Día claro',
    cenit: 0x3d86b8,
    horizonte: 0xc5d4de,
    sueloCielo: 0x8a9a84,
    colorSol: 0xfff6e8,
    intensidadSol: 2.35,
    dirSol: [0.56, 0.76, 0.33],
    hemisferioCielo: 0xd5e2ea,
    hemisferioSuelo: 0x627351,
    intensidadHemi: 0.98,
    nieblaSuelo: 0xd5ddd8,
    nieblaAerea: 0xd0d8dc,
    exposicion: 1.02,
    luzFarola: 0.08,
    luzNeon: 0.32,
    luzVentana: 0.0,
    esNoche: 0.0,
  },
  manana: {
    id: 'manana',
    nombre: 'Mañana',
    cenit: 0x3b84c4,
    horizonte: 0xeee0d2,
    sueloCielo: 0x9aa47b,
    colorSol: 0xffecd6,
    intensidadSol: 2.3,
    dirSol: [0.78, 0.46, -0.42],
    hemisferioCielo: 0xffe8cb,
    hemisferioSuelo: 0x5d6e50,
    intensidadHemi: 0.88,
    nieblaSuelo: 0xf0dfc6,
    nieblaAerea: 0xdee3da,
    exposicion: 1.05,
    luzFarola: 0.28,
    luzNeon: 0.45,
    luzVentana: 0.05,
    esNoche: 0.0,
  },
  atardecer: {
    id: 'atardecer',
    nombre: 'Atardecer',
    cenit: 0x4a5278,
    horizonte: 0xd4c6c4,
    sueloCielo: 0x5c5160,
    colorSol: 0xffdccb,
    intensidadSol: 1.72,
    dirSol: [-0.84, 0.22, 0.48],
    hemisferioCielo: 0xd5c6d2,
    hemisferioSuelo: 0x4a4250,
    intensidadHemi: 0.86,
    nieblaSuelo: 0xcfc0c2,
    nieblaAerea: 0xb7aeb6,
    exposicion: 1.04,
    luzFarola: 2.35,
    luzNeon: 1.9,
    luzVentana: 0.22,
    esNoche: 0.18,
  },
  noche: {
    id: 'noche',
    nombre: 'Noche',
    cenit: 0x070d20,
    horizonte: 0x1b2444,
    sueloCielo: 0x0b101e,
    colorSol: 0x9cbcff,
    intensidadSol: 0.68,
    dirSol: [-0.45, 0.72, -0.52],
    hemisferioCielo: 0x36508a,
    hemisferioSuelo: 0x221b2b,
    intensidadHemi: 0.72,
    nieblaSuelo: 0x161f3a,
    nieblaAerea: 0x131c36,
    exposicion: 0.96,
    luzFarola: 2.15,
    luzNeon: 3.1,
    luzVentana: 0.48,
    esNoche: 1.0,
  },
};

export const FACHADAS_VIVIENDA = [
  0xf7f3ea, // blanco marfil
  0xe4d2b4, // arena
  0xd7b08a, // arcilla
  0xc9b39a, // caliza
  0xc5d2c0, // salvia
  0xc5d0d8, // gris azulado
  0xe8d3a4, // crema
  0xf3f1ec, // estuco
  0xd4a48c, // terracota
];

export const FACHADAS_COMERCIO = [
  0xf1eadb,
  0xe7dac6,
  0xe4e3dd,
  0xdce3df,
  0xeadbc9,
  0xf4f2ec,
];

export const FACHADAS_EQUIPAMIENTO = [0xf0ece3, 0xe5dfd3, 0xe0e5e1];
export const FACHADAS_INDUSTRIAL = [0xd6d6d0, 0xcbc7be, 0xd0d5d3];

export const NOMBRES_FUENTE = {
  osm: 'OpenStreetMap',
  microsoft: 'Microsoft Building Footprints',
  'open-buildings': 'Google Open Buildings',
  relleno: 'Completado urbano',
};

export function nombreFuenteLegible(codigo) {
  return NOMBRES_FUENTE[codigo] || 'Fuente cartográfica abierta';
}

export function crearCieloLlanero() {
  const geo = new THREE.SphereGeometry(16500, 32, 20);
  const uniforms = {
    uCenit: { value: new THREE.Color(AMBIENTES.dia.cenit) },
    uHorizonte: { value: new THREE.Color(AMBIENTES.dia.horizonte) },
    uSuelo: { value: new THREE.Color(AMBIENTES.dia.sueloCielo) },
    uSolDir: { value: new THREE.Vector3(...AMBIENTES.dia.dirSol).normalize() },
    uSolColor: { value: new THREE.Color(AMBIENTES.dia.colorSol) },
    uNoche: { value: 0.0 },
    uTiempo: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCenit;
      uniform vec3 uHorizonte;
      uniform vec3 uSuelo;
      uniform vec3 uSolDir;
      uniform vec3 uSolColor;
      uniform float uNoche;
      uniform float uTiempo;
      varying vec3 vDir;

      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;

        float tCielo = pow(clamp(h, 0.0, 1.0), 0.54);
        vec3 col = mix(uHorizonte, uCenit, tCielo);

        if (h < 0.0) {
          col = mix(uHorizonte, uSuelo, clamp(-h * 3.5, 0.0, 1.0));
        }

        // Resplandor solar / lunar y banda cálida tropical en horizonte
        float dotSol = max(dot(d, normalize(uSolDir)), 0.0);
        float halo = pow(dotSol, 6.0) * mix(0.38, 0.14, uNoche);
        float corona = pow(dotSol, 58.0) * mix(0.68, 0.25, uNoche);
        float disco = smoothstep(0.9984, 0.9993, dotSol);
        col += uSolColor * (halo + corona + disco * mix(1.45, 0.95, uNoche));

        // Estrellas sutiles en modo Noche Neón (sin bucles costosos)
        if (uNoche > 0.25 && h > 0.08) {
          vec2 sg = floor(d.xz / (h + 0.35) * 95.0);
          float sr = fract(sin(dot(sg, vec2(127.1, 311.7))) * 43758.5453);
          float estrella = step(0.992, sr) * smoothstep(0.08, 0.32, h) * uNoche;
          col += vec3(0.85, 0.92, 1.0) * estrella * 0.72;
        }

        // Nubes en dos octavas, visibles de día, en la tarde y de noche.
        if (h > 0.03) {
          vec2 p = d.xz / (h + 0.22) * 1.55 + vec2(uTiempo * 0.0035, uTiempo * 0.0012);
          float n1 = sin(p.x * 1.35 + sin(p.y * 1.15)) * cos(p.y * 1.25 - cos(p.x * 0.95));
          float n2 = sin(p.x * 2.8 - p.y * 2.1 + 1.7) * cos(p.y * 2.4 + p.x * 1.3);
          float n = (n1 * 0.62 + n2 * 0.38) * 0.5 + 0.5;
          // Solo las crestas forman nube: el cielo azul queda entre ellas.
          float nube = smoothstep(0.58, 0.74, n) * smoothstep(0.04, 0.18, h) * (1.0 - smoothstep(0.86, 0.99, h) * 0.18);
          float borde = smoothstep(0.58, 0.66, n) * (1.0 - smoothstep(0.74, 0.86, n));
          vec3 baseNube = mix(vec3(0.96, 0.97, 0.98), vec3(0.20, 0.24, 0.34), uNoche);
          baseNube = mix(baseNube, vec3(0.78, 0.62, 0.58), clamp(uNoche * 0.15 + (1.0 - uSolDir.y) * 0.25, 0.0, 0.45));
          vec3 colNube = mix(baseNube, uSolColor, 0.10 + halo * 0.3);
          colNube = mix(colNube, vec3(0.62, 0.68, 0.74), (1.0 - borde) * 0.22 * (1.0 - uNoche));
          col = mix(col, colNube, nube * mix(0.92, 0.58, uNoche));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'cielo_llanero';
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

export function generarEntornoPMREM(renderizador, ambiente) {
  const pmrem = new THREE.PMREMGenerator(renderizador);
  pmrem.compileEquirectangularShader();

  const escenaEnv = new THREE.Scene();
  const cielo = crearCieloLlanero();
  const esNoche = ambiente.esNoche ?? 0.0;
  cielo.uniforms.uCenit.value.setHex(ambiente.cenit);
  cielo.uniforms.uHorizonte.value.setHex(ambiente.horizonte);
  cielo.uniforms.uSuelo.value.setHex(ambiente.sueloCielo);
  cielo.uniforms.uSolDir.value.set(...ambiente.dirSol).normalize();
  cielo.uniforms.uSolColor.value.setHex(ambiente.colorSol);
  cielo.uniforms.uNoche.value = esNoche;
  escenaEnv.add(cielo.mesh);

  // Elementos HDRI locales (cero descargas externas) para reflejos realistas en pintura automotriz y cristales
  const extras = [];
  const agregarExtra = (geo, mat, pos, rotX = 0, lookAtZero = false) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(pos[0], pos[1], pos[2]);
    if (rotX) m.rotation.x = rotX;
    if (lookAtZero) m.lookAt(0, 0, 0);
    escenaEnv.add(m);
    extras.push(m);
  };

  // 1. Disco solar/lunar de alta luminancia HDR para reflejos especulares nítidos sobre capós y vidrios
  const dirSol = new THREE.Vector3(...ambiente.dirSol).normalize();
  const solColor = new THREE.Color(ambiente.colorSol).multiplyScalar(esNoche > 0.5 ? 2.2 : 5.2);
  agregarExtra(
    new THREE.CircleGeometry(14, 24),
    new THREE.MeshBasicMaterial({ color: solColor, side: THREE.DoubleSide }),
    [dirSol.x * 80, dirSol.y * 80, dirSol.z * 80],
    0,
    true
  );

  // 2. Banda cálida de horizonte urbano / sabana para dar contraste real al clearcoat de los vehículos
  const colBanda = new THREE.Color(esNoche > 0.5 ? 0x1a2c44 : 0xdccbb0).multiplyScalar(
    esNoche > 0.5 ? 0.9 : 1.15
  );
  agregarExtra(
    new THREE.CylinderGeometry(72, 72, 11, 32, 1, true),
    new THREE.MeshBasicMaterial({ color: colBanda, side: THREE.BackSide }),
    [0, -2.5, 0]
  );

  // 3. Paneles luminosos de cielo/ciudad (rebotes suaves que modelan el volumen metálico de autos y ventanas)
  const colRebote = new THREE.Color(esNoche > 0.5 ? 0xffb35c : 0xeef5ff).multiplyScalar(
    esNoche > 0.5 ? 1.5 : 1.65
  );
  for (const [px, py, pz] of [
    [-55, 28, -40],
    [52, 24, 42],
    [0, 58, -32],
  ]) {
    agregarExtra(
      new THREE.PlaneGeometry(34, 16),
      new THREE.MeshBasicMaterial({ color: colRebote, side: THREE.DoubleSide }),
      [px, py, pz],
      0,
      true
    );
  }

  const rt = pmrem.fromScene(escenaEnv, 0.032);
  cielo.mesh.geometry.dispose();
  cielo.mesh.material.dispose();
  for (const m of extras) {
    m.geometry.dispose();
    m.material.dispose();
  }
  pmrem.dispose();
  return rt;
}

export function hashCoordenada(x, z) {
  const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return n - Math.floor(n);
}

export function elegirDeLista(lista, x, z) {
  const idx = Math.floor(hashCoordenada(x, z) * lista.length) % lista.length;
  return lista[idx < 0 ? idx + lista.length : idx];
}

export function escaparHtml(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
