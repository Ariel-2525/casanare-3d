/**
 * Compone texturas CC0 (Poly Haven) sobre el banco procedural.
 * La demarcación vial se conserva: se detecta la pintura clara y se vuelve a
 * pintar encima del asfalto fotográfico. En celular solo se cargan mapas de 512.
 */

const MAPAS = ['asfalto', 'acera', 'revoque', 'ladrillo'];

let cacheImagenes = null;
let cacheClave = '';

function claveResolucion(movil, alto) {
  // Alto de celular usa 1024: es la definición sostenible con el perfil alto.
  if (movil && !alto) return 512;
  return alto ? 1024 : 512;
}

function cargarImagen(url) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(url));
    img.src = url;
  });
}

async function obtenerImagenes(lado) {
  const clave = String(lado);
  if (cacheImagenes && cacheClave === clave) return cacheImagenes;
  const base = './texturas';
  const pares = await Promise.all(
    MAPAS.map(async (nombre) => [nombre, await cargarImagen(`${base}/${nombre}-${lado}.jpg`)])
  );
  cacheImagenes = Object.fromEntries(pares);
  cacheClave = clave;
  return cacheImagenes;
}

function lienzoDe(tex) {
  const img = tex?.image;
  if (!img || !img.width || typeof img.getContext !== 'function') return null;
  return img;
}

function copiarLienzo(src) {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  c.getContext('2d').drawImage(src, 0, 0);
  return c;
}

function dibujarFotoRota(ctx, foto, w, h) {
  ctx.drawImage(foto, 0, 0, w, h);
  // Segunda pasada desplazada y girada: rompe la repetición sin cambiar las UV.
  ctx.save();
  ctx.globalAlpha = 0.28;
  ctx.globalCompositeOperation = 'multiply';
  ctx.translate(w * 0.37, h * 0.21);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(foto, -h * 0.15, -w * 0.1, h * 1.2, w * 1.2);
  ctx.restore();
}

function esPinturaVial(r, g, b) {
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const amarillo = r > 175 && g > 130 && b < 130 && r > b + 40;
  const blanco = lum > 168 && Math.abs(r - g) < 36 && Math.abs(g - b) < 42 && b > 140;
  return amarillo || blanco;
}

function recomponerAsfalto(tex, foto) {
  const canvas = lienzoDe(tex);
  if (!canvas || !foto) return;
  const w = canvas.width;
  const h = canvas.height;
  const original = copiarLienzo(canvas);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  dibujarFotoRota(ctx, foto, w, h);
  const src = original.getContext('2d').getImageData(0, 0, w, h).data;
  const dstImg = ctx.getImageData(0, 0, w, h);
  const dst = dstImg.data;
  for (let i = 0; i < src.length; i += 4) {
    if (!esPinturaVial(src[i], src[i + 1], src[i + 2])) continue;
    dst[i] = src[i];
    dst[i + 1] = src[i + 1];
    dst[i + 2] = src[i + 2];
  }
  ctx.putImageData(dstImg, 0, 0);
  tex.needsUpdate = true;
  tex.userData.aspectoReal = true;
}

function recomponerAcera(tex, foto) {
  const canvas = lienzoDe(tex);
  if (!canvas || !foto) return;
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(foto, 0, 0, w, h);
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    // Concreto claro de andén: se sube el valor y se conserva el contraste de las juntas.
    // Aclara sin aplastar el contraste: las juntas oscuras siguen viéndose.
    d[i] = Math.min(255, Math.round(d[i] * 0.72 + 68));
    d[i + 1] = Math.min(255, Math.round(d[i + 1] * 0.72 + 64));
    d[i + 2] = Math.min(255, Math.round(d[i + 2] * 0.72 + 56));
  }
  ctx.putImageData(img, 0, 0);
  tex.needsUpdate = true;
  tex.userData.aspectoReal = true;
}

function esVidrio(r, g, b) {
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return b > r + 8 && b + 6 >= g && lum < 150 && lum > 28;
}

function recomponerFachada(tex, revoque, ladrillo, modo) {
  const canvas = lienzoDe(tex);
  if (!canvas || !revoque) return;
  const w = canvas.width;
  const h = canvas.height;
  const original = copiarLienzo(canvas);
  const ctx = canvas.getContext('2d');
  const src = original.getContext('2d').getImageData(0, 0, w, h);
  const muestra = document.createElement('canvas');
  muestra.width = w;
  muestra.height = h;
  const mctx = muestra.getContext('2d');
  mctx.drawImage(revoque, 0, 0, w, h);
  if (ladrillo && modo !== 'revoque') {
    mctx.save();
    mctx.globalAlpha = modo === 'ladrillo' ? 0.96 : 0.82;
    // El ladrillo entra en franjas para que no cubra todo el atlas igual.
    const bandas = modo === 'ladrillo' ? 4 : 2;
    for (let i = 0; i < bandas; i++) {
      const y = Math.floor((i + 0.15) * (h / bandas));
      const alto = Math.floor(h / bandas * 0.42);
      mctx.drawImage(ladrillo, 0, y, w, alto, 0, y, w, alto);
    }
    mctx.restore();
  }
  const mat = mctx.getImageData(0, 0, w, h).data;
  const out = ctx.createImageData(w, h);
  const d = out.data;
  const s = src.data;
  for (let i = 0, p = 0; i < s.length; i += 4, p++) {
    const r = s[i];
    const g = s[i + 1];
    const b = s[i + 2];
    if (esVidrio(r, g, b)) {
      // Vidrio: se conserva el vano y se refuerza el reflejo diagonal.
      const x = p % w;
      const y = (p / w) | 0;
      const brillo = ((x + y) % 47) < 3 ? 28 : 0;
      d[i] = Math.min(255, r + brillo);
      d[i + 1] = Math.min(255, g + brillo + 4);
      d[i + 2] = Math.min(255, b + brillo + 10);
      d[i + 3] = 255;
      continue;
    }
    const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    const fuerza = modo === 'ladrillo' ? 0.92 : modo === 'mixto' ? 0.84 : 0.76;
    const escala = 0.48 + lum * 0.78;
    const grano = ((p * 13) % 17) - 8;
    d[i] = Math.max(0, Math.min(255, Math.round(r * (1 - fuerza) + mat[i] * escala * fuerza) + grano));
    d[i + 1] = Math.max(0, Math.min(255, Math.round(g * (1 - fuerza) + mat[i + 1] * escala * fuerza) + grano));
    d[i + 2] = Math.max(0, Math.min(255, Math.round(b * (1 - fuerza) + mat[i + 2] * escala * fuerza) + grano));
    d[i + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
  tex.needsUpdate = true;
  tex.userData.aspectoReal = true;
}

/**
 * Carga los mapas y los aplica al banco ya enlazado por los materiales.
 * Si la red falla, el banco procedural sigue en uso.
 */
export async function aplicarTexturasReales(banco, { movil = false, alto = false } = {}) {
  if (!banco || typeof document === 'undefined') return false;
  const lado = claveResolucion(movil, alto);
  let imgs;
  try {
    imgs = await obtenerImagenes(lado);
  } catch {
    return false;
  }
  const clavesAsfalto = ['asfaltoPrincipal', 'asfaltoLocal', 'asfaltoParche', 'pasoCebra'];
  for (const k of clavesAsfalto) {
    if (banco[k] && !banco[k].userData?.aspectoReal) recomponerAsfalto(banco[k], imgs.asfalto);
  }
  if (banco.acera && !banco.acera.userData?.aspectoReal) recomponerAcera(banco.acera, imgs.acera);
  const fachadas = [
    ['fachadaVivienda', 'mixto'],
    ['fachadaComercio', 'ladrillo'],
    ['fachadaEquipamiento', 'revoque'],
    ['fachadaIndustrial', 'ladrillo'],
    ['medianera', 'revoque'],
  ];
  for (const [k, modo] of fachadas) {
    if (banco[k] && !banco[k].userData?.aspectoReal) recomponerFachada(banco[k], imgs.revoque, imgs.ladrillo, modo);
  }
  return true;
}

export function resolucionTexturaAspecto(movil, alto) {
  return claveResolucion(movil, alto);
}
