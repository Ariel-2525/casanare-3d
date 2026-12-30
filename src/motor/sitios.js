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
import {
  CRUCE_CALLE15,
  construirCruceCalle15,
  fusionarCercaEnMalla,
  crearMaterialCruce,
  crearMaterialLetreroCruce,
  crearMaterialMallaCruce,
  edificioEnCruce,
  ocupaCruce,
  ocupaInteriorCruce,
} from './cruceCalle15.js';
import { prepararMalla } from './zonaCancha.js';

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
  {
    ...CRUCE_CALLE15,
    construir: construirCruceCalle15,
    crearMaterial: crearMaterialCruce,
    crearMaterialMalla: crearMaterialMallaCruce,
    crearMaterialLetrero: crearMaterialLetreroCruce,
    edificioRetirado: edificioEnCruce,
    ocupa: ocupaCruce,
    ocupaInterior: ocupaInteriorCruce,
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
    this.mallaCerca = null;
    this.cercaInst = null;
    this.geometriaCercaFusion = null;
    this.mallaLetrero = null;
    this.materialCercaInst = null;
    this.material = null;
    this.materialLadrillo = null;
    this.materialMalla = null;
    this.materialCruce = null;
    this.materialLetrero = null;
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
    if (this.materialMalla) this.materialMalla.dispose();
    if (this.materialCercaInst) this.materialCercaInst.dispose();
    if (this.materialCruce) this.materialCruce.dispose();
    if (this.materialLetrero) {
      this.materialLetrero.map?.dispose();
      this.materialLetrero.dispose();
    }
    this.material = crearMaterialAlcaldia();
    this.materialLadrillo = crearMaterialLadrilloAlcaldia();
    this.materialMalla = null;
    this.materialCercaInst = null;
    this.materialCruce = null;
    this.materialLetrero = null;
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
    const material = sitio.crearMaterial === crearMaterialCruce
      ? (this.materialCruce || (this.materialCruce = crearMaterialCruce()))
      : this.material;
    const malla = new THREE.Mesh(modelo.geometria, material);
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
    if (modelo.geometriaMalla) {
      if (!this.materialMalla) {
        this.materialMalla = (sitio.crearMaterialMalla || crearMaterialMallaCruce)(this.calidad);
        prepararMalla(this.materialMalla);
      }
      const cerca = new THREE.Mesh(modelo.geometriaMalla, this.materialMalla);
      cerca.name = `${sitio.id}-malla`;
      cerca.castShadow = false;
      cerca.receiveShadow = Boolean(this.calidad?.sombras);
      this.grupo.add(cerca);
      this.mallaCerca = cerca;
    }
    if (modelo.cercaInstancias) {
      const lote = modelo.cercaInstancias;
      if (this.calidad?.esMovil) {
        // En el teléfono la cerca entra en la malla del cruce: misma silueta y una llamada menos.
        this.geometriaCercaFusion = fusionarCercaEnMalla(modelo.geometria, lote);
        malla.geometry = this.geometriaCercaFusion;
      } else {
        if (!this.materialCercaInst) {
          this.materialCercaInst = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            roughness: 0.72,
            metalness: 0.08,
          });
        }
        const inst = new THREE.InstancedMesh(lote.geometria, this.materialCercaInst, lote.count);
        inst.instanceMatrix = new THREE.InstancedBufferAttribute(lote.matrices, 16);
        inst.instanceColor = new THREE.InstancedBufferAttribute(lote.colores, 3);
        inst.name = `${sitio.id}-cerca`;
        inst.castShadow = false;
        inst.receiveShadow = Boolean(this.calidad?.sombras);
        inst.computeBoundingSphere();
        this.grupo.add(inst);
        this.cercaInst = inst;
      }
    }
    if (modelo.geometriaLetrero && sitio.crearMaterialLetrero) {
      if (!this.materialLetrero) this.materialLetrero = sitio.crearMaterialLetrero();
      const letrero = new THREE.Mesh(modelo.geometriaLetrero, this.materialLetrero);
      letrero.name = `${sitio.id}-letrero`;
      letrero.castShadow = false;
      letrero.receiveShadow = Boolean(this.calidad?.sombras);
      this.grupo.add(letrero);
      this.mallaLetrero = letrero;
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
    if (this.mallaCerca) {
      this.grupo.remove(this.mallaCerca);
      this.mallaCerca = null;
    }
    if (this.cercaInst) {
      this.grupo.remove(this.cercaInst);
      this.cercaInst.dispose();
      this.cercaInst = null;
    }
    if (this.geometriaCercaFusion) {
      this.geometriaCercaFusion.dispose();
      this.geometriaCercaFusion = null;
    }
    if (this.mallaLetrero) {
      this.grupo.remove(this.mallaLetrero);
      this.mallaLetrero = null;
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
      modelo.geometriaMalla?.dispose();
      modelo.geometriaLetrero?.dispose();
      modelo.cercaInstancias?.geometria?.dispose();
    }
    this.cache.clear();
    this.material?.dispose();
    this.materialCruce?.dispose();
    this.materialMalla?.dispose();
    this.materialCercaInst?.dispose();
    this.materialLetrero?.map?.dispose();
    this.materialLetrero?.dispose();
    this.materialLadrillo?.map?.dispose();
    this.materialLadrillo?.dispose();
    this.escena.remove(this.grupo);
  }
}
