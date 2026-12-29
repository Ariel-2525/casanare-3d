import * as THREE from 'three';
import {
  ALCALDIA_AGUAZUL,
  construirAlcaldiaAguazul,
  crearMaterialAlcaldia,
  crearMaterialLadrilloAlcaldia,
  cercaDelBordeAlcaldia,
  edificioEnAlcaldia,
  enManzanaAlcaldia,
} from './alcaldiaAguazul.js';

/**
 * Sitios emblemáticos: un volumen genérico se sustituye por un modelo
 * reconocible que solo se carga cuando el jugador está cerca.
 * Para agregar otro sitio: declarar su ficha, su constructor y registrarlo aquí.
 */

export const SITIOS = [
  {
    ...ALCALDIA_AGUAZUL,
    construir: construirAlcaldiaAguazul,
    crearMaterial: crearMaterialAlcaldia,
    edificioRetirado: edificioEnAlcaldia,
    ocupa: enManzanaAlcaldia,
    ocupaInterior: (x, z) => enManzanaAlcaldia(x, z) && !cercaDelBordeAlcaldia(x, z, 8),
  },
];

export function sitiosDeCiudad(ciudadId) {
  return SITIOS.filter((s) => s.ciudad === ciudadId);
}

export function edificioEnSitio(ciudadId, anillo) {
  return sitiosDeCiudad(ciudadId).some((s) => s.edificioRetirado(anillo));
}

export function puntoEnSitio(ciudadId, x, z) {
  return sitiosDeCiudad(ciudadId).some((s) => s.ocupa(x, z));
}

export function puntoEnInteriorSitio(ciudadId, x, z) {
  return sitiosDeCiudad(ciudadId).some((s) => (s.ocupaInterior ? s.ocupaInterior(x, z) : s.ocupa(x, z)));
}

export class SistemaSitios {
  constructor(escena) {
    this.escena = escena;
    this.grupo = new THREE.Group();
    this.grupo.name = 'sitios_emblematicos';
    escena.add(this.grupo);
    this.ciudad = null;
    this.calidad = null;
    this.activo = null;
    this.choques = [];
    this.malla = null;
    this.mallaLadrillo = null;
    this.material = null;
    this.materialLadrillo = null;
    this.cache = new Map();
  }

  configurar(ciudadId, calidad) {
    this.descargar();
    this.ciudad = ciudadId;
    this.calidad = calidad;
    if (this.material) this.material.dispose();
    if (this.materialLadrillo) {
      this.materialLadrillo.map?.dispose();
      this.materialLadrillo.dispose();
    }
    this.material = crearMaterialAlcaldia();
    this.materialLadrillo = crearMaterialLadrilloAlcaldia();
  }

  actualizar(mundo, x, z) {
    if (!this.ciudad || !mundo) return;
    const sitio = sitiosDeCiudad(this.ciudad).find((s) => Math.hypot(s.x - x, s.z - z) < s.radioCarga);
    if (!sitio) {
      this.descargar();
      return;
    }
    if (this.activo === sitio.id) return;
    this.descargar();
    let modelo = this.cache.get(sitio.id);
    if (!modelo) {
      modelo = sitio.construir((px, pz) => mundo.alturaTerreno(px, pz));
      this.cache.set(sitio.id, modelo);
    }
    const malla = new THREE.Mesh(modelo.geometria, this.material);
    malla.name = sitio.id;
    malla.castShadow = Boolean(this.calidad?.sombras) && !this.calidad?.esMovil;
    malla.receiveShadow = Boolean(this.calidad?.sombras);
    this.grupo.add(malla);
    this.malla = malla;
    if (modelo.geometriaLadrillo) {
      const ladrillo = new THREE.Mesh(modelo.geometriaLadrillo, this.materialLadrillo);
      ladrillo.name = `${sitio.id}-ladrillo`;
      ladrillo.castShadow = malla.castShadow;
      ladrillo.receiveShadow = malla.receiveShadow;
      this.grupo.add(ladrillo);
      this.mallaLadrillo = ladrillo;
    }
    this.activo = sitio.id;
    this.choques = modelo.choques;
    this.modelo = modelo;
  }

  descargar() {
    if (this.malla) {
      this.grupo.remove(this.malla);
      this.malla = null;
    }
    if (this.mallaLadrillo) {
      this.grupo.remove(this.mallaLadrillo);
      this.mallaLadrillo = null;
    }
    this.activo = null;
    this.choques = [];
    this.modelo = null;
  }

  disponer() {
    this.descargar();
    for (const modelo of this.cache.values()) {
      modelo.geometria.dispose();
      modelo.geometriaLadrillo?.dispose();
    }
    this.cache.clear();
    this.material?.dispose();
    this.materialLadrillo?.map?.dispose();
    this.materialLadrillo?.dispose();
    this.escena.remove(this.grupo);
  }
}
