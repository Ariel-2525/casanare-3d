export const METROS_LAT = 111320;

export function crearProyeccion(manifest) {
  const origenLat = Number(manifest.origen.lat);
  const origenLon = Number(manifest.origen.lon);
  const metrosLat = Number(manifest.proyeccion?.metrosLat) || METROS_LAT;
  const metrosLon =
    Number(manifest.proyeccion?.metrosLon) ||
    METROS_LAT * Math.cos((origenLat * Math.PI) / 180);
  const celda = Number(manifest.proyeccion?.celda) || 256;

  function geoALocal(lat, lon) {
    return {
      x: (lon - origenLon) * metrosLon,
      z: (origenLat - lat) * metrosLat,
    };
  }

  function localAGeo(x, z) {
    return {
      lat: origenLat - z / metrosLat,
      lon: origenLon + x / metrosLon,
    };
  }

  function celdaDe(x, z) {
    return {
      cx: Math.floor(x / celda),
      cz: Math.floor(z / celda),
    };
  }

  return {
    origenLat,
    origenLon,
    metrosLat,
    metrosLon,
    celda,
    geoALocal,
    localAGeo,
    celdaDe,
  };
}

export function areaAnillo(anillo) {
  if (!anillo || anillo.length < 3) return 0;
  let suma = 0;
  const n = anillo.length;
  for (let i = 0; i < n; i++) {
    const [x1, z1] = anillo[i];
    const [x2, z2] = anillo[(i + 1) % n];
    suma += x1 * z2 - x2 * z1;
  }
  return Math.abs(suma) * 0.5;
}

export function centroideAnillo(anillo) {
  if (!anillo || anillo.length === 0) return { x: 0, z: 0 };
  let sx = 0;
  let sz = 0;
  let a2 = 0;
  const n = anillo.length;
  for (let i = 0; i < n; i++) {
    const [x1, z1] = anillo[i];
    const [x2, z2] = anillo[(i + 1) % n];
    const cross = x1 * z2 - x2 * z1;
    a2 += cross;
    sx += (x1 + x2) * cross;
    sz += (z1 + z2) * cross;
  }
  if (Math.abs(a2) < 1e-6) {
    let mx = 0;
    let mz = 0;
    for (const [x, z] of anillo) {
      mx += x;
      mz += z;
    }
    return { x: mx / n, z: mz / n };
  }
  return { x: sx / (3 * a2), z: sz / (3 * a2) };
}

export function limitesAnillo(anillo) {
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (let i = 0; i < anillo.length; i++) {
    const x = anillo[i][0];
    const z = anillo[i][1];
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  return { minX, maxX, minZ, maxZ };
}

export function puntoEnAnillo(x, z, anillo) {
  let dentro = false;
  const n = anillo.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = anillo[i][0];
    const zi = anillo[i][1];
    const xj = anillo[j][0];
    const zj = anillo[j][1];
    const cruza =
      zi > z !== zj > z &&
      x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi;
    if (cruza) dentro = !dentro;
  }
  return dentro;
}

export function puntoMasCercanoEnSegmento(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 < 1e-9) {
    const ddx = px - ax;
    const ddz = pz - az;
    return { x: ax, z: az, dist2: ddx * ddx + ddz * ddz };
  }
  let t = ((px - ax) * dx + (pz - az) * dz) / len2;
  if (t < 0) t = 0;
  else if (t > 1) t = 1;
  const cx = ax + dx * t;
  const cz = az + dz * t;
  const ddx = px - cx;
  const ddz = pz - cz;
  return { x: cx, z: cz, dist2: ddx * ddx + ddz * ddz };
}

export function formatearLatLon(lat, lon) {
  const ns = lat >= 0 ? 'N' : 'S';
  const eo = lon >= 0 ? 'E' : 'O';
  return `${Math.abs(lat).toFixed(5)}° ${ns}, ${Math.abs(lon).toFixed(5)}° ${eo}`;
}
