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
import {
  ESTACION_POLICIA,
  construirEstacionPolicia,
  crearMaterialLetreroPolicia,
  crearMaterialPoliciaSitio,
  edificioEnPolicia,
  enPoliciaAguazul,
} from './estacionPolicia.js';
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
  {
    ...ESTACION_POLICIA,
    construir: construirEstacionPolicia,
    crearMaterial: crearMaterialPoliciaSitio,
    crearMaterialLetrero: crearMaterialLetreroPolicia,
    edificioRetirado: edificioEnPolicia,
    ocupa: enPoliciaAguazul,
    ocupaInterior: enPoliciaAguazul,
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
    this.activos = new Map();
    this.choques = [];
    this.materialCercaInst = null;
    this.material = null;
    this.materialLadrillo = null;
    this.materialMalla = null;
    this.materialCruce = null;
    this.materialLetrero = null;
    this.materialesLetrero = new Map();
    this.cache = new Map();
  }

  get activo() {
    const it = this.activos.keys().next();
    return it.done ? null : it.value;
  }

  get modelo() {
    const it = this.activos.values().next();
    return it.done ? null : it.value.modelo;
  }

  get malla() {
    const it = this.activos.values().next();
    return it.done ? null : it.value.malla;
  }

  get mallaLadrillo() {
    const it = this.activos.values().next();
    return it.done ? null : it.value.mallaLadrillo;
  }

  get mallaCerca() {
    const it = this.activos.values().next();
    return it.done ? null : it.value.mallaCerca;
  }

  get cercaInst() {
    const it = this.activos.values().next();
    return it.done ? null : it.value.cercaInst;
  }

  get mallaLetrero() {
    const it = this.activos.values().next();
    return it.done ? null : it.value.mallaLetrero;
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
    for (const m of this.materialesLetrero.values()) {
      m.map?.dispose();
      m.dispose();
    }
    this.materialesLetrero.clear();
    this.material = crearMaterialAlcaldia();
    this.materialLadrillo = crearMaterialLadrilloAlcaldia();
    this.materialMalla = null;
    this.materialCercaInst = null;
    this.materialCruce = null;
    this.materialLetrero = null;
  }

  _reconstruirChoques() {
    const lista = [];
    for (const reg of this.activos.values()) {
      if (reg.modelo?.choques?.length) {
        for (const c of reg.modelo.choques) lista.push(c);
      }
    }
    this.choques = lista;
  }

  _montarSitio(sitio, mundo) {
    let modelo = this.cache.get(sitio.id);
    if (!modelo) {
      modelo = sitio.construir((px, pz) => mundo.alturaTerreno(px, pz));
      this.cache.set(sitio.id, modelo);
    }
    const objetos = [];
    const descartables = [];
    let mallaLadrillo = null;
    let mallaCerca = null;
    let cercaInst = null;
    let mallaLetrero = null;

    const material = sitio.crearMaterial === crearMaterialCruce
      ? (this.materialCruce || (this.materialCruce = crearMaterialCruce()))
      : this.material;
    const malla = new THREE.Mesh(modelo.geometria, material);
    malla.name = sitio.id;
    malla.castShadow = Boolean(this.calidad?.sombras) && !this.calidad?.esMovil;
    malla.receiveShadow = Boolean(this.calidad?.sombras);
    this.grupo.add(malla);
    objetos.push(malla);

    if (modelo.geometriaLadrillo) {
      const ladrillo = new THREE.Mesh(modelo.geometriaLadrillo, this.materialLadrillo);
      ladrillo.name = `${sitio.id}-ladrillo`;
      ladrillo.castShadow = malla.castShadow;
      ladrillo.receiveShadow = malla.receiveShadow;
      this.grupo.add(ladrillo);
      objetos.push(ladrillo);
      mallaLadrillo = ladrillo;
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
      objetos.push(cerca);
      mallaCerca = cerca;
    }
    if (modelo.cercaInstancias) {
      const lote = modelo.cercaInstancias;
      if (this.calidad?.esMovil) {
        // En el teléfono la cerca entra en la malla del cruce: misma silueta y una llamada menos.
        const geoFusion = fusionarCercaEnMalla(modelo.geometria, lote);
        malla.geometry = geoFusion;
        descartables.push(geoFusion);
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
        objetos.push(inst);
        descartables.push(inst);
        cercaInst = inst;
      }
    }
    if (modelo.geometriaLetrero && sitio.crearMaterialLetrero) {
      let matLet = this.materialesLetrero.get(sitio.id);
      if (!matLet) {
        matLet = sitio.crearMaterialLetrero();
        this.materialesLetrero.set(sitio.id, matLet);
      }
      const letrero = new THREE.Mesh(modelo.geometriaLetrero, matLet);
      letrero.name = `${sitio.id}-letrero`;
      letrero.castShadow = false;
      letrero.receiveShadow = Boolean(this.calidad?.sombras);
      this.grupo.add(letrero);
      objetos.push(letrero);
      mallaLetrero = letrero;
    }
    this.activos.set(sitio.id, {
      sitio,
      modelo,
      malla,
      mallaLadrillo,
      mallaCerca,
      cercaInst,
      mallaLetrero,
      objetos,
      descartables,
    });
  }

  _desmontarSitio(sitioId) {
    const reg = this.activos.get(sitioId);
    if (!reg) return false;
    for (const obj of reg.objetos) this.grupo.remove(obj);
    for (const d of reg.descartables) d.dispose?.();
    this.activos.delete(sitioId);
    return true;
  }

  actualizar(mundo, x, z) {
    if (!this.ciudad || !mundo) return;
    const candidatos = sitiosDeCiudad(this.ciudad);
    let cambio = false;

    for (const sitio of candidatos) {
      const dist = Math.hypot(sitio.x - x, sitio.z - z);
      const activo = this.activos.has(sitio.id);
      if (!activo && dist < sitio.radioCarga) {
        this._montarSitio(sitio, mundo);
        cambio = true;
      } else if (activo && dist > sitio.radioCarga + 25) {
        this._desmontarSitio(sitio.id);
        cambio = true;
      }
    }

    if (cambio) this._reconstruirChoques();
  }

  descargar(sitioId = null) {
    if (sitioId) {
      if (this._desmontarSitio(sitioId)) this._reconstruirChoques();
      return;
    }
    for (const id of [...this.activos.keys()]) {
      this._desmontarSitio(id);
    }
    this.choques = [];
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
