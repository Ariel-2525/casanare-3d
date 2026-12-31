import * as THREE from 'three';
import {
  FACHADAS_COMERCIO,
  FACHADAS_EQUIPAMIENTO,
  FACHADAS_INDUSTRIAL,
  FACHADAS_VIVIENDA,
  PALETA,
  elegirDeLista,
  hashCoordenada,
} from './estilo.js';
import {
  areaAnillo,
  centroideAnillo,
  limitesAnillo,
  puntoEnAnillo,
  puntoMasCercanoEnSegmento,
} from './proyeccion.js';
import { crearSpriteEtiqueta, liberarSpriteEtiqueta } from './texturas.js';
import { IndiceSuperficie } from './superficie.js';
import { azarEn, crearGeometriasMoriche, elegirMoriches } from './naturaleza.js';
import { crearMaterialMalla, edificioRetirado, esCeldaZonaCancha, obtenerZonaCancha } from './zonaCancha.js';
import { anilloEnZona, enCorredorIntercambiador, enZonaIntercambiador, esCeldaIntercambiador, esViaElevada, obtenerIntercambiador, sentidoUnicoIntercambiador } from './intercambiador.js';
import { obtenerSkatepark, crearMaterialSkatepark, crearMaterialGrafiti, prepararGrafiti, dentroDeSkatepark, esCeldaSkatepark } from './skatepark.js';
import { edificioEnSitio, puntoEnInteriorSitio } from './sitios.js';
import { nombreEtiqueta } from './cruceCalle15.js';

export const ANCHO_VIA_3D = {
  primaria: 10.6,
  secundaria: 8.8,
  terciaria: 7.4,
  residencial: 6.2,
  servicio: 4.4,
  peatonal: 2.6,
};

const _colorTmp = new THREE.Color();

export function crearMaterialesMundo(texturas, calidad, envMap = null) {
  const alto = calidad.id === 'alto';
  const conRelieve = Boolean(calidad.mapasRelieve);

  const mkStd = (opts) =>
    new THREE.MeshStandardMaterial({
      roughness: 0.86,
      metalness: 0.02,
      ...opts,
    });

  const mkLuzSem = (hexBase, hexEmisivo) =>
    new THREE.MeshStandardMaterial({
      color: hexBase,
      emissive: new THREE.Color(hexEmisivo),
      emissiveIntensity: 0.1,
      roughness: 0.22,
      metalness: 0.08,
    });

  const mkSenal = (tex) =>
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex,
      transparent: true,
      alphaTest: 0.35,
      side: THREE.DoubleSide,
      roughness: 0.38,
      metalness: 0.14,
    });

  const mats = {
    skatepark: crearMaterialSkatepark(calidad),
    mallaCancha: crearMaterialMalla(calidad),
    grafiti: crearMaterialGrafiti(calidad),
    terreno: conRelieve
      ? mkStd({
          color: 0xffffff,
          vertexColors: true,
          map: texturas.terreno,
          bumpMap: texturas.terrenoRelieve,
          bumpScale: 0.08,
          roughness: 0.94,
          metalness: 0.0,
          polygonOffset: true,
          polygonOffsetFactor: 2,
          polygonOffsetUnits: 2,
        })
      : new THREE.MeshLambertMaterial({
          color: 0xffffff,
          vertexColors: true,
          map: texturas.terreno,
          polygonOffset: true,
          polygonOffsetFactor: 2,
          polygonOffsetUnits: 2,
        }),
    agua: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texturas.agua,
      bumpMap: alto ? texturas.aguaRelieve : null,
      bumpScale: 0.14,
      roughness: 0.3,
      metalness: 0.12,
      envMap,
      envMapIntensity: 1.1,
      transparent: true,
      opacity: 0.92,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
    manzana: conRelieve
      ? mkStd({
          color: 0xffffff,
          map: texturas.loteUrbano,
          bumpMap: texturas.terrenoRelieve,
          bumpScale: 0.04,
          roughness: 0.92,
          metalness: 0.0,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        })
      : new THREE.MeshLambertMaterial({
          color: 0xffffff,
          map: texturas.loteUrbano,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        }),
    parque: conRelieve
      ? mkStd({
          color: PALETA.parque,
          map: texturas.pastoParque,
          bumpMap: texturas.pastoRelieve,
          bumpScale: 0.09,
          roughness: 0.95,
          metalness: 0.0,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        })
      : new THREE.MeshLambertMaterial({
          color: PALETA.parque,
          map: texturas.pastoParque,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        }),
    plaza: conRelieve
      ? mkStd({
          color: 0xffffff,
          map: texturas.peatonal,
          bumpMap: texturas.asfaltoRelieve,
          bumpScale: 0.032,
          roughness: 0.84,
          metalness: 0.03,
          envMap,
          envMapIntensity: 0.24,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        })
      : new THREE.MeshLambertMaterial({
          color: 0xffffff,
          map: texturas.peatonal,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        }),
    cancha: new THREE.MeshLambertMaterial({
      color: PALETA.cancha,
    }),
    canchaMicrofutbol: mkStd({
      color: 0xffffff,
      map: texturas.canchaMicrofutbol,
      roughness: 0.28,
      metalness: 0.02,
      envMap,
      envMapIntensity: 0.42,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
    canchaBaloncesto: mkStd({
      color: 0xffffff,
      map: texturas.canchaBaloncesto,
      roughness: 0.28,
      metalness: 0.02,
      envMap,
      envMapIntensity: 0.42,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
    bordeCancha: mkStd({
      color: 0xcfc6b4,
      roughness: 0.86,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
    pastoCancha: mkStd({
      color: 0x6aa34c,
      map: texturas.pastoParque,
      roughness: 0.94,
      metalness: 0.0,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
    verde: conRelieve
      ? mkStd({
          color: PALETA.verdeNatural,
          map: texturas.pastoParque,
          bumpMap: texturas.pastoRelieve,
          bumpScale: 0.08,
          roughness: 0.95,
          metalness: 0.0,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        })
      : new THREE.MeshLambertMaterial({
          color: PALETA.verdeNatural,
          map: texturas.pastoParque,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        }),
    viaPrincipal: conRelieve
      ? mkStd({
          color: 0xffffff,
          map: texturas.asfaltoPrincipal,
          bumpMap: texturas.asfaltoRelieve,
          bumpScale: 0.048,
          roughness: 0.74,
          metalness: 0.05,
          envMap,
          envMapIntensity: 0.26,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      : new THREE.MeshLambertMaterial({
          color: 0xffffff,
          map: texturas.asfaltoPrincipal,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
    viaUnidireccional: conRelieve
      ? mkStd({
          color: 0xffffff,
          map: texturas.asfaltoUnidireccional || texturas.asfaltoPrincipal,
          bumpMap: texturas.asfaltoRelieve,
          bumpScale: 0.048,
          roughness: 0.74,
          metalness: 0.05,
          envMap,
          envMapIntensity: 0.26,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      : new THREE.MeshLambertMaterial({
          color: 0xffffff,
          map: texturas.asfaltoUnidireccional || texturas.asfaltoPrincipal,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
    viaLocal: conRelieve
      ? mkStd({
          color: 0xffffff,
          map: texturas.asfaltoLocal,
          bumpMap: texturas.asfaltoRelieve,
          bumpScale: 0.042,
          roughness: 0.8,
          metalness: 0.04,
          envMap,
          envMapIntensity: 0.2,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        })
      : new THREE.MeshLambertMaterial({
          color: 0xffffff,
          map: texturas.asfaltoLocal,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        }),
    viaJunta: conRelieve
      ? mkStd({
          color: 0xffffff,
          map: texturas.asfaltoParche,
          bumpMap: texturas.asfaltoRelieve,
          bumpScale: 0.05,
          roughness: 0.85,
          metalness: 0.03,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      : new THREE.MeshLambertMaterial({
          color: 0xffffff,
          map: texturas.asfaltoParche,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
    // Asfalto del parche de cruce: mismo grano que la calzada pero sin demarcación
    viaParche: conRelieve
      ? mkStd({
          color: 0xffffff,
          map: texturas.asfaltoParche,
          bumpMap: texturas.asfaltoRelieve,
          bumpScale: 0.06,
          roughness: 0.92,
          metalness: 0.02,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        })
      : new THREE.MeshLambertMaterial({
          color: 0xffffff,
          map: texturas.asfaltoParche,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
        }),
    pasoCebra: new THREE.MeshLambertMaterial({
      color: 0xffffff,
      map: texturas.pasoCebra,
      polygonOffset: true,
      polygonOffsetFactor: -5,
      polygonOffsetUnits: -5,
    }),
    viaPeatonal: conRelieve
      ? mkStd({
          color: 0xffffff,
          map: texturas.peatonal,
          bumpMap: texturas.asfaltoRelieve,
          bumpScale: 0.03,
          roughness: 0.86,
          metalness: 0.02,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      : new THREE.MeshLambertMaterial({
          color: 0xffffff,
          map: texturas.peatonal,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
    acera: conRelieve
      ? mkStd({
          color: 0xffffff,
          map: texturas.acera,
          bumpMap: texturas.aceraRelieve || texturas.asfaltoRelieve,
          bumpScale: 0.05,
          roughness: 0.9,
          metalness: 0.0,
        })
      : new THREE.MeshLambertMaterial({
          color: 0xffffff,
          map: texturas.acera,
        }),
    sardinel: conRelieve
      ? mkStd({
          color: 0xffffff,
          map: texturas.sardinel,
          roughness: 0.78,
          metalness: 0.0,
        })
      : new THREE.MeshLambertMaterial({
          color: 0xffffff,
          map: texturas.sardinel,
        }),
    zocalo: conRelieve
      ? mkStd({
          color: 0xffffff,
          vertexColors: true,
          bumpMap: texturas.mobiliarioRelieve,
          bumpScale: 0.028,
          roughness: 0.82,
          metalness: 0.04,
          envMap,
          envMapIntensity: 0.22,
        })
      : new THREE.MeshLambertMaterial({
          color: 0xffffff,
          vertexColors: true,
        }),
    medianera: conRelieve
      ? mkStd({
          color: 0xffffff,
          vertexColors: true,
          map: texturas.medianera,
          bumpMap: texturas.terrenoRelieve,
          bumpScale: 0.035,
          roughness: 0.9,
          metalness: 0.01,
        })
      : new THREE.MeshLambertMaterial({
          color: 0xffffff,
          vertexColors: true,
          map: texturas.medianera,
        }),
    // Fachadas arquitectónicas HD con relieve real, rugosidad diferenciada y reflexión en ventanales
    fachadaVivienda: mkStd({
      color: 0xffffff,
      vertexColors: true,
      map: texturas.fachadaVivienda,
      bumpMap: conRelieve ? texturas.fachadaViviendaRel : null,
      bumpScale: 0.072,
      roughnessMap: conRelieve ? texturas.fachadaViviendaRug : null,
      roughness: conRelieve ? 0.94 : 0.82,
      metalness: conRelieve ? 0.08 : 0.02,
      envMap: conRelieve ? envMap : null,
      envMapIntensity: conRelieve ? 1.15 : 0.0,
      emissive: new THREE.Color(0xffd9a0),
      emissiveMap: texturas.fachadaVivienda,
      emissiveIntensity: 0.0,
    }),
    fachadaComercio: mkStd({
      color: 0xffffff,
      vertexColors: true,
      map: texturas.fachadaComercio,
      bumpMap: conRelieve ? texturas.fachadaComercioRel : null,
      bumpScale: 0.078,
      roughnessMap: conRelieve ? texturas.fachadaComercioRug : null,
      roughness: conRelieve ? 0.92 : 0.78,
      metalness: conRelieve ? 0.14 : 0.04,
      envMap: conRelieve ? envMap : null,
      envMapIntensity: conRelieve ? 1.32 : 0.0,
      emissive: new THREE.Color(0xffe0aa),
      emissiveMap: texturas.fachadaComercio,
      emissiveIntensity: 0.0,
    }),
    fachadaEquipamiento: mkStd({
      color: 0xffffff,
      vertexColors: true,
      map: texturas.fachadaEquipamiento,
      bumpMap: conRelieve ? texturas.fachadaEquipamientoRel : null,
      bumpScale: 0.074,
      roughnessMap: conRelieve ? texturas.fachadaEquipamientoRug : null,
      roughness: conRelieve ? 0.92 : 0.8,
      metalness: conRelieve ? 0.12 : 0.03,
      envMap: conRelieve ? envMap : null,
      envMapIntensity: conRelieve ? 1.25 : 0.0,
      emissive: new THREE.Color(0xffe6bd),
      emissiveMap: texturas.fachadaEquipamiento,
      emissiveIntensity: 0.0,
    }),
    fachadaIndustrial: mkStd({
      color: 0xffffff,
      vertexColors: true,
      map: texturas.fachadaIndustrial,
      bumpMap: conRelieve ? texturas.mobiliarioRelieve : null,
      bumpScale: 0.04,
      roughness: 0.64,
      metalness: 0.24,
      envMap: conRelieve ? envMap : null,
      envMapIntensity: conRelieve ? 0.45 : 0.0,
    }),
    teja: mkStd({
      color: 0xffffff,
      vertexColors: true,
      map: texturas.teja,
      bumpMap: conRelieve ? texturas.tejaRelieve : null,
      bumpScale: 0.12,
      roughness: 0.84,
      metalness: 0.02,
    }),
    cubiertaZinc: mkStd({
      color: 0xffffff,
      vertexColors: true,
      map: texturas.cubiertaZinc,
      roughness: 0.52,
      metalness: 0.36,
      envMap: conRelieve ? envMap : null,
      envMapIntensity: conRelieve ? 0.65 : 0.0,
    }),
    techoModerno: conRelieve
      ? mkStd({
          color: 0xffffff,
          vertexColors: true,
          map: texturas.techoModerno,
          bumpMap: texturas.asfaltoRelieve,
          bumpScale: 0.035,
          roughness: 0.84,
          metalness: 0.05,
          envMap,
          envMapIntensity: 0.22,
        })
      : new THREE.MeshLambertMaterial({
          color: 0xffffff,
          vertexColors: true,
          map: texturas.techoModerno,
        }),
    tronco: mkStd({
      color: PALETA.tronco,
      roughness: 0.9,
      metalness: 0.02,
      bumpMap: conRelieve ? texturas.mobiliarioRelieve : null,
      bumpScale: 0.055,
    }),
    copaArbol: (() => {
      const mat = mkStd({
        color: 0xffffff,
        vertexColors: true,
        map: texturas.follaje || null,
        alphaTest: 0.22,
        side: THREE.DoubleSide,
        roughness: 0.86,
        metalness: 0.0,
        envMap: conRelieve ? envMap : null,
        envMapIntensity: conRelieve ? 0.22 : 0.0,
      });
      if (texturas.follaje) {
        mat.customDepthMaterial = new THREE.MeshDepthMaterial({
          depthPacking: THREE.RGBADepthPacking,
          map: texturas.follaje,
          alphaTest: 0.22,
        });
      }
      return mat;
    })(),
    troncoPalma: mkStd({
      color: PALETA.troncoPalma,
      roughness: 0.88,
      metalness: 0.02,
    }),
    copaPalma: mkStd({
      color: PALETA.copaPalma,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.03,
      envMap: conRelieve ? envMap : null,
      envMapIntensity: conRelieve ? 0.38 : 0.0,
    }),
    posteMetal: mkStd({
      color: PALETA.posteMetal,
      roughness: 0.34,
      metalness: 0.72,
      envMap,
    }),
    luminaria: new THREE.MeshStandardMaterial({
      color: PALETA.luminariaDia,
      emissive: new THREE.Color(PALETA.luminariaNoche),
      emissiveIntensity: 0.08,
      roughness: 0.22,
      metalness: 0.1,
    }),
    luzFarolaSuelo: new THREE.MeshBasicMaterial({
      map: texturas.luzFarolaSuelo,
      color: 0xdfeaff,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    }),
    cablePoste: new THREE.LineBasicMaterial({
      color: 0x1b2128,
      transparent: true,
      opacity: 0.82,
    }),
    bancaMadera: new THREE.MeshLambertMaterial({ color: PALETA.bancaMadera }),
    equipoTecho: mkStd({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.56,
      metalness: 0.18,
      envMap: conRelieve ? envMap : null,
      envMapIntensity: conRelieve ? 0.48 : 0.0,
    }),
    // Mobiliario urbano, parques, canchas, carretas y flora ornamental con acabado PBR HD
    mobiliarioColor: mkStd({
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.42,
      metalness: 0.16,
      bumpMap: conRelieve ? texturas.mobiliarioRelieve : null,
      bumpScale: 0.022,
      envMap: conRelieve ? envMap : null,
      envMapIntensity: conRelieve ? 0.92 : 0.0,
    }),
    // Lentes dinámicos de semáforos sincronizados en 2 ejes (Norte-Sur y Este-Oeste)
    semaforoNSRojo: mkLuzSem(0x4a1414, 0xff2622),
    semaforoNSAmarillo: mkLuzSem(0x4a3810, 0xffc01e),
    semaforoNSVerde: mkLuzSem(0x104422, 0x1de86c),
    semaforoEORojo: mkLuzSem(0x4a1414, 0xff2622),
    semaforoEOAmarillo: mkLuzSem(0x4a3810, 0xffc01e),
    semaforoEOVerde: mkLuzSem(0x104422, 0x1de86c),
    // Señales verticales colombianas
    senalPare: mkSenal(texturas.senalPare),
    senalNoParquear: mkSenal(texturas.senalNoParquear),
    senalGiroIzq: mkSenal(texturas.senalGiroIzq),
    senalGiroDer: mkSenal(texturas.senalGiroDer),
    letreroDomicilios: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texturas.letreroDomicilios,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: texturas.letreroDomicilios,
      emissiveIntensity: 0.35,
      roughness: 0.3,
      metalness: 0.1,
    }),
    totemNeon: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texturas.totemNeon,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: texturas.totemNeon,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.12,
    }),
    valla0: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texturas.valla0,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: texturas.valla0,
      emissiveIntensity: 0.28,
      roughness: 0.35,
      metalness: 0.08,
    }),
    valla1: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texturas.valla1,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: texturas.valla1,
      emissiveIntensity: 0.28,
      roughness: 0.35,
      metalness: 0.08,
    }),
    valla2: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texturas.valla2,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: texturas.valla2,
      emissiveIntensity: 0.28,
      roughness: 0.35,
      metalness: 0.08,
    }),
    valla3: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: texturas.valla3,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: texturas.valla3,
      emissiveIntensity: 0.28,
      roughness: 0.35,
      metalness: 0.08,
    }),
  };
  // Orden de dibujo de las capas coplanares: cada capa superior se dibuja después
  const orden = {
    terreno: 0, agua: 1, manzana: 2, verde: 3, parque: 3, plaza: 4, cancha: 4,
    viaPeatonal: 4, viaJunta: 5, viaLocal: 6, viaPrincipal: 6, viaUnidireccional: 6, pastoCancha: 6, viaParche: 7, pasoCebra: 8,
    canchaMicrofutbol: 10, canchaBaloncesto: 10, bordeCancha: 10, acera: 9, sardinel: 9,
  };
  for (const [k, o] of Object.entries(orden)) if (mats[k]) mats[k].userData.orden = o;
  return mats;
}

export function disponerMaterialesMundo(mats) {
  if (!mats) return;
  mats.grafiti?.map?.dispose();
  mats.copaArbol?.customDepthMaterial?.dispose();
  for (const m of Object.values(mats)) {
    if (m && typeof m.dispose === 'function') m.dispose();
  }
}

function combinarGeometriasSimples(lista, conColor = false) {
  const pos = [];
  const norm = [];
  const uv = [];
  const col = [];

  for (const item of lista) {
    const base = item.geo.clone();
    if (!base.attributes.normal) base.computeVertexNormals();
    if (item.matriz) base.applyMatrix4(item.matriz);
    const g = base.index ? base.toNonIndexed() : base;
    if (g !== base) base.dispose();
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const u = g.attributes.uv;
    const vc = g.attributes.color;
    const cHex = item.color ?? 0xffffff;
    _colorTmp.setHex(cHex);
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      norm.push(n.getX(i), n.getY(i), n.getZ(i));
      if (u) {
        uv.push(u.getX(i), u.getY(i));
      } else {
        uv.push(0, 0);
      }
      if (conColor) {
        if (vc) {
          col.push(
            _colorTmp.r * vc.getX(i),
            _colorTmp.g * vc.getY(i),
            _colorTmp.b * vc.getZ(i)
          );
        } else {
          col.push(_colorTmp.r, _colorTmp.g, _colorTmp.b);
        }
      }
    }
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (conColor) {
    out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  }
  out.computeBoundingSphere();
  return out;
}

/**
 * Esculpe un volumen orgánico de follaje tropical (hojas en racimos irregulares)
 * con ruido trigonométrico determinista y oclusión ambiental (AO) horneada por vértice:
 * base sombreada e interior más oscuro, copa superior soleada.
 */
function crearFollajeOrganico(radio, detalle = 2, seed = 1.0, rugosidad = 0.24) {
  const geo = new THREE.IcosahedronGeometry(radio, detalle);
  const pos = geo.attributes.position;
  const colores = new Float32Array(pos.count * 3);
  const normales = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, y, z) || 1;
    const nx = x / r;
    const ny = y / r;
    const nz = z / r;
    // Dos octavas de ruido botánico irregular para romper la silueta esférica
    const n1 =
      Math.sin(nx * 4.3 + seed * 1.7) *
      Math.cos(ny * 3.8 - seed * 1.3) *
      Math.sin(nz * 4.1 + seed * 2.1);
    const n2 =
      Math.sin((nx + nz) * 7.6 + seed * 3.1) *
      Math.cos((ny - nx) * 6.9 - seed * 2.4);
    const factor = 1 + n1 * rugosidad + n2 * (rugosidad * 0.42);
    // Ligera caída natural de las ramas laterales
    const caida = ny < 0 ? 0.88 : 1.0;
    pos.setXYZ(i, x * factor, y * factor * caida, z * factor);

    // AO horneado por vértice: parte inferior sombreada (0.62) -> corona iluminada (1.08)
    const luzAltura = 0.62 + Math.max(0, Math.min(1, ny * 0.5 + 0.52)) * 0.44;
    const luzRelieve = 0.92 + Math.max(-0.1, Math.min(0.14, (n1 + n2 * 0.5) * 0.16));
    const ao = Math.min(1.12, luzAltura * luzRelieve);
    colores[i * 3] = ao;
    colores[i * 3 + 1] = ao * (0.98 + Math.max(0, ny) * 0.04);
    colores[i * 3 + 2] = ao * 0.94;
    // Normales radiales: aspecto suave con pocos polígonos
    normales[i * 3] = nx;
    normales[i * 3 + 1] = ny;
    normales[i * 3 + 2] = nz;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colores, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normales, 3));
  return geo;
}

export function crearGeometriasFloraYMobiliario() {
  // 1. Tronco esculpido con raíces abiertas y 4 ramas elegantes (sombreado suave HD)
  const trPartes = [
    {
      geo: new THREE.CylinderGeometry(0.24, 0.42, 0.75, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.37, 0),
    },
    {
      geo: new THREE.CylinderGeometry(0.17, 0.28, 2.75, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.85, 0),
    },
    {
      geo: new THREE.CylinderGeometry(0.085, 0.145, 1.75, 6),
      matriz: new THREE.Matrix4()
        .makeTranslation(0.48, 3.35, 0.24)
        .multiply(new THREE.Matrix4().makeRotationZ(-0.56))
        .multiply(new THREE.Matrix4().makeRotationX(0.22)),
    },
    {
      geo: new THREE.CylinderGeometry(0.085, 0.145, 1.65, 6),
      matriz: new THREE.Matrix4()
        .makeTranslation(-0.46, 3.28, -0.22)
        .multiply(new THREE.Matrix4().makeRotationZ(0.58))
        .multiply(new THREE.Matrix4().makeRotationX(-0.20)),
    },
    {
      geo: new THREE.CylinderGeometry(0.075, 0.125, 1.52, 6),
      matriz: new THREE.Matrix4()
        .makeTranslation(-0.20, 3.36, 0.44)
        .multiply(new THREE.Matrix4().makeRotationX(0.52)),
    },
    {
      geo: new THREE.CylinderGeometry(0.075, 0.125, 1.48, 6),
      matriz: new THREE.Matrix4()
        .makeTranslation(0.22, 3.32, -0.42)
        .multiply(new THREE.Matrix4().makeRotationX(-0.50)),
    },
  ];
  const troncoArbol = combinarGeometriasSimples(trPartes, false);
  trPartes.forEach((p) => p.geo.dispose());

  // Copa de tarjetas con hojas: cerca lleva más racimos; lejos, una silueta liviana.
  const construirCopa = (tonosVerde, coloresFlor = null, tarjetas = 20) => {
    const pos = [];
    const norm = [];
    const uv = [];
    const col = [];
    const centros = [
      [0, 4.7, 0, 1.7],
      [1.35, 4.15, 0.45, 1.25],
      [-1.28, 4.2, -0.4, 1.22],
      [-0.4, 4.25, 1.2, 1.15],
      [0.5, 4.2, -1.15, 1.12],
      [0.05, 5.35, 0.1, 1.3],
      [1.05, 4.95, -0.7, 1.0],
      [-0.95, 4.9, 0.65, 1.0],
    ];
    const ponerTarjeta = (cx, cy, cz, ancho, alto, yaw, tilt, hex, sombra) => {
      _colorTmp.setHex(hex);
      const ca = Math.cos(yaw);
      const sa = Math.sin(yaw);
      const ct = Math.cos(tilt);
      const st = Math.sin(tilt);
      const hx = ca * ancho * 0.5;
      const hz = sa * ancho * 0.5;
      const vx = -sa * st * alto * 0.5;
      const vy = ct * alto * 0.5;
      const vz = ca * st * alto * 0.5;
      const esquinas = [
        [cx - hx - vx, cy - vy, cz - hz - vz, 0, 0],
        [cx + hx - vx, cy - vy, cz + hz - vz, 1, 0],
        [cx + hx + vx, cy + vy, cz + hz + vz, 1, 1],
        [cx - hx + vx, cy + vy, cz - hz + vz, 0, 1],
      ];
      const nx = -sa;
      const ny = 0.72;
      const nz = ca;
      const nl = Math.hypot(nx, ny, nz) || 1;
      const idx = [0, 1, 2, 0, 2, 3];
      for (const i of idx) {
        const e = esquinas[i];
        pos.push(e[0], e[1], e[2]);
        norm.push(nx / nl, ny / nl, nz / nl);
        uv.push(e[3], e[4]);
        col.push(_colorTmp.r * sombra, _colorTmp.g * sombra, _colorTmp.b * sombra);
      }
    };
    for (let i = 0; i < tarjetas; i++) {
      const c = centros[i % centros.length];
      const giro = i * 2.399;
      const ox = Math.cos(giro) * c[3] * 0.35;
      const oz = Math.sin(giro) * c[3] * 0.35;
      const tono = tonosVerde[i % tonosVerde.length];
      const sombra = 0.92 + (i % 5) * 0.016;
      ponerTarjeta(c[0] + ox, c[1] + ((i % 3) - 1) * 0.18, c[2] + oz, 2.05 + (i % 3) * 0.24, 1.78, giro, 0.22 + (i % 4) * 0.1, tono, sombra);
    }
    if (coloresFlor && coloresFlor.length) {
      const flores = Math.max(4, Math.round(tarjetas * 0.45));
      for (let i = 0; i < flores; i++) {
        const a = i * 2.15;
        ponerTarjeta(Math.cos(a) * 1.35, 4.55 + (i % 3) * 0.28, Math.sin(a) * 1.25, 0.72, 0.62, a, 0.2, coloresFlor[i % coloresFlor.length], 1);
      }
    }
    // Núcleo opaco: tapa los huecos de las tarjetas y mantiene la copa legible desde el aire.
    const nucleos = tarjetas > 10
      ? [
          [0, 4.7, 0, 1.05, 0.52, 0.98],
          [0.7, 4.4, 0.28, 0.72, 0.42, 0.68],
          [-0.66, 4.42, -0.24, 0.7, 0.4, 0.66],
        ]
      : [[0, 4.62, 0, 1.15, 0.55, 1.05]];
    _colorTmp.setHex(tonosVerde[0]);
    for (let n = 0; n < nucleos.length; n++) {
      const [nx, ny, nz, sx, sy, sz] = nucleos[n];
      const bola = crearFollajeOrganico(1, tarjetas > 10 ? 1 : 0, 3.1 + n, 0.2);
      bola.scale(sx, sy, sz);
      bola.translate(nx, ny, nz);
      const bp = bola.attributes.position;
      const bn = bola.attributes.normal;
      for (let i = 0; i < bp.count; i++) {
        pos.push(bp.getX(i), bp.getY(i), bp.getZ(i));
        norm.push(bn.getX(i), bn.getY(i), bn.getZ(i));
        uv.push(0.5, 0.5);
        col.push(Math.min(1, _colorTmp.r * 1.15), Math.min(1, _colorTmp.g * 1.08), Math.min(1, _colorTmp.b * 1.05));
      }
      bola.dispose();
    }
    const res = new THREE.BufferGeometry();
    res.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    res.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    res.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    res.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    res.computeBoundingSphere();
    return res;
  };

  // Árbol verde frondoso de samán / cañaguate (tonos botánicos naturales, menos saturados)
  // Tinte claro: la textura ya trae el verde; multiplicar por un verde oscuro apagaba la copa.
  const copaArbol = construirCopa([0xd5efc4, 0xc4e6b0, 0xe4f6d2, 0xb7dea4], null, 26);
  // Árboles florecidos emblemáticos de Casanare (Araguaney dorado, Ocobo rosa, Acacia coral, Guayacán lila)
  const copaAraguaney = construirCopa(
    [0xd5efc4, 0xc4e6b0, 0xe4f6d2, 0xb7dea4],
    [0xf2c12e, 0xf8d75c, 0xdba018],
    20
  );
  const copaOcobo = construirCopa(
    [0xd2edc0, 0xc2e4ae, 0xe2f4d0, 0xb4dba2],
    [0xea6aa9, 0xf498c5, 0xcf4c8f],
    20
  );
  const copaAcacia = construirCopa(
    [0xd4eec2, 0xc3e5af, 0xe3f5d1, 0xb6dca3],
    [0xe85a3a, 0xf28246, 0xcf3f2a],
    20
  );
  const copaGuayacan = construirCopa(
    [0xd2edc0, 0xc2e4ae, 0xe2f4d0, 0xb4dba2],
    [0xb274e8, 0xcca0f4, 0x8f4fd4],
    20
  );

  // Lejos: pocas tarjetas de hoja, sin el volumen de bola.
  const copasLejanas = {
    copaArbol: construirCopa([0xd8f0c8, 0xc6e8b4], null, 8),
    copaAraguaney: construirCopa([0xd8f0c8, 0xc6e8b4], [0xf2c12e], 8),
    copaOcobo: construirCopa([0xd4eec4, 0xc2e4b0], [0xea6aa9], 8),
    copaAcacia: construirCopa([0xd6efc6, 0xc4e6b2], [0xe85a3a], 8),
    copaGuayacan: construirCopa([0xd4eec4, 0xc2e4b0], [0xb274e8], 8),
  };

  // Alcorque decorativo circular con ladrillo y florecillas alrededor del tronco
  const alcPartes = [
    {
      geo: new THREE.TorusGeometry(0.76, 0.11, 4, 10),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 0.10, 0)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
      color: 0xc26942,
    },
    {
      geo: new THREE.CylinderGeometry(0.68, 0.68, 0.08, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.05, 0),
      color: 0x4d3828,
    },
  ];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    alcPartes.push({
      geo: new THREE.OctahedronGeometry(0.11, 0),
      matriz: new THREE.Matrix4().makeTranslation(Math.cos(a) * 0.52, 0.18, Math.sin(a) * 0.52),
      color: i % 3 === 0 ? 0xffcf36 : i % 3 === 1 ? 0xff5a9c : 0xfbf4d8,
    });
  }
  const alcorqueArbol = combinarGeometriasSimples(alcPartes, true);
  alcPartes.forEach((p) => p.geo.dispose());

  // 2. Palma real / moriche elegante con 12 pencas arqueadas en dos pisos
  const troncoPalma = new THREE.CylinderGeometry(0.13, 0.27, 7.0, 5, 4);
  troncoPalma.translate(0, 3.5, 0);
  const posTr = troncoPalma.attributes.position;
  for (let i = 0; i < posTr.count; i++) {
    const y = posTr.getY(i);
    const t = y / 7.0;
    const xDesp = Math.sin(t * Math.PI * 0.65) * 0.52;
    posTr.setX(i, posTr.getX(i) + xDesp);
  }
  troncoPalma.computeVertexNormals();
  troncoPalma.computeBoundingSphere();

  const posP = [];
  const normP = [];
  const hojas = 12;
  const cxTop = Math.sin(Math.PI * 0.65) * 0.52;
  const cyTop = 6.92;
  for (let i = 0; i < hojas; i++) {
    const piso = i % 2;
    const ang = (i / hojas) * Math.PI * 2 + piso * 0.16;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const lx = -sa;
    const lz = ca;
    const altoExtra = piso === 0 ? 0.52 : 0.08;
    const alcance = piso === 0 ? 3.15 : 3.65;

    const addTri = (a, b, c) => {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      if (ny < 0) {
        posP.push(...a, ...c, ...b);
        normP.push(-nx, -ny, -nz, -nx, -ny, -nz, -nx, -ny, -nz);
      } else {
        posP.push(...a, ...b, ...c);
        normP.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      }
    };
    // Raquis arqueado y folíolos laterales, en lugar de una penca plana.
    const pasos = 6;
    let prev = [cxTop, cyTop, 0];
    for (let k = 1; k <= pasos; k++) {
      const t = k / pasos;
      const caida = t * t;
      const sx = cxTop + ca * alcance * t;
      const sy = cyTop + (0.95 + altoExtra) * Math.sin(t * Math.PI) - caida * 1.55;
      const sz = sa * alcance * t;
      const aqui = [sx, sy, sz];
      const ancho = 0.07 * (1 - t * 0.4);
      addTri(
        [prev[0] + lx * ancho, prev[1], prev[2] + lz * ancho],
        [aqui[0] + lx * ancho * 0.6, aqui[1], aqui[2] + lz * ancho * 0.6],
        [aqui[0] - lx * ancho * 0.6, aqui[1], aqui[2] - lz * ancho * 0.6]
      );
      addTri(
        [prev[0] + lx * ancho, prev[1], prev[2] + lz * ancho],
        [aqui[0] - lx * ancho * 0.6, aqui[1], aqui[2] - lz * ancho * 0.6],
        [prev[0] - lx * ancho, prev[1], prev[2] - lz * ancho]
      );
      if (k < pasos) {
        const largo = 0.62 * (1 - t * 0.35);
        const caidaHoja = 0.22 + t * 0.38;
        const izq = [sx + lx * largo, sy - caidaHoja, sz + lz * largo];
        const der = [sx - lx * largo, sy - caidaHoja, sz - lz * largo];
        const baseL = [sx + lx * 0.04, sy, sz + lz * 0.04];
        const puntaL = [sx + ca * 0.18 + lx * largo * 0.72, sy - caidaHoja - 0.12, sz + sa * 0.18 + lz * largo * 0.72];
        addTri(baseL, izq, puntaL);
        addTri(baseL, puntaL, der);
      }
      prev = aqui;
    }
  }
  const copaPalma = new THREE.BufferGeometry();
  copaPalma.setAttribute('position', new THREE.Float32BufferAttribute(posP, 3));
  copaPalma.setAttribute('normal', new THREE.Float32BufferAttribute(normP, 3));
  copaPalma.computeBoundingSphere();

  // Poste de alumbrado público con cruceta para cableado aéreo + brazo de farol LED
  const farolaPartes = [
    {
      geo: new THREE.CylinderGeometry(0.14, 0.19, 0.58, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.29, 0),
    },
    {
      geo: new THREE.CylinderGeometry(0.068, 0.115, 6.5, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 3.68, 0),
    },
    // Cruceta de aisladores para tendido de cables eléctricos entre postes
    {
      geo: new THREE.BoxGeometry(0.09, 0.09, 1.15),
      matriz: new THREE.Matrix4().makeTranslation(0, 6.18, 0),
    },
    {
      geo: new THREE.CylinderGeometry(0.045, 0.045, 0.14, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 6.28, -0.44),
    },
    {
      geo: new THREE.CylinderGeometry(0.045, 0.045, 0.14, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 6.28, 0.44),
    },
    // Brazo curvo hacia la calzada
    {
      geo: new THREE.CylinderGeometry(0.045, 0.055, 1.65, 6),
      matriz: new THREE.Matrix4()
        .makeTranslation(0.72, 7.02, 0)
        .multiply(new THREE.Matrix4().makeRotationZ(-1.38)),
    },
  ];
  const posteFarola = combinarGeometriasSimples(farolaPartes, false);
  farolaPartes.forEach((p) => p.geo.dispose());

  const cabezaFarola = new THREE.BoxGeometry(0.64, 0.13, 0.28);
  cabezaFarola.translate(1.48, 7.12, 0);

  // Halo luminoso cálido proyectado en el suelo bajo cada farol durante la noche
  const haloFarola = new THREE.PlaneGeometry(13.5, 13.5);
  haloFarola.rotateX(-Math.PI * 0.5);
  haloFarola.translate(1.45, 0.08, 0);

  // Banca clásica de parque con listones de madera cálida y estructura en hierro forjado oscuro
  const bancaPartes = [
    {
      geo: new THREE.BoxGeometry(1.88, 0.06, 0.20),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.46, 0.12),
      color: 0x9c663b,
    },
    {
      geo: new THREE.BoxGeometry(1.88, 0.06, 0.20),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.46, -0.11),
      color: 0x8a5730,
    },
    {
      geo: new THREE.BoxGeometry(1.88, 0.15, 0.055),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 0.72, -0.24)
        .multiply(new THREE.Matrix4().makeRotationX(-0.18)),
      color: 0x9c663b,
    },
    {
      geo: new THREE.BoxGeometry(1.88, 0.14, 0.055),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 0.90, -0.27)
        .multiply(new THREE.Matrix4().makeRotationX(-0.18)),
      color: 0x8a5730,
    },
  ];
  for (const sx of [-0.78, 0.78]) {
    bancaPartes.push(
      {
        geo: new THREE.BoxGeometry(0.08, 0.46, 0.48),
        matriz: new THREE.Matrix4().makeTranslation(sx, 0.23, 0),
        color: 0x222930,
      },
      {
        geo: new THREE.BoxGeometry(0.07, 0.54, 0.07),
        matriz: new THREE.Matrix4()
          .makeTranslation(sx, 0.72, -0.24)
          .multiply(new THREE.Matrix4().makeRotationX(-0.18)),
        color: 0x222930,
      },
      {
        geo: new THREE.BoxGeometry(0.07, 0.06, 0.46),
        matriz: new THREE.Matrix4().makeTranslation(sx, 0.65, -0.02),
        color: 0x222930,
      }
    );
  }
  const bancaParque = combinarGeometriasSimples(bancaPartes, true);
  bancaPartes.forEach((p) => p.geo.dispose());

  // 5. Equipos de azotea colombiana: tanque elevado de agua (azul/negro) en base metálica + unidad HVAC
  const azoteaPartes = [
    // Unidad de aire acondicionado / cuarto técnico en concreto claro
    {
      geo: new THREE.BoxGeometry(1.45, 0.78, 1.18),
      matriz: new THREE.Matrix4().makeTranslation(-0.62, 0.39, -0.04),
      color: 0xcbd2d8,
    },
    // Rejilla frontal del condensador
    {
      geo: new THREE.BoxGeometry(0.62, 0.52, 0.08),
      matriz: new THREE.Matrix4().makeTranslation(-0.62, 0.42, 0.56),
      color: 0x3b434b,
    },
    // Base metálica elevada del tanque de agua
    {
      geo: new THREE.BoxGeometry(1.12, 0.1, 1.12),
      matriz: new THREE.Matrix4().makeTranslation(0.95, 0.62, 0.22),
      color: 0x525a62,
    },
    {
      geo: new THREE.BoxGeometry(0.1, 0.62, 0.1),
      matriz: new THREE.Matrix4().makeTranslation(0.48, 0.31, -0.24),
      color: 0x454d55,
    },
    {
      geo: new THREE.BoxGeometry(0.1, 0.62, 0.1),
      matriz: new THREE.Matrix4().makeTranslation(1.42, 0.31, -0.24),
      color: 0x454d55,
    },
    {
      geo: new THREE.BoxGeometry(0.1, 0.62, 0.1),
      matriz: new THREE.Matrix4().makeTranslation(0.48, 0.31, 0.68),
      color: 0x454d55,
    },
    {
      geo: new THREE.BoxGeometry(0.1, 0.62, 0.1),
      matriz: new THREE.Matrix4().makeTranslation(1.42, 0.31, 0.68),
      color: 0x454d55,
    },
    // Tanque elevado clásico colombiano (polietileno azul oscuro con tapa)
    {
      geo: new THREE.CylinderGeometry(0.56, 0.62, 1.12, 6),
      matriz: new THREE.Matrix4().makeTranslation(0.95, 1.22, 0.22),
      color: 0x1e5c8a,
    },
    {
      geo: new THREE.CylinderGeometry(0.32, 0.54, 0.2, 6),
      matriz: new THREE.Matrix4().makeTranslation(0.95, 1.86, 0.22),
      color: 0x184b72,
    },
  ];
  const equipoTecho = combinarGeometriasSimples(azoteaPartes, true);
  azoteaPartes.forEach((p) => p.geo.dispose());

  // 6. Estación / Sitio de Repartidores a Domicilio (pérgola moderna + casilleros + 2 motos de reparto + repartidor)
  const domPartes = [
    // Base demarcada de bahía de domicilios (borde naranja/gris)
    {
      geo: new THREE.BoxGeometry(4.2, 0.06, 2.2),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.03, 0),
      color: 0x2c343e,
    },
    {
      geo: new THREE.BoxGeometry(4.0, 0.07, 0.14),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.04, 1.02),
      color: 0xff6a1f,
    },
    // Pilares metálicos traseros y cubierta inclinada moderna
    {
      geo: new THREE.BoxGeometry(0.14, 2.65, 0.14),
      matriz: new THREE.Matrix4().makeTranslation(-1.85, 1.35, -0.82),
      color: 0x262d36,
    },
    {
      geo: new THREE.BoxGeometry(0.14, 2.65, 0.14),
      matriz: new THREE.Matrix4().makeTranslation(1.85, 1.35, -0.82),
      color: 0x262d36,
    },
    {
      geo: new THREE.BoxGeometry(4.3, 0.14, 2.15),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 2.74, 0.04)
        .multiply(new THREE.Matrix4().makeRotationX(0.08)),
      color: 0x252c35,
    },
    {
      geo: new THREE.BoxGeometry(4.34, 0.07, 0.16),
      matriz: new THREE.Matrix4().makeTranslation(0, 2.66, 1.08),
      color: 0xff621f,
    },
    // Casillero inteligente / mostrador de recogida de pedidos
    {
      geo: new THREE.BoxGeometry(1.15, 1.85, 0.56),
      matriz: new THREE.Matrix4().makeTranslation(-1.22, 0.96, -0.45),
      color: 0xff6622,
    },
    {
      geo: new THREE.BoxGeometry(0.95, 0.42, 0.58),
      matriz: new THREE.Matrix4().makeTranslation(-1.22, 1.32, -0.44),
      color: 0x162534,
    },
  ];
  // Las motos de la bahía se dibujan con el GLB de reparto, no con cajas.
  // Repartidor esperando pedido junto al casillero (con maleta térmica en la espalda)
  domPartes.push(
    {
      geo: new THREE.CylinderGeometry(0.16, 0.14, 0.52, 6),
      matriz: new THREE.Matrix4().makeTranslation(-0.48, 1.15, -0.20),
      color: 0xff621f,
    },
    {
      geo: new THREE.CylinderGeometry(0.14, 0.12, 0.80, 6),
      matriz: new THREE.Matrix4().makeTranslation(-0.48, 0.45, -0.20),
      color: 0x22364a,
    },
    {
      geo: new THREE.SphereGeometry(0.145, 6, 4),
      matriz: new THREE.Matrix4().makeTranslation(-0.48, 1.56, -0.20),
      color: 0x1e242c,
    },
    {
      geo: new THREE.BoxGeometry(0.38, 0.42, 0.30),
      matriz: new THREE.Matrix4().makeTranslation(-0.48, 1.22, -0.44),
      color: 0xff5e1a,
    }
  );
  const estacionDomicilios = combinarGeometriasSimples(domPartes, true);
  domPartes.forEach((p) => p.geo.dispose());

  // Letrero luminoso frontal "DOMICILIOS" sobre la cubierta
  const letreroDomicilios = new THREE.BoxGeometry(3.4, 0.78, 0.16);
  letreroDomicilios.translate(0, 3.16, 0.96);

  // 7. Semáforo moderno de brazo en voladizo (mástil + cabezal + 3 luces LED)
  const semPostePartes = [
    {
      geo: new THREE.CylinderGeometry(0.14, 0.18, 0.48, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.24, 0),
      color: 0x2a3138,
    },
    {
      geo: new THREE.CylinderGeometry(0.09, 0.13, 5.4, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 2.9, 0),
      color: 0x262c33,
    },
    {
      geo: new THREE.CylinderGeometry(0.065, 0.085, 3.6, 6),
      matriz: new THREE.Matrix4()
        .makeTranslation(1.75, 5.48, 0)
        .multiply(new THREE.Matrix4().makeRotationZ(Math.PI * 0.5)),
      color: 0x262c33,
    },
    // Cajas de cabezales (superior en brazo + auxiliar en poste)
    {
      geo: new THREE.BoxGeometry(0.36, 1.02, 0.34),
      matriz: new THREE.Matrix4().makeTranslation(2.95, 5.20, 0),
      color: 0x181c22,
    },
    {
      geo: new THREE.BoxGeometry(0.30, 0.86, 0.28),
      matriz: new THREE.Matrix4().makeTranslation(0.24, 3.45, 0),
      color: 0x181c22,
    },
  ];
  const semaforoPoste = combinarGeometriasSimples(semPostePartes, true);
  semPostePartes.forEach((p) => p.geo.dispose());

  // Lentes independientes del semáforo (Rojo, Amarillo, Verde) para ciclo funcional real
  const construirLenteSemaforo = (yOff) => {
    const partes = [
      {
        geo: new THREE.OctahedronGeometry(0.11, 0),
        matriz: new THREE.Matrix4().makeTranslation(2.95, 5.20 + yOff, -0.18),
      },
      {
        geo: new THREE.OctahedronGeometry(0.11, 0),
        matriz: new THREE.Matrix4().makeTranslation(2.95, 5.20 + yOff, 0.18),
      },
      {
        geo: new THREE.SphereGeometry(0.088, 6, 4),
        matriz: new THREE.Matrix4().makeTranslation(0.24, 3.45 + yOff * 0.85, 0.15),
      },
      {
        geo: new THREE.SphereGeometry(0.088, 6, 4),
        matriz: new THREE.Matrix4().makeTranslation(0.24, 3.45 + yOff * 0.85, -0.15),
      },
    ];
    const g = combinarGeometriasSimples(partes, false);
    partes.forEach((p) => p.geo.dispose());
    return g;
  };
  const semaforoLuzRoja = construirLenteSemaforo(0.30);
  const semaforoLuzAmarilla = construirLenteSemaforo(0.0);
  const semaforoLuzVerde = construirLenteSemaforo(-0.30);

  // Poste metálico y placa frontal para señales verticales reglamentarias colombianas
  const senalPostePartes = [
    {
      geo: new THREE.CylinderGeometry(0.07, 0.10, 0.24, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.12, 0),
      color: 0x7b8288,
    },
    {
      geo: new THREE.CylinderGeometry(0.036, 0.040, 2.55, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.38, 0),
      color: 0xbac3cb,
    },
    {
      geo: new THREE.BoxGeometry(0.76, 0.76, 0.035),
      matriz: new THREE.Matrix4().makeTranslation(0, 2.52, 0.015),
      color: 0xcfd6dc,
    },
  ];
  const posteSenal = combinarGeometriasSimples(senalPostePartes, true);
  senalPostePartes.forEach((p) => p.geo.dispose());

  const placaSenal = new THREE.PlaneGeometry(0.86, 0.86);
  placaSenal.translate(0, 2.52, 0.048);

  // 8. Paradero de transporte urbano moderno (cubierta + panel trasero + banca)
  const parPartes = [
    {
      geo: new THREE.BoxGeometry(3.8, 0.10, 1.75),
      matriz: new THREE.Matrix4().makeTranslation(0, 2.58, 0.08),
      color: 0x232b34,
    },
    {
      geo: new THREE.BoxGeometry(3.82, 0.06, 0.12),
      matriz: new THREE.Matrix4().makeTranslation(0, 2.52, 0.92),
      color: 0x2ad4c8,
    },
    {
      geo: new THREE.BoxGeometry(0.11, 2.55, 0.11),
      matriz: new THREE.Matrix4().makeTranslation(-1.72, 1.28, -0.64),
      color: 0x2b333d,
    },
    {
      geo: new THREE.BoxGeometry(0.11, 2.55, 0.11),
      matriz: new THREE.Matrix4().makeTranslation(1.72, 1.28, -0.64),
      color: 0x2b333d,
    },
    {
      geo: new THREE.BoxGeometry(3.32, 1.78, 0.06),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.32, -0.64),
      color: 0x3b6075,
    },
    {
      geo: new THREE.BoxGeometry(2.35, 0.09, 0.44),
      matriz: new THREE.Matrix4().makeTranslation(-0.22, 0.48, -0.34),
      color: 0x9b683e,
    },
  ];
  const paraderoBus = combinarGeometriasSimples(parPartes, true);
  parPartes.forEach((p) => p.geo.dispose());

  // 9. Terraza callejera / sombrilla tropical con mesa y sillas (escenas de plaza estilo GTA VI)
  const terPartes = [
    {
      geo: new THREE.CylinderGeometry(0.045, 0.055, 2.45, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.22, 0),
      color: 0xd8dce0,
    },
    {
      geo: new THREE.ConeGeometry(1.52, 0.52, 8),
      matriz: new THREE.Matrix4().makeTranslation(0, 2.42, 0),
      color: 0xf46052,
    },
    {
      geo: new THREE.CylinderGeometry(0.56, 0.56, 0.07, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.78, 0),
      color: 0xf2ebe0,
    },
    {
      geo: new THREE.CylinderGeometry(0.28, 0.34, 0.08, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.04, 0),
      color: 0x2a3038,
    },
  ];
  for (const sx of [-0.74, 0.74]) {
    terPartes.push(
      {
        geo: new THREE.BoxGeometry(0.42, 0.06, 0.42),
        matriz: new THREE.Matrix4().makeTranslation(sx, 0.46, 0),
        color: 0x26a89c,
      },
      {
        geo: new THREE.BoxGeometry(0.07, 0.46, 0.40),
        matriz: new THREE.Matrix4().makeTranslation(sx * 1.24, 0.68, 0),
        color: 0x26a89c,
      },
      {
        geo: new THREE.CylinderGeometry(0.04, 0.04, 0.46, 6),
        matriz: new THREE.Matrix4().makeTranslation(sx, 0.23, 0),
        color: 0x2a3038,
      }
    );
  }
  const terrazaSombrilla = combinarGeometriasSimples(terPartes, true);
  terPartes.forEach((p) => p.geo.dispose());

  // 10. Tótem luminoso tropical neón (estructura + pantalla vertical)
  const totBasePartes = [
    {
      geo: new THREE.BoxGeometry(1.65, 0.46, 0.52),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.23, 0),
      color: 0x1c222b,
    },
    {
      geo: new THREE.BoxGeometry(1.48, 3.35, 0.34),
      matriz: new THREE.Matrix4().makeTranslation(0, 2.12, 0),
      color: 0x242c37,
    },
  ];
  const totemBase = combinarGeometriasSimples(totBasePartes, true);
  totBasePartes.forEach((p) => p.geo.dispose());

  const totemPanel = new THREE.BoxGeometry(1.34, 2.95, 0.38);
  totemPanel.translate(0, 2.16, 0);

  // 11. Hidrante rojo urbano y caneca moderna
  const hidrPartes = [
    {
      geo: new THREE.CylinderGeometry(0.14, 0.17, 0.64, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.32, 0),
      color: 0xd92824,
    },
    {
      geo: new THREE.SphereGeometry(0.15, 6, 4),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.66, 0),
      color: 0xd92824,
    },
    {
      geo: new THREE.CylinderGeometry(0.06, 0.06, 0.38, 6),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 0.46, 0)
        .multiply(new THREE.Matrix4().makeRotationZ(Math.PI * 0.5)),
      color: 0xd8dfe6,
    },
  ];
  const hidrante = combinarGeometriasSimples(hidrPartes, true);
  hidrPartes.forEach((p) => p.geo.dispose());

  // 12. Sillas de parque con mesa de encuentro / ajedrez en concreto y madera
  const sillaPartes = [
    // Mesa circular central de concreto pulido
    {
      geo: new THREE.CylinderGeometry(0.14, 0.18, 0.74, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.37, 0),
      color: 0x3b434b,
    },
    {
      geo: new THREE.CylinderGeometry(0.56, 0.56, 0.08, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.76, 0),
      color: 0xe3dcd0,
    },
    {
      geo: new THREE.BoxGeometry(0.54, 0.02, 0.54),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.81, 0),
      color: 0x26313a,
    },
  ];
  for (const angS of [0, Math.PI * 0.5, Math.PI, Math.PI * 1.5]) {
    const cx = Math.cos(angS) * 0.96;
    const cz = Math.sin(angS) * 0.96;
    const mBase = new THREE.Matrix4()
      .makeTranslation(cx, 0, cz)
      .multiply(new THREE.Matrix4().makeRotationY(-angS + Math.PI * 0.5));
    sillaPartes.push(
      {
        geo: new THREE.BoxGeometry(0.52, 0.07, 0.44),
        matriz: mBase.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.45, 0)),
        color: 0xa66a3c,
      },
      {
        geo: new THREE.BoxGeometry(0.52, 0.34, 0.06),
        matriz: mBase.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.66, -0.20)),
        color: 0x945c32,
      },
      {
        geo: new THREE.CylinderGeometry(0.055, 0.07, 0.44, 6),
        matriz: mBase.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.22, 0)),
        color: 0x232a32,
      }
    );
  }
  const sillaParque = combinarGeometriasSimples(sillaPartes, true);
  sillaPartes.forEach((p) => p.geo.dispose());

  // 13. Parque infantil completo (base caucho/arena, torre con rodadero/tobogán y columpio doble)
  const infPartes = [
    // Zona amortiguadora de arena/caucho seguro
    {
      geo: new THREE.BoxGeometry(6.6, 0.08, 4.6),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.04, 0),
      color: 0xd9c296,
    },
    {
      geo: new THREE.BoxGeometry(6.74, 0.14, 0.14),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.07, 2.3),
      color: 0x3b8662,
    },
    {
      geo: new THREE.BoxGeometry(6.74, 0.14, 0.14),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.07, -2.3),
      color: 0x3b8662,
    },
    // Torre de juegos (-1.6, 0) con 4 postes, plataforma, barandas, escalera y techo a dos aguas
    {
      geo: new THREE.BoxGeometry(1.55, 0.12, 1.55),
      matriz: new THREE.Matrix4().makeTranslation(-1.65, 1.48, 0),
      color: 0xe6882e,
    },
    {
      geo: new THREE.ConeGeometry(1.38, 0.96, 4),
      matriz: new THREE.Matrix4()
        .makeTranslation(-1.65, 3.35, 0)
        .multiply(new THREE.Matrix4().makeRotationY(Math.PI * 0.25)),
      color: 0xe43f3a,
    },
    // Rodadero / tobogán colorido saliendo hacia +Z
    {
      geo: new THREE.BoxGeometry(0.66, 0.08, 2.45),
      matriz: new THREE.Matrix4()
        .makeTranslation(-1.65, 0.80, 1.62)
        .multiply(new THREE.Matrix4().makeRotationX(0.58)),
      color: 0xf4c42e,
    },
    {
      geo: new THREE.BoxGeometry(0.07, 0.24, 2.45),
      matriz: new THREE.Matrix4()
        .makeTranslation(-1.98, 0.88, 1.62)
        .multiply(new THREE.Matrix4().makeRotationX(0.58)),
      color: 0x2682d9,
    },
    {
      geo: new THREE.BoxGeometry(0.07, 0.24, 2.45),
      matriz: new THREE.Matrix4()
        .makeTranslation(-1.32, 0.88, 1.62)
        .multiply(new THREE.Matrix4().makeRotationX(0.58)),
      color: 0x2682d9,
    },
    // Escalera trasera hacia la plataforma
    {
      geo: new THREE.BoxGeometry(0.62, 1.65, 0.08),
      matriz: new THREE.Matrix4()
        .makeTranslation(-1.65, 0.78, -1.08)
        .multiply(new THREE.Matrix4().makeRotationX(-0.34)),
      color: 0x2aa86b,
    },
  ];
  for (const [px, pz] of [[-2.35, -0.70], [-0.95, -0.70], [-2.35, 0.70], [-0.95, 0.70]]) {
    infPartes.push({
      geo: new THREE.CylinderGeometry(0.065, 0.065, 2.95, 6),
      matriz: new THREE.Matrix4().makeTranslation(px, 1.48, pz),
      color: 0x1d6fc4,
    });
  }
  // Pórtico de columpio doble (+1.35, 0)
  infPartes.push({
    geo: new THREE.CylinderGeometry(0.065, 0.065, 2.9, 6),
    matriz: new THREE.Matrix4()
      .makeTranslation(1.45, 2.55, 0)
      .multiply(new THREE.Matrix4().makeRotationZ(Math.PI * 0.5)),
    color: 0xe8483c,
  });
  for (const sx of [0.10, 2.80]) {
    for (const [sz, rotX] of [[-0.65, 0.26], [0.65, -0.26]]) {
      infPartes.push({
        geo: new THREE.CylinderGeometry(0.055, 0.06, 2.7, 6),
        matriz: new THREE.Matrix4()
          .makeTranslation(sx, 1.32, sz)
          .multiply(new THREE.Matrix4().makeRotationX(rotX)),
        color: 0x2079cc,
      });
    }
  }
  // 2 columpios con cadenas metálicas y asientos
  for (const [cx, colAs] of [[0.92, 0xf5be2a], [1.98, 0x24b47e]]) {
    for (const dx of [-0.22, 0.22]) {
      infPartes.push({
        geo: new THREE.CylinderGeometry(0.016, 0.016, 1.92, 5),
        matriz: new THREE.Matrix4().makeTranslation(cx + dx, 1.56, 0),
        color: 0xcfd6de,
      });
    }
    infPartes.push({
      geo: new THREE.BoxGeometry(0.52, 0.06, 0.24),
      matriz: new THREE.Matrix4().makeTranslation(cx, 0.58, 0),
      color: colAs,
    });
  }
  const parqueInfantil = combinarGeometriasSimples(infPartes, true);
  infPartes.forEach((p) => p.geo.dispose());

  // 14. Canecas de basura / Punto ecológico urbano (verde, blanca y negra con techo)
  const canPartes = [
    {
      geo: new THREE.BoxGeometry(1.48, 0.07, 0.56),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.035, 0),
      color: 0x38414a,
    },
    {
      geo: new THREE.BoxGeometry(0.07, 1.48, 0.07),
      matriz: new THREE.Matrix4().makeTranslation(-0.68, 0.74, -0.18),
      color: 0x2b333c,
    },
    {
      geo: new THREE.BoxGeometry(0.07, 1.48, 0.07),
      matriz: new THREE.Matrix4().makeTranslation(0.68, 0.74, -0.18),
      color: 0x2b333c,
    },
    {
      geo: new THREE.BoxGeometry(1.56, 0.06, 0.68),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 1.50, 0.02)
        .multiply(new THREE.Matrix4().makeRotationX(0.09)),
      color: 0x232b34,
    },
  ];
  for (const [cx, col] of [[-0.44, 0x239b56], [0, 0xeef2f5], [0.44, 0x242a30]]) {
    canPartes.push(
      {
        geo: new THREE.CylinderGeometry(0.18, 0.15, 0.74, 6),
        matriz: new THREE.Matrix4().makeTranslation(cx, 0.44, 0.04),
        color: col,
      },
      {
        geo: new THREE.CylinderGeometry(0.19, 0.19, 0.07, 6),
        matriz: new THREE.Matrix4().makeTranslation(cx, 0.84, 0.04),
        color: 0x1c2228,
      }
    );
  }
  const canecaBasura = combinarGeometriasSimples(canPartes, true);
  canPartes.forEach((p) => p.geo.dispose());

  // 15. Dispensador / bebedero público de agua (acero inoxidable con doble poceta)
  const bebPartes = [
    {
      geo: new THREE.CylinderGeometry(0.32, 0.36, 0.08, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.04, 0),
      color: 0x707880,
    },
    // Columna principal de acero inoxidable
    {
      geo: new THREE.CylinderGeometry(0.16, 0.18, 0.96, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.52, 0),
      color: 0xcfd6dc,
    },
    // Poceta superior y espejo de agua azul
    {
      geo: new THREE.CylinderGeometry(0.28, 0.19, 0.14, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.02, 0),
      color: 0xdce2e8,
    },
    {
      geo: new THREE.CylinderGeometry(0.21, 0.21, 0.04, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.08, 0),
      color: 0x3ec6e8,
    },
    // Grifo vertical y boquilla
    {
      geo: new THREE.CylinderGeometry(0.025, 0.03, 0.18, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.16, -0.14),
      color: 0xe6ecf0,
    },
    {
      geo: new THREE.BoxGeometry(0.08, 0.05, 0.08),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.04, 0.24),
      color: 0x1f87cc,
    },
    // Poceta lateral baja accesible (niños / mascotas)
    {
      geo: new THREE.CylinderGeometry(0.20, 0.15, 0.12, 6),
      matriz: new THREE.Matrix4().makeTranslation(0.32, 0.56, 0),
      color: 0xdce2e8,
    },
    {
      geo: new THREE.CylinderGeometry(0.14, 0.14, 0.03, 6),
      matriz: new THREE.Matrix4().makeTranslation(0.32, 0.62, 0),
      color: 0x3ec6e8,
    },
    {
      geo: new THREE.BoxGeometry(0.22, 0.07, 0.10),
      matriz: new THREE.Matrix4().makeTranslation(0.18, 0.54, 0),
      color: 0xbac3cb,
    },
  ];
  const dispensadorAgua = combinarGeometriasSimples(bebPartes, true);
  bebPartes.forEach((p) => p.geo.dispose());

  // 16. Arbusto tropical ornamental orgánico de parque (follaje esculpido con AO horneado)
  const arbPartes = [
    {
      geo: crearFollajeOrganico(0.56, 0, 21.4, 0.28),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 0.36, 0)
        .multiply(new THREE.Matrix4().makeScale(1.28, 0.68, 1.18)),
      color: 0x336932,
    },
    {
      geo: crearFollajeOrganico(0.42, 0, 22.9, 0.3),
      matriz: new THREE.Matrix4()
        .makeTranslation(0.44, 0.28, 0.18)
        .multiply(new THREE.Matrix4().makeRotationY(1.1))
        .multiply(new THREE.Matrix4().makeScale(1.12, 0.64, 1.04)),
      color: 0x457d3b,
    },
    {
      geo: crearFollajeOrganico(0.39, 0, 24.3, 0.28),
      matriz: new THREE.Matrix4()
        .makeTranslation(-0.38, 0.26, -0.22)
        .multiply(new THREE.Matrix4().makeRotationY(2.6))
        .multiply(new THREE.Matrix4().makeScale(1.08, 0.62, 1.12)),
      color: 0x2a592b,
    },
    {
      geo: crearFollajeOrganico(0.32, 0, 25.8, 0.32),
      matriz: new THREE.Matrix4()
        .makeTranslation(-0.18, 0.44, 0.28)
        .multiply(new THREE.Matrix4().makeScale(1.14, 0.56, 1.05)),
      color: 0x518b42,
    },
  ];
  for (const [fx, fy, fz, colF, sF] of [
    [0.16, 0.68, 0.16, 0xe8649b, 31.1],
    [-0.24, 0.64, -0.08, 0xf2c23a, 32.7],
    [0.48, 0.5, 0.26, 0xe46244, 34.2],
  ]) {
    arbPartes.push({
      geo: crearFollajeOrganico(0.11, 0, sF, 0.35),
      matriz: new THREE.Matrix4()
        .makeTranslation(fx, fy, fz)
        .multiply(new THREE.Matrix4().makeScale(1.25, 0.55, 1.2)),
      color: colF,
    });
  }
  const arbustoParque = combinarGeometriasSimples(arbPartes, true);
  arbPartes.forEach((p) => p.geo.dispose());

  // 17. Arco reglamentario de microfútbol (3.0 m ancho x 2.0 m alto x 1.0 m fondo)
  // Frente abierto hacia +Z local, red hacia -Z
  const arcoPartes = [
    // Postes frontales y travesaño blancos
    {
      geo: new THREE.CylinderGeometry(0.055, 0.055, 2.05, 6),
      matriz: new THREE.Matrix4().makeTranslation(-1.50, 1.02, 0),
      color: 0xf4f6f8,
    },
    {
      geo: new THREE.CylinderGeometry(0.055, 0.055, 2.05, 6),
      matriz: new THREE.Matrix4().makeTranslation(1.50, 1.02, 0),
      color: 0xf4f6f8,
    },
    {
      geo: new THREE.CylinderGeometry(0.055, 0.055, 3.10, 6),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 2.02, 0)
        .multiply(new THREE.Matrix4().makeRotationZ(Math.PI * 0.5)),
      color: 0xf4f6f8,
    },
    // Base trasera y tirantes de la red
    {
      geo: new THREE.CylinderGeometry(0.04, 0.04, 3.05, 6),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 0.05, -0.95)
        .multiply(new THREE.Matrix4().makeRotationZ(Math.PI * 0.5)),
      color: 0xd8dfe6,
    },
    {
      geo: new THREE.CylinderGeometry(0.038, 0.038, 3.05, 6),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 1.98, -0.65)
        .multiply(new THREE.Matrix4().makeRotationZ(Math.PI * 0.5)),
      color: 0xd8dfe6,
    },
  ];
  for (const sx of [-1.50, 1.50]) {
    arcoPartes.push(
      {
        geo: new THREE.CylinderGeometry(0.04, 0.04, 0.96, 6),
        matriz: new THREE.Matrix4()
          .makeTranslation(sx, 0.05, -0.48)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
        color: 0xd8dfe6,
      },
      {
        geo: new THREE.CylinderGeometry(0.038, 0.038, 2.04, 6),
        matriz: new THREE.Matrix4()
          .makeTranslation(sx, 1.01, -0.80)
          .multiply(new THREE.Matrix4().makeRotationX(-0.15)),
        color: 0xd8dfe6,
      },
      {
        geo: new THREE.CylinderGeometry(0.038, 0.038, 0.68, 6),
        matriz: new THREE.Matrix4()
          .makeTranslation(sx, 2.00, -0.34)
          .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
        color: 0xd8dfe6,
      }
    );
  }
  // Cuerdas estilizadas de la red trasera
  for (let gx = -1.2; gx <= 1.21; gx += 0.48) {
    arcoPartes.push({
      geo: new THREE.BoxGeometry(0.025, 1.95, 0.025),
      matriz: new THREE.Matrix4()
        .makeTranslation(gx, 1.00, -0.80)
        .multiply(new THREE.Matrix4().makeRotationX(-0.15)),
      color: 0xe6ecf2,
    });
  }
  const arcoMicrofutbol = combinarGeometriasSimples(arcoPartes, true);
  arcoPartes.forEach((p) => p.geo.dispose());

  // 18. Tablero y aro de baloncesto en voladizo (mirando hacia +Z local)
  const aroPartes = [
    // Base y mástil de acero oscuro
    {
      geo: new THREE.BoxGeometry(0.46, 0.24, 0.46),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.12, -0.75),
      color: 0x3b434b,
    },
    {
      geo: new THREE.CylinderGeometry(0.095, 0.11, 3.65, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.90, -0.75),
      color: 0x222830,
    },
    // Brazo en voladizo hacia la cancha (+Z)
    {
      geo: new THREE.BoxGeometry(0.14, 0.14, 1.08),
      matriz: new THREE.Matrix4().makeTranslation(0, 3.45, -0.24),
      color: 0x222830,
    },
    // Tablero acrílico blanco con recuadro rojo
    {
      geo: new THREE.BoxGeometry(1.82, 1.08, 0.08),
      matriz: new THREE.Matrix4().makeTranslation(0, 3.48, 0.30),
      color: 0xf4f6f9,
    },
    {
      geo: new THREE.BoxGeometry(0.62, 0.46, 0.09),
      matriz: new THREE.Matrix4().makeTranslation(0, 3.30, 0.31),
      color: 0xd62e26,
    },
    {
      geo: new THREE.BoxGeometry(0.46, 0.32, 0.10),
      matriz: new THREE.Matrix4().makeTranslation(0, 3.30, 0.315),
      color: 0xf4f6f9,
    },
    // Aro naranja y red blanca
    {
      geo: new THREE.TorusGeometry(0.24, 0.025, 4, 10),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 3.06, 0.62)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
      color: 0xf0561e,
    },
    {
      geo: new THREE.CylinderGeometry(0.22, 0.13, 0.42, 6, 1, true),
      matriz: new THREE.Matrix4().makeTranslation(0, 2.84, 0.62),
      color: 0xf0f2f5,
    },
  ];
  const aroBaloncesto = combinarGeometriasSimples(aroPartes, true);
  aroPartes.forEach((p) => p.geo.dispose());

  // 19. Escenario abierto de Concha Acústica (tarima semicircular + arco acústico blanco + graderías)
  const conchaPartes = [
    // Tarima elevada de concreto claro
    {
      geo: new THREE.CylinderGeometry(8.5, 9.2, 1.05, 10, 1, false, -Math.PI * 0.5, Math.PI),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.52, 0),
      color: 0xdcd4c6,
    },
    {
      geo: new THREE.BoxGeometry(17.2, 1.05, 4.4),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.52, 2.2),
      color: 0xe6dfd2,
    },
    // Escaleras frontales de acceso a la tarima
    {
      geo: new THREE.BoxGeometry(6.0, 0.35, 1.4),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.175, 4.9),
      color: 0xc9c0b0,
    },
    {
      geo: new THREE.BoxGeometry(6.0, 0.70, 0.7),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.35, 4.55),
      color: 0xd4ccbe,
    },
    // Bóveda acústica curva abierta (arcos blancos escalonados que miran hacia +Z)
    {
      geo: new THREE.TorusGeometry(8.2, 0.42, 4, 10, Math.PI),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.0, 3.2),
      color: 0xf6f3eb,
    },
    {
      geo: new THREE.TorusGeometry(7.0, 0.36, 4, 10, Math.PI),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.0, 0.8),
      color: 0xede8dc,
    },
    {
      geo: new THREE.TorusGeometry(5.6, 0.32, 4, 10, Math.PI),
      matriz: new THREE.Matrix4().makeTranslation(0, 1.0, -1.6),
      color: 0xe4ddd0,
    },
    // Cubierta acústica superior curvada conectando los arcos
    {
      geo: new THREE.CylinderGeometry(7.9, 6.1, 6.2, 10, 1, true, -Math.PI * 0.5, Math.PI),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 1.1, 0.7)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
      color: 0xf4efe4,
    },
    // Muro acústico de fondo bajo con franja dorada
    {
      geo: new THREE.BoxGeometry(11.4, 4.2, 0.45),
      matriz: new THREE.Matrix4().makeTranslation(0, 3.1, -2.5),
      color: 0x214c3b,
    },
    {
      geo: new THREE.BoxGeometry(11.6, 0.32, 0.50),
      matriz: new THREE.Matrix4().makeTranslation(0, 5.2, -2.5),
      color: 0xe8b948,
    },
  ];
  const escenarioConcha = combinarGeometriasSimples(conchaPartes, true);
  conchaPartes.forEach((p) => p.geo.dispose());

  const gradaPartes = [];
  for (let i = 0; i < 3; i++) {
    gradaPartes.push({
      geo: new THREE.BoxGeometry(6.4, 0.16, 0.42),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.08 + i * 0.22, -i * 0.42),
      color: 0xcfc6b6,
    });
  }
  const gradaCancha = combinarGeometriasSimples(gradaPartes, true);
  gradaPartes.forEach((p) => p.geo.dispose());

  const posteCanchaPartes = [
    { geo: new THREE.CylinderGeometry(0.07, 0.09, 6.4, 6), matriz: new THREE.Matrix4().makeTranslation(0, 3.2, 0), color: 0x3c444c },
    { geo: new THREE.BoxGeometry(0.42, 0.12, 0.28), matriz: new THREE.Matrix4().makeTranslation(0, 6.35, 0.12), color: 0xe8eef4 },
    { geo: new THREE.BoxGeometry(0.28, 0.04, 0.16), matriz: new THREE.Matrix4().makeTranslation(0, 6.26, 0.12), color: 0xf4f8ff },
  ];
  const posteLuzCancha = combinarGeometriasSimples(posteCanchaPartes, true);
  posteCanchaPartes.forEach((p) => p.geo.dispose());

  // 20. Valla publicitaria urbana de gran formato (monoposte metálico + pasarela + reflectores LED)
  const vallaEstPartes = [
    // Pedestal y monoposte metálico
    {
      geo: new THREE.CylinderGeometry(0.46, 0.56, 0.55, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.275, 0),
      color: 0x525a62,
    },
    {
      geo: new THREE.CylinderGeometry(0.28, 0.34, 6.2, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 3.4, 0),
      color: 0x262d36,
    },
    // Viga transversal superior y marco perimetral del tablero (8.4 x 4.2 m)
    {
      geo: new THREE.BoxGeometry(8.56, 4.38, 0.32),
      matriz: new THREE.Matrix4().makeTranslation(0, 7.6, 0),
      color: 0x1c222a,
    },
    // Pasarela inferior de mantenimiento
    {
      geo: new THREE.BoxGeometry(8.4, 0.08, 0.65),
      matriz: new THREE.Matrix4().makeTranslation(0, 5.36, 0.48),
      color: 0x3b444e,
    },
  ];
  // 3 reflectores superiores con brazo y lámpara luminosa
  for (const rx of [-2.8, 0, 2.8]) {
    vallaEstPartes.push(
      {
        geo: new THREE.BoxGeometry(0.08, 0.08, 1.05),
        matriz: new THREE.Matrix4().makeTranslation(rx, 9.82, 0.52),
        color: 0x2a313a,
      },
      {
        geo: new THREE.BoxGeometry(0.36, 0.14, 0.22),
        matriz: new THREE.Matrix4().makeTranslation(rx, 9.76, 1.02),
        color: 0xfff5d4,
      },
      {
        geo: new THREE.BoxGeometry(0.08, 0.08, 1.05),
        matriz: new THREE.Matrix4().makeTranslation(rx, 9.82, -0.52),
        color: 0x2a313a,
      },
      {
        geo: new THREE.BoxGeometry(0.36, 0.14, 0.22),
        matriz: new THREE.Matrix4().makeTranslation(rx, 9.76, -1.02),
        color: 0xfff5d4,
      }
    );
  }
  const vallaEstructura = combinarGeometriasSimples(vallaEstPartes, true);
  vallaEstPartes.forEach((p) => p.geo.dispose());

  // Tablero de lona impresa doble cara (sobresale del marco en ±Z)
  const vallaPanel = new THREE.BoxGeometry(8.26, 4.10, 0.38);
  vallaPanel.translate(0, 7.6, 0);

  // 21. Jardinera floral elegante HD de parque/plaza (borde hexagonal moldurado + flores suaves)
  const jarPartes = [
    {
      geo: new THREE.CylinderGeometry(1.18, 1.24, 0.36, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.18, 0),
      color: 0xdcd3c3,
    },
    {
      geo: new THREE.CylinderGeometry(1.22, 1.20, 0.07, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.38, 0),
      color: 0xebe4d6,
    },
    {
      geo: new THREE.CylinderGeometry(0.98, 0.98, 0.40, 6),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.21, 0),
      color: 0x5c4330,
    },
    {
      geo: new THREE.SphereGeometry(0.68, 6, 4),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 0.62, 0)
        .multiply(new THREE.Matrix4().makeScale(1.22, 0.56, 1.22)),
      color: 0x3b7d3e,
    },
  ];
  const floresJar = [
    [0, 1.02, 0, 0.20, 0xffd232],
    [0.44, 0.88, 0.25, 0.17, 0xff5298],
    [-0.44, 0.88, 0.25, 0.17, 0xff6238],
    [0.0, 0.88, -0.50, 0.17, 0xff5298],
    [0.44, 0.86, -0.25, 0.16, 0xffe45e],
    [-0.44, 0.86, -0.25, 0.16, 0xfef6dc],
    [0.0, 0.86, 0.50, 0.16, 0xff7a42],
  ];
  for (const [fx, fy, fz, fr, colF] of floresJar) {
    jarPartes.push({
      geo: new THREE.SphereGeometry(fr, 6, 4),
      matriz: new THREE.Matrix4().makeTranslation(fx, fy, fz),
      color: colF,
    });
  }
  const jardinFloral = combinarGeometriasSimples(jarPartes, true);
  jarPartes.forEach((p) => p.geo.dispose());

  // 22. Carreta callejera HD de vendedor ambulante de frutas + vendedor llanero elegante
  const carPartes = [
    {
      geo: new THREE.BoxGeometry(1.75, 0.34, 1.04),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.72, 0),
      color: 0xa66938,
    },
    {
      geo: new THREE.BoxGeometry(1.82, 0.08, 1.10),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.90, 0),
      color: 0x7d4c26,
    },
    {
      geo: new THREE.CylinderGeometry(0.032, 0.032, 0.68, 6),
      matriz: new THREE.Matrix4()
        .makeTranslation(-1.12, 0.78, -0.36)
        .multiply(new THREE.Matrix4().makeRotationZ(Math.PI * 0.5)),
      color: 0x262e37,
    },
    {
      geo: new THREE.CylinderGeometry(0.032, 0.032, 0.68, 6),
      matriz: new THREE.Matrix4()
        .makeTranslation(-1.12, 0.78, 0.36)
        .multiply(new THREE.Matrix4().makeRotationZ(Math.PI * 0.5)),
      color: 0x262e37,
    },
    {
      geo: new THREE.CylinderGeometry(0.035, 0.035, 0.56, 6),
      matriz: new THREE.Matrix4().makeTranslation(0.72, 0.28, -0.38),
      color: 0x262e37,
    },
    {
      geo: new THREE.CylinderGeometry(0.035, 0.035, 0.56, 6),
      matriz: new THREE.Matrix4().makeTranslation(0.72, 0.28, 0.38),
      color: 0x262e37,
    },
  ];
  // 2 ruedas grandes con llanta toroidal y 8 rayos cromados
  for (const sz of [-0.56, 0.56]) {
    const gr = new THREE.TorusGeometry(0.32, 0.048, 4, 10);
    carPartes.push({
      geo: gr,
      matriz: new THREE.Matrix4().makeTranslation(-0.12, 0.37, sz),
      color: 0x1b2026,
    });
    for (let r = 0; r < 4; r++) {
      const sp = new THREE.CylinderGeometry(0.013, 0.013, 0.60, 6);
      sp.rotateZ((r * Math.PI) / 4);
      carPartes.push({
        geo: sp,
        matriz: new THREE.Matrix4().makeTranslation(-0.12, 0.37, sz),
        color: 0xd8dfe6,
      });
    }
  }
  // 4 tubos cromados y toldo rayado colorido con cenefa elegante
  for (const [tx, tz] of [[-0.82, -0.46], [0.82, -0.46], [-0.82, 0.46], [0.82, 0.46]]) {
    carPartes.push({
      geo: new THREE.CylinderGeometry(0.028, 0.028, 1.48, 6),
      matriz: new THREE.Matrix4().makeTranslation(tx, 1.62, tz),
      color: 0xd6dce2,
    });
  }
  const coloresToldo = [0xe63830, 0xfcf6e8, 0xf2ba2e, 0xfcf6e8, 0xe63830];
  for (let ti = 0; ti < coloresToldo.length; ti++) {
    carPartes.push(
      {
        geo: new THREE.BoxGeometry(0.39, 0.08, 1.38),
        matriz: new THREE.Matrix4()
          .makeTranslation(-0.78 + ti * 0.39, 2.38, 0)
          .multiply(new THREE.Matrix4().makeRotationX(0.08)),
        color: coloresToldo[ti],
      },
      {
        geo: new THREE.BoxGeometry(0.39, 0.16, 0.05),
        matriz: new THREE.Matrix4().makeTranslation(-0.78 + ti * 0.39, 2.24, 0.68),
        color: coloresToldo[ti],
      }
    );
  }
  // Montones coloridos de frutas tropicales suaves y brillantes
  const frutas = [
    [-0.56, 1.05, -0.22, 0.155, 0xffb824],
    [-0.36, 1.07, 0.18, 0.165, 0xff921c],
    [-0.52, 1.06, 0.22, 0.135, 0xf5d428],
    [0.02, 1.08, -0.18, 0.195, 0x2c8c44],
    [0.08, 1.06, 0.20, 0.155, 0xe63b2e],
    [0.44, 1.08, -0.16, 0.165, 0xffd02e],
    [0.54, 1.06, 0.20, 0.155, 0x70ba38],
    [-0.14, 1.14, 0.0, 0.145, 0xff7028],
    [0.28, 1.12, 0.02, 0.145, 0xffc630],
  ];
  for (const [fx, fy, fz, fr, colF] of frutas) {
    carPartes.push({
      geo: new THREE.SphereGeometry(fr, 6, 4),
      matriz: new THREE.Matrix4().makeTranslation(fx, fy, fz),
      color: colF,
    });
  }
  // Vendedor ambulante llanero elegante (liquiliqui marfil, pañuelo rojo, delantal esmeralda y sombrero con cinta)
  carPartes.push(
    {
      geo: new THREE.CylinderGeometry(0.14, 0.12, 0.80, 6),
      matriz: new THREE.Matrix4().makeTranslation(0.05, 0.44, -0.84),
      color: 0x1e3447,
    },
    {
      geo: new THREE.CylinderGeometry(0.18, 0.15, 0.56, 6),
      matriz: new THREE.Matrix4().makeTranslation(0.05, 1.12, -0.84),
      color: 0xf8f3e6,
    },
    {
      geo: new THREE.TorusGeometry(0.095, 0.024, 4, 10),
      matriz: new THREE.Matrix4()
        .makeTranslation(0.05, 1.40, -0.84)
        .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
      color: 0xd02a24,
    },
    {
      geo: new THREE.BoxGeometry(0.28, 0.52, 0.07),
      matriz: new THREE.Matrix4().makeTranslation(0.05, 0.96, -0.68),
      color: 0x1d7a4f,
    },
    {
      geo: new THREE.SphereGeometry(0.138, 6, 4),
      matriz: new THREE.Matrix4().makeTranslation(0.05, 1.54, -0.84),
      color: 0xd1966c,
    },
    {
      geo: new THREE.CylinderGeometry(0.30, 0.32, 0.045, 6),
      matriz: new THREE.Matrix4().makeTranslation(0.05, 1.66, -0.84),
      color: 0xeee0ba,
    },
    {
      geo: new THREE.CylinderGeometry(0.135, 0.155, 0.13, 6),
      matriz: new THREE.Matrix4().makeTranslation(0.05, 1.73, -0.84),
      color: 0xeee0ba,
    },
    {
      geo: new THREE.CylinderGeometry(0.156, 0.160, 0.032, 6),
      matriz: new THREE.Matrix4().makeTranslation(0.05, 1.69, -0.84),
      color: 0x1a1512,
    }
  );
  const carretaAmbulante = combinarGeometriasSimples(carPartes, true);
  carPartes.forEach((p) => p.geo.dispose());

  // 23. Parasoles / toldos colombianos inclinados a rayas (proyectan hacia +Z desde fachada)
  const construirParasol = (colorA, colorB) => {
    const partes = [];
    const franjas = 5;
    const anchoTotal = 3.35;
    const anchoFranja = anchoTotal / franjas;
    for (let i = 0; i < franjas; i++) {
      const fx = -anchoTotal * 0.5 + anchoFranja * (i + 0.5);
      const col = i % 2 === 0 ? colorA : colorB;
      // Lona inclinada superior
      partes.push({
        geo: new THREE.BoxGeometry(anchoFranja * 0.99, 0.06, 1.48),
        matriz: new THREE.Matrix4()
          .makeTranslation(fx, 2.74, 0.72)
          .multiply(new THREE.Matrix4().makeRotationX(0.32)),
        color: col,
      });
      // Faldón frontal colgante
      partes.push({
        geo: new THREE.BoxGeometry(anchoFranja * 0.99, 0.24, 0.05),
        matriz: new THREE.Matrix4().makeTranslation(fx, 2.38, 1.42),
        color: col,
      });
    }
    // Laterales triangulares/faldones + 2 brazos metálicos de anclaje a la fachada
    for (const sx of [-anchoTotal * 0.5, anchoTotal * 0.5]) {
      partes.push(
        {
          geo: new THREE.CylinderGeometry(0.025, 0.025, 1.46, 6),
          matriz: new THREE.Matrix4()
            .makeTranslation(sx, 2.34, 0.68)
            .multiply(new THREE.Matrix4().makeRotationX(1.22)),
          color: 0x2b323b,
        },
        {
          geo: new THREE.CylinderGeometry(0.022, 0.022, 1.38, 6),
          matriz: new THREE.Matrix4()
            .makeTranslation(sx, 2.50, 0.70)
            .multiply(new THREE.Matrix4().makeRotationX(Math.PI * 0.5)),
          color: 0x2b323b,
        }
      );
    }
    // Barra frontal metálica
    partes.push({
      geo: new THREE.CylinderGeometry(0.024, 0.024, anchoTotal + 0.06, 6),
      matriz: new THREE.Matrix4()
        .makeTranslation(0, 2.48, 1.41)
        .multiply(new THREE.Matrix4().makeRotationZ(Math.PI * 0.5)),
      color: 0x252c34,
    });
    const g = combinarGeometriasSimples(partes, true);
    partes.forEach((p) => p.geo.dispose());
    return g;
  };
  const parasolCasa = construirParasol(0xc94f2d, 0xf6ebd6); // terracota y crema llanero
  const parasolComercio = construirParasol(0x1f7a53, 0xf2c94c); // verde esmeralda y oro

  // 24. Antejardín típico colombiano (muro bajo en ladrillo, reja, escalón, jardineras y flores)
  const antPartes = [
    // Piso cerámico de entrada central + escalón hacia puerta
    {
      geo: new THREE.BoxGeometry(1.18, 0.09, 1.66),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.045, 0.84),
      color: 0xc97b55,
    },
    {
      geo: new THREE.BoxGeometry(1.22, 0.14, 0.36),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.10, 0.22),
      color: 0xe6dac5,
    },
  ];
  // Dos materas / jardines laterales (izquierda y derecha de la entrada)
  for (const sx of [-1.25, 1.25]) {
    antPartes.push(
      // Murete bajo en ladrillo a la vista / terracota
      {
        geo: new THREE.BoxGeometry(1.28, 0.46, 1.56),
        matriz: new THREE.Matrix4().makeTranslation(sx, 0.23, 0.80),
        color: 0xb95f3c,
      },
      // Remate crema en el borde superior del murete
      {
        geo: new THREE.BoxGeometry(1.34, 0.07, 1.62),
        matriz: new THREE.Matrix4().makeTranslation(sx, 0.48, 0.80),
        color: 0xede4d3,
      },
      // Tierra oscura vegetal
      {
        geo: new THREE.BoxGeometry(1.10, 0.10, 1.36),
        matriz: new THREE.Matrix4().makeTranslation(sx, 0.48, 0.80),
        color: 0x4d3726,
      },
      // Arbusto ornamental tupido
      {
        geo: new THREE.IcosahedronGeometry(0.46, 0),
        matriz: new THREE.Matrix4()
          .makeTranslation(sx, 0.72, 0.82)
          .multiply(new THREE.Matrix4().makeScale(1.18, 0.68, 1.24)),
        color: 0x35783a,
      },
      // Rejilla frontal metálica baja típica de antejardín colombiano
      {
        geo: new THREE.BoxGeometry(1.26, 0.04, 0.04),
        matriz: new THREE.Matrix4().makeTranslation(sx, 0.88, 1.56),
        color: 0x20272f,
      }
    );
    // Barrotes verticales de la reja
    for (let bx = -0.52; bx <= 0.53; bx += 0.52) {
      antPartes.push({
        geo: new THREE.CylinderGeometry(0.016, 0.016, 0.40, 3, 1, true),
        matriz: new THREE.Matrix4().makeTranslation(sx + bx, 0.68, 1.56),
        color: 0x252d36,
      });
    }
    // Flores tropicales (veraneras / geranios) sobre cada lado
    for (const [fx, fy, fz, colF] of [
      [-0.26, 0.96, 0.66, 0xe83b84],
      [0.22, 0.94, 0.96, 0xffc832],
      [0.02, 1.00, 0.76, 0xff5a3c],
      [-0.18, 0.90, 1.08, 0xfaf0d2],
    ]) {
      antPartes.push({
        geo: new THREE.OctahedronGeometry(0.11, 0),
        matriz: new THREE.Matrix4().makeTranslation(sx + fx, fy, fz),
        color: colF,
      });
    }
  }
  const antejardinCasa = combinarGeometriasSimples(antPartes, true);
  antPartes.forEach((p) => p.geo.dispose());

  // 25. Acopio / punto de basura urbano reconocible (contenedor con ruedas, bolsas negras/blancas, cajas y aviso)
  const basPartes = [
    // Placa de concreto del punto de acopio
    {
      geo: new THREE.BoxGeometry(2.65, 0.08, 1.42),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.04, 0),
      color: 0x8d9296,
    },
    // Franja amarilla de señalización frontal en la losa
    {
      geo: new THREE.BoxGeometry(2.65, 0.09, 0.14),
      matriz: new THREE.Matrix4().makeTranslation(0, 0.045, 0.66),
      color: 0xeab626,
    },
    // Contenedor municipal verde grande con tapa inclinada y ruedas (-0.56, 0)
    {
      geo: new THREE.BoxGeometry(1.06, 0.92, 0.78),
      matriz: new THREE.Matrix4().makeTranslation(-0.56, 0.56, -0.04),
      color: 0x226e44,
    },
    {
      geo: new THREE.BoxGeometry(1.12, 0.12, 0.84),
      matriz: new THREE.Matrix4()
        .makeTranslation(-0.56, 1.06, -0.04)
        .multiply(new THREE.Matrix4().makeRotationX(0.10)),
      color: 0x1b2228,
    },
    // Contenedor azul de reciclaje al lado (0.36, 0)
    {
      geo: new THREE.BoxGeometry(0.58, 0.78, 0.58),
      matriz: new THREE.Matrix4().makeTranslation(0.36, 0.48, -0.10),
      color: 0x2266b8,
    },
    {
      geo: new THREE.BoxGeometry(0.62, 0.09, 0.62),
      matriz: new THREE.Matrix4().makeTranslation(0.36, 0.90, -0.10),
      color: 0x1a2026,
    },
    // Bolsas de basura anudadas (negras y blancas) apiladas en el acopio
    {
      geo: new THREE.SphereGeometry(0.27, 6, 4),
      matriz: new THREE.Matrix4()
        .makeTranslation(0.92, 0.25, 0.14)
        .multiply(new THREE.Matrix4().makeScale(1.05, 0.88, 1.0)),
      color: 0x1b2025,
    },
    {
      geo: new THREE.ConeGeometry(0.10, 0.14, 7),
      matriz: new THREE.Matrix4().makeTranslation(0.92, 0.49, 0.14),
      color: 0x1b2025,
    },
    {
      geo: new THREE.SphereGeometry(0.24, 6, 4),
      matriz: new THREE.Matrix4()
        .makeTranslation(0.62, 0.23, 0.34)
        .multiply(new THREE.Matrix4().makeScale(1.1, 0.82, 0.95)),
      color: 0xe9eef2,
    },
    {
      geo: new THREE.ConeGeometry(0.09, 0.12, 7),
      matriz: new THREE.Matrix4().makeTranslation(0.62, 0.43, 0.34),
      color: 0xe9eef2,
    },
    {
      geo: new THREE.SphereGeometry(0.23, 6, 4),
      matriz: new THREE.Matrix4()
        .makeTranslation(0.12, 0.22, 0.36)
        .multiply(new THREE.Matrix4().makeScale(1.0, 0.85, 1.08)),
      color: 0x20262c,
    },
    {
      geo: new THREE.SphereGeometry(0.20, 6, 4),
      matriz: new THREE.Matrix4()
        .makeTranslation(0.84, 0.48, -0.18)
        .multiply(new THREE.Matrix4().makeScale(1.0, 0.82, 1.0)),
      color: 0x242a31,
    },
    // Cajas de cartón reciclable apiladas junto al contenedor
    {
      geo: new THREE.BoxGeometry(0.46, 0.32, 0.42),
      matriz: new THREE.Matrix4()
        .makeTranslation(0.88, 0.24, -0.30)
        .multiply(new THREE.Matrix4().makeRotationY(0.22)),
      color: 0xb68652,
    },
    // Poste y letrero vertical de identificación del punto de acopio
    {
      geo: new THREE.CylinderGeometry(0.04, 0.045, 2.05, 6),
      matriz: new THREE.Matrix4().makeTranslation(-1.18, 1.02, -0.46),
      color: 0x2e3640,
    },
    {
      geo: new THREE.BoxGeometry(0.66, 0.46, 0.06),
      matriz: new THREE.Matrix4().makeTranslation(-1.18, 1.88, -0.46),
      color: 0x1d7a4a,
    },
    {
      geo: new THREE.BoxGeometry(0.56, 0.14, 0.08),
      matriz: new THREE.Matrix4().makeTranslation(-1.18, 1.96, -0.46),
      color: 0xf4c430,
    },
  ];
  for (const [wx, wz] of [[-0.96, -0.34], [-0.16, -0.34], [-0.96, 0.26], [-0.16, 0.26]]) {
    const gr = new THREE.CylinderGeometry(0.09, 0.09, 0.07, 6);
    gr.rotateZ(Math.PI * 0.5);
    basPartes.push({
      geo: gr,
      matriz: new THREE.Matrix4().makeTranslation(wx, 0.12, wz),
      color: 0x14181c,
    });
  }
  const acopioBasura = combinarGeometriasSimples(basPartes, true);
  basPartes.forEach((p) => p.geo.dispose());

  for (const g of [alcorqueArbol, bancaParque, sillaParque, canecaBasura, dispensadorAgua, arbustoParque, jardinFloral, equipoTecho, hidrante, antejardinCasa, acopioBasura, parasolCasa, parasolComercio, carretaAmbulante, terrazaSombrilla]) {
    g.userData.menor = true;
  }

  return {
    troncoArbol,
    copaArbol,
    copaAraguaney,
    copaOcobo,
    copaAcacia,
    copaGuayacan,
    alcorqueArbol,
    troncoPalma,
    copaPalma,
    ...crearGeometriasMoriche(),
    posteFarola,
    cabezaFarola,
    haloFarola,
    bancaParque,
    sillaParque,
    parqueInfantil,
    canecaBasura,
    dispensadorAgua,
    arbustoParque,
    jardinFloral,
    carretaAmbulante,
    parasolCasa,
    parasolComercio,
    antejardinCasa,
    acopioBasura,
    arcoMicrofutbol,
    aroBaloncesto,
    escenarioConcha,
    gradaCancha,
    posteLuzCancha,
    vallaEstructura,
    vallaPanel,
    equipoTecho,
    estacionDomicilios,
    letreroDomicilios,
    semaforoPoste,
    semaforoLuzRoja,
    semaforoLuzAmarilla,
    semaforoLuzVerde,
    posteSenal,
    placaSenal,
    paraderoBus,
    terrazaSombrilla,
    totemBase,
    totemPanel,
    hidrante,
    copasLejanas,
  };
}

export function disponerGeometriasFloraYMobiliario(geo) {
  if (!geo) return;
  for (const g of Object.values(geo)) {
    if (g && typeof g.dispose === 'function') g.dispose();
    else if (g && typeof g === 'object') disponerGeometriasFloraYMobiliario(g);
  }
}

class AcumuladorMalla {
  constructor(conColor = false, conUv = true) {
    this.conColor = conColor;
    this.conUv = conUv;
    this.pos = [];
    this.norm = [];
    this.uv = [];
    this.col = [];
  }

  triangulo(
    ax, ay, az,
    bx, by, bz,
    cx, cy, cz,
    au, av, bu, bv, cu, cv,
    cr = 1, cg = 1, cb = 1
  ) {
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-8) return;
    nx /= len; ny /= len; nz /= len;

    this.pos.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    this.norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    if (this.conUv) {
      this.uv.push(au, av, bu, bv, cu, cv);
    }
    if (this.conColor) {
      this.col.push(cr, cg, cb, cr, cg, cb, cr, cg, cb);
    }
  }

  /**
   * Emite un paño vertical con oclusión ambiental (AO) horneada por vértice:
   * aoBot atenúa el contacto con el suelo/losa y aoTop atenúa bajo el alero/cornisa.
   */
  quadMuroAO(
    ax, az, bx, bz, y0, y1,
    u0, v0, u1, v1,
    cr, cg, cb,
    aoBot = 0.82, aoTop = 0.90
  ) {
    const ux = bx - ax, uz = bz - az;
    const len = Math.hypot(ux, uz);
    if (len < 1e-6 || y1 <= y0) return;
    const nx = -uz / len;
    const nz = ux / len;

    const br = cr * aoBot, bg = cg * aoBot, bb = cb * aoBot;
    const tr = cr * aoTop, tg = cg * aoTop, tb = cb * aoTop;

    // Triángulo 1: A0, B0, B1
    this.pos.push(ax, y0, az, bx, y0, bz, bx, y1, bz);
    this.norm.push(nx, 0, nz, nx, 0, nz, nx, 0, nz);
    if (this.conUv) this.uv.push(u0, v0, u1, v0, u1, v1);
    if (this.conColor) this.col.push(br, bg, bb, br, bg, bb, tr, tg, tb);

    // Triángulo 2: A0, B1, A1
    this.pos.push(ax, y0, az, bx, y1, bz, ax, y1, az);
    this.norm.push(nx, 0, nz, nx, 0, nz, nx, 0, nz);
    if (this.conUv) this.uv.push(u0, v0, u1, v1, u0, v1);
    if (this.conColor) this.col.push(br, bg, bb, tr, tg, tb, tr, tg, tb);
  }

  /**
   * Emite un volumen 3D saliente (cornisa, losa de balcón, pilastra o cortasol)
   * apoyado sobre el segmento [ax,az]->[bx,bz] con normal exterior (nx,nz).
   */
  prismaFachada(
    ax, az, bx, bz, nx, nz,
    y0, y1, d0, d1,
    cr, cg, cb
  ) {
    const p0x = ax + nx * d0, p0z = az + nz * d0;
    const p1x = bx + nx * d0, p1z = bz + nz * d0;
    const q0x = ax + nx * d1, q0z = az + nz * d1;
    const q1x = bx + nx * d1, q1z = bz + nz * d1;

    // Cara frontal exterior (con sutil sombreado vertical)
    this.quadMuroAO(q0x, q0z, q1x, q1z, y0, y1, 0, 0, 1, 0.25, cr, cg, cb, 0.9, 1.0);
    // Tapa superior (recibe luz solar directa)
    const tr = cr * 1.04, tg = cg * 1.04, tb = cb * 1.04;
    this.triangulo(p0x, y1, p0z, q0x, y1, q0z, q1x, y1, q1z, 0, 0, 0, 0.2, 1, 0.2, tr, tg, tb);
    this.triangulo(p0x, y1, p0z, q1x, y1, q1z, p1x, y1, p1z, 0, 0, 1, 0.2, 1, 0, tr, tg, tb);
    // Cara inferior (sombreada por AO)
    const ur = cr * 0.62, ug = cg * 0.62, ub = cb * 0.64;
    this.triangulo(p0x, y0, p0z, q1x, y0, q1z, q0x, y0, q0z, 0, 0, 1, 0.2, 0, 0.2, ur, ug, ub);
    this.triangulo(p0x, y0, p0z, p1x, y0, p1z, q1x, y0, q1z, 0, 0, 1, 0, 1, 0.2, ur, ug, ub);
    // Tapas laterales (izquierda y derecha)
    const sr = cr * 0.84, sg = cg * 0.84, sb = cb * 0.85;
    this.triangulo(p0x, y0, p0z, q0x, y0, q0z, q0x, y1, q0z, 0, 0, 0.2, 0, 0.2, 0.2, sr, sg, sb);
    this.triangulo(p0x, y0, p0z, q0x, y1, q0z, p0x, y1, p0z, 0, 0, 0.2, 0.2, 0, 0.2, sr, sg, sb);
    this.triangulo(q1x, y0, q1z, p1x, y0, p1z, p1x, y1, p1z, 0, 0, 0.2, 0, 0.2, 0.2, sr, sg, sb);
    this.triangulo(q1x, y0, q1z, p1x, y1, p1z, q1x, y1, q1z, 0, 0, 0.2, 0.2, 0, 0.2, sr, sg, sb);
  }

  trianguloArriba(
    ax, ay, az,
    bx, by, bz,
    cx, cy, cz,
    au, av, bu, bv, cu, cv,
    cr = 1, cg = 1, cb = 1
  ) {
    const crossY = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
    if (crossY >= 0) {
      this.triangulo(ax, ay, az, bx, by, bz, cx, cy, cz, au, av, bu, bv, cu, cv, cr, cg, cb);
    } else {
      this.triangulo(ax, ay, az, cx, cy, cz, bx, by, bz, au, av, cu, cv, bu, bv, cr, cg, cb);
    }
  }

  construir() {
    if (this.pos.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(this.norm, 3));
    if (this.conUv) {
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    }
    if (this.conColor) {
      geo.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    }
    geo.computeBoundingSphere();
    return geo;
  }
}

export function muestrearAlturaCelda(datos, celdaM, muestras, x, z) {
  const h = datos.h;
  if (!h || h.length < muestras * muestras) return 0;
  const x0 = datos.cx * celdaM;
  const z0 = datos.cz * celdaM;
  const uRaw = ((x - x0) / celdaM) * (muestras - 1);
  const vRaw = ((z - z0) / celdaM) * (muestras - 1);
  const uCl = Math.max(0, Math.min(muestras - 1, uRaw));
  const vCl = Math.max(0, Math.min(muestras - 1, vRaw));
  const ix = Math.min(muestras - 2, Math.floor(uCl));
  const iz = Math.min(muestras - 2, Math.floor(vCl));
  const fx = Math.max(-0.25, Math.min(1.25, uRaw - ix));
  const fz = Math.max(-0.25, Math.min(1.25, vRaw - iz));
  const i00 = iz * muestras + ix;
  const h00 = h[i00];
  const h10 = h[i00 + 1];
  const h01 = h[i00 + muestras];
  const h11 = h[i00 + muestras + 1];
  return (
    h00 * (1 - fx) * (1 - fz) +
    h10 * fx * (1 - fz) +
    h01 * (1 - fx) * fz +
    h11 * fx * fz
  );
}

/**
 * Altura exacta del terreno dibujado: misma triangulación que su malla.
 * Así las capas urbanas no quedan por debajo de las diagonales del terreno.
 */
export function crearRelieveCelda(datos, celdaM, muestras) {
  const h = datos.h;
  if (!h || h.length < muestras * muestras) return () => 0;
  const x0 = datos.cx * celdaM;
  const z0 = datos.cz * celdaM;
  const k = (muestras - 1) / celdaM;
  const max = muestras - 1;
  return (x, z) => {
    const u = (x - x0) * k;
    const v = (z - z0) * k;
    if (u < 0 || v < 0 || u > max || v > max) return muestrearAlturaCelda(datos, celdaM, muestras, x, z);
    const ix = Math.min(max - 1, Math.floor(u));
    const iz = Math.min(max - 1, Math.floor(v));
    const fx = u - ix;
    const fz = v - iz;
    const i = iz * muestras + ix;
    const a = h[i], b = h[i + 1], c = h[i + muestras], d = h[i + muestras + 1];
    return fx + fz <= 1 ? a + (b - a) * fx + (c - a) * fz : d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  };
}

export const NIVEL_AGUA = 0.06;

/** Niveles escalonados de las capas urbanas sobre el relieve, en metros. */
export const NIVELES_URBANOS = {
  calzada: 0.1,
  acera: 0.3,
  intermedio: 0.44,
  parque: 0.62,
};

function areaFirmadaXZ(anillo) {
  let s = 0;
  for (let i = 0; i < anillo.length; i++) {
    const a = anillo[i];
    const b = anillo[(i + 1) % anillo.length];
    s += a[0] * b[1] - b[0] * a[1];
  }
  return s * 0.5;
}

function orientarAnilloExterior(anillo) {
  if (areaFirmadaXZ(anillo) > 0) {
    return anillo.slice().reverse();
  }
  return anillo;
}

/**
 * Emite un triángulo adaptándolo a la curvatura del relieve 3D mediante subdivisión
 * por arista más larga cuando supera maxArista, evitando que parques o manzanas floten
 * sobre las vías o se hundan en el terreno.
 */
function emitirTrianguloConRelieve(
  acc,
  ax, ay, az,
  bx, by, bz,
  cx, cy, cz,
  alturaFn,
  offsetY,
  escalaUv,
  maxArista2,
  nivel = 0,
  exclusiones = null
) {
  if (nivel < 4) {
    const dab = (bx - ax) ** 2 + (bz - az) ** 2;
    const dbc = (cx - bx) ** 2 + (cz - bz) ** 2;
    const dca = (ax - cx) ** 2 + (az - cz) ** 2;

    if (dab >= dbc && dab >= dca && dab > maxArista2) {
      const mx = (ax + bx) * 0.5;
      const mz = (az + bz) * 0.5;
      const my = alturaFn(mx, mz) + offsetY;
      emitirTrianguloConRelieve(acc, ax, ay, az, mx, my, mz, cx, cy, cz, alturaFn, offsetY, escalaUv, maxArista2, nivel + 1, exclusiones);
      emitirTrianguloConRelieve(acc, mx, my, mz, bx, by, bz, cx, cy, cz, alturaFn, offsetY, escalaUv, maxArista2, nivel + 1, exclusiones);
      return;
    }
    if (dbc >= dab && dbc >= dca && dbc > maxArista2) {
      const mx = (bx + cx) * 0.5;
      const mz = (bz + cz) * 0.5;
      const my = alturaFn(mx, mz) + offsetY;
      emitirTrianguloConRelieve(acc, ax, ay, az, bx, by, bz, mx, my, mz, alturaFn, offsetY, escalaUv, maxArista2, nivel + 1, exclusiones);
      emitirTrianguloConRelieve(acc, ax, ay, az, mx, my, mz, cx, cy, cz, alturaFn, offsetY, escalaUv, maxArista2, nivel + 1, exclusiones);
      return;
    }
    if (dca > maxArista2) {
      const mx = (cx + ax) * 0.5;
      const mz = (cz + az) * 0.5;
      const my = alturaFn(mx, mz) + offsetY;
      emitirTrianguloConRelieve(acc, ax, ay, az, bx, by, bz, mx, my, mz, alturaFn, offsetY, escalaUv, maxArista2, nivel + 1, exclusiones);
      emitirTrianguloConRelieve(acc, mx, my, mz, bx, by, bz, cx, cy, cz, alturaFn, offsetY, escalaUv, maxArista2, nivel + 1, exclusiones);
      return;
    }
  }

  emitirHojaPlaza(acc, ax, ay, az, bx, by, bz, cx, cy, cz, alturaFn, offsetY, escalaUv, exclusiones);
}

function uvRect(p, rect) {
  const dx = p.x - rect.cx;
  const dz = p.z - rect.cz;
  return { u: dx * rect.tx + dz * rect.tz, v: dx * rect.nx + dz * rect.nz };
}

function recortarSemiplanoCancha(poly, dentro, corte) {
  if (poly.length === 0) return [];
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = dentro(a);
    const db = dentro(b);
    if (da && db) out.push(b);
    else if (da && !db) out.push(corte(a, b));
    else if (!da && db) {
      out.push(corte(a, b));
      out.push(b);
    }
  }
  return out;
}

function cortePorEje(a, b, rect, eje, limite) {
  const ua = uvRect(a, rect);
  const ub = uvRect(b, rect);
  const va = eje === 'u' ? ua.u : ua.v;
  const vb = eje === 'u' ? ub.u : ub.v;
  const t = Math.abs(vb - va) < 1e-8 ? 0 : (limite - va) / (vb - va);
  const k = Math.max(0, Math.min(1, t));
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
}

function recortarBanda(poly, pruebas) {
  let cortado = poly;
  for (const [dentro, corte] of pruebas) {
    cortado = recortarSemiplanoCancha(cortado, dentro, corte);
    if (cortado.length < 3) return [];
  }
  return cortado;
}

/** Parte de un polígono que queda fuera de un rectángulo orientado. */
function poligonoFueraDeRect(poly, rect) {
  const uMin = (lim) => [(p) => uvRect(p, rect).u >= lim, (a, b) => cortePorEje(a, b, rect, 'u', lim)];
  const uMax = (lim) => [(p) => uvRect(p, rect).u <= lim, (a, b) => cortePorEje(a, b, rect, 'u', lim)];
  const vMin = (lim) => [(p) => uvRect(p, rect).v >= lim, (a, b) => cortePorEje(a, b, rect, 'v', lim)];
  const vMax = (lim) => [(p) => uvRect(p, rect).v <= lim, (a, b) => cortePorEje(a, b, rect, 'v', lim)];
  const piezas = [];
  for (const banda of [
    recortarBanda(poly, [uMin(rect.hl)]),
    recortarBanda(poly, [uMax(-rect.hl)]),
    recortarBanda(poly, [uMin(-rect.hl), uMax(rect.hl), vMin(rect.hw)]),
    recortarBanda(poly, [uMin(-rect.hl), uMax(rect.hl), vMax(-rect.hw)]),
  ]) {
    if (banda.length >= 3) piezas.push(banda);
  }
  return piezas;
}

function interpPlaza(a, b, t) {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
    z: a.z + (b.z - a.z) * t,
    u: a.u + (b.u - a.u) * t,
    v: a.v + (b.v - a.v) * t,
  };
}

function recortarSemiplanoPlaza(poly, dentro, corte) {
  if (poly.length === 0) return [];
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = dentro(a);
    const db = dentro(b);
    if (da && db) out.push(b);
    else if (da && !db) out.push(corte(a, b));
    else if (!da && db) {
      out.push(corte(a, b));
      out.push(b);
    }
  }
  return out;
}

function cortePlazaEje(a, b, rect, eje, limite) {
  const ua = uvRect(a, rect);
  const ub = uvRect(b, rect);
  const va = eje === 'u' ? ua.u : ua.v;
  const vb = eje === 'u' ? ub.u : ub.v;
  const t = Math.abs(vb - va) < 1e-8 ? 0 : (limite - va) / (vb - va);
  return interpPlaza(a, b, Math.max(0, Math.min(1, t)));
}

function recortarBandaPlaza(poly, pruebas) {
  let cortado = poly;
  for (const [dentro, corte] of pruebas) {
    cortado = recortarSemiplanoPlaza(cortado, dentro, corte);
    if (cortado.length < 3) return [];
  }
  return cortado;
}

function poligonoPlazaFueraDeRect(poly, rect) {
  const uMin = (lim) => [(p) => uvRect(p, rect).u >= lim, (a, b) => cortePlazaEje(a, b, rect, 'u', lim)];
  const uMax = (lim) => [(p) => uvRect(p, rect).u <= lim, (a, b) => cortePlazaEje(a, b, rect, 'u', lim)];
  const vMin = (lim) => [(p) => uvRect(p, rect).v >= lim, (a, b) => cortePlazaEje(a, b, rect, 'v', lim)];
  const vMax = (lim) => [(p) => uvRect(p, rect).v <= lim, (a, b) => cortePlazaEje(a, b, rect, 'v', lim)];
  const piezas = [];
  for (const banda of [
    recortarBandaPlaza(poly, [uMin(rect.hl)]),
    recortarBandaPlaza(poly, [uMax(-rect.hl)]),
    recortarBandaPlaza(poly, [uMin(-rect.hl), uMax(rect.hl), vMin(rect.hw)]),
    recortarBandaPlaza(poly, [uMin(-rect.hl), uMax(rect.hl), vMax(-rect.hw)]),
  ]) {
    if (banda.length >= 3) piezas.push(banda);
  }
  return piezas;
}

/** Recorta una malla de plaza ya construida para que no invada huellas de cancha vecinas. */
export function recortarGeometriaPlaza(geo, exclusiones) {
  if (!geo || !exclusiones || exclusiones.length === 0) return geo;
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  const idx = geo.index;
  const triCount = idx ? idx.count / 3 : pos.count / 3;
  const outP = [];
  const outN = [];
  const outU = [];
  const leer = (i) => ({
    x: pos.getX(i),
    y: pos.getY(i),
    z: pos.getZ(i),
    u: uv ? uv.getX(i) : 0,
    v: uv ? uv.getY(i) : 0,
  });
  for (let t = 0; t < triCount; t++) {
    const ia = idx ? idx.getX(t * 3) : t * 3;
    const ib = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const ic = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    let piezas = [[leer(ia), leer(ib), leer(ic)]];
    for (const rect of exclusiones) {
      const siguientes = [];
      for (const poly of piezas) siguientes.push(...poligonoPlazaFueraDeRect(poly, rect));
      piezas = siguientes;
      if (piezas.length === 0) break;
    }
    for (const poly of piezas) {
      if (poly.length < 3) continue;
      // Abanico simple solo si el recorte dejó un polígono convexo; si no, triangular de verdad
      // para que un hueco de cancha no quede tapado por una diagonal.
      const contour = poly.map((p) => new THREE.Vector2(p.x, p.z));
      let tris = null;
      try {
        tris = THREE.ShapeUtils.triangulateShape(contour, []);
      } catch {
        tris = null;
      }
      if (!tris || tris.length === 0) {
        for (let i = 1; i < poly.length - 1; i++) tris = (tris || []).concat([[0, i, i + 1]]);
      }
      for (const [ia, ib, ic] of tris) {
        for (const p of [poly[ia], poly[ib], poly[ic]]) {
          if (!p) continue;
          outP.push(p.x, p.y, p.z);
          outN.push(0, 1, 0);
          outU.push(p.u, p.v);
        }
      }
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(outP, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(outN, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(outU, 2));
  out.computeBoundingSphere();
  return out;
}

function emitirHojaPlaza(acc, ax, ay, az, bx, by, bz, cx, cy, cz, alturaFn, offsetY, escalaUv, exclusiones) {
  if (!exclusiones || exclusiones.length === 0) {
    acc.trianguloArriba(
      ax, ay, az, bx, by, bz, cx, cy, cz,
      ax * escalaUv, az * escalaUv, bx * escalaUv, bz * escalaUv, cx * escalaUv, cz * escalaUv
    );
    return;
  }
  let piezas = [[{ x: ax, z: az }, { x: bx, z: bz }, { x: cx, z: cz }]];
  for (const rect of exclusiones) {
    const siguientes = [];
    for (const poly of piezas) siguientes.push(...poligonoFueraDeRect(poly, rect));
    piezas = siguientes;
    if (piezas.length === 0) return;
  }
  for (const poly of piezas) {
    for (let i = 1; i < poly.length - 1; i++) {
      const a = poly[0];
      const b = poly[i];
      const c = poly[i + 1];
      const ya = alturaFn(a.x, a.z) + offsetY;
      const yb = alturaFn(b.x, b.z) + offsetY;
      const yc = alturaFn(c.x, c.z) + offsetY;
      acc.trianguloArriba(
        a.x, ya, a.z, b.x, yb, b.z, c.x, yc, c.z,
        a.x * escalaUv, a.z * escalaUv, b.x * escalaUv, b.z * escalaUv, c.x * escalaUv, c.z * escalaUv
      );
    }
  }
}

function agregarPoligonoPlano(acc, anillo, alturaFn, offsetY, escalaUv = 0.12, maxArista = 14, exclusiones = null) {
  if (!anillo || anillo.length < 3) return;
  const contour = anillo.map((p) => new THREE.Vector2(p[0], p[1]));
  const tris = THREE.ShapeUtils.triangulateShape(contour, []);
  if (!tris || tris.length === 0) return;

  const ys = new Float32Array(anillo.length);
  for (let i = 0; i < anillo.length; i++) {
    ys[i] = alturaFn(anillo[i][0], anillo[i][1]) + offsetY;
  }

  const maxArista2 = maxArista * maxArista;
  for (let t = 0; t < tris.length; t++) {
    const [ia, ib, ic] = tris[t];
    const a = anillo[ia];
    const b = anillo[ib];
    const c = anillo[ic];
    emitirTrianguloConRelieve(
      acc,
      a[0], ys[ia], a[1],
      b[0], ys[ib], b[1],
      c[0], ys[ic], c[1],
      alturaFn,
      offsetY,
      escalaUv,
      maxArista2,
      0,
      exclusiones
    );
  }
}

function claveBordeRecto(a, b) {
  if (Math.abs(a[0] - b[0]) < 0.05 && Math.abs(a[1] - b[1]) > 0.5) return `x${a[0].toFixed(1)}`;
  if (Math.abs(a[1] - b[1]) < 0.05 && Math.abs(a[0] - b[0]) > 0.5) return `z${a[1].toFixed(1)}`;
  return null;
}

/** Cuenta los bordes rectos alineados a los ejes que comparten varios polígonos. */
export function contarCortesInternos(anillos) {
  const mapa = new Map();
  for (const an of anillos) {
    const vistos = new Set();
    for (let i = 0; i < an.length; i++) {
      const k = claveBordeRecto(an[i], an[(i + 1) % an.length]);
      if (k && !vistos.has(k)) {
        vistos.add(k);
        mapa.set(k, (mapa.get(k) || 0) + 1);
      }
    }
  }
  return mapa;
}

/** Indica si un borde coincide con el corte artificial de una celda. */
export function esCorteDeCelda(a, b, corte) {
  if (!corte) return false;
  const { x0, z0, x1, z1, internos } = corte;
  const cerca = (v, l) => Math.abs(v - l) < 0.25;
  if (internos) {
    const k = claveBordeRecto(a, b);
    if (k && internos.get(k) > 1) return true;
  }
  return (
    (cerca(a[0], x0) && cerca(b[0], x0)) ||
    (cerca(a[0], x1) && cerca(b[0], x1)) ||
    (cerca(a[1], z0) && cerca(b[1], z0)) ||
    (cerca(a[1], z1) && cerca(b[1], z1))
  );
}

/**
 * Capa urbana elevada y cerrada: la superficie se subdivide sin uniones en T y el
 * muro del borde comparte exactamente sus vértices, así el relieve no se cuela
 * por grietas ni entre la capa y su sardinel.
 */
function agregarCapaElevada(acc, accBorde, anillo, alturaFn, nivel, escalaUv, maxArista, { corte = null, exclusiones = null, corona = 0, solapa = false, tolerancia: toleranciaPropia = 0 } = {}) {
  if (!anillo || anillo.length < 3) return;
  const contour = anillo.map((p) => new THREE.Vector2(p[0], p[1]));
  const base = THREE.ShapeUtils.triangulateShape(contour, []);
  if (!base || base.length === 0) return;

  const xs = contour.map((p) => p.x);
  const zs = contour.map((p) => p.y);
  const ys = contour.map((p) => alturaFn(p.x, p.y));
  const tolerancia = toleranciaPropia || Math.min(0.14, nivel * 0.35);
  const largoLibre2 = (maxArista * 2.4) ** 2;
  const clave = (i, j) => (i < j ? i * 2097152 + j : j * 2097152 + i);

  const tris = base.map((t) => [t[0], t[1], t[2]]);
  const vecinos = new Map();
  const registrar = (i, j, t) => {
    const k = clave(i, j);
    const v = vecinos.get(k);
    if (v) v.push(t);
    else vecinos.set(k, [t]);
  };
  tris.forEach((t, n) => {
    registrar(t[0], t[1], n);
    registrar(t[1], t[2], n);
    registrar(t[2], t[0], n);
  });

  const medios = new Map();
  const decision = new Map();
  const quierePartir = (i, j) => {
    const k = clave(i, j);
    let r = decision.get(k);
    if (r !== undefined) return r;
    const dx = xs[j] - xs[i];
    const dz = zs[j] - zs[i];
    const l2 = dx * dx + dz * dz;
    r = 0;
    if (l2 > largoLibre2) r = 1e9 + l2;
    else if (l2 > 6) {
      const pasos = l2 > 64 ? 4 : 2;
      for (let s = 1; s < pasos; s++) {
        const f = s / pasos;
        const real = alturaFn(xs[i] + dx * f, zs[i] + dz * f);
        const desvio = real - (ys[i] + (ys[j] - ys[i]) * f);
        // El relieve asoma cuando queda sobre la cuerda; por debajo solo hunde la capa.
        if (desvio > tolerancia || desvio < -tolerancia * 2.5) { r = 1; break; }
      }
    }
    decision.set(k, r);
    return r;
  };

  const pendientes = tris.map((_, n) => n);
  let presupuesto = toleranciaPropia ? 6000 : base.length * 16 + 256;
  while (pendientes.length && presupuesto > 0) {
    const n = pendientes.pop();
    const t = tris[n];
    let dividir = false;
    let e = 0;
    let lmax = -1;
    for (let s = 0; s < 3; s++) {
      const p0 = t[s], p1 = t[(s + 1) % 3];
      const l2 = (xs[p1] - xs[p0]) ** 2 + (zs[p1] - zs[p0]) ** 2;
      if (l2 > lmax) { lmax = l2; e = s; }
      if (!dividir && quierePartir(p0, p1) > 0) dividir = true;
    }
    if (!dividir && lmax > 100) {
      const cx = (xs[t[0]] + xs[t[1]] + xs[t[2]]) / 3;
      const cz = (zs[t[0]] + zs[t[1]] + zs[t[2]]) / 3;
      dividir = alturaFn(cx, cz) - (ys[t[0]] + ys[t[1]] + ys[t[2]]) / 3 > tolerancia;
    }
    if (!dividir) continue;
    // Propagar por la arista más larga mantiene la malla conforme y sin astillas.
    let i = t[e];
    let j = t[(e + 1) % 3];
    for (let guard = 0; guard < 64; guard++) {
      const ls = vecinos.get(clave(i, j));
      let siguiente = null;
      const largo = (xs[j] - xs[i]) ** 2 + (zs[j] - zs[i]) ** 2;
      for (const ln of ls) {
        const q = tris[ln];
        for (let s = 0; s < 3; s++) {
          const p0 = q[s], p1 = q[(s + 1) % 3];
          if ((xs[p1] - xs[p0]) ** 2 + (zs[p1] - zs[p0]) ** 2 > largo * 1.000001) { siguiente = [p0, p1]; break; }
        }
        if (siguiente) break;
      }
      if (!siguiente) break;
      [i, j] = siguiente;
      if (guard === 0) pendientes.push(n);
    }
    const k = clave(i, j);
    const m = xs.length;
    xs.push((xs[i] + xs[j]) * 0.5);
    zs.push((zs[i] + zs[j]) * 0.5);
    ys.push(alturaFn(xs[m], zs[m]));
    medios.set(k, m);
    decision.delete(k);
    const lados = vecinos.get(k);
    vecinos.delete(k);
    for (const ln of lados) {
      presupuesto--;
      const q = tris[ln];
      const p = q[0] !== i && q[0] !== j ? 0 : (q[1] !== i && q[1] !== j ? 1 : 2);
      const c = q[p];
      const a = q[(p + 1) % 3];
      const b = q[(p + 2) % 3];
      const nuevo = tris.length;
      tris[ln] = [a, m, c];
      tris.push([m, b, c]);
      const bc = vecinos.get(clave(b, c));
      bc[bc.indexOf(ln)] = nuevo;
      registrar(a, m, ln);
      registrar(m, c, ln);
      registrar(m, b, nuevo);
      registrar(m, c, nuevo);
      pendientes.push(ln, nuevo);
    }
  }

  for (const [a, b, c] of tris) {
    emitirHojaPlaza(acc, xs[a], ys[a] + nivel, zs[a], xs[b], ys[b] + nivel, zs[b], xs[c], ys[c] + nivel, zs[c], alturaFn, nivel, escalaUv, exclusiones);
  }
  if (!accBorde) return;

  const cadena = (i, j, out) => {
    const m = medios.get(clave(i, j));
    if (m === undefined) out.push(j);
    else { cadena(i, m, out); cadena(m, j, out); }
  };
  const orden = contour.map((_, i) => i);
  const original = contour.map((p) => [p.x, p.y]);
  if (areaFirmadaXZ(original) > 0) orden.reverse();
  const remate = corona ? 0.015 : 0;
  for (let o = 0; o < orden.length; o++) {
    const i0 = orden[o];
    const i1 = orden[(o + 1) % orden.length];
    if (esCorteDeCelda(original[i0], original[i1], corte)) {
      if (solapa) {
        const ex = xs[i1] - xs[i0], ez = zs[i1] - zs[i0], el = Math.hypot(ex, ez);
        if (el > 0.05) {
          const cadenaSolapa = [i0];
          cadena(i0, i1, cadenaSolapa);
          const fx = (-ez / el) * 0.3, fz = (ex / el) * 0.3;
          for (let s = 0; s < cadenaSolapa.length - 1; s++) {
            const a = cadenaSolapa[s], b = cadenaSolapa[s + 1];
            const ya = ys[a] + nivel, yb = ys[b] + nivel;
            const lax = xs[a] + fx, laz = zs[a] + fz, lbx = xs[b] + fx, lbz = zs[b] + fz;
            const lay = Math.min(ya, alturaFn(lax, laz) + nivel) - 0.25, lby = Math.min(yb, alturaFn(lbx, lbz) + nivel) - 0.25;
            emitirHojaPlaza(acc, xs[a], ya, zs[a], xs[b], yb, zs[b], lbx, lby, lbz, alturaFn, nivel, escalaUv, null);
            emitirHojaPlaza(acc, xs[a], ya, zs[a], lbx, lby, lbz, lax, lay, laz, alturaFn, nivel, escalaUv, null);
          }
        }
      }
      continue;
    }
    const dx = xs[i1] - xs[i0];
    const dz = zs[i1] - zs[i0];
    const l = Math.hypot(dx, dz);
    if (l < 0.05) continue;
    // Normal interior para un anillo orientado en sentido horario en XZ
    const nx = (dz / l) * corona;
    const nz = (-dx / l) * corona;
    const puntos = [i0];
    cadena(i0, i1, puntos);
    let u = 0;
    for (let s = 0; s < puntos.length - 1; s++) {
      const a = puntos[s];
      const b = puntos[s + 1];
      const ax = xs[a], az = zs[a], bx = xs[b], bz = zs[b];
      const ya = ys[a] + nivel + remate;
      const yb = ys[b] + nivel + remate;
      const v = u + Math.hypot(bx - ax, bz - az) / 2;
      const fa = ys[a] - 0.1;
      const fb = ys[b] - 0.1;
      accBorde.triangulo(ax, fa, az, bx, fb, bz, bx, yb, bz, u, 0, v, 0, v, 1);
      accBorde.triangulo(ax, fa, az, bx, yb, bz, ax, ya, az, u, 0, v, 1, u, 1);
      if (corona) {
        accBorde.trianguloArriba(ax, ya, az, bx, yb, bz, bx + nx, yb, bz + nz, u, 0, v, 0, v, 1);
        accBorde.trianguloArriba(ax, ya, az, bx + nx, yb, bz + nz, ax + nx, ya, az + nz, u, 0, v, 1, u, 1);
      }
      u = v;
    }
  }
}

function agregarDiscoJunta(accJunta, cx, cz, radio, alturaFn, offsetY) {
  const lados = 10;
  const yc = alturaFn(cx, cz) + offsetY;
  for (let i = 0; i < lados; i++) {
    const a0 = (i / lados) * Math.PI * 2;
    const a1 = ((i + 1) / lados) * Math.PI * 2;
    const x0 = cx + Math.cos(a0) * radio;
    const z0 = cz + Math.sin(a0) * radio;
    const x1 = cx + Math.cos(a1) * radio;
    const z1 = cz + Math.sin(a1) * radio;
    const y0 = alturaFn(x0, z0) + offsetY;
    const y1 = alturaFn(x1, z1) + offsetY;
    accJunta.trianguloArriba(cx, yc, cz, x0, y0, z0, x1, y1, z1, cx / 8, cz / 8, x0 / 8, z0 / 8, x1 / 8, z1 / 8);
  }
}

/**
 * Construye una cinta vial continua con uniones en inglete suave entre tramos
 * y sellos de intersección para evitar brechas triangulares en curvas y esquinas.
 */
const MUESTRAS_TRI = [0.5, 0, 0, 0.5, 0.5, 0.5, 0.33, 0.33, 0.25, 0.25, 0.6, 0.2, 0.2, 0.6];

function agregarCintaVia(acc, accJunta, pts, ancho, alturaFn, offsetY, op = {}) {
  if (!pts || pts.length < 2) return;
  const limpios = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const u = limpios[limpios.length - 1];
    if (Math.hypot(pts[i][0] - u[0], pts[i][1] - u[1]) < 0.25) continue;
    if (limpios.length >= 2) {
      const a = limpios[limpios.length - 2];
      const ax = u[0] - a[0], az = u[1] - a[1], bx = pts[i][0] - u[0], bz = pts[i][1] - u[1];
      if ((ax * bx + az * bz) / (Math.hypot(ax, az) * Math.hypot(bx, bz)) < -0.2) {
        // Un recodo en U se dibuja como dos cintas unidas por un disco.
        agregarCintaVia(acc, accJunta, limpios, ancho, alturaFn, offsetY, op);
        agregarCintaVia(acc, accJunta, [u, ...pts.slice(i)], ancho, alturaFn, offsetY, op);
        return;
      }
    }
    limpios.push(pts[i]);
  }
  if (limpios.length < 2) return;

  const hw = ancho * 0.5;
  const nPts = limpios.length;

  // Normales laterales por segmento
  const segNx = new Float32Array(nPts - 1);
  const segNz = new Float32Array(nPts - 1);
  const segLen = new Float32Array(nPts - 1);
  for (let i = 0; i < nPts - 1; i++) {
    const dx = limpios[i + 1][0] - limpios[i][0];
    const dz = limpios[i + 1][1] - limpios[i][1];
    const l = Math.hypot(dx, dz) || 1;
    segLen[i] = l;
    segNx[i] = -dz / l;
    segNz[i] = dx / l;
  }

  // Normales suavizadas en vértices interiores (miter acotado)
  const vOffX = new Float32Array(nPts);
  const vOffZ = new Float32Array(nPts);
  for (let i = 0; i < nPts; i++) {
    if (i === 0) {
      vOffX[i] = segNx[0] * hw;
      vOffZ[i] = segNz[0] * hw;
    } else if (i === nPts - 1) {
      vOffX[i] = segNx[nPts - 2] * hw;
      vOffZ[i] = segNz[nPts - 2] * hw;
    } else {
      let mx = segNx[i - 1] + segNx[i];
      let mz = segNz[i - 1] + segNz[i];
      const ml = Math.hypot(mx, mz);
      if (ml < 0.25) {
        vOffX[i] = segNx[i] * hw;
        vOffZ[i] = segNz[i] * hw;
      } else {
        mx /= ml;
        mz /= ml;
        const cosHalf = Math.max(0.62, mx * segNx[i] + mz * segNz[i]);
        const esc = Math.min(1.55, 1 / cosHalf) * hw;
        vOffX[i] = mx * esc;
        vOffZ[i] = mz * esc;
      }
    }
  }

  const terrenoFn = op.terreno || alturaFn;
  const holgura = 0.04;
  // Evaluar cada fila de la cinta y partirla donde el terreno se asome por encima.
  const fila = (x, z, ox, oz, v) => {
    const ax = x - ox, az = z - oz, bx = x + ox, bz = z + oz;
    return { v, ax, az, bx, bz, ya: alturaFn(ax, az) + offsetY, yb: alturaFn(bx, bz) + offsetY };
  };
  const excesoTri = (ax, ay, az, bx, by, bz, cx, cy, cz) => {
    let e = -Infinity;
    for (let i = 0; i < MUESTRAS_TRI.length; i += 2) {
      {
        const u = MUESTRAS_TRI[i], v = MUESTRAS_TRI[i + 1];
        const x = ax + (bx - ax) * u + (cx - ax) * v;
        const z = az + (bz - az) * u + (cz - az) * v;
        const y = ay + (by - ay) * u + (cy - ay) * v;
        e = Math.max(e, terrenoFn(x, z) + holgura - y);
      }
    }
    return e;
  };
  const emitir = (ax, ay, az, bx, by, bz, cx, cy, cz, uv, nivel) => {
    const e = excesoTri(ax, ay, az, bx, by, bz, cx, cy, cz);
    if (e > 0 && nivel < 3) {
      // Partir por la arista más larga hasta que la calzada libre el relieve.
      const dab = (bx - ax) ** 2 + (bz - az) ** 2, dbc = (cx - bx) ** 2 + (cz - bz) ** 2, dca = (ax - cx) ** 2 + (az - cz) ** 2;
      const V = [[ax, ay, az, uv[0], uv[1]], [bx, by, bz, uv[2], uv[3]], [cx, cy, cz, uv[4], uv[5]]];
      const k = dab >= dbc && dab >= dca ? 0 : dbc >= dca ? 1 : 2;
      const A = V[k], B = V[(k + 1) % 3], C = V[(k + 2) % 3];
      const mx = (A[0] + B[0]) / 2, mz = (A[2] + B[2]) / 2;
      const M = [mx, alturaFn(mx, mz) + offsetY, mz, (A[3] + B[3]) / 2, (A[4] + B[4]) / 2];
      emitir(A[0], A[1], A[2], M[0], M[1], M[2], C[0], C[1], C[2], [A[3], A[4], M[3], M[4], C[3], C[4]], nivel + 1);
      emitir(M[0], M[1], M[2], B[0], B[1], B[2], C[0], C[1], C[2], [M[3], M[4], B[3], B[4], C[3], C[4]], nivel + 1);
      return;
    }
    acc.trianguloArriba(ax, ay, az, bx, by, bz, cx, cy, cz, uv[0], uv[1], uv[2], uv[3], uv[4], uv[5]);
  };
  const tramo = (p, q) => {
    emitir(p.ax, p.ya, p.az, p.bx, p.yb, p.bz, q.bx, q.yb, q.bz, [0, p.v, 1, p.v, 1, q.v], 0);
    emitir(p.ax, p.ya, p.az, q.bx, q.yb, q.bz, q.ax, q.ya, q.az, [0, p.v, 1, q.v, 0, q.v], 0);
  };

  let distAcum = 0;
  let previa = fila(limpios[0][0], limpios[0][1], vOffX[0], vOffZ[0], 0);
  for (let i = 0; i < nPts - 1; i++) {
    const [x0, z0] = limpios[i];
    const [x1, z1] = limpios[i + 1];
    const largo = segLen[i];
    const ox0 = vOffX[i], oz0 = vOffZ[i];
    const ox1 = vOffX[i + 1], oz1 = vOffZ[i + 1];
    const pasos = Math.max(1, Math.ceil(largo / 12));
    const borde = Math.min(0.5, (hw * 1.5) / largo);
    const lx = segNx[i] * hw, lz = segNz[i] * hw;
    const cortes = [];
    for (let s = 1; s <= pasos; s++) cortes.push(s / pasos);
    const ini = borde < 0.5 && Math.abs(ox0 - lx) + Math.abs(oz0 - lz) > 0.05;
    const fin = borde < 0.5 && Math.abs(ox1 - lx) + Math.abs(oz1 - lz) > 0.05;
    if (ini || fin) {
      if (ini) cortes.push(borde);
      if (fin) cortes.push(1 - borde);
      cortes.sort((m, n) => m - n);
    }
    let ultima = 0;
    for (const f of cortes) {
      if (f < 1 && (f - ultima) * largo < 0.5) continue;
      if (f > 0 && f < 1 && (1 - f) * largo < 0.5) continue;
      ultima = f;
      const ox = f <= 0.5 ? ox0 + (lx - ox0) * Math.min(1, f / borde) : ox1 + (lx - ox1) * Math.min(1, (1 - f) / borde);
      const oz = f <= 0.5 ? oz0 + (lz - oz0) * Math.min(1, f / borde) : oz1 + (lz - oz1) * Math.min(1, (1 - f) / borde);
      const sig = fila(x0 + (x1 - x0) * f, z0 + (z1 - z0) * f, ox, oz, (distAcum + largo * f) / 13);
      tramo(previa, sig);
      previa = sig;
    }
    distAcum += largo;
  }

  // Sellos redondos de asfalto en los extremos de cada vía: quedan bajo el parche de cruce,
  // que se dibuja después sin demarcación y tapa las líneas que se cruzarían en diagonal.
  if (accJunta) {
    agregarDiscoJunta(accJunta, limpios[0][0], limpios[0][1], hw * 0.98, alturaFn, offsetY - 0.004);
    agregarDiscoJunta(
      accJunta,
      limpios[nPts - 1][0],
      limpios[nPts - 1][1],
      hw * 0.98,
      alturaFn,
      offsetY - 0.004
    );
  }
  if (accJunta) {
    // En curvas cerradas el inglete deja una cuña abierta: se sella con un disco.
    for (let i = 1; i < nPts - 1; i++) {
      const giro = segNx[i - 1] * segNx[i] + segNz[i - 1] * segNz[i];
      if (giro < 0.9) {
        const [x, z] = limpios[i];
        agregarDiscoJunta(accJunta, x, z, hw * 0.98, alturaFn, offsetY - 0.004);
      }
    }
  }
}

/** Parche circular de asfalto sin demarcación que acompaña la pendiente suave de una intersección. */
function agregarParcheCruce(acc, cx, cz, radio, alturaFn, offsetY) {
  const lados = 20;
  const rMid = radio * 0.52;
  const yc = typeof alturaFn === 'function' ? alturaFn(cx, cz) + offsetY : alturaFn;
  const yEn = (x, z) => (typeof alturaFn === 'function' ? alturaFn(x, z) + offsetY : alturaFn);
  for (let i = 0; i < lados; i++) {
    const a0 = (i / lados) * Math.PI * 2;
    const a1 = ((i + 1) / lados) * Math.PI * 2;
    const c0 = Math.cos(a0), s0 = Math.sin(a0);
    const c1 = Math.cos(a1), s1 = Math.sin(a1);
    const mx0 = cx + c0 * rMid, mz0 = cz + s0 * rMid;
    const mx1 = cx + c1 * rMid, mz1 = cz + s1 * rMid;
    const ox0 = cx + c0 * radio, oz0 = cz + s0 * radio;
    const ox1 = cx + c1 * radio, oz1 = cz + s1 * radio;
    const ym0 = yEn(mx0, mz0), ym1 = yEn(mx1, mz1);
    const yo0 = yEn(ox0, oz0), yo1 = yEn(ox1, oz1);
    acc.trianguloArriba(
      cx, yc, cz,
      mx0, ym0, mz0,
      mx1, ym1, mz1,
      cx / 8, cz / 8, mx0 / 8, mz0 / 8, mx1 / 8, mz1 / 8
    );
    acc.trianguloArriba(
      mx0, ym0, mz0,
      ox0, yo0, oz0,
      ox1, yo1, oz1,
      mx0 / 8, mz0 / 8, ox0 / 8, oz0 / 8, ox1 / 8, oz1 / 8
    );
    acc.trianguloArriba(
      mx0, ym0, mz0,
      ox1, yo1, oz1,
      mx1, ym1, mz1,
      mx0 / 8, mz0 / 8, ox1 / 8, oz1 / 8, mx1 / 8, mz1 / 8
    );
  }
}

/**
 * Detecta los cruces donde se encuentran vías vehiculares (extremos o vértices interiores T/X/Y)
 * y ajusta en cada cruce un plano inclinado que sigue la pendiente real del terreno.
 * Cuando dos cruces quedan cerca se mezclan suavemente (partición de la unidad), eliminando
 * escalones invisibles, repisas horizontales en pendientes y quiebres entre calzadas.
 */
function nivelarCruces(datos, alturaFn) {
  const nodos = [];
  const vias = datos.v || [];
  for (let vi = 0; vi < vias.length; vi++) {
    const [tipo, , pts] = vias[vi];
    if (tipo === 'peatonal' || !pts || pts.length < 2) continue;
    const ancho = ANCHO_VIA_3D[tipo] || 6.2;
    for (let k = 0; k < pts.length; k++) {
      const esExtremo = k === 0 || k === pts.length - 1;
      nodos.push({ x: pts[k][0], z: pts[k][1], ancho, vi, esExtremo });
    }
  }
  const padre = nodos.map((_, i) => i);
  const raiz = (i) => { while (padre[i] !== i) { padre[i] = padre[padre[i]]; i = padre[i]; } return i; };
  // Agrupar nodos en un radio de 3.2 m usando rejilla espacial para evitar O(N^2)
  const celdaNodo = new Map();
  for (let i = 0; i < nodos.length; i++) {
    const gx = Math.floor(nodos[i].x / 4);
    const gz = Math.floor(nodos[i].z / 4);
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const lista = celdaNodo.get((gx + dx) * 65536 + (gz + dz));
        if (!lista) continue;
        for (const j of lista) {
          const ddx = nodos[i].x - nodos[j].x;
          const ddz = nodos[i].z - nodos[j].z;
          if (ddx * ddx + ddz * ddz < 10.24) padre[raiz(i)] = raiz(j);
        }
      }
    }
    const k = gx * 65536 + gz;
    const l = celdaNodo.get(k);
    if (l) l.push(i);
    else celdaNodo.set(k, [i]);
  }
  const grupos = new Map();
  nodos.forEach((e, i) => {
    const r = raiz(i);
    if (!grupos.has(r)) grupos.set(r, []);
    grupos.get(r).push(e);
  });
  const cruces = [];
  for (const g of grupos.values()) {
    // Un cruce real tiene al menos 3 ramas (extremos o un vértice interior compartido por >= 2 vías)
    let ramas = 0;
    const viasUnicas = new Set();
    for (const e of g) {
      viasUnicas.add(e.vi);
      ramas += e.esExtremo ? 1 : 2;
    }
    if (ramas < 3 || viasUnicas.size < 2) continue;
    const x = g.reduce((s, e) => s + e.x, 0) / g.length;
    const z = g.reduce((s, e) => s + e.z, 0) / g.length;
    const anchoMax = Math.max(...g.map((e) => e.ancho));
    const radio = anchoMax * 0.5 + 2.4;
    const pasoG = Math.max(2.5, radio * 0.55);
    const gx = (alturaFn(x + pasoG, z) - alturaFn(x - pasoG, z)) / (2 * pasoG);
    const gz = (alturaFn(x, z + pasoG) - alturaFn(x, z - pasoG)) / (2 * pasoG);
    let y0 = alturaFn(x, z);
    let excesoMax = 0;
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const px = x + Math.cos(a) * radio * 0.85;
      const pz = z + Math.sin(a) * radio * 0.85;
      const yPlano = y0 + gx * (px - x) + gz * (pz - z);
      excesoMax = Math.max(excesoMax, alturaFn(px, pz) - yPlano);
    }
    y0 += Math.min(0.08, Math.max(0, excesoMax));
    cruces.push({ x, z, radio, plano: radio * 0.82, y: y0, gx, gz, anchoMax, ramas });
  }
  const rejilla = new Map();
  for (const c of cruces) {
    const r = c.radio + 7;
    for (let i = Math.floor((c.x - r) / 16); i <= Math.floor((c.x + r) / 16); i++) {
      for (let j = Math.floor((c.z - r) / 16); j <= Math.floor((c.z + r) / 16); j++) {
        const k = i * 65536 + j;
        const l = rejilla.get(k);
        if (l) l.push(c);
        else rejilla.set(k, [c]);
      }
    }
  }
  const alturaVia = (x, z) => {
    const base = alturaFn(x, z);
    const cerca = rejilla.get(Math.floor(x / 16) * 65536 + Math.floor(z / 16));
    if (!cerca) return base;
    let wSum = 0;
    let ySum = 0;
    for (let i = 0; i < cerca.length; i++) {
      const c = cerca[i];
      const d = Math.hypot(x - c.x, z - c.z);
      const rExt = c.radio + 7;
      if (d >= rExt) continue;
      let w;
      if (d <= c.plano) {
        w = 1;
      } else {
        const t = (d - c.plano) / (rExt - c.plano);
        w = 1 - t * t * (3 - 2 * t);
      }
      const yc = c.y + c.gx * (x - c.x) + c.gz * (z - c.z);
      wSum += w;
      ySum += w * yc;
    }
    if (wSum <= 0) return base;
    const yCruces = ySum / wSum;
    const mezcla = wSum >= 1 ? 1 : wSum;
    return base + (yCruces - base) * mezcla;
  };
  return { cruces, alturaVia };
}

/**
 * Recorta un polígono (lista de [x, z]) contra un semiplano; dentro = lado con signo <= 0.
 */
function recortarSemiplano(poly, dentro) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = dentro(a);
    const db = dentro(b);
    if (da <= 0) out.push(a);
    if ((da <= 0) !== (db <= 0)) {
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

/** Limita un área a su celda para que las celdas vecinas no se solapen. */
function recortarACelda(anillo, x0, z0, lado) {
  if (!anillo || anillo.length < 3) return [];
  const x1 = x0 + lado, z1 = z0 + lado;
  if (anillo.every(([x, z]) => x >= x0 && x <= x1 && z >= z0 && z <= z1)) return anillo;
  let p = recortarSemiplano(anillo, (q) => x0 - q[0]);
  p = recortarSemiplano(p, (q) => q[0] - x1);
  p = recortarSemiplano(p, (q) => z0 - q[1]);
  return recortarSemiplano(p, (q) => q[1] - z1);
}

function agregarPasoCebra(accCebra, px, pz, ang, anchoVia, alturaFn, offsetY, cruces = []) {
  const tx = Math.cos(ang);
  const tz = Math.sin(ang);
  const nx = -tz;
  const nz = tx;
  // La cebra cubre solo el ancho de la calzada y queda fuera del parche del cruce
  const hw = Math.max(2.0, anchoVia * 0.5 - 0.35);
  const hl = 1.5;

  let poly = [
    [px - tx * hl - nx * hw, pz - tz * hl - nz * hw, 0, 1],
    [px - tx * hl + nx * hw, pz - tz * hl + nz * hw, 1, 1],
    [px + tx * hl + nx * hw, pz + tz * hl + nz * hw, 1, 0],
    [px + tx * hl - nx * hw, pz + tz * hl - nz * hw, 0, 0],
  ];
  const cruce = cruces.find((c) => Math.hypot(px - c.x, pz - c.z) < c.radio + 4);
  if (cruce) {
    // Recorte contra el círculo del parche, aproximado por su tangente hacia el cruce
    const dx = px - cruce.x;
    const dz = pz - cruce.z;
    const dl = Math.hypot(dx, dz) || 1;
    const ux = dx / dl;
    const uz = dz / dl;
    const lim = cruce.plano + 0.15;
    const antes = poly;
    poly = [];
    for (let i = 0; i < antes.length; i++) {
      const a = antes[i];
      const b = antes[(i + 1) % antes.length];
      const da = (a[0] - cruce.x) * ux + (a[1] - cruce.z) * uz - lim;
      const db = (b[0] - cruce.x) * ux + (b[1] - cruce.z) * uz - lim;
      if (da >= 0) poly.push(a);
      if ((da >= 0) !== (db >= 0)) {
        const t = da / (da - db);
        poly.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, a[3] + (b[3] - a[3]) * t]);
      }
    }
    if (poly.length < 3) return;
  }
  const ys = poly.map((q) => alturaFn(q[0], q[1]) + offsetY);
  for (let i = 1; i < poly.length - 1; i++) {
    const a = poly[0];
    const b = poly[i];
    const c = poly[i + 1];
    accCebra.trianguloArriba(a[0], ys[0], a[1], b[0], ys[i], b[1], c[0], ys[i + 1], c[1], a[2], a[3], b[2], b[3], c[2], c[3]);
  }
}

function construirMallaTerreno(datos, celdaM, muestras, segmentos, material, recibirSombras) {
  const x0 = datos.cx * celdaM;
  const z0 = datos.cz * celdaM;
  const n = segmentos + 1;
  const pos = new Float32Array(n * n * 3);
  const uv = new Float32Array(n * n * 2);
  const col = new Float32Array(n * n * 3);
  const idx = [];

  const tieneAgua = datos.w && datos.w.length > 0;
  const cSabana = new THREE.Color(PALETA.pastoSabana);
  const cDorada = new THREE.Color(PALETA.sabanaDorada);
  const cPiedemonte = new THREE.Color(PALETA.piedemonte);
  const cAlto = new THREE.Color(PALETA.piedemonteAlto);
  const cOrilla = new THREE.Color(PALETA.orillaRio);
  const cTmp = new THREE.Color();

  const paso = celdaM / segmentos;
  for (let iz = 0; iz <= segmentos; iz++) {
    const z = z0 + iz * paso;
    for (let ix = 0; ix <= segmentos; ix++) {
      const x = x0 + ix * paso;
      const y = muestrearAlturaCelda(datos, celdaM, muestras, x, z);
      const k = iz * n + ix;
      pos[k * 3] = x;
      // Tres centímetros por debajo del relieve compartido para que ninguna capa quede tapada.
      pos[k * 3 + 1] = y - 0.03;
      pos[k * 3 + 2] = z;
      // UVs continuas en metros del mundo para eliminar costuras entre celdas y pixelación
      uv[k * 2] = x / 22.0;
      uv[k * 2 + 1] = z / 22.0;

      const hx = muestrearAlturaCelda(datos, celdaM, muestras, x + 8, z) - y;
      const hz = muestrearAlturaCelda(datos, celdaM, muestras, x, z + 8) - y;
      const pend = Math.min(1, Math.hypot(hx, hz) / 2.1);
      const ruido = hashCoordenada(Math.floor(x / 24), Math.floor(z / 24));

      cTmp.copy(cSabana).lerp(cDorada, ruido * 0.34);
      if (y > 7 || pend > 0.22) {
        const tP = Math.min(1, Math.max(pend * 0.92, (y - 5) / 36));
        cTmp.lerp(cPiedemonte, tP);
      }
      if (y > 35) {
        const tA = Math.min(1, (y - 35) / 60);
        cTmp.lerp(cAlto, tA);
      }
      if (tieneAgua && y < 1.3) {
        const tR = Math.max(0, Math.min(0.65, (1.3 - y) / 4.5 + 0.25));
        cTmp.lerp(cOrilla, tR * 0.52);
      }

      col[k * 3] = cTmp.r;
      col[k * 3 + 1] = cTmp.g;
      col[k * 3 + 2] = cTmp.b;
    }
  }

  for (let iz = 0; iz < segmentos; iz++) {
    for (let ix = 0; ix < segmentos; ix++) {
      const a = iz * n + ix;
      const b = a + 1;
      const c = a + n;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = recibirSombras;
  mesh.userData = { esTerreno: true, cx: datos.cx, cz: datos.cz };
  return mesh;
}

function elegirPaletaEdificio(uso, cx, cz) {
  if (uso === 'Comercio') return elegirDeLista(FACHADAS_COMERCIO, cx, cz);
  if (uso === 'Equipamiento') return elegirDeLista(FACHADAS_EQUIPAMIENTO, cx, cz);
  if (uso === 'Industrial') return elegirDeLista(FACHADAS_INDUSTRIAL, cx, cz);
  return elegirDeLista(FACHADAS_VIVIENDA, cx, cz);
}

const _m4Inst = new THREE.Matrix4();
const _qInst = new THREE.Quaternion();
const _pInst = new THREE.Vector3();
const _eInst = new THREE.Vector3();
const _ejeY = new THREE.Vector3(0, 1, 0);

/** Registra instancias que el mundo dibuja agrupadas con las de las demás celdas. */
function montarInstanciado(grupo, geo, mat, lista, sombras = false, recibe = false) {
  if (!lista || lista.length === 0) return;
  const matrices = new Float32Array(lista.length * 16);
  for (let i = 0; i < lista.length; i++) {
    const p = lista[i];
    _pInst.set(p.x, p.y, p.z);
    _qInst.setFromAxisAngle(_ejeY, p.rot || 0);
    const e = p.esc ?? 1;
    _eInst.set(e, e, e);
    _m4Inst.compose(_pInst, _qInst, _eInst).toArray(matrices, i * 16);
  }
  grupo.userData.instancias.push({ geo, mat, matrices, sombras, recibe, menor: Boolean(geo.userData.menor) });
}

function calcularEjePrincipalAnillo(anillo) {
  let mejorLen2 = 0;
  let ux = 1;
  let uz = 0;
  for (let i = 0; i < anillo.length; i++) {
    const a = anillo[i];
    const b = anillo[(i + 1) % anillo.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz;
    if (l2 > mejorLen2) {
      mejorLen2 = l2;
      const l = Math.hypot(dx, dz) || 1;
      ux = dx / l;
      uz = dz / l;
    }
  }
  return { ux, uz, ang: Math.atan2(uz, ux) };
}

/**
 * Emite una pista deportiva rectangular orientada (microfútbol o baloncesto) con UVs [0..1]
 * adaptada al relieve del terreno, más sus arcos de microfútbol o tableros con aro de baloncesto.
 */
function agregarPistaCancha(
  acc,
  cx,
  cz,
  largo,
  ancho,
  ang,
  alturaFn,
  offsetY,
  tipoDeporte,
  posArcos,
  posAros,
  accBorde = null,
  accPasto = null
) {
  const tx = Math.cos(ang);
  const tz = Math.sin(ang);
  const nx = -tz;
  const nz = tx;
  const hl = largo * 0.5;
  const hw = ancho * 0.5;

  // Losa plana: la altura es la mayor del terreno bajo la huella completa, así la
  // plaza nunca atraviesa la cancha aunque el terreno tenga pendiente.
  let yBase = -Infinity;
  for (let iu = 0; iu <= 4; iu++) {
    for (let iv = 0; iv <= 2; iv++) {
      const lu = -hl + (iu / 4) * largo;
      const lv = -hw + (iv / 2) * ancho;
      yBase = Math.max(yBase, alturaFn(cx + tx * lu + nx * lv, cz + tz * lu + nz * lv));
    }
  }
  // La plaza sigue el terreno fuera del recorte y puede quedar por encima de la
  // losa si solo se mira la huella. Se muestrea el borde y se sube todo el conjunto.
  let yTerrenoBorde = yBase;
  const margenBorde = 0.32 + 2.95 + 0.45;
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    const muestras = [
      [-hl - margenBorde + t * (largo + margenBorde * 2), -hw - margenBorde],
      [-hl - margenBorde + t * (largo + margenBorde * 2), hw + margenBorde],
      [-hl - margenBorde, -hw - margenBorde + t * (ancho + margenBorde * 2)],
      [hl + margenBorde, -hw - margenBorde + t * (ancho + margenBorde * 2)],
    ];
    for (const [lu, lv] of muestras) {
      yTerrenoBorde = Math.max(
        yTerrenoBorde,
        alturaFn(cx + tx * lu + nx * lv, cz + tz * lu + nz * lv)
      );
    }
  }
  const yPlazaBorde = yTerrenoBorde + (offsetY > 0.5 ? NIVELES_URBANOS.parque : NIVELES_URBANOS.intermedio);
  const yPasto = Math.max(yBase + offsetY, yPlazaBorde + 0.04);
  const y = Math.max(yBase + Math.max(offsetY, 0.42), yPasto + 0.16, yPlazaBorde + 0.10);
  const esquina = (lu, lv) => [cx + tx * lu + nx * lv, cz + tz * lu + nz * lv];
  const pasosU = 4;
  const pasosV = 2;
  for (let iu = 0; iu < pasosU; iu++) {
    const u0 = iu / pasosU;
    const u1 = (iu + 1) / pasosU;
    for (let iv = 0; iv < pasosV; iv++) {
      const v0 = iv / pasosV;
      const v1 = (iv + 1) / pasosV;
      const [ax, az] = esquina(-hl + u0 * largo, -hw + v0 * ancho);
      const [bx, bz] = esquina(-hl + u1 * largo, -hw + v0 * ancho);
      const [ex, ez] = esquina(-hl + u1 * largo, -hw + v1 * ancho);
      const [fx, fz] = esquina(-hl + u0 * largo, -hw + v1 * ancho);
      acc.trianguloArriba(ax, y, az, bx, y, bz, ex, y, ez, u0, v0, u1, v0, u1, v1);
      acc.trianguloArriba(ax, y, az, ex, y, ez, fx, y, fz, u0, v0, u1, v1, u0, v1);
      // Cara inferior de la losa para que el canto se lea aunque la cámara mire de lado
      acc.triangulo(ax, y - 0.08, az, ex, y - 0.08, ez, bx, y - 0.08, bz, 0, 0, 1, 1, 1, 0);
      acc.triangulo(ax, y - 0.08, az, fx, y - 0.08, fz, ex, y - 0.08, ez, 0, 0, 0, 1, 1, 1);
    }
  }

  const g = 0.32;
  const gp = g + 2.95;
  if (accPasto) {
    const anilloPasto = [esquina(-hl - gp, -hw - gp), esquina(hl + gp, -hw - gp), esquina(hl + gp, hw + gp), esquina(-hl - gp, hw + gp)];
    const anilloHueco = [esquina(-hl - g, -hw - g), esquina(hl + g, -hw - g), esquina(hl + g, hw + g), esquina(-hl - g, hw + g)];
    for (let i = 0; i < 4; i++) {
      const a = anilloPasto[i], b = anilloPasto[(i + 1) % 4];
      const c = anilloHueco[i], d = anilloHueco[(i + 1) % 4];
      accPasto.trianguloArriba(a[0], yPasto, a[1], b[0], yPasto, b[1], d[0], yPasto, d[1], 0, 0, 1, 0, 1, 1);
      accPasto.trianguloArriba(a[0], yPasto, a[1], d[0], yPasto, d[1], c[0], yPasto, c[1], 0, 0, 0, 1, 1, 1);
    }
    // Faldón exterior: el pasto queda por encima de la plaza y el canto cierra el desnivel.
    const yFalda = Math.min(yPasto - 0.22, yPlazaBorde - 0.04);
    for (let i = 0; i < 4; i++) {
      const a = anilloPasto[i], b = anilloPasto[(i + 1) % 4];
      accPasto.triangulo(a[0], yFalda, a[1], b[0], yPasto, b[1], b[0], yFalda, b[1], 0, 0, 1, 1, 1, 0);
      accPasto.triangulo(a[0], yFalda, a[1], a[0], yPasto, a[1], b[0], yPasto, b[1], 0, 0, 0, 1, 1, 1);
    }
  }

  // Bordillo perimetral con espesor: cara exterior, cara interior y corona
  if (accBorde) {
    const yb = yPasto - 0.02;
    const yTop = y + 0.12;
    const anilloExt = [esquina(-hl - g, -hw - g), esquina(hl + g, -hw - g), esquina(hl + g, hw + g), esquina(-hl - g, hw + g)];
    const anilloInt = [esquina(-hl, -hw), esquina(hl, -hw), esquina(hl, hw), esquina(-hl, hw)];
    for (let i = 0; i < 4; i++) {
      const a = anilloExt[i], b = anilloExt[(i + 1) % 4];
      const c = anilloInt[i], d = anilloInt[(i + 1) % 4];
      accBorde.triangulo(a[0], yb, a[1], b[0], yb, b[1], b[0], yTop, b[1], 0, 0, 1, 0, 1, 1);
      accBorde.triangulo(a[0], yb, a[1], b[0], yTop, b[1], a[0], yTop, a[1], 0, 0, 1, 1, 0, 1);
      accBorde.triangulo(c[0], y, c[1], d[0], yTop, d[1], d[0], y, d[1], 0, 0, 1, 1, 1, 0);
      accBorde.triangulo(c[0], y, c[1], c[0], yTop, c[1], d[0], yTop, d[1], 0, 0, 0, 1, 1, 1);
      accBorde.trianguloArriba(a[0], yTop, a[1], b[0], yTop, b[1], d[0], yTop, d[1], 0, 0, 1, 0, 1, 1);
      accBorde.trianguloArriba(a[0], yTop, a[1], d[0], yTop, d[1], c[0], yTop, c[1], 0, 0, 0, 1, 1, 1);
    }
  }

  const distExtremo = largo * (tipoDeporte === 'microfutbol' ? 0.44 : 0.435);
  const listaDest = tipoDeporte === 'microfutbol' ? posArcos : posAros;
  const [x0, z0] = esquina(-distExtremo, 0);
  const [x1, z1] = esquina(distExtremo, 0);
  listaDest.push(
    { x: x0, y, z: z0, rot: Math.atan2(tx, tz), esc: 1 },
    { x: x1, y, z: z1, rot: Math.atan2(-tx, -tz), esc: 1 }
  );
  return { cx, cz, y, yPasto, ang, largo, ancho, tx, tz, nx, nz };
}

function exclusionDeCancha(cancha) {
  const margen = 0.32 + 2.95 + 0.28;
  return {
    cx: cancha.cx,
    cz: cancha.cz,
    tx: cancha.tx,
    tz: cancha.tz,
    nx: cancha.nx,
    nz: cancha.nz,
    hl: cancha.largo * 0.5 + margen,
    hw: cancha.ancho * 0.5 + margen,
  };
}

function sentarMobiliarioCancha(cancha, pos) {
  const lado = cancha.ancho * 0.5 - 1.15;
  const banca = (lu, lv, rot) => {
    const x = cancha.cx + cancha.tx * lu + cancha.nx * lv;
    const z = cancha.cz + cancha.tz * lu + cancha.nz * lv;
    pos.bancas.push({ x, y: cancha.y, z, rot, esc: 1 });
  };
  banca(-cancha.largo * 0.22, lado, Math.atan2(cancha.nx, cancha.nz));
  banca(cancha.largo * 0.22, lado, Math.atan2(cancha.nx, cancha.nz));
  pos.gradas.push({
    x: cancha.cx + cancha.nx * -(lado + 0.15),
    y: cancha.y,
    z: cancha.cz + cancha.nz * -(lado + 0.15),
    rot: Math.atan2(-cancha.nx, -cancha.nz),
    esc: 1,
  });
  for (const su of [-1, 1]) {
    for (const sv of [-1, 1]) {
      const lu = su * (cancha.largo * 0.5 - 0.7);
      const lv = sv * (cancha.ancho * 0.5 - 0.7);
      pos.postes.push({
        x: cancha.cx + cancha.tx * lu + cancha.nx * lv,
        y: cancha.y,
        z: cancha.cz + cancha.tz * lu + cancha.nz * lv,
        rot: cancha.ang,
        esc: 1,
      });
    }
  }
}

function canchaCabeEnAnillo(cx, cz, largo, ancho, ang, anillo) {
  const tx = Math.cos(ang);
  const tz = Math.sin(ang);
  const nx = -tz;
  const nz = tx;
  const hl = largo * 0.48;
  const hw = ancho * 0.48;
  const puntos = [
    [cx, cz],
    [cx - tx * hl - nx * hw, cz - tz * hl - nz * hw],
    [cx + tx * hl - nx * hw, cz + tz * hl - nz * hw],
    [cx + tx * hl + nx * hw, cz + tz * hl + nz * hw],
    [cx - tx * hl + nx * hw, cz - tz * hl + nz * hw],
  ];
  for (let i = 0; i < puntos.length; i++) {
    if (!puntoEnAnillo(puntos[i][0], puntos[i][1], anillo)) return false;
  }
  return true;
}

function puntosFuera(anillo, sobreEdificio) {
  return anillo.some(([x, z]) => sobreEdificio(x, z, 0.1));
}

/** La pista y su franja de pasto deben quedar fuera de la calzada. */
function canchaLejosDeVias(cx, cz, largo, ancho, ang, sobreCalzada) {
  const tx = Math.cos(ang), tz = Math.sin(ang);
  const hl = largo / 2 + 3.3, hw = ancho / 2 + 3.3;
  for (let i = 0; i <= 6; i++) {
    for (let j = 0; j <= 4; j++) {
      const u = -hl + (i / 6) * hl * 2, v = -hw + (j / 4) * hw * 2;
      if (sobreCalzada(cx + tx * u - tz * v, cz + tz * u + tx * v, 0.3)) return false;
    }
  }
  return true;
}

/** Sendero peatonal apoyado sobre el nivel urbano que atraviesa y cortado en las calzadas. */
/** Cinta continua de un sendero, con ingletes y cotas compartidas entre tramos. */
function cintaSendero(acc, pts, hw, cota) {
  const P = pts.filter((p, i) => i === 0 || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.05);
  if (P.length < 2) return;
  const seg = [];
  for (let i = 0; i < P.length - 1; i++) {
    const dx = P[i + 1][0] - P[i][0], dz = P[i + 1][1] - P[i][1], L = Math.hypot(dx, dz);
    seg.push({ L, ux: dx / L, uz: dz / L, nx: (-dz / L) * hw, nz: (dx / L) * hw });
  }
  const inglete = (i) => {
    if (i === 0) return [seg[0].nx, seg[0].nz];
    if (i === P.length - 1) return [seg[i - 1].nx, seg[i - 1].nz];
    const a = seg[i - 1], b = seg[i];
    const mx = a.nx + b.nx, mz = a.nz + b.nz, ml = Math.hypot(mx, mz);
    if (ml < hw * 0.8) return [b.nx, b.nz];
    const k = Math.min(1.5, 1 / ((mx * b.nx + mz * b.nz) / (ml * hw))) * hw / ml;
    return [mx * k, mz * k];
  };
  const filas = [];
  let acum = P[0][0] * seg[0].ux + P[0][1] * seg[0].uz;
  const fila = (x, z, ox, oz, d) => {
    const m = cota(x, z);
    filas.push({ ax: x - ox, az: z - oz, bx: x + ox, bz: z + oz, ya: Math.max(m, cota(x - ox, z - oz)), yb: Math.max(m, cota(x + ox, z + oz)), v: d / 13 });
  };
  for (let i = 0; i < seg.length; i++) {
    const s = seg[i];
    const [ox, oz] = inglete(i);
    fila(P[i][0], P[i][1], ox, oz, acum);
    const pasos = Math.max(1, Math.ceil(s.L / 2));
    for (let k = 1; k < pasos; k++) {
      const d = (k / pasos) * s.L;
      if (d < hw || s.L - d < hw) continue;
      fila(P[i][0] + s.ux * d, P[i][1] + s.uz * d, s.nx, s.nz, acum + d);
    }
    acum += s.L;
  }
  const [ex, ez] = inglete(P.length - 1);
  fila(P[P.length - 1][0], P[P.length - 1][1], ex, ez, acum);
  for (let i = 0; i < filas.length - 1; i++) {
    const p = filas[i], q = filas[i + 1];
    const fa = cota((p.ax + q.ax) / 2, (p.az + q.az) / 2) - (p.ya + q.ya) / 2;
    const fb = cota((p.bx + q.bx) / 2, (p.bz + q.bz) / 2) - (p.yb + q.yb) / 2;
    const fc = Math.max(cota((p.ax + q.bx) / 2, (p.az + q.bz) / 2) - (p.ya + q.yb) / 2, cota((p.bx + q.ax) / 2, (p.bz + q.az) / 2) - (p.yb + q.ya) / 2);
    const f = Math.max(fa, fb, fc);
    if (f > 0) { p.ya += f; q.ya += f; p.yb += f; q.yb += f; }
  }
  for (let i = 0; i < filas.length - 1; i++) {
    const p = filas[i], q = filas[i + 1];
    acc.trianguloArriba(p.ax, p.ya, p.az, p.bx, p.yb, p.bz, q.bx, q.yb, q.bz, 0, p.v, 1, p.v, 1, q.v);
    acc.trianguloArriba(p.ax, p.ya, p.az, q.bx, q.yb, q.bz, q.ax, q.ya, q.az, 0, p.v, 1, q.v, 0, q.v);
  }
}

/** Partes de una polilínea que caen dentro de un rectángulo. */
function recortarPolilinea(pts, x0, z0, x1, z1) {
  const out = [];
  let act = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], dx = pts[i + 1][0] - ax, dz = pts[i + 1][1] - az;
    let t0 = 0, t1 = 1, fuera = false;
    for (const [p, q] of [[-dx, ax - x0], [dx, x1 - ax], [-dz, az - z0], [dz, z1 - az]]) {
      if (p === 0) { if (q <= 0) fuera = true; continue; }
      const r = q / p;
      if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r);
    }
    if (fuera || t1 - t0 < 1e-6) { act = null; continue; }
    if (!act || t0 > 0) { act = [[ax + dx * t0, az + dz * t0]]; out.push(act); }
    act.push([ax + dx * t1, az + dz * t1]);
    if (t1 < 1) act = null;
  }
  return out;
}

function agregarSendero(acc, pts, ancho, sobreCalzada, nivelEn, capaEn, alturaFn) {
  const hw = ancho / 2;
  const cota = (x, z) => Math.max(capaEn(x, z) + 0.05, nivelEn(x, z) > 0 ? -Infinity : alturaFn(x, z) + 0.12);
  let pieza = [];
  const cerrar = () => {
    if (pieza.length > 1) cintaSendero(acc, pieza, hw, cota);
    pieza = [];
  };
  // Se conserva la curva original y solo se corta donde el sendero llega a la calzada.
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, z0] = pts[i];
    const [x1, z1] = pts[i + 1];
    const L = Math.hypot(x1 - x0, z1 - z0);
    if (L < 0.05) continue;
    const ux = (x1 - x0) / L, uz = (z1 - z0) / L;
    const libre = (d) => {
      const x = x0 + ux * d, z = z0 + uz * d;
      return !sobreCalzada(x, z, 0.2) && !sobreCalzada(x - uz * hw, z + ux * hw) && !sobreCalzada(x + uz * hw, z - ux * hw);
    };
    const en = (d) => [x0 + ux * d, z0 + uz * d];
    const pasos = Math.max(1, Math.ceil(L / 1.5));
    let dentro = libre(0);
    if (dentro && pieza.length === 0) pieza.push(pts[i]);
    if (!dentro) cerrar();
    for (let s = 1; s <= pasos; s++) {
      const d = (s / pasos) * L;
      const ahora = libre(d);
      if (ahora !== dentro) {
        let lo = ((s - 1) / pasos) * L, hi = d;
        for (let k = 0; k < 6; k++) {
          const m = (lo + hi) / 2;
          if (libre(m) === dentro) lo = m; else hi = m;
        }
        if (dentro) { pieza.push(en(lo)); cerrar(); } else pieza.push(en(hi));
        dentro = ahora;
      }
    }
    if (dentro) pieza.push(pts[i + 1]);
  }
  cerrar();
}

/** Rejilla de segmentos viales para saber rápido si un punto cae sobre la calzada. */
function crearRejillaVias(seg) {
  const T = 16;
  const cubos = new Map();
  for (let s = 0; s < seg.length; s += 5) {
    const m = seg[s + 4] * 0.5 + 4;
    const x0 = Math.floor((Math.min(seg[s], seg[s + 2]) - m) / T), x1 = Math.floor((Math.max(seg[s], seg[s + 2]) + m) / T);
    const z0 = Math.floor((Math.min(seg[s + 1], seg[s + 3]) - m) / T), z1 = Math.floor((Math.max(seg[s + 1], seg[s + 3]) + m) / T);
    for (let ix = x0; ix <= x1; ix++) {
      for (let iz = z0; iz <= z1; iz++) {
        const k = ix * 65536 + iz;
        let l = cubos.get(k);
        if (!l) cubos.set(k, (l = []));
        l.push(s);
      }
    }
  }
  return (x, z, margen = 0) => {
    const l = cubos.get(Math.floor(x / T) * 65536 + Math.floor(z / T));
    if (!l) return false;
    for (const s of l) {
      const ax = seg[s], az = seg[s + 1], dx = seg[s + 2] - ax, dz = seg[s + 3] - az;
      const ll = dx * dx + dz * dz || 1;
      const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / ll));
      const r = seg[s + 4] * 0.5 + margen;
      if ((ax + dx * u - x) ** 2 + (az + dz * u - z) ** 2 < r * r) return true;
    }
    return false;
  };
}

/** Consulta del nivel urbano más alto en un punto de la celda. */
function crearNivelesCelda(capasNivel) {
  const T = 24;
  const cubos = new Map();
  for (const { anillo, nivel } of capasNivel) {
    const b = limitesAnillo(anillo);
    const item = { anillo, nivel, b };
    for (let ix = Math.floor(b.minX / T); ix <= Math.floor(b.maxX / T); ix++) {
      for (let iz = Math.floor(b.minZ / T); iz <= Math.floor(b.maxZ / T); iz++) {
        const k = ix * 65536 + iz;
        let l = cubos.get(k);
        if (!l) cubos.set(k, (l = []));
        l.push(item);
      }
    }
  }
  return (x, z) => {
    const l = cubos.get(Math.floor(x / T) * 65536 + Math.floor(z / T));
    let n = 0;
    if (!l) return n;
    for (const { anillo, nivel, b } of l) {
      if (nivel > n && x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ && puntoEnAnillo(x, z, anillo)) n = nivel;
    }
    return n;
  };
}

export function ejeDeAngulo(ang) {
  return Math.abs(Math.sin(ang)) >= Math.abs(Math.cos(ang)) ? 'NS' : 'EO';
}

/** Agrupa los pasos cebra que pertenecen a una misma intersección. */
export function agruparCruces(pasos) {
  const cruces = [];
  for (const item of pasos) {
    const [px, pz, ang, ancho] = item;
    const d = ancho * 0.5 + 2.8;
    const cx = px - Math.cos(ang) * d;
    const cz = pz - Math.sin(ang) * d;
    let c = cruces.find((k) => Math.hypot(k.x - cx, k.z - cz) < 9);
    if (!c) {
      c = { x: cx, z: cz, ramas: [] };
      cruces.push(c);
    }
    c.ramas.push(item);
  }
  return cruces;
}

export function construirCelda3D(
  datos,
  manifest,
  calidad,
  materiales,
  geoFlora
) {
  const celdaM = manifest.proyeccion.celda;
  const muestras = manifest.proyeccion.muestrasTerreno;
  const grupo = new THREE.Group();
  grupo.name = `celda_${datos.cx}_${datos.cz}`;

  grupo.userData.instancias = [];
  const grupoDetalle = new THREE.Group();
  grupoDetalle.name = `detalle_${datos.cx}_${datos.cz}`;
  grupoDetalle.userData.instancias = [];
  grupo.add(grupoDetalle);
  const grupoLejano = new THREE.Group();
  grupoLejano.userData.instancias = [];
  const grupoArboles = new THREE.Group();
  grupoArboles.userData.instancias = [];

  const alturaFn = crearRelieveCelda(datos, celdaM, muestras);

  // 1. Terreno con relieve real y UVs continuas
  const terrenoMesh = construirMallaTerreno(
    datos,
    celdaM,
    muestras,
    // La malla del terreno usa la misma rejilla que las capas para no atravesar la calzada.
    Math.max(calidad.segmentosTerreno, muestras - 1),
    materiales.terreno,
    calidad.sombras
  );
  const capas = [terrenoMesh];

  // 2. Capas urbanas y naturales adaptadas a la curvatura del terreno
  const accAgua = new AcumuladorMalla(false, true);
  const accManzana = new AcumuladorMalla(false, true);
  const accParque = new AcumuladorMalla(false, true);
  const accPlaza = new AcumuladorMalla(false, true);
  const accCancha = new AcumuladorMalla(false, false);
  const accMicrofutbol = new AcumuladorMalla(false, true);
  const accBaloncesto = new AcumuladorMalla(false, true);
  const accVerde = new AcumuladorMalla(false, true);
  const accViaPrincipal = new AcumuladorMalla(false, true);
  const accViaUnidireccional = new AcumuladorMalla(false, true);
  const accViaLocal = new AcumuladorMalla(false, true);
  const accViaJunta = new AcumuladorMalla(false, true);
  const accViaPeatonal = new AcumuladorMalla(false, true);
  const accPasoCebra = new AcumuladorMalla(false, true);
  const accAcera = new AcumuladorMalla(false, true);
  const accSardinel = new AcumuladorMalla(false, true);
  const accBordeCancha = new AcumuladorMalla(false, false);
  const accPastoCancha = new AcumuladorMalla(false, true);

  const posArcosMicro = [];
  const posArosBalon = [];
  const posConchas = [];
  const posMobiliarioDeporte = { bancas: [], canecas: [], bebederos: [] };
  const posGradasCancha = [];
  const posPostesCancha = [];
  const exclusionesConcha = [];

  // Cada cruce queda en un solo plano inclinado acorde al relieve, sin escalones ni repisas
  const enIntercambiador = esCeldaIntercambiador(manifest, datos);
  const viasTerreno = [];
  const viasNiveles = [];
  for (let vi = 0; vi < (datos.v || []).length; vi++) {
    const v = datos.v[vi];
    const [tipo, , pts] = v;
    if (tipo === 'peatonal' || !pts || pts.length < 2) continue;
    if (enIntercambiador && esViaElevada(pts)) {
      // Conservar solo el empalme a nivel de piso al pie de la rampa para nivelar la horquilla de acceso
      if (pts[0][1] > -1456) viasNiveles.push([tipo, v[1], [pts[0], pts[1]]]);
      continue;
    }
    viasTerreno.push({ vi, tipo, pts, ancho: ANCHO_VIA_3D[tipo] || 6.2 });
    viasNiveles.push(v);
  }
  const datosNiveles = { ...datos, v: viasNiveles };
  const cebras = enIntercambiador ? (datos.x || []).filter(([px, pz]) => !enZonaIntercambiador(px, pz)) : datos.x || [];
  const { cruces, alturaVia } = nivelarCruces(datosNiveles, alturaFn);
  const N = NIVELES_URBANOS;
  const Y_VIA = N.calzada;
  const Y_PARCHE = N.calzada + 0.015;
  const Y_CEBRA = N.calzada + 0.028;
  const xVia0 = datos.cx * celdaM - 0.4;
  const xVia1 = (datos.cx + 1) * celdaM + 0.4;
  const zVia0 = datos.cz * celdaM - 0.4;
  const zVia1 = (datos.cz + 1) * celdaM + 0.4;
  const accParcheCruce = new AcumuladorMalla(false, true);
  const parchesEmitidos = new Set();
  const emitirParche = (px, pz, radio) => {
    if (px < xVia0 - 1.2 || px > xVia1 + 1.2 || pz < zVia0 - 1.2 || pz > zVia1 + 1.2) return;
    const claveP = `${Math.round(px / 2.2)},${Math.round(pz / 2.2)}`;
    if (parchesEmitidos.has(claveP)) return;
    parchesEmitidos.add(claveP);
    agregarParcheCruce(accParcheCruce, px, pz, radio, alturaVia, Y_PARCHE);
  };
  for (const c of cruces) {
    if (c.x < xVia0 - 0.8 || c.x > xVia1 + 0.8 || c.z < zVia0 - 0.8 || c.z > zVia1 + 0.8) continue;
    if (c.ramas <= 3 && c.anchoMax >= 9.0) continue;
    emitirParche(c.x, c.z, Math.min(c.plano * 0.72, c.anchoMax * 0.42));
  }

  // Jerarquía vertical sutil entre clases viales (evita z-fighting en bifurcaciones y empalmes en Y)
  const offsetClaseVia = (tipo) =>
    tipo === 'primaria' ? Y_VIA + 0.008 : tipo === 'secundaria' ? Y_VIA + 0.004 : tipo === 'terciaria' ? Y_VIA : Y_VIA - 0.006;

  // Precalcular segmentos viales para ubicar fachadas y mobiliario
  const segVias = [];
  const segViasAncho = [];
  const opVia = { terreno: alturaFn };
  for (let vi = 0; vi < (datos.v || []).length; vi++) {
    const [tipo, , pts] = datos.v[vi];
    let ancho = ANCHO_VIA_3D[tipo] || 6.2;
    const esElev = enIntercambiador && esViaElevada(pts);
    const p0 = pts[0], pN = pts[pts.length - 1];
    const sentido = !esElev && pts.length >= 2 && tipo !== 'peatonal'
      ? sentidoUnicoIntercambiador(manifest.id, p0[0], p0[1], pN[0], pN[1])
      : 0;
    if (esElev) {
      // El paso elevado dibuja su propia calzada.
    } else if (sentido !== 0) {
      const ptsDir = sentido < 0 ? [...pts].reverse() : pts;
      const esAcceso = (p0[1] < -1410 && pN[1] < -1410) && Math.hypot(pN[0] - p0[0], pN[1] - p0[1]) < 45;
      if (!(enIntercambiador && esAcceso)) {
        if (!esAcceso && ancho < 9.2) ancho = 9.2;
        for (const trozo of recortarPolilinea(ptsDir, xVia0, zVia0, xVia1, zVia1)) {
          agregarCintaVia(accViaUnidireccional, accViaJunta, trozo, ancho, alturaVia, Y_VIA + 0.008, opVia);
        }
      }
    } else if (tipo === 'primaria' || tipo === 'secundaria' || tipo === 'terciaria') {
      const yOff = offsetClaseVia(tipo);
      for (const trozo of recortarPolilinea(pts, xVia0, zVia0, xVia1, zVia1)) {
        agregarCintaVia(accViaPrincipal, accViaJunta, trozo, ancho, alturaVia, yOff, opVia);
      }
    } else if (tipo !== 'peatonal') {
      for (const trozo of recortarPolilinea(pts, xVia0, zVia0, xVia1, zVia1)) {
        agregarCintaVia(accViaLocal, accViaJunta, trozo, ancho, alturaVia, Y_VIA - 0.006, opVia);
      }
    }
    if (tipo !== 'peatonal') {
      for (let s = 0; s < pts.length - 1; s++) {
        const ax = pts[s][0], az = pts[s][1], bx = pts[s + 1][0], bz = pts[s + 1][1];
        segVias.push(ax, az, bx, bz);
        segViasAncho.push(ax, az, bx, bz, ancho);
      }
    }
  }
  const rejasVia = crearRejillaVias(segViasAncho);
  const sobreCalzada = (x, z, margen = 0) => rejasVia(x, z, margen);

  for (const anillo of datos.w || []) {
    agregarCapaElevada(accAgua, null, anillo, alturaFn, NIVEL_AGUA, 0.035, 12, { tolerancia: 0.05 });
  }
  // Normales continuas del relieve para que el brillo del agua no marque los triángulos.
  for (let k = 0; k < accAgua.pos.length; k += 3) {
    const x = accAgua.pos[k], z = accAgua.pos[k + 2];
    const gx = (alturaFn(x - 4, z) - alturaFn(x + 4, z)) / 8, gz = (alturaFn(x, z - 4) - alturaFn(x, z + 4)) / 8;
    const l = Math.hypot(gx, 1, gz);
    accAgua.norm[k] = gx / l; accAgua.norm[k + 1] = 1 / l; accAgua.norm[k + 2] = gz / l;
  }
  for (const anillo of datos.m || []) {
    if (enIntercambiador && anilloEnZona(anillo)) continue;
    agregarPoligonoPlano(accManzana, anillo, alturaFn, 0.05, 0.11, 14);
  }
  const corteArea = {
    x0: datos.cx * celdaM, z0: datos.cz * celdaM,
    x1: (datos.cx + 1) * celdaM, z1: (datos.cz + 1) * celdaM,
    internos: contarCortesInternos((datos.a || []).map((e) => e[1])),
  };
  const corteAcera = {
    x0: datos.cx * celdaM - 1, z0: datos.cz * celdaM - 1,
    x1: (datos.cx + 1) * celdaM + 1, z1: (datos.cz + 1) * celdaM + 1,
    internos: contarCortesInternos(datos.k || []),
  };
  const capasNivel = [];
  const marcar = (anillo, nivel) => { capasNivel.push({ anillo, nivel }); return nivel; };
  const mueblesCancha = { bancas: posMobiliarioDeporte.bancas, gradas: posGradasCancha, postes: posPostesCancha };
  for (const [tipoPlan, anilloPlan] of datos.a || []) {
    if (tipoPlan !== 'concha_canchas' || areaAnillo(anilloPlan) < 4000) continue;
    const centroP = centroideAnillo(anilloPlan);
    const ejeP = calcularEjePrincipalAnillo(anilloPlan);
    const nxP = -ejeP.uz;
    const nzP = ejeP.ux;
    const disenoPlan = [
      { du: -16.5, dv: -14.0, largo: 26.0, ancho: 15.0, dep: 'microfutbol' },
      { du: 16.5, dv: -14.0, largo: 25.0, ancho: 14.5, dep: 'baloncesto' },
      { du: -16.5, dv: 14.0, largo: 25.0, ancho: 14.5, dep: 'baloncesto' },
      { du: 16.5, dv: 14.0, largo: 26.0, ancho: 15.0, dep: 'microfutbol' },
    ];
    let puestas = 0;
    for (const dc of disenoPlan) {
      const px = centroP.x + ejeP.ux * dc.du + nxP * dc.dv;
      const pz = centroP.z + ejeP.uz * dc.du + nzP * dc.dv;
      if (!canchaCabeEnAnillo(px, pz, dc.largo, dc.ancho, ejeP.ang, anilloPlan) || !canchaLejosDeVias(px, pz, dc.largo, dc.ancho, ejeP.ang, sobreCalzada)) continue;
      const cancha = agregarPistaCancha(
        dc.dep === 'microfutbol' ? accMicrofutbol : accBaloncesto,
        px, pz, dc.largo, dc.ancho, ejeP.ang, alturaFn, 0.48, dc.dep,
        posArcosMicro, posArosBalon, accBordeCancha, accPastoCancha
      );
      exclusionesConcha.push(exclusionDeCancha(cancha));
      sentarMobiliarioCancha(cancha, mueblesCancha);
      puestas++;
    }
    if (puestas === 0) {
      for (const [dv, dep] of [[-9.5, 'microfutbol'], [9.5, 'baloncesto']]) {
        const px = centroP.x + nxP * dv;
        const pz = centroP.z + nzP * dv;
        if (!canchaCabeEnAnillo(px, pz, 24, 13.5, ejeP.ang, anilloPlan) || !canchaLejosDeVias(px, pz, 24, 13.5, ejeP.ang, sobreCalzada)) continue;
        const cancha = agregarPistaCancha(
          dep === 'microfutbol' ? accMicrofutbol : accBaloncesto,
          px, pz, 24, 13.5, ejeP.ang, alturaFn, 0.48, dep,
          posArcosMicro, posArosBalon, accBordeCancha, accPastoCancha
        );
        exclusionesConcha.push(exclusionDeCancha(cancha));
        sentarMobiliarioCancha(cancha, mueblesCancha);
      }
    }
  }
  for (const [tipo, crudo] of datos.a || []) {
    const anillo = recortarACelda(crudo, datos.cx * celdaM, datos.cz * celdaM, celdaM);
    if (anillo.length < 3) continue;
    if (tipo === 'plaza') {
      agregarCapaElevada(accPlaza, accSardinel, anillo, alturaVia, marcar(anillo, N.intermedio), 0.18, 13, { corte: corteArea, solapa: true, exclusiones: exclusionesConcha });
    } else if (tipo === 'concha_canchas' && areaAnillo(anillo) < 4000) {
      // Fragmentos menores del recinto recortado entre celdas: solo plazoleta
      agregarCapaElevada(accPlaza, accSardinel, anillo, alturaVia, marcar(anillo, N.intermedio), 0.16, 13, { corte: corteArea, solapa: true, exclusiones: exclusionesConcha });
    } else if (tipo === 'concha_canchas') {
      // Complejo Concha Acústica: plazoleta pavimentada con canchas reales de microfútbol y baloncesto
      agregarCapaElevada(accPlaza, accSardinel, anillo, alturaVia, marcar(anillo, N.intermedio), 0.16, 13, { corte: corteArea, solapa: true, exclusiones: exclusionesConcha });

      const centroC = centroideAnillo(anillo);
      const { ux, uz, ang } = calcularEjePrincipalAnillo(anillo);
      const nx = -uz;
      const nz = ux;

      // Las pistas ya quedaron niveladas antes de pavimentar, con la plaza recortada a su alrededor.
      // Escenario abierto de la Concha Acústica en un extremo libre mirando hacia las canchas
      for (const [duE, dvE, dirU, dirV] of [
        [0, -34, 0, 1],
        [0, 34, 0, -1],
        [-36, 0, 1, 0],
        [36, 0, -1, 0],
      ]) {
        const ex = centroC.x + ux * duE + nx * dvE;
        const ez = centroC.z + uz * duE + nz * dvE;
        if (puntoEnAnillo(ex, ez, anillo)) {
          const fx = ux * dirU + nx * dirV;
          const fz = uz * dirU + nz * dirV;
          posConchas.push({
            x: ex,
            y: alturaFn(ex, ez) + N.intermedio,
            z: ez,
            rot: Math.atan2(fx, fz),
            esc: 1,
          });
          break;
        }
      }

      // Bancas, canecas y dispensadores de agua en el paseo central entre canchas
      for (const duM of [-24, -8, 8, 24]) {
        const mx = centroC.x + ux * duM;
        const mz = centroC.z + uz * duM;
        if (!puntoEnAnillo(mx, mz, anillo)) continue;
        const yM = alturaFn(mx, mz) + N.intermedio;
        posMobiliarioDeporte.bancas.push({ x: mx, y: yM, z: mz, rot: Math.atan2(nx, nz), esc: 1 });
        if (Math.abs(duM) === 8) {
          posMobiliarioDeporte.bebederos.push({
            x: mx + ux * 3.0,
            y: alturaFn(mx + ux * 3.0, mz + uz * 3.0) + N.intermedio,
            z: mz + uz * 3.0,
            rot: Math.atan2(nx, nz),
            esc: 1,
          });
          posMobiliarioDeporte.canecas.push({
            x: mx - ux * 3.0,
            y: alturaFn(mx - ux * 3.0, mz - uz * 3.0) + N.intermedio,
            z: mz - uz * 3.0,
            rot: Math.atan2(nx, nz),
            esc: 1,
          });
        }
      }
    } else if (tipo === 'cancha') {
      agregarCapaElevada(accPastoCancha, accSardinel, anillo, alturaVia, marcar(anillo, N.parque), 0.1, 14, { corte: corteArea, solapa: true });
      const areaC = areaAnillo(anillo);
      if (areaC >= 220 && areaC <= 6500) {
        const cC = centroideAnillo(anillo);
        const { ux, uz, ang } = calcularEjePrincipalAnillo(anillo);
        const nx = -uz;
        const nz = ux;
        let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
        for (let i = 0; i < anillo.length; i++) {
          const dx = anillo[i][0] - cC.x;
          const dz = anillo[i][1] - cC.z;
          const pu = dx * ux + dz * uz;
          const pv = dx * nx + dz * nz;
          if (pu < minU) minU = pu;
          if (pu > maxU) maxU = pu;
          if (pv < minV) minV = pv;
          if (pv > maxV) maxV = pv;
        }
        const largoC = Math.min(34, Math.max(18, (maxU - minU) * 0.84));
        const anchoC = Math.min(20, Math.max(11, (maxV - minV) * 0.84));
        if (canchaCabeEnAnillo(cC.x, cC.z, largoC, anchoC, ang, anillo) && canchaLejosDeVias(cC.x, cC.z, largoC, anchoC, ang, sobreCalzada)) {
          const dep = hashCoordenada(cC.x, cC.z) < 0.52 ? 'microfutbol' : 'baloncesto';
          const cancha = agregarPistaCancha(
            dep === 'microfutbol' ? accMicrofutbol : accBaloncesto,
            cC.x,
            cC.z,
            largoC,
            anchoC,
            ang,
            alturaFn,
            N.parque + 0.04,
            dep,
            posArcosMicro,
            posArosBalon,
            accBordeCancha,
            accPastoCancha
          );
          exclusionesConcha.push(exclusionDeCancha(cancha));
          sentarMobiliarioCancha(cancha, mueblesCancha);
        }
      }
    } else if (tipo === 'parque') {
      agregarCapaElevada(accParque, accSardinel, anillo, alturaVia, marcar(anillo, N.parque), 0.048, 12, { corte: corteArea, solapa: true });
    } else if (tipo === 'parqueadero' || tipo === 'estacion') {
      agregarCapaElevada(accPlaza, accSardinel, anillo, alturaVia, marcar(anillo, N.intermedio), 0.16, 13, { corte: corteArea, solapa: true, exclusiones: exclusionesConcha });
    } else {
      agregarCapaElevada(accVerde, accSardinel, anillo, alturaVia, marcar(anillo, N.parque), 0.042, 13, { corte: corteArea, solapa: true });
    }
  }

  // Pasos peatonales (cebras colombianas) bien demarcados en intersecciones urbanas
  if (enIntercambiador) {
    for (const anillo of datos.m || []) {
      if (anilloEnZona(anillo)) agregarCapaElevada(accVerde, accSardinel, anillo, alturaVia, marcar(anillo, N.acera), 0.042, 13, { corte: corteAcera, solapa: true });
    }
  }
  for (const item of cebras) {
    const [px, pz, ang, anchoV] = item;
    agregarPasoCebra(accPasoCebra, px, pz, ang, anchoV, alturaVia, Y_CEBRA, cruces);
  }

  // Andenes continuos sobre la calzada con sardinel de concreto y corona biselada
  for (const anillo of datos.k || []) {
    if (enIntercambiador) {
      if (anilloEnZona(anillo)) continue;
      const ca = centroideAnillo(anillo);
      if (ca.x > 1072 && ca.x < 1106 && ca.z > -1492 && ca.z < -1445) continue;
    }
    agregarCapaElevada(accAcera, accSardinel, anillo, alturaVia, marcar(anillo, N.acera), 0.21, 11, { corte: corteAcera, corona: 0.14 });
  }

  const nivelEn = crearNivelesCelda(capasNivel);
  const capasVisibles = new IndiceSuperficie(datos.cx * celdaM - 32, datos.cz * celdaM - 32, celdaM + 64, 6).construir(
    [accParque, accPlaza, accVerde, accAcera, accPastoCancha, accMicrofutbol, accBaloncesto, accManzana]
      .map((a) => ({ posiciones: a.pos }))
  );
  const cx0 = datos.cx * celdaM + 0.01, cx1 = (datos.cx + 1) * celdaM - 0.01;
  const cz0 = datos.cz * celdaM + 0.01, cz1 = (datos.cz + 1) * celdaM - 0.01;
  // En el borde de la celda se prolonga el escalón de la capa contigua.
  const capaFuera = (x, z) => {
    const t = alturaFn(x, z);
    const xi = Math.min(cx1, Math.max(cx0, x)), zi = Math.min(cz1, Math.max(cz0, z));
    if (xi === x && zi === z) return t - 0.03;
    return Math.max(t - 0.03, t + capasVisibles.consultar(xi, zi) - alturaFn(xi, zi));
  };
  const capaEn = (x, z) => {
    const y = capasVisibles.consultar(x, z);
    const dentro = x >= cx0 && x <= cx1 && z >= cz0 && z <= cz1;
    if (y > -Infinity && dentro) return Math.max(y, alturaFn(x, z) - 0.03);
    return Math.max(y, capaFuera(x, z));
  };
  /** Cota de la superficie urbana visible en un punto. */
  const sueloEn = (x, z) => (sobreCalzada(x, z, 0.05) ? alturaVia(x, z) + N.calzada : capaEn(x, z));

  // Senderos peatonales: siguen el nivel de cada capa y nunca tapan la calzada vehicular.
  for (const [tipo, , pts] of datos.v || []) {
    if (tipo !== 'peatonal') continue;
    for (const trozo of recortarPolilinea(pts, cx0 - 1.5, cz0 - 1.5, cx1 + 1.5, cz1 + 1.5)) agregarSendero(accViaPeatonal, trozo, ANCHO_VIA_3D.peatonal, sobreCalzada, (x, z) => nivelEn(Math.min(cx1, Math.max(cx0, x)), Math.min(cz1, Math.max(cz0, z))), capaEn, alturaFn);
  }

  const superficiesSuelo = [terrenoMesh];
  const superficiesCalzada = [terrenoMesh];

  const montarCapa = (
    acc,
    mat,
    recibeSombra = false,
    proyectaSombra = false,
    destino = grupo,
    tipoSuperficie = null
  ) => {
    const geo = acc.construir();
    if (!geo) return;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = calidad.sombras && recibeSombra;
    mesh.castShadow = calidad.sombras && proyectaSombra;
    if (destino === grupo) capas.push(mesh);
    else destino.add(mesh);
    mesh.renderOrder = mat.userData.orden ?? 0;
    if (tipoSuperficie === 'suelo' || tipoSuperficie === 'calzada') {
      superficiesSuelo.push(mesh);
    }
    if (tipoSuperficie === 'calzada') {
      superficiesCalzada.push(mesh);
    }
  };

  /** Agrega geometría a una capa ya montada sin sumar otra llamada de dibujo. */
  const anexarCapa = (acc, mat, tipoSuperficie) => {
    if (!acc.pos.length) return;
    const previa = capas.find((c) => c.material === mat);
    if (!previa) {
      montarCapa(acc, mat, true, false, grupo, tipoSuperficie);
      return;
    }
    const g = previa.geometry;
    const extra = { position: acc.pos, normal: acc.norm, uv: acc.uv };
    for (const nombre of Object.keys(g.attributes)) {
      const a = g.attributes[nombre];
      const b = extra[nombre] || [];
      const arr = new Float32Array(a.array.length + b.length);
      arr.set(a.array);
      arr.set(b, a.array.length);
      g.setAttribute(nombre, new THREE.BufferAttribute(arr, a.itemSize));
    }
    g.computeBoundingSphere();
  };

  montarCapa(accAgua, materiales.agua, false);
  montarCapa(accManzana, materiales.manzana, true, false, grupo, 'suelo');
  montarCapa(accVerde, materiales.verde, true, false, grupo, 'suelo');
  montarCapa(accParque, materiales.parque, true, false, grupo, 'suelo');
  montarCapa(accPlaza, materiales.plaza, true, false, grupo, 'suelo');
  montarCapa(accPastoCancha, materiales.pastoCancha, true, false, grupo, 'suelo');
  montarCapa(accBordeCancha, materiales.bordeCancha, true, true, grupo);
  montarCapa(accMicrofutbol, materiales.canchaMicrofutbol, true, false, grupo, 'suelo');
  montarCapa(accBaloncesto, materiales.canchaBaloncesto, true, false, grupo, 'suelo');
  montarCapa(accViaPeatonal, materiales.viaPeatonal, true, false, grupo, 'suelo');
  montarCapa(accViaJunta, materiales.viaJunta, true, false, grupo, 'calzada');
  montarCapa(accViaLocal, materiales.viaLocal, true, false, grupo, 'calzada');
  montarCapa(accViaPrincipal, materiales.viaPrincipal, true, false, grupo, 'calzada');
  montarCapa(accViaUnidireccional, materiales.viaUnidireccional || materiales.viaPrincipal, true, false, grupo, 'calzada');
  // Orden de dibujo: asfalto base, parche de cruce sin demarcación, luego cebras
  montarCapa(accParcheCruce, materiales.viaParche, true, false, grupo, 'calzada');
  montarCapa(accPasoCebra, materiales.pasoCebra, true, false, grupo, 'calzada');
  montarCapa(accAcera, materiales.acera, true, false, grupo, 'suelo');
  montarCapa(accSardinel, materiales.sardinel, true);

  // Parque de skate: solo existe mientras su celda está cargada cerca del jugador.
  let skatepark = null;
  if (materiales.skatepark && esCeldaSkatepark(manifest, datos)) {
    skatepark = obtenerSkatepark(capaEn, alturaFn);
    const malla = new THREE.Mesh(skatepark.geometria, materiales.skatepark);
    malla.name = 'skatepark';
    malla.receiveShadow = Boolean(calidad.sombras);
    malla.castShadow = Boolean(calidad.sombras) && !calidad.esMovil && !calidad.altoMovil;
    malla.renderOrder = materiales.skatepark.userData.orden;
    capas.push(malla);
    skatepark.malla = malla;
    prepararGrafiti(materiales.grafiti, calidad);
    const grafiti = new THREE.Mesh(skatepark.grafiti, materiales.grafiti);
    grafiti.name = 'grafitis';
    grafiti.receiveShadow = Boolean(calidad.sombras);
    grafiti.renderOrder = malla.renderOrder + 1;
    grafiti.userData.omitirLejos = true;
    capas.push(grafiti);
  }

  let intercambiador = null;
  if (enIntercambiador && materiales.skatepark) {
    const c = obtenerIntercambiador().celdas.get(`${datos.cx}_${datos.cz}`);
    if (c) {
      intercambiador = { choques: c.choques, faroles: c.faroles, luces: c.luces, mallas: [] };
      for (const [geo, mat, sombra, esMarca] of [
        [c.pasto, materiales.verde, false, false],
        [c.asfalto, materiales.viaJunta, false, false],
        [c.obra, materiales.skatepark, true, false],
        [c.marcas, materiales.skatepark, false, true],
      ]) {
        if (!geo) continue;
        const malla = new THREE.Mesh(geo.clone(), mat);
        malla.name = 'intercambiador';
        malla.receiveShadow = Boolean(calidad.sombras);
        malla.castShadow = sombra && Boolean(calidad.sombras) && !calidad.esMovil && !calidad.altoMovil;
        malla.renderOrder = mat.userData.orden ?? 0;
        capas.push(malla);
        if (!esMarca) intercambiador.mallas.push(malla);
      }
    }
  }

  let zonaCancha = null;
  if (esCeldaZonaCancha(manifest, datos) && materiales.mallaCancha) {
    const zona = obtenerZonaCancha(capaEn);
    const x0c = datos.cx * celdaM, z0c = datos.cz * celdaM;
    const propia = (q) => q.x >= x0c && q.x < x0c + celdaM && q.z >= z0c && q.z < z0c + celdaM;
    const choques = zona.choques.filter(propia);
    zonaCancha = { choques, mallas: [] };
    if (datos.cx === 3 && datos.cz === -6) {
      for (const [geo, mat] of [[zona.postes, materiales.skatepark], [zona.gradas, materiales.skatepark], [zona.malla, materiales.mallaCancha]]) {
        if (!geo) continue;
        const malla = new THREE.Mesh(geo.clone(), mat);
        malla.name = 'zonaCancha';
        malla.receiveShadow = Boolean(calidad.sombras);
        malla.castShadow = Boolean(calidad.sombras) && !calidad.esMovil && !calidad.altoMovil;
        malla.renderOrder = mat.userData.orden ?? 0;
        capas.push(malla);
        zonaCancha.mallas.push(malla);
      }
    }
  }

  // Preprocesar huellas de edificios de la celda para detectar muros medianeros colindantes
  const crudosEdif = (datos.e || []).filter((e) => !(esCeldaZonaCancha(manifest, datos) && e[1] && edificioRetirado(e[1])) && !(e[1] && edificioEnSitio(manifest?.id, e[1])));
  const preEdifs = [];
  for (let i = 0; i < crudosEdif.length; i++) {
    const [altCruda, anilloCrudo, meta] = crudosEdif[i];
    if (!anilloCrudo || anilloCrudo.length < 3) continue;
    const anillo = orientarAnilloExterior(anilloCrudo);
    const area = areaAnillo(anillo);
    if (area < 6) continue;
    const bounds = limitesAnillo(anillo);
    preEdifs.push({ idxOrig: i, altCruda, anillo, meta, area, bounds });
  }

  const puntoEnOtroEdificio = (px, pz, idxPropio) => {
    for (let j = 0; j < preEdifs.length; j++) {
      if (j === idxPropio) continue;
      const b = preEdifs[j].bounds;
      if (px >= b.minX - 0.35 && px <= b.maxX + 0.35 && pz >= b.minZ - 0.35 && pz <= b.maxZ + 0.35) {
        if (puntoEnAnillo(px, pz, preEdifs[j].anillo)) return true;
      }
    }
    return false;
  };

  const dist2AVia = (px, pz) => {
    let minD2 = 999999;
    for (let s = 0; s < segVias.length; s += 4) {
      const r = puntoMasCercanoEnSegmento(
        px,
        pz,
        segVias[s],
        segVias[s + 1],
        segVias[s + 2],
        segVias[s + 3]
      );
      if (r.dist2 < minD2) minD2 = r.dist2;
    }
    return minD2;
  };

  // 3. Edificios fusionados con orientación de fachada a calle, muros medianeros, toldos y techos con cumbrera
  const accZocalo = new AcumuladorMalla(true, false);
  const accMedianera = new AcumuladorMalla(true, true);
  const accFachadas = {
    vivienda: new AcumuladorMalla(true, true),
    comercio: new AcumuladorMalla(true, true),
    equipamiento: new AcumuladorMalla(true, true),
    industrial: new AcumuladorMalla(true, true),
  };
  const accTeja = new AcumuladorMalla(true, true);
  const accZinc = new AcumuladorMalla(true, true);
  const accTechoMod = new AcumuladorMalla(true, true);
  const accDetTecho = new AcumuladorMalla(true, true);
  const accDetZocalo = new AcumuladorMalla(true, false);

  const edificiosMeta = [];
  const posEquiposTecho = [];
  const cZoc = new THREE.Color(PALETA.zocalo);
  const cTejaA = new THREE.Color(PALETA.tejaTerracota);
  const cTejaB = new THREE.Color(PALETA.tejaOcre);
  const cTejaC = new THREE.Color(PALETA.tejaEnvejecida);
  const cZinc = new THREE.Color(PALETA.cubiertaZinc);
  const cMod = new THREE.Color(PALETA.techoModerno);
  const cCornisa = new THREE.Color(PALETA.cornisaModerna);

  for (let pIdx = 0; pIdx < preEdifs.length; pIdx++) {
    const { idxOrig, altCruda, anillo, meta, area, bounds } = preEdifs[pIdx];
    const centro = centroideAnillo(anillo);
    const hRand = hashCoordenada(centro.x, centro.z);
    const hRand2 = hashCoordenada(centro.x + 37.1, centro.z - 19.4);

    const altura = Number(altCruda) || 4.0;
    const alturaVisual = meta?.e === 0 ? altura : Math.max(3.0, altura + (hRand - 0.5) * 0.45);

    let yMin = Infinity;
    let yMax = -Infinity;
    let yCapa = capasVisibles.consultar(centro.x, centro.z);
    for (let k = 0; k < anillo.length; k++) {
      const yv = alturaFn(anillo[k][0], anillo[k][1]);
      if (yv < yMin) yMin = yv;
      if (yv > yMax) yMax = yv;
      yCapa = Math.max(yCapa, capasVisibles.consultar(anillo[k][0], anillo[k][1]));
    }
    const yFalda = yMin - 1.5;
    const yBase = Math.max(yMax + 0.14, yCapa);
    const yZocalo = yBase + Math.min(0.68, alturaVisual * 0.16);
    const yTecho = yBase + alturaVisual;
    const hPared = Math.max(2.2, yTecho - yZocalo);

    const uso = meta?.u || 'Edificación';
    const esComercial = uso === 'Comercio' || (uso === 'Edificación' && hRand2 > 0.84 && dist2AVia(centro.x, centro.z) < 20 * 20);
    const colorHex = elegirPaletaEdificio(esComercial ? 'Comercio' : uso, centro.x, centro.z);
    _colorTmp.setHex(colorHex);
    const fr = _colorTmp.r;
    const fg = _colorTmp.g;
    const fb = _colorTmp.b;

    const zr = cZoc.r * 0.58 + fr * 0.42;
    const zg = cZoc.g * 0.58 + fg * 0.42;
    const zb = cZoc.b * 0.58 + fb * 0.42;

    const varianteAtlas = Math.floor(hRand * 4) % 4;
    const n = anillo.length;

    // Hallar también el segmento más largo para orientar cumbrera del techo
    let mejorSegLen = 0;
    let ejeUx = 1;
    let ejeUz = 0;

    for (let k = 0; k < n; k++) {
      const a = anillo[k];
      const b = anillo[(k + 1) % n];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const segLen = Math.hypot(dx, dz);
      if (segLen < 0.05) continue;

      if (segLen > mejorSegLen) {
        mejorSegLen = segLen;
        ejeUx = dx / segLen;
        ejeUz = dz / segLen;
      }

      // Normal exterior del muro (anillo orientado en sentido horario en XZ: exterior = (-dz, dx) o (dz, -dx)?
      // Verificación: p3(0,10)->p2(10,10): dx=10, dz=0 => normal exterior +Z = (0, +1) = (-dz, dx)/segLen!)
      const nx = -dz / segLen;
      const nz = dx / segLen;
      const mx = (a[0] + b[0]) * 0.5;
      const mz = (a[1] + b[1]) * 0.5;

      // Zócalo inferior continuo con AO de contacto con el andén
      accZocalo.quadMuroAO(
        a[0], a[1], b[0], b[1],
        yFalda, yZocalo,
        0, 0, 1, 1,
        zr, zg, zb,
        0.72, 0.96
      );

      // ¿Muro medianero colindante con otro edificio o muro muy angosto (< 2.6 m)?
      const bloqueadoVecino =
        puntoEnOtroEdificio(mx + nx * 1.65, mz + nz * 1.65, pIdx) ||
        (segLen > 4.0 && puntoEnOtroEdificio(mx + nx * 2.4, mz + nz * 2.4, pIdx));
      const d2Calle = dist2AVia(mx + nx * 1.2, mz + nz * 1.2);
      const miraACalle = !bloqueadoVecino && d2Calle < 24 * 24;

      if (bloqueadoVecino || segLen < 2.6 || (!miraACalle && uso !== 'Equipamiento' && segLen < 4.4)) {
        // Muro lateral / medianero limpio con AO inferior y bajo cubierta
        const u1Med = segLen / 6.0;
        const v1Med = hPared / 6.0;
        const mr = fr * 0.94;
        const mg = fg * 0.93;
        const mb = fb * 0.92;
        accMedianera.quadMuroAO(
          a[0], a[1], b[0], b[1],
          yZocalo, yTecho,
          0, 0, u1Med, v1Med,
          mr, mg, mb,
          0.84, 0.88
        );
        continue;
      }

      // Bahías enteras para que nunca se corten puertas ni ventanas en las esquinas
      const nBahias = Math.max(1, Math.round(segLen / 6.8));
      const uSpan = nBahias * 0.5;
      const uxDir = dx / segLen;
      const uzDir = dz / segLen;

      if (uso === 'Industrial') {
        const uInd = Math.max(1, Math.round(segLen / 8.5));
        accFachadas.industrial.quadMuroAO(
          a[0], a[1], b[0], b[1],
          yZocalo, yTecho,
          0, 0.02, uInd, 0.98,
          fr, fg, fb,
          0.82, 0.90
        );
      } else if (uso === 'Equipamiento') {
        const uEq = Math.max(1, Math.round(segLen / 8.0));
        const pisosEq = Math.max(1, Math.round(hPared / 3.2));
        const vEq = pisosEq * 0.5;
        accFachadas.equipamiento.quadMuroAO(
          a[0], a[1], b[0], b[1],
          yZocalo, yTecho,
          0, 0, uEq, vEq,
          fr, fg, fb,
          0.82, 0.88
        );
      } else if (hPared > 7.8) {
        // Edificio de 3 o más pisos: zócalo comercial en planta baja + pisos superiores repetibles
        const yPodio = yZocalo + 3.25;
        const vBaseCom = varianteAtlas * 0.25 + 0.005;
        const vTopCom = varianteAtlas * 0.25 + 0.121;
        accFachadas.comercio.quadMuroAO(
          a[0], a[1], b[0], b[1],
          yZocalo, yPodio,
          0, vBaseCom, uSpan, vTopCom,
          fr, fg, fb,
          0.80, 0.88
        );

        const pisosSup = Math.max(1, Math.round((yTecho - yPodio) / 3.0));
        const vSup = pisosSup * 0.5;
        const uSup = Math.max(1, Math.round(segLen / 7.5));
        accFachadas.equipamiento.quadMuroAO(
          a[0], a[1], b[0], b[1],
          yPodio, yTecho,
          0, 0, uSup, vSup,
          fr, fg, fb,
          0.88, 0.88
        );
      } else {
        // Vivienda o comercio de 1 o 2 pisos con escala humana exacta y AO horneado
        const esUnPiso = hPared < 4.35;
        const v0 = varianteAtlas * 0.25 + 0.005;
        const v1 = varianteAtlas * 0.25 + (esUnPiso ? 0.121 : 0.245);
        const accDest = esComercial && miraACalle ? accFachadas.comercio : accFachadas.vivienda;

        accDest.quadMuroAO(
          a[0], a[1], b[0], b[1],
          yZocalo, yTecho,
          0, v0, uSpan, v1,
          fr, fg, fb,
          0.82, 0.87
        );
      }

      // === RELIEVE ARQUITECTÓNICO 3D COLOMBIANO (0 draw calls extra, fusionado en accTechoMod / accZocalo) ===
      if (calidad.detalleFachada && miraACalle && segLen >= 3.8 && uso !== 'Industrial') {
        const crMold = cCornisa.r * 0.92;
        const cgMold = cCornisa.g * 0.91;
        const cbMold = cCornisa.b * 0.89;

        // 1. Cornisa superior 3D de remate bajo el techo / parapeto
        accDetTecho.prismaFachada(
          a[0], a[1], b[0], b[1], nx, nz,
          yTecho - 0.24, yTecho + 0.02, 0.0, 0.22,
          crMold, cgMold, cbMold
        );

        // 2. Pilastras verticales en esquinas y división de bahías (profundidad real a luz rasante)
        if (segLen >= 5.2) {
          const wPil = 0.26;
          const pasosPil = segLen >= 10.5 ? [0.04, 0.5, 0.96] : [0.04, 0.96];
          for (const tPil of pasosPil) {
            const dC = tPil * segLen;
            const dA = Math.max(0.02, dC - wPil * 0.5);
            const dB = Math.min(segLen - 0.02, dC + wPil * 0.5);
            accDetZocalo.prismaFachada(
              a[0] + uxDir * dA, a[1] + uzDir * dA,
              a[0] + uxDir * dB, a[1] + uzDir * dB,
              nx, nz,
              yZocalo, yTecho - 0.24, 0.0, 0.13,
              fr * 0.96, fg * 0.95, fb * 0.93
            );
          }
        }

        // 3. Moldura de entrepiso / marquesina comercial 3D
        const esDosOMas = hPared >= 4.45;
        if (esComercial && segLen >= 4.2) {
          const yMarq = esDosOMas ? yZocalo + Math.min(3.35, hPared * 0.49) : yTecho - 0.34;
          accDetTecho.prismaFachada(
            a[0], a[1], b[0], b[1], nx, nz,
            yMarq - 0.14, yMarq + 0.04, 0.0, 0.68,
            crMold * 0.86, cgMold * 0.86, cbMold * 0.85
          );
        } else if (esDosOMas) {
          // Losa saliente de entrepiso en edificios de 2+ pisos
          const yEntre = yZocalo + (hPared > 7.8 ? 3.25 : hPared * 0.5);
          accDetTecho.prismaFachada(
            a[0], a[1], b[0], b[1], nx, nz,
            yEntre - 0.16, yEntre + 0.04, 0.0, 0.2,
            crMold, cgMold, cbMold
          );
        }

        // 4. Balcones 3D colombianos en pisos superiores (losa + antepecho oscuro / pasamanos)
        if (esDosOMas && segLen >= 5.0 && ((k + Math.floor(hRand * 7)) % 2 === 0 || hPared > 7.8)) {
          const numPisosBalc = hPared > 7.8 ? Math.min(3, Math.floor((hPared - 3.2) / 3.0)) : 1;
          const numBalcAncho = segLen >= 11.5 ? 2 : 1;
          for (let pB = 0; pB < numPisosBalc; pB++) {
            const yLosa = hPared > 7.8 ? yZocalo + 3.25 + pB * 3.0 : yZocalo + hPared * 0.5;
            if (yLosa + 1.25 > yTecho) break;
            for (let bIdx = 0; bIdx < numBalcAncho; bIdx++) {
              const frac0 = numBalcAncho === 2 ? (bIdx === 0 ? 0.14 : 0.56) : 0.22;
              const frac1 = numBalcAncho === 2 ? (bIdx === 0 ? 0.44 : 0.86) : 0.78;
              const bx0 = a[0] + uxDir * (segLen * frac0);
              const bz0 = a[1] + uzDir * (segLen * frac0);
              const bx1 = a[0] + uxDir * (segLen * frac1);
              const bz1 = a[1] + uzDir * (segLen * frac1);
              // Losa de concreto saliente del balcón (0.72 m)
              accDetTecho.prismaFachada(
                bx0, bz0, bx1, bz1, nx, nz,
                yLosa - 0.12, yLosa + 0.08, 0.0, 0.74,
                crMold, cgMold, cbMold
              );
              // Antepecho / baranda frontal en hierro oscuro o mampostería pintada
              const barOscura = (varianteAtlas + bIdx) % 2 === 0;
              const brR = barOscura ? 0.2 : fr * 0.88;
              const brG = barOscura ? 0.24 : fg * 0.88;
              const brB = barOscura ? 0.28 : fb * 0.86;
              accDetZocalo.prismaFachada(
                bx0, bz0, bx1, bz1, nx, nz,
                yLosa + 0.08, yLosa + 0.94, 0.62, 0.74,
                brR, brG, brB
              );
              // Pasamanos superior metálico del balcón
              accDetZocalo.prismaFachada(
                bx0, bz0, bx1, bz1, nx, nz,
                yLosa + 0.94, yLosa + 1.02, 0.58, 0.76,
                0.18, 0.21, 0.24
              );
              // Costados de la baranda cerrando hacia la fachada
              const pLen = 0.12;
              accDetZocalo.prismaFachada(
                bx0, bz0, bx0 + uxDir * pLen, bz0 + uzDir * pLen, nx, nz,
                yLosa + 0.08, yLosa + 0.94, 0.0, 0.62,
                brR, brG, brB
              );
              accDetZocalo.prismaFachada(
                bx1 - uxDir * pLen, bz1 - uzDir * pLen, bx1, bz1, nx, nz,
                yLosa + 0.08, yLosa + 0.94, 0.0, 0.62,
                brR, brG, brB
              );
            }
          }
        }
      }
    }

    // Selección realista de cubierta: teja de barro envejecida, cubierta metálica de zinc o losa con parapeto
    const aptoInclinado =
      (uso === 'Vivienda' ||
        uso === 'Completado urbano' ||
        (uso === 'Edificación' && area < 260 && hRand > 0.22)) &&
      alturaVisual <= 8.6 &&
      anillo.length <= 12 &&
      area < 350 &&
      puntoEnAnillo(centro.x, centro.z, anillo);

    let yCumbre = yTecho;
    if (aptoInclinado) {
      const esZinc = hRand2 < 0.28;
      const accCub = esZinc ? accZinc : accTeja;
      const ct = esZinc
        ? cZinc
        : hRand < 0.36
          ? cTejaA
          : hRand < 0.72
            ? cTejaB
            : cTejaC;

      const elevTecho = Math.min(1.95, Math.max(0.82, Math.sqrt(area) * 0.125));
      yCumbre = yTecho + elevTecho;

      // Calcular cumbrera horizontal a lo largo del eje principal de la casa (evita pirámides tipo LEGO)
      let minProj = Infinity;
      let maxProj = -Infinity;
      let minPerp = Infinity;
      let maxPerp = -Infinity;
      for (let k = 0; k < n; k++) {
        const dx = anillo[k][0] - centro.x;
        const dz = anillo[k][1] - centro.z;
        const pr = dx * ejeUx + dz * ejeUz;
        const pp = -dx * ejeUz + dz * ejeUx;
        if (pr < minProj) minProj = pr;
        if (pr > maxProj) maxProj = pr;
        if (pp < minPerp) minPerp = pp;
        if (pp > maxPerp) maxPerp = pp;
      }

      const largoEje = maxProj - minProj;
      const anchoEje = Math.max(1, maxPerp - minPerp);
      let c0x = centro.x, c0z = centro.z;
      let c1x = centro.x, c1z = centro.z;
      let tieneCumbrera = false;

      if (largoEje > anchoEje * 1.18 && n <= 8) {
        const semiCumbre = Math.max(0, (largoEje - anchoEje * 0.85) * 0.45);
        if (semiCumbre > 0.6) {
          const t0x = centro.x - ejeUx * semiCumbre;
          const t0z = centro.z - ejeUz * semiCumbre;
          const t1x = centro.x + ejeUx * semiCumbre;
          const t1z = centro.z + ejeUz * semiCumbre;
          if (puntoEnAnillo(t0x, t0z, anillo) && puntoEnAnillo(t1x, t1z, anillo)) {
            c0x = t0x; c0z = t0z;
            c1x = t1x; c1z = t1z;
            tieneCumbrera = true;
          }
        }
      }

      const escUvTecho = 0.31;
      const alero = 0.32;
      for (let k = 0; k < n; k++) {
        const a = anillo[k];
        const b = anillo[(k + 1) % n];
        const daLen = Math.hypot(a[0] - centro.x, a[1] - centro.z) || 1;
        const dbLen = Math.hypot(b[0] - centro.x, b[1] - centro.z) || 1;
        const ax = a[0] + ((a[0] - centro.x) / daLen) * alero;
        const az = a[1] + ((a[1] - centro.z) / daLen) * alero;
        const bx = b[0] + ((b[0] - centro.x) / dbLen) * alero;
        const bz = b[1] + ((b[1] - centro.z) / dbLen) * alero;

        if (!tieneCumbrera) {
          accCub.trianguloArriba(
            ax, yTecho - 0.08, az,
            bx, yTecho - 0.08, bz,
            centro.x, yCumbre, centro.z,
            ax * escUvTecho, az * escUvTecho,
            bx * escUvTecho, bz * escUvTecho,
            centro.x * escUvTecho, centro.z * escUvTecho,
            ct.r, ct.g, ct.b
          );
        } else {
          const dotA = (a[0] - centro.x) * ejeUx + (a[1] - centro.z) * ejeUz;
          const dotB = (b[0] - centro.x) * ejeUx + (b[1] - centro.z) * ejeUz;
          const pAx = dotA >= 0 ? c1x : c0x;
          const pAz = dotA >= 0 ? c1z : c0z;
          const pBx = dotB >= 0 ? c1x : c0x;
          const pBz = dotB >= 0 ? c1z : c0z;

          if (pAx === pBx && pAz === pBz) {
            accCub.trianguloArriba(
              ax, yTecho - 0.08, az,
              bx, yTecho - 0.08, bz,
              pAx, yCumbre, pAz,
              ax * escUvTecho, az * escUvTecho,
              bx * escUvTecho, bz * escUvTecho,
              pAx * escUvTecho, pAz * escUvTecho,
              ct.r, ct.g, ct.b
            );
          } else {
            accCub.trianguloArriba(
              ax, yTecho - 0.08, az,
              bx, yTecho - 0.08, bz,
              pBx, yCumbre, pBz,
              ax * escUvTecho, az * escUvTecho,
              bx * escUvTecho, bz * escUvTecho,
              pBx * escUvTecho, pBz * escUvTecho,
              ct.r, ct.g, ct.b
            );
            accCub.trianguloArriba(
              ax, yTecho - 0.08, az,
              pBx, yCumbre, pBz,
              pAx, yCumbre, pAz,
              ax * escUvTecho, az * escUvTecho,
              pBx * escUvTecho, pBz * escUvTecho,
              pAx * escUvTecho, pAz * escUvTecho,
              ct.r, ct.g, ct.b
            );
          }
        }
      }
    } else {
      // Cubierta plana contemporánea con parapeto perimetral
      const hParapeto = 0.52;
      yCumbre = yTecho + hParapeto;
      for (let k = 0; k < n; k++) {
        const a = anillo[k];
        const b = anillo[(k + 1) % n];
        accTechoMod.triangulo(
          a[0], yTecho, a[1],
          b[0], yTecho, b[1],
          b[0], yCumbre, b[1],
          0, 0, 1, 0, 1, 0.22,
          cCornisa.r, cCornisa.g, cCornisa.b
        );
        accTechoMod.triangulo(
          a[0], yTecho, a[1],
          b[0], yCumbre, b[1],
          a[0], yCumbre, a[1],
          0, 0, 1, 0.22, 0, 0.22,
          cCornisa.r, cCornisa.g, cCornisa.b
        );
      }
      const contour = anillo.map((p) => new THREE.Vector2(p[0], p[1]));
      const tris = THREE.ShapeUtils.triangulateShape(contour, []);
      for (let t = 0; t < tris.length; t++) {
        const [ia, ib, ic] = tris[t];
        const a = anillo[ia];
        const b = anillo[ib];
        const c = anillo[ic];
        accTechoMod.trianguloArriba(
          a[0], yTecho + 0.16, a[1],
          b[0], yTecho + 0.16, b[1],
          c[0], yTecho + 0.16, c[1],
          a[0] * 0.14, a[1] * 0.14,
          b[0] * 0.14, b[1] * 0.14,
          c[0] * 0.14, c[1] * 0.14,
          cMod.r, cMod.g, cMod.b
        );
      }

      if (
        area > 130 &&
        hRand < (calidad.densidadUrbana ?? 0.8) * 0.65 &&
        puntoEnAnillo(centro.x, centro.z, anillo) &&
        posEquiposTecho.length < 26
      ) {
        posEquiposTecho.push({
          x: centro.x,
          y: yTecho + 0.16,
          z: centro.z,
          rot: hRand * Math.PI * 2,
          esc: 0.78 + hRand * 0.45,
        });
      }
    }

    edificiosMeta.push({
      id: `${datos.cx}_${datos.cz}_${idxOrig}`,
      anillo,
      centroX: centro.x,
      centroZ: centro.z,
      minX: bounds.minX,
      maxX: bounds.maxX,
      minZ: bounds.minZ,
      maxZ: bounds.maxZ,
      yBase,
      yTecho: yCumbre,
      altura,
      area,
      n: meta?.n || '',
      u: uso,
      f: meta?.f || 'osm',
      e: meta?.e ?? 1,
    });
  }

  for (const c of capas) {
    const m = c.material;
    if (m === materiales.sardinel || m === materiales.pasoCebra || m === materiales.acera || m === materiales.viaPeatonal) {
      c.userData.omitirLejos = true;
    }
  }
  montarCapa(accZocalo, materiales.zocalo, true, true);
  montarCapa(accMedianera, materiales.medianera, true, true);
  montarCapa(accFachadas.vivienda, materiales.fachadaVivienda, true, true);
  montarCapa(accFachadas.comercio, materiales.fachadaComercio, true, true);
  montarCapa(accFachadas.equipamiento, materiales.fachadaEquipamiento, true, true);
  montarCapa(accFachadas.industrial, materiales.fachadaIndustrial, true, true);
  montarCapa(accTeja, materiales.teja, true, true);
  montarCapa(accZinc, materiales.cubiertaZinc, true, true);
  montarCapa(accTechoMod, materiales.techoModerno, true, true);
  for (const [acc, mat] of [[accDetTecho, materiales.techoModerno], [accDetZocalo, materiales.zocalo]]) {
    const n0 = capas.length;
    montarCapa(acc, mat, true, false);
    if (capas.length > n0) capas[n0].userData.omitirLejos = true;
  }

  const sobreEdificio = (x, z, margen = 1.4) => {
    for (let i = 0; i < edificiosMeta.length; i++) {
      const ed = edificiosMeta[i];
      if (
        x >= ed.minX - margen &&
        x <= ed.maxX + margen &&
        z >= ed.minZ - margen &&
        z <= ed.maxZ + margen
      ) {
        if (puntoEnAnillo(x, z, ed.anillo)) return true;
      }
    }
    return false;
  };

  const muyCercaDeCalzada = (x, z, margenExtra = 0.25) => {
    for (const [tipo, , pts] of datos.v || []) {
      const hw = (ANCHO_VIA_3D[tipo] || 6.2) * 0.5 + margenExtra;
      const hw2 = hw * hw;
      for (let s = 0; s < pts.length - 1; s++) {
        const r = puntoMasCercanoEnSegmento(x, z, pts[s][0], pts[s][1], pts[s + 1][0], pts[s + 1][1]);
        if (r.dist2 < hw2) return true;
      }
    }
    return false;
  };

  const semaforosMeta = [];
  const farolesMeta = [];

  // 4. Vegetación, sitios de repartidores, mobiliario de parques, canchas, señales y alumbrado público
  let domiciliosCelda = [];
  const morichesCelda = [];
  if (geoFlora) {
    const densUrb = calidad.densidadUrbana ?? 0.8;
    const accEstacion = new AcumuladorMalla(false, true);
    const accBordeEstacion = new AcumuladorMalla(false, true);
    const posFarolas = [];
    const posBancas = [...posMobiliarioDeporte.bancas];
    const posSillas = [];
    const posInfantiles = [];
    const posCanecas = [...posMobiliarioDeporte.canecas];
    const posBebederos = [...posMobiliarioDeporte.bebederos];
    const posArbustos = [];
    const posJardineras = [];
    const posCarretas = [];
    const posArboles = [];
    const posPalmas = [];
    const posAlcorques = [];
    const posDomicilios = [];
    domiciliosCelda = posDomicilios;
    const posSemaforosNS = [];
    const posSemaforosEO = [];
    const posSemaforosTodos = [];
    const posSenalPare = [];
    const posSenalNoParquear = [];
    const posSenalGiroIzq = [];
    const posSenalGiroDer = [];
    const posSenalesTodas = [];
    const posCables = [];
    const posParaderos = [];
    const posTerrazas = [];
    const posTotems = [];
    const posHidrantes = [];
    const posParasolesCasa = [];
    const posParasolesComercio = [];
    const posAntejardines = [];
    const posAcopiosBasura = [];
    const posVallas = [[], [], [], []];
    const posVallasTodas = [];

    const estaLejosDeLista = (lista, x, z, minDist) => {
      const m2 = minDist * minDist;
      for (let k = 0; k < lista.length; k++) {
        if ((lista[k].x - x) ** 2 + (lista[k].z - z) ** 2 < m2) return false;
      }
      return true;
    };

    // Helper para trazar 2 cables aéreos con catenaria parabólica natural entre 2 postes consecutivos
    const agregarCableEntrePostes = (pA, pB) => {
      const dist = Math.hypot(pB.x - pA.x, pB.z - pA.z);
      if (dist < 8 || dist > 46) return;
      const segs = 6;
      const flecha = Math.min(0.55, 0.14 + dist * 0.011);
      // 2 hilos paralelos ligeramente separados en altura y lateral
      const dirX = (pB.x - pA.x) / dist;
      const dirZ = (pB.z - pA.z) / dist;
      const latX = -dirZ;
      const latZ = dirX;
      for (const [hOff, lOff] of [[6.28, -0.34], [6.10, 0.34]]) {
        for (let s = 0; s < segs; s++) {
          const t0 = s / segs;
          const t1 = (s + 1) / segs;
          const sag0 = 4 * t0 * (1 - t0) * flecha;
          const sag1 = 4 * t1 * (1 - t1) * flecha;
          posCables.push(
            pA.x + (pB.x - pA.x) * t0 + latX * lOff,
            pA.y + (pB.y - pA.y) * t0 + hOff - sag0,
            pA.z + (pB.z - pA.z) * t0 + latZ * lOff,
            pA.x + (pB.x - pA.x) * t1 + latX * lOff,
            pA.y + (pB.y - pA.y) * t1 + hOff - sag1,
            pA.z + (pB.z - pA.z) * t1 + latZ * lOff
          );
        }
      }
    };

    // Parasoles / toldos colombianos y antejardines típicos en fachadas residenciales, comerciales y completado urbano
    const maxParasoles = densUrb > 0.6 ? 76 : 44;
    const maxAntejardines = densUrb > 0.6 ? 68 : 38;
    for (let i = 0; i < edificiosMeta.length; i++) {
      if (
        posParasolesCasa.length + posParasolesComercio.length >= maxParasoles &&
        posAntejardines.length >= maxAntejardines
      ) {
        break;
      }
      const ed = edificiosMeta[i];
      if (ed.area < 28 || ed.area > 1600 || ed.altura < 3.1 || !ed.anillo || ed.anillo.length < 3) {
        continue;
      }
      const rh = hashCoordenada(ed.centroX * 1.13 + 7.3, ed.centroZ * 0.91 - 4.1);
      const esRelleno = ed.u === 'Completado urbano';
      const quiereParasol =
        posParasolesCasa.length + posParasolesComercio.length < maxParasoles &&
        (ed.u === 'Comercio' ? rh < 0.72 : esRelleno ? rh < 0.68 : rh < 0.46);
      const quiereAntejardin =
        posAntejardines.length < maxAntejardines &&
        ed.u !== 'Industrial' &&
        ed.u !== 'Comercio' &&
        (esRelleno ? rh > 0.16 && rh < 0.88 : rh > 0.22 && rh < 0.72);
      if (!quiereParasol && !quiereAntejardin) continue;

      let mejor = null;
      const nVert = ed.anillo.length;
      for (let k = 0; k < nVert; k++) {
        const a = ed.anillo[k];
        const b = ed.anillo[(k + 1) % nVert];
        const dx = b[0] - a[0];
        const dz = b[1] - a[1];
        const largo = Math.hypot(dx, dz);
        if (largo < 4.5 || largo > 28) continue;
        const midX = (a[0] + b[0]) * 0.5;
        const midZ = (a[1] + b[1]) * 0.5;
        let nx = -dz / largo;
        let nz = dx / largo;
        if ((midX - ed.centroX) * nx + (midZ - ed.centroZ) * nz < 0) {
          nx = -nx;
          nz = -nz;
        }
        const px = midX + nx * 1.65;
        const pz = midZ + nz * 1.65;
        if (sobreEdificio(px, pz, 0.32) || muyCercaDeCalzada(px, pz, 0.38)) continue;
        if (!mejor || largo > mejor.largo) {
          mejor = { midX, midZ, nx, nz, largo };
        }
      }
      if (!mejor) continue;

      const rotFachada = Math.atan2(mejor.nx, mejor.nz);
      const yFrente = sueloEn(mejor.midX + mejor.nx * 0.5, mejor.midZ + mejor.nz * 0.5);

      if (quiereParasol) {
        const lista =
          ed.u === 'Comercio' || rh < 0.18 ? posParasolesComercio : posParasolesCasa;
        lista.push({
          x: mejor.midX + mejor.nx * 0.05,
          y: yFrente,
          z: mejor.midZ + mejor.nz * 0.05,
          rot: rotFachada,
          esc: Math.min(1.12, Math.max(0.84, mejor.largo / 5.2)),
        });
      }
      if (
        quiereAntejardin &&
        estaLejosDeLista(posAntejardines, mejor.midX, mejor.midZ, 5.2) &&
        !muyCercaDeCalzada(mejor.midX + mejor.nx * 1.85, mejor.midZ + mejor.nz * 1.85, 0.45)
      ) {
        posAntejardines.push({
          x: mejor.midX + mejor.nx * 0.05,
          y: yFrente,
          z: mejor.midZ + mejor.nz * 0.05,
          rot: rotFachada,
          esc: Math.min(1.06, Math.max(0.84, mejor.largo / 5.4)),
        });
      }
    }

    // Acopios / puntos de basura reconocibles cerca de esquinas urbanas y zonas comerciales
    const maxAcopios = densUrb > 0.6 ? 9 : 5;
    for (const [tipo, , pts] of datos.v || []) {
      if (posAcopiosBasura.length >= maxAcopios) break;
      if (tipo !== 'primaria' && tipo !== 'secundaria' && tipo !== 'terciaria' && tipo !== 'residencial') {
        continue;
      }
      const offAcopio = (ANCHO_VIA_3D[tipo] || 6.2) * 0.5 + 1.28;
      for (let i = 0; i < pts.length - 1 && posAcopiosBasura.length < maxAcopios; i++) {
        const [x0, z0] = pts[i];
        const [x1, z1] = pts[i + 1];
        const dx = x1 - x0;
        const dz = z1 - z0;
        const largo = Math.hypot(dx, dz);
        if (largo < 14) continue;
        const ux = dx / largo;
        const uz = dz / largo;
        const nx = -uz;
        const nz = ux;
        const rEsc = hashCoordenada(x0 * 0.73 + x1 * 0.41, z0 * 0.59 + z1 * 0.83);
        if (rEsc > 0.36) continue;
        const tPos = rEsc < 0.18 ? 0.16 : 0.84;
        const bx = x0 + dx * tPos;
        const bz = z0 + dz * tPos;
        const lado = rEsc > 0.18 ? 1 : -1;
        const ax = bx + nx * offAcopio * lado;
        const az = bz + nz * offAcopio * lado;
        if (
          !sobreEdificio(ax, az, 1.35) &&
          !muyCercaDeCalzada(ax, az, 0.28) &&
          estaLejosDeLista(posAcopiosBasura, ax, az, 38) &&
          estaLejosDeLista(posAntejardines, ax, az, 3.6)
        ) {
          posAcopiosBasura.push({
            x: ax,
            y: sueloEn(ax, az),
            z: az,
            rot: Math.atan2(-nx * lado, -nz * lado),
            esc: 1.0,
          });
        }
      }
    }

    // Semáforos en ambos ejes de cada cruce principal y señales PARE / Giro en el resto
    const maxCrucesSem = densUrb > 0.6 ? 6 : 4;
    const maxSenales = densUrb > 0.6 ? 34 : 20;
    const cruces = agruparCruces(cebras);
    let crucesSem = 0;
    const colocar = (item, lado, retroceso) => {
      const [px, pz, ang, anchoV] = item;
      const tx = Math.cos(ang), tz = Math.sin(ang);
      const offLat = (anchoV * 0.5 + 0.88) * lado;
      return [px - tz * offLat + tx * retroceso, pz + tx * offLat + tz * retroceso];
    };
    for (const cruce of cruces) {
      const ejes = new Set(cruce.ramas.map((r) => ejeDeAngulo(r[2])));
      const principal = cruce.ramas.some((r) => r[3] >= 6.8);
      if (principal && ejes.size === 2 && crucesSem < maxCrucesSem) {
        const puestos = [];
        for (const item of cruce.ramas) {
          const [px, pz, ang] = item;
          const tx = Math.cos(ang), tz = Math.sin(ang);
          // Lado derecho del tráfico que se aproxima al cruce
          let pos = colocar(item, -1, -1.45);
          let lado = -1;
          if (sobreEdificio(pos[0], pos[1], 0.9) || muyCercaDeCalzada(pos[0], pos[1], 0.12)) {
            pos = colocar(item, 1, -1.45);
            lado = 1;
            if (sobreEdificio(pos[0], pos[1], 0.9) || muyCercaDeCalzada(pos[0], pos[1], 0.12)) continue;
          }
          const nx = -tz * lado, nz = tx * lado;
          puestos.push({
            obj: { x: pos[0], y: sueloEn(pos[0], pos[1]), z: pos[1], rot: Math.atan2(nz, -nx), esc: 1 },
            meta: { x: px, z: pz, sx: pos[0], sz: pos[1], eje: ejeDeAngulo(ang) },
          });
        }
        if (new Set(puestos.map((p) => p.meta.eje)).size === 2) {
          crucesSem++;
          for (const { obj, meta } of puestos) {
            posSemaforosTodos.push(obj);
            (meta.eje === 'NS' ? posSemaforosNS : posSemaforosEO).push(obj);
            semaforosMeta.push(meta);
          }
          continue;
        }
      }
      // En cruces sin semáforo: colocar PARE en los accesos secundarios (o más angostos) mirando al tráfico que llega
      const anchoMaxCruce = Math.max(...cruce.ramas.map((r) => r[3] || 6.2));
      for (const item of cruce.ramas) {
        if (posSenalesTodas.length >= maxSenales) break;
        const anchoRama = item[3] || 6.2;
        const esSecundaria = cruce.ramas.every((r) => Math.abs((r[3] || 6.2) - anchoMaxCruce) < 0.6)
          ? true
          : anchoRama < anchoMaxCruce - 0.4;
        if (!esSecundaria) continue;
        const ang = item[2];
        const tx = Math.cos(ang), tz = Math.sin(ang);
        const [sx, sz] = colocar(item, -1, 1.45);
        if (
          (enIntercambiador && enZonaIntercambiador(sx, sz)) ||
          sobreEdificio(sx, sz, 0.8) ||
          muyCercaDeCalzada(sx, sz, 0.4) ||
          !estaLejosDeLista(posSenalesTodas, sx, sz, 16) ||
          !estaLejosDeLista(posSemaforosTodos, sx, sz, 7)
        ) continue;
        // La cara de la señal mira hacia los vehículos que se acercan al cruce
        const senalObj = { x: sx, y: sueloEn(sx, sz), z: sz, rot: Math.atan2(tx, tz), esc: 1 };
        posSenalesTodas.push(senalObj);
        posSenalPare.push(senalObj);
      }
    }

    const pasoFarolaAvenida = densUrb > 0.7 ? 24 : 32;
    const pasoFarolaLocal = densUrb > 0.7 ? 28 : 38;
    const maxFarolas = densUrb > 0.7 ? 64 : 38;
    for (const [tipo, , pts] of datos.v || []) {
      if (tipo !== 'primaria' && tipo !== 'secundaria' && tipo !== 'terciaria' && tipo !== 'residencial') {
        continue;
      }
      const esAvenida = tipo === 'primaria' || tipo === 'secundaria' || tipo === 'terciaria';
      const pasoFarola = esAvenida ? pasoFarolaAvenida : pasoFarolaLocal;
      const hw = (ANCHO_VIA_3D[tipo] || 6.2) * 0.5 + 0.92;
      const ladoPosteVia = hashCoordenada(pts[0][0] * 0.37, pts[0][1] * 0.53) > 0.5 ? 1 : -1;
      let acum = pasoFarola * 0.35;
      let ultimoPosteVia = null;

      for (let i = 0; i < pts.length - 1; i++) {
        const [x0, z0] = pts[i];
        const [x1, z1] = pts[i + 1];
        const dx = x1 - x0;
        const dz = z1 - z0;
        const largo = Math.hypot(dx, dz);
        if (largo < 6) continue;
        const ux = dx / largo;
        const uz = dz / largo;
        const nx = -uz;
        const nz = ux;
        const angBase = Math.atan2(-nz, nx);

        // Señales verticales NO PARQUEAR en tramos rectos urbanos (incluso en avenidas sin edificios contiguos)
        if (largo >= 12 && posSenalesTodas.length < maxSenales) {
          const midX = (x0 + x1) * 0.5;
          const midZ = (z0 + z1) * 0.5;
          const rTramo = hashCoordenada(midX, midZ);
          if ((esAvenida && rTramo < 0.34) || (edificiosMeta.length >= 2 && rTramo < 0.28)) {
            const offSen = (ANCHO_VIA_3D[tipo] || 6.2) * 0.5 + 1.05;
            const snx = x0 + dx * 0.35 + nx * offSen * -ladoPosteVia;
            const snz = z0 + dz * 0.35 + nz * offSen * -ladoPosteVia;
            if (
              !(enIntercambiador && enZonaIntercambiador(snx, snz)) &&
              !sobreEdificio(snx, snz, 0.75) &&
              !muyCercaDeCalzada(snx, snz, 0.4) &&
              estaLejosDeLista(posSenalesTodas, snx, snz, 26)
            ) {
              const sObj = {
                x: snx,
                y: sueloEn(snx, snz),
                z: snz,
                rot: Math.atan2(-ux, -uz),
                esc: 1,
              };
              posSenalesTodas.push(sObj);
              posSenalNoParquear.push(sObj);
            }
          }
        }

        // Sitios de repartidores a domicilio, paraderos, tótems neón, carretas ambulantes y vallas
        if (largo >= 12 && edificiosMeta.length >= 2) {
          const midX = (x0 + x1) * 0.5;
          const midZ = (z0 + z1) * 0.5;
          const rTramo = hashCoordenada(midX, midZ);
          const ladoInicial = rTramo > 0.5 ? 1 : -1;
          const offHub = (ANCHO_VIA_3D[tipo] || 6.2) * 0.5 + 1.42;

          let hx = 0;
          let hz = 0;
          let rotHaciaCalle = 0;
          let libre = false;
          for (const ladoSpot of [ladoInicial, -ladoInicial]) {
            const cxSpot = midX + nx * offHub * ladoSpot;
            const czSpot = midZ + nz * offHub * ladoSpot;
            if (!sobreEdificio(cxSpot, czSpot, 1.4) && !muyCercaDeCalzada(cxSpot, czSpot, 0.3)) {
              hx = cxSpot;
              hz = czSpot;
              rotHaciaCalle = Math.atan2(-nx * ladoSpot, -nz * ladoSpot);
              libre = true;
              break;
            }
          }

          if (libre) {
            if (
              posDomicilios.length < (densUrb > 0.6 ? 7 : 4) &&
              rTramo < (esAvenida ? 0.38 : 0.18) &&
              estaLejosDeLista(posDomicilios, hx, hz, 44)
            ) {
              posDomicilios.push({
                x: hx,
                y: sueloEn(hx, hz),
                z: hz,
                rot: rotHaciaCalle,
                esc: 0.94,
              });
            } else if (
              posCarretas.length < (densUrb > 0.6 ? 8 : 5) &&
              rTramo >= (esAvenida ? 0.38 : 0.18) &&
              rTramo < (esAvenida ? 0.58 : 0.34) &&
              estaLejosDeLista(posCarretas, hx, hz, 36) &&
              estaLejosDeLista(posDomicilios, hx, hz, 14)
            ) {
              posCarretas.push({
                x: hx,
                y: sueloEn(hx, hz),
                z: hz,
                rot: rotHaciaCalle,
                esc: 1.0,
              });
            } else if (
              esAvenida &&
              posParaderos.length < (densUrb > 0.6 ? 5 : 3) &&
              rTramo >= 0.58 &&
              rTramo < 0.76 &&
              estaLejosDeLista(posParaderos, hx, hz, 58) &&
              estaLejosDeLista(posDomicilios, hx, hz, 16)
            ) {
              posParaderos.push({
                x: hx,
                y: sueloEn(hx, hz),
                z: hz,
                rot: rotHaciaCalle,
                esc: 0.92,
              });
            } else if (
              esAvenida &&
              posTotems.length < (densUrb > 0.6 ? 5 : 3) &&
              rTramo >= 0.76 &&
              rTramo < 0.88 &&
              estaLejosDeLista(posTotems, hx, hz, 48)
            ) {
              posTotems.push({
                x: hx,
                y: sueloEn(hx, hz),
                z: hz,
                rot: rotHaciaCalle + Math.PI * 0.5,
                esc: 0.92,
              });
            }
          }

          // Vallas publicitarias de gran formato en avenidas principales
          if (
            esAvenida &&
            largo >= 22 &&
            posVallasTodas.length < (densUrb > 0.6 ? 4 : 3)
          ) {
            const offValla = (ANCHO_VIA_3D[tipo] || 7.4) * 0.5 + 2.35;
            for (const ladoV of [-ladoInicial, ladoInicial]) {
              const vx = midX + nx * offValla * ladoV;
              const vz = midZ + nz * offValla * ladoV;
              if (
                !sobreEdificio(vx, vz, 1.8) &&
                !muyCercaDeCalzada(vx, vz, 0.85) &&
                estaLejosDeLista(posVallasTodas, vx, vz, 85) &&
                estaLejosDeLista(posDomicilios, vx, vz, 14)
              ) {
                const idxV = Math.floor(hashCoordenada(vx * 1.3, vz * 1.7) * 4) % 4;
                const rotV = Math.atan2(ux, uz) + (ladoV > 0 ? 0.18 : -0.18);
                const itemV = {
                  x: vx,
                  y: sueloEn(vx, vz),
                  z: vz,
                  rot: rotV,
                  esc: 1,
                };
                posVallas[idxV].push(itemV);
                posVallasTodas.push(itemV);
                break;
              }
            }
          }
        }

        // Faroles y postes con cables aéreos en TODAS las cuadras (avenidas y calles residenciales)
        let d = acum;
        while (d < largo) {
          const bx = x0 + ux * d;
          const bz = z0 + uz * d;
          const fx = bx + nx * hw * ladoPosteVia;
          const fz = bz + nz * hw * ladoPosteVia;
          if (
            posFarolas.length < maxFarolas &&
            !sobreEdificio(fx, fz, 0.82) &&
            !muyCercaDeCalzada(fx, fz, manifest.id === 'aguazul' && enCorredorIntercambiador(fx, fz) ? 0.65 : 0.14) &&
            estaLejosDeLista(posFarolas, fx, fz, 16)
          ) {
            const fy = sueloEn(fx, fz);
            const poste = {
              x: fx,
              y: fy,
              z: fz,
              rot: ladoPosteVia > 0 ? angBase + Math.PI : angBase,
              esc: 1,
            };
            posFarolas.push(poste);
            farolesMeta.push({ x: fx, y: fy + 6.9, z: fz });
            if (ultimoPosteVia) {
              agregarCableEntrePostes(ultimoPosteVia, poste);
            }
            ultimoPosteVia = poste;
          }

          // Árboles florecidos ornamentales en el andén opuesto de las avenidas y cuadras amplias
          if (
            posArboles.length < (densUrb > 0.6 ? 132 : 84) &&
            hashCoordenada(bx * 0.71, bz * 0.89) < (esAvenida ? 0.56 : 0.30)
          ) {
            const axT = bx - nx * (hw + 0.85) * ladoPosteVia;
            const azT = bz - nz * (hw + 0.85) * ladoPosteVia;
            if (
              !sobreEdificio(axT, azT, 2.2) &&
              !muyCercaDeCalzada(axT, azT, 1.05) &&
              estaLejosDeLista(posArboles, axT, azT, 9.5) &&
              estaLejosDeLista(posFarolas, axT, azT, 3.2)
            ) {
              const ayT = sueloEn(axT, azT);
              const arbObj = {
                x: axT,
                y: ayT,
                z: azT,
                esc: 0.74 + hashCoordenada(axT, azT) * 0.28,
                rot: hashCoordenada(azT, axT) * Math.PI * 2,
              };
              posArboles.push(arbObj);
              posAlcorques.push({ x: axT, y: ayT, z: azT, rot: arbObj.rot, esc: 1 });
            }
          }

          // Canecas ecológicas en andenes de avenidas principales
          if (
            esAvenida &&
            posCanecas.length < 24 &&
            hashCoordenada(fx + 19, fz + 7) < 0.38
          ) {
            const cnx = bx + nx * (hw + 0.35) * ladoPosteVia;
            const cnz = bz + nz * (hw + 0.35) * ladoPosteVia;
            if (
              !sobreEdificio(cnx, cnz, 1.0) &&
              !muyCercaDeCalzada(cnx, cnz, 0.28) &&
              estaLejosDeLista(posCanecas, cnx, cnz, 34)
            ) {
              posCanecas.push({
                x: cnx,
                y: sueloEn(cnx, cnz),
                z: cnz,
                rot: Math.atan2(-nx * ladoPosteVia, -nz * ladoPosteVia),
                esc: 0.92,
              });
            }
          }
          // Hidrantes urbanos discretos en esquinas de andén
          if (
            posHidrantes.length < 16 &&
            hashCoordenada(fx + 5, fz - 9) < 0.32
          ) {
            const hix = bx - nx * (hw - 0.1) * ladoPosteVia;
            const hiz = bz - nz * (hw - 0.1) * ladoPosteVia;
            if (!sobreEdificio(hix, hiz, 0.7) && !muyCercaDeCalzada(hix, hiz, 0.12)) {
              posHidrantes.push({
                x: hix,
                y: sueloEn(hix, hiz),
                z: hiz,
                rot: angBase,
                esc: 1,
              });
            }
          }
          if (
            (tipo === 'primaria' || tipo === 'secundaria') &&
            posArboles.length + posPalmas.length < 62 &&
            hashCoordenada(bx, bz) < densUrb * 0.52
          ) {
            const ax = bx - nx * (hw + 0.95) * ladoPosteVia;
            const az = bz - nz * (hw + 0.95) * ladoPosteVia;
            if (!sobreEdificio(ax, az, 2.3) && !muyCercaDeCalzada(ax, az, 0.6)) {
              const rA = hashCoordenada(ax, az);
              const target = rA < 0.42 ? posPalmas : posArboles;
              const ay = sueloEn(ax, az);
              target.push({
                x: ax,
                y: ay,
                z: az,
                rot: rA * Math.PI * 2,
                esc: 0.78 + rA * 0.32,
              });
              if (target === posArboles) {
                posAlcorques.push({ x: ax, y: ay, z: az, rot: rA * Math.PI * 2, esc: 1 });
              }
            }
          }
          d += pasoFarola;
        }
        acum = d - largo;
      }
    }

    const dentroDeAreaDeportiva = (x, z) => {
      for (const [tipoA, anilloA] of datos.a || []) {
        if ((tipoA === 'cancha' || tipoA === 'concha_canchas') && puntoEnAnillo(x, z, anilloA)) {
          return true;
        }
      }
      return false;
    };

    // Vallas publicitarias emblemáticas cerca de lugares memorables del municipio (manifest.puntos)
    const minCeldaX = datos.cx * celdaM;
    const minCeldaZ = datos.cz * celdaM;
    for (let pi = 0; pi < (manifest.puntos || []).length; pi++) {
      const pt = manifest.puntos[pi];
      if (
        pt.x < minCeldaX - 10 ||
        pt.x > minCeldaX + celdaM + 10 ||
        pt.z < minCeldaZ - 10 ||
        pt.z > minCeldaZ + celdaM + 10
      ) {
        continue;
      }
      // Buscar punto despejado alrededor del hito memorable (fuera de edificios, vías y canchas)
      let puesta = false;
      for (const radioH of [18, 26, 36, 48, 60, 72]) {
        for (let aIdx = 0; aIdx < 16; aIdx++) {
          const angH = (aIdx / 16) * Math.PI * 2 + pi * 0.7;
          const vx = pt.x + Math.cos(angH) * radioH;
          const vz = pt.z + Math.sin(angH) * radioH;
          if (
            !sobreEdificio(vx, vz, 2.2) &&
            !muyCercaDeCalzada(vx, vz, 1.0) &&
            !dentroDeAreaDeportiva(vx, vz) &&
            estaLejosDeLista(posVallasTodas, vx, vz, 42)
          ) {
            const idxV = pi % 4;
            const itemV = {
              x: vx,
              y: sueloEn(vx, vz),
              z: vz,
              rot: Math.atan2(pt.x - vx, pt.z - vz),
              esc: 1.05,
            };
            posVallas[idxV].push(itemV);
            posVallasTodas.push(itemV);
            puesta = true;
            break;
          }
        }
        if (puesta) break;
      }
    }

    if (calidad.arboles) {
      const densArb = calidad.densidadArboles ?? 0.85;
      for (const [tipo, anillo] of datos.a || []) {
        if (tipo === 'cancha' || tipo === 'concha_canchas' || tipo === 'parqueadero' || tipo === 'estacion') continue;
        const b = limitesAnillo(anillo);
        const esParqueOPlaza = tipo === 'parque' || tipo === 'plaza';
        const pasoA = tipo === 'plaza' ? 16 : tipo === 'parque' ? 12 : 22;

        // 1. Parques infantiles en zonas despejadas dentro de parques urbanos
        if (tipo === 'parque') {
          const areaP = areaAnillo(anillo);
          const metaInf = areaP > 4500 ? 2 : areaP > 550 ? 1 : 0;
          let infEnParque = 0;
          const cP = centroideAnillo(anillo);
          const candidatosInf = [
            [cP.x, cP.z],
            [cP.x + 12, cP.z - 8],
            [cP.x - 12, cP.z + 8],
            [cP.x + 8, cP.z + 12],
            [cP.x - 10, cP.z - 10],
          ];
          for (const [ix, iz] of candidatosInf) {
            if (infEnParque >= metaInf || posInfantiles.length >= 6) break;
            // Verificar que el área de 6.6 x 4.6 m quepa dentro del parque sin tocar calles ni edificios
            const cabeInf =
              puntoEnAnillo(ix, iz, anillo) &&
              puntoEnAnillo(ix + 3.2, iz, anillo) &&
              puntoEnAnillo(ix - 3.2, iz, anillo) &&
              puntoEnAnillo(ix, iz + 2.4, anillo) &&
              puntoEnAnillo(ix, iz - 2.4, anillo) &&
              !sobreEdificio(ix, iz, 3.6) &&
              !muyCercaDeCalzada(ix, iz, 2.2) &&
              estaLejosDeLista(posInfantiles, ix, iz, 22);
            if (cabeInf) {
              const rInf = hashCoordenada(ix, iz);
              posInfantiles.push({
                x: ix,
                y: sueloEn(ix, iz),
                z: iz,
                rot: rInf * Math.PI * 2,
                esc: 1,
              });
              // Acompañar el parque infantil con banca, caneca y dispensador de agua cercanos
              const bxI = ix + 4.8;
              const bzI = iz + 2.2;
              if (puntoEnAnillo(bxI, bzI, anillo) && !sobreEdificio(bxI, bzI, 1.4) && !muyCercaDeCalzada(bxI, bzI, 0.8)) {
                posBancas.push({
                  x: bxI,
                  y: sueloEn(bxI, bzI),
                  z: bzI,
                  rot: Math.atan2(ix - bxI, iz - bzI),
                  esc: 1,
                });
              }
              const wxI = ix - 4.4;
              const wzI = iz + 2.0;
              if (
                puntoEnAnillo(wxI, wzI, anillo) &&
                !sobreEdificio(wxI, wzI, 1.2) &&
                !muyCercaDeCalzada(wxI, wzI, 0.8) &&
                estaLejosDeLista(posBebederos, wxI, wzI, 14)
              ) {
                posBebederos.push({
                  x: wxI,
                  y: sueloEn(wxI, wzI),
                  z: wzI,
                  rot: rInf * Math.PI,
                  esc: 1,
                });
              }
              infEnParque++;
            }
          }
        }

        for (let gx = Math.floor(b.minX / pasoA) * pasoA + 5; gx < b.maxX; gx += pasoA) {
          for (let gz = Math.floor(b.minZ / pasoA) * pasoA + 5; gz < b.maxZ; gz += pasoA) {
            const r = hashCoordenada(gx, gz);
            const jx = gx + (hashCoordenada(gx + 13, gz) - 0.5) * pasoA * 0.48;
            const jz = gz + (hashCoordenada(gx, gz + 29) - 0.5) * pasoA * 0.48;
            if (!puntoEnAnillo(jx, jz, anillo)) continue;
            if (sobreEdificio(jx, jz, 1.8) || muyCercaDeCalzada(jx, jz, 0.8)) continue;
            if (!estaLejosDeLista(posInfantiles, jx, jz, 5.2)) continue;

            const y = sueloEn(jx, jz);
            const esc = 0.8 + hashCoordenada(jx, jz) * 0.46;

            if (r <= densArb * (tipo === 'plaza' ? 0.58 : 0.78)) {
              if (r < 0.38) {
                posPalmas.push({ x: jx, y, z: jz, esc, rot: r * Math.PI * 2 });
              } else {
                posArboles.push({ x: jx, y, z: jz, esc, rot: r * Math.PI * 2 });
              }
            }

            // Arbustos ornamentales para dar volumen y naturalidad al pasto de parques y zonas verdes
            if (
              (tipo === 'parque' || tipo === 'verde') &&
              posArbustos.length < (densUrb > 0.6 ? 54 : 28) &&
              r > 0.28
            ) {
              const arx = jx + 2.4;
              const arz = jz - 2.1;
              if (
                puntoEnAnillo(arx, arz, anillo) &&
                !sobreEdificio(arx, arz, 1.4) &&
                !muyCercaDeCalzada(arx, arz, 0.9) &&
                estaLejosDeLista(posInfantiles, arx, arz, 5.2)
              ) {
                posArbustos.push({
                  x: arx,
                  y: sueloEn(arx, arz),
                  z: arz,
                  rot: r * Math.PI * 4,
                  esc: 0.75 + hashCoordenada(arx, arz) * 0.55,
                });
              }
            }

            if (esParqueOPlaza) {
              const rMob = hashCoordenada(gx + 71, gz - 43);

              // Bancas de parque (más abundantes y bien espaciadas)
              if (posBancas.length < 32 && rMob < 0.42) {
                const bx = jx + 2.8;
                const bz = jz + 1.9;
                if (
                  puntoEnAnillo(bx, bz, anillo) &&
                  !sobreEdificio(bx, bz, 1.5) &&
                  !muyCercaDeCalzada(bx, bz, 0.7) &&
                  estaLejosDeLista(posInfantiles, bx, bz, 5.2) &&
                  estaLejosDeLista(posBancas, bx, bz, 6.5)
                ) {
                  posBancas.push({
                    x: bx,
                    y: sueloEn(bx, bz),
                    z: bz,
                    rot: r * Math.PI * 2,
                    esc: 1,
                  });
                }
              }

              // Sillas de parque con mesa de encuentro / ajedrez
              if (posSillas.length < (densUrb > 0.6 ? 14 : 8) && rMob >= 0.42 && rMob < 0.62) {
                const sx = jx - 2.6;
                const sz = jz - 2.2;
                if (
                  puntoEnAnillo(sx, sz, anillo) &&
                  !sobreEdificio(sx, sz, 1.8) &&
                  !muyCercaDeCalzada(sx, sz, 1.0) &&
                  estaLejosDeLista(posInfantiles, sx, sz, 5.6) &&
                  estaLejosDeLista(posSillas, sx, sz, 9.5) &&
                  estaLejosDeLista(posTerrazas, sx, sz, 6.0)
                ) {
                  posSillas.push({
                    x: sx,
                    y: sueloEn(sx, sz),
                    z: sz,
                    rot: rMob * Math.PI * 2,
                    esc: 1,
                  });
                }
              }

              // Terrazas con sombrillas tropicales en plazas y parques
              if (posTerrazas.length < (densUrb > 0.6 ? 12 : 6) && rMob >= 0.62 && rMob < 0.78) {
                const tx = jx - 2.8;
                const tz = jz + 2.2;
                if (
                  puntoEnAnillo(tx, tz, anillo) &&
                  !sobreEdificio(tx, tz, 1.8) &&
                  !muyCercaDeCalzada(tx, tz, 1.0) &&
                  estaLejosDeLista(posInfantiles, tx, tz, 5.6) &&
                  estaLejosDeLista(posTerrazas, tx, tz, 8.0)
                ) {
                  posTerrazas.push({
                    x: tx,
                    y: sueloEn(tx, tz),
                    z: tz,
                    rot: r * Math.PI * 2,
                    esc: 1,
                  });
                }
              }

              // Canecas de basura ecológicas dentro de parques y plazas
              if (posCanecas.length < 28 && rMob >= 0.78 && rMob < 0.90) {
                const cxC = jx + 2.2;
                const czC = jz - 2.4;
                if (
                  puntoEnAnillo(cxC, czC, anillo) &&
                  !sobreEdificio(cxC, czC, 1.3) &&
                  !muyCercaDeCalzada(cxC, czC, 0.7) &&
                  estaLejosDeLista(posCanecas, cxC, czC, 14)
                ) {
                  posCanecas.push({
                    x: cxC,
                    y: sueloEn(cxC, czC),
                    z: czC,
                    rot: r * Math.PI * 2,
                    esc: 1,
                  });
                }
              }

              // Dispensadores / bebederos de agua en parques y plazas
              if (posBebederos.length < 14 && rMob >= 0.86) {
                const bxA = jx - 2.2;
                const bzA = jz + 2.6;
                if (
                  puntoEnAnillo(bxA, bzA, anillo) &&
                  !sobreEdificio(bxA, bzA, 1.3) &&
                  !muyCercaDeCalzada(bxA, bzA, 0.8) &&
                  estaLejosDeLista(posInfantiles, bxA, bzA, 4.8) &&
                  estaLejosDeLista(posBebederos, bxA, bzA, 18)
                ) {
                  posBebederos.push({
                    x: bxA,
                    y: sueloEn(bxA, bzA),
                    z: bzA,
                    rot: r * Math.PI * 2,
                    esc: 1,
                  });
                }
              }

              // Jardineras florales elegantes en parques y plazas
              if (posJardineras.length < (densUrb > 0.6 ? 16 : 9) && rMob > 0.25 && rMob < 0.56) {
                const jfx = jx + 3.1;
                const jfz = jz - 2.7;
                if (
                  puntoEnAnillo(jfx, jfz, anillo) &&
                  !sobreEdificio(jfx, jfz, 1.5) &&
                  !muyCercaDeCalzada(jfx, jfz, 0.9) &&
                  estaLejosDeLista(posInfantiles, jfx, jfz, 5.2) &&
                  estaLejosDeLista(posJardineras, jfx, jfz, 10.5)
                ) {
                  posJardineras.push({
                    x: jfx,
                    y: sueloEn(jfx, jfz),
                    z: jfz,
                    rot: rMob * Math.PI * 2,
                    esc: 1,
                  });
                }
              }

              // Carreta ambulante de frutas y productos típicos en bordes de parques y plazas
              if (posCarretas.length < (densUrb > 0.6 ? 10 : 6) && rMob >= 0.56 && rMob < 0.68) {
                const cvx = jx - 3.2;
                const cvz = jz - 1.8;
                if (
                  puntoEnAnillo(cvx, cvz, anillo) &&
                  !sobreEdificio(cvx, cvz, 1.6) &&
                  !muyCercaDeCalzada(cvx, cvz, 1.2) &&
                  estaLejosDeLista(posInfantiles, cvx, cvz, 5.8) &&
                  estaLejosDeLista(posSillas, cvx, cvz, 4.8) &&
                  estaLejosDeLista(posTerrazas, cvx, cvz, 4.8) &&
                  estaLejosDeLista(posCarretas, cvx, cvz, 24)
                ) {
                  posCarretas.push({
                    x: cvx,
                    y: sueloEn(cvx, cvz),
                    z: cvz,
                    rot: r * Math.PI * 2,
                    esc: 1,
                  });
                }
              }
            }
            if (posArboles.length + posPalmas.length > (densUrb > 0.6 ? 148 : 102)) break;
          }
          if (posArboles.length + posPalmas.length > (densUrb > 0.6 ? 148 : 102)) break;
        }
      }

      if (posArboles.length + posPalmas.length < 88) {
        for (let i = 0; i < (datos.m || []).length && posArboles.length < 88; i++) {
          const anillo = datos.m[i];
          const c = centroideAnillo(anillo);
          const r = hashCoordenada(c.x, c.z);
          if (r > densArb * 0.65) continue;
          if (!puntoEnAnillo(c.x, c.z, anillo)) continue;
          if (sobreEdificio(c.x, c.z, 2.0) || muyCercaDeCalzada(c.x, c.z, 1.0)) continue;
          const y = sueloEn(c.x, c.z);
          if (r < 0.20) {
            posPalmas.push({ x: c.x, y, z: c.z, esc: 0.85 + r * 0.5, rot: r * 9 });
          } else {
            posArboles.push({ x: c.x, y, z: c.z, esc: 0.80 + r * 0.44, rot: r * 9 });
          }
        }
      }
    }

    if (esCeldaZonaCancha(manifest, datos)) {
      // La cancha sintética queda libre de árboles y palmas.
      for (const lista of [posArboles, posPalmas]) {
        let n = 0;
        for (const p of lista) {
          if (p.x > 978 && p.x < 1012 && p.z > -1454 && p.z < -1407) continue;
          lista[n++] = p;
        }
        lista.length = n;
      }
    }

    if (manifest?.id) {
      for (const lista of [
        posFarolas, posBancas, posSillas, posInfantiles, posCanecas, posBebederos, posArbustos, posJardineras, posCarretas, posArboles, posPalmas, posAlcorques, posDomicilios, posSemaforosNS, posSemaforosEO, posSemaforosTodos, posSenalPare, posSenalNoParquear, posSenalGiroIzq, posSenalGiroDer, posSenalesTodas, posParaderos, posTerrazas, posTotems, posHidrantes, posParasolesCasa, posParasolesComercio, posAntejardines, posAcopiosBasura, posVallasTodas, ...posVallas, posEquiposTecho, posArcosMicro, posArosBalon, posConchas, posGradasCancha, posPostesCancha, semaforosMeta, farolesMeta,
      ]) {
        let n = 0;
        for (const p of lista) {
          const px = p.sx ?? p.x, pz = p.sz ?? p.z;
          if (puntoEnInteriorSitio(manifest.id, px, pz)) continue;
          lista[n++] = p;
        }
        lista.length = n;
      }
    }

    if (skatepark || intercambiador) {
      const ocupado = skatepark
        ? (px, pz) => dentroDeSkatepark(px, pz, 3) || skatepark.puestos.some((q) => Math.hypot(q.x - px, q.z - pz) < 4)
        : enZonaIntercambiador;
      const corte = skatepark ? (px, pz) => dentroDeSkatepark(px, pz, 2) : enZonaIntercambiador;
      for (const lista of [
        posFarolas, posBancas, posSillas, posInfantiles, posCanecas, posBebederos, posArbustos, posJardineras, posCarretas, posArboles, posPalmas, posAlcorques, posDomicilios, posSemaforosNS, posSemaforosEO, posSemaforosTodos, posSenalPare, posSenalNoParquear, posSenalGiroIzq, posSenalGiroDer, posSenalesTodas, posParaderos, posTerrazas, posTotems, posHidrantes, posParasolesCasa, posParasolesComercio, posAntejardines, posAcopiosBasura, posVallasTodas, ...posVallas, posEquiposTecho, posArcosMicro, posArosBalon, posConchas, posGradasCancha, posPostesCancha, semaforosMeta, farolesMeta,
      ]) {
        let n = 0;
        for (const p of lista) {
          const px = p.sx ?? p.x, pz = p.sz ?? p.z;
          if (ocupado(px, pz)) continue;
          lista[n++] = p;
        }
        lista.length = n;
      }
      let nc = 0;
      for (let i = 0; i < posCables.length; i += 6) {
        if (corte(posCables[i], posCables[i + 2]) || corte(posCables[i + 3], posCables[i + 5])) continue;
        for (let k = 0; k < 6; k++) posCables[nc++] = posCables[i + k];
      }
      posCables.length = nc;
      for (const p of skatepark?.palmas || []) if (!sobreEdificio(p.x, p.z, 2) && !muyCercaDeCalzada(p.x, p.z, 1.5)) posPalmas.push(p);
    }

    // Andenes de estación: las estaciones de reparto y los paraderos tienen su propio nivel.
    for (const [lista, mx, mz] of [[posDomicilios, 2.2, 1.15], [posParaderos, 1.95, 0.9]]) {
      for (const p of lista) {
        const c = Math.cos(p.rot), s = Math.sin(p.rot);
        const anillo = [[-mx, -mz], [mx, -mz], [mx, mz], [-mx, mz]].map(([u, v]) => [p.x + u * c + v * s, p.z - u * s + v * c]);
        if (anillo.some(([x, z]) => sobreCalzada(x, z, 0.05)) || puntosFuera(anillo, sobreEdificio)) continue;
        agregarCapaElevada(accEstacion, accBordeEstacion, anillo, alturaVia, N.intermedio, 0.16, 8, { corte: null });
        p.y = Math.max(p.y, alturaVia(p.x, p.z) + N.intermedio);
      }
    }
    anexarCapa(accEstacion, materiales.plaza, 'suelo');
    anexarCapa(accBordeEstacion, materiales.sardinel, null);

    // Repartir copas de árboles entre samanes verdes y 4 especies florecidas emblemáticas (86 % florecidos)
    const posCopaVerde = [];
    const posCopaAraguaney = [];
    const posCopaOcobo = [];
    const posCopaAcacia = [];
    const posCopaGuayacan = [];
    for (let i = 0; i < posArboles.length; i++) {
      const a = posArboles[i];
      const rf = hashCoordenada(a.x * 1.37 + 11.3, a.z * 1.19 - 7.1);
      if (rf < 0.14) {
        posCopaVerde.push(a);
      } else if (rf < 0.40) {
        posCopaAraguaney.push(a);
      } else if (rf < 0.62) {
        posCopaOcobo.push(a);
      } else if (rf < 0.80) {
        posCopaAcacia.push(a);
      } else {
        posCopaGuayacan.push(a);
      }
    }

    montarInstanciado(grupoArboles, geoFlora.troncoArbol, materiales.tronco, posArboles, calidad.sombras, calidad.sombras);
    for (const [clave, lista] of [
      ['copaArbol', posCopaVerde],
      ['copaAraguaney', posCopaAraguaney],
      ['copaOcobo', posCopaOcobo],
      ['copaAcacia', posCopaAcacia],
      ['copaGuayacan', posCopaGuayacan],
    ]) {
      montarInstanciado(grupoArboles, geoFlora[clave], materiales.copaArbol, lista, calidad.sombras, calidad.sombras);
      montarInstanciado(grupoLejano, geoFlora.copasLejanas[clave], materiales.copaArbol, lista, false, false);
    }
    montarInstanciado(grupo, geoFlora.troncoPalma, materiales.troncoPalma, posPalmas, calidad.sombras, false);
    montarInstanciado(grupo, geoFlora.copaPalma, materiales.copaPalma, posPalmas, calidad.sombras, false);
    // Palmas de moriche a lo largo de las riberas de los ríos.
    const posMoriches = [];
    for (const [mx, mz, esc] of elegirMoriches(datos.rb?.p, calidad)) {
      if (sobreCalzada(mx, mz, 3) || sobreEdificio(mx, mz, 3)) continue;
      if (!estaLejosDeLista(posPalmas, mx, mz, 2.5) || !estaLejosDeLista(posArboles, mx, mz, 2.5)) continue;
      posMoriches.push({ x: mx, y: sueloEn(mx, mz) - 0.15, z: mz, esc, rot: azarEn(mx, mz) * Math.PI * 2 });
    }
    morichesCelda.push(...posMoriches);
    if (geoFlora.moricheTronco) {
      montarInstanciado(grupo, geoFlora.moricheTronco, materiales.troncoPalma, posMoriches, calidad.sombras, false);
      montarInstanciado(grupo, geoFlora.moricheCopa, materiales.copaPalma, posMoriches, calidad.sombras, false);
    }

    // Equipamiento deportivo (Concha Acústica, arcos de microfútbol y tableros de baloncesto) y vallas visibles a media/larga distancia
    montarInstanciado(grupo, geoFlora.escenarioConcha, materiales.mobiliarioColor, posConchas, calidad.sombras, calidad.sombras);
    montarInstanciado(grupo, geoFlora.arcoMicrofutbol, materiales.mobiliarioColor, posArcosMicro, calidad.sombras, false);
    montarInstanciado(grupo, geoFlora.aroBaloncesto, materiales.mobiliarioColor, posArosBalon, calidad.sombras, false);
    montarInstanciado(grupo, geoFlora.gradaCancha, materiales.mobiliarioColor, posGradasCancha, calidad.sombras, calidad.sombras);
    montarInstanciado(grupo, geoFlora.posteLuzCancha, materiales.mobiliarioColor, posPostesCancha, calidad.sombras, false);
    montarInstanciado(grupo, geoFlora.vallaEstructura, materiales.mobiliarioColor, posVallasTodas, calidad.sombras, false);
    montarInstanciado(grupo, geoFlora.vallaPanel, materiales.valla0, posVallas[0], false, false);
    montarInstanciado(grupo, geoFlora.vallaPanel, materiales.valla1, posVallas[1], false, false);
    montarInstanciado(grupo, geoFlora.vallaPanel, materiales.valla2, posVallas[2], false, false);
    montarInstanciado(grupo, geoFlora.vallaPanel, materiales.valla3, posVallas[3], false, false);

    // Alumbrado público en todas las cuadras: postes, luminarias, halos cálidos nocturnos en el suelo y tendido aéreo de cables
    montarInstanciado(grupoDetalle, geoFlora.posteFarola, materiales.posteMetal, posFarolas, calidad.sombras, false);
    const luces = intercambiador ? posFarolas.concat(intercambiador.luces) : posFarolas;
    const halos = intercambiador ? posFarolas.concat(intercambiador.luces.map((l) => ({ ...l, y: l.suelo }))) : posFarolas;
    if (intercambiador) farolesMeta.push(...intercambiador.faroles);
    montarInstanciado(grupoDetalle, geoFlora.cabezaFarola, materiales.luminaria, luces, false, false);
    montarInstanciado(grupoDetalle, geoFlora.haloFarola, materiales.luzFarolaSuelo, halos, false, false);
    if (posCables.length >= 6) {
      const geoCables = new THREE.BufferGeometry();
      geoCables.setAttribute('position', new THREE.Float32BufferAttribute(posCables, 3));
      const cablesMesh = new THREE.LineSegments(geoCables, materiales.cablePoste);
      cablesMesh.frustumCulled = true;
      grupoDetalle.add(cablesMesh);
    }

    // Mobiliario urbano, decoración floral de árboles, parques infantiles y carretas ambulantes
    montarInstanciado(grupoDetalle, geoFlora.alcorqueArbol, materiales.mobiliarioColor, posAlcorques, false, calidad.sombras);
    montarInstanciado(grupoDetalle, geoFlora.bancaParque, materiales.mobiliarioColor, posBancas, calidad.sombras, calidad.sombras);
    montarInstanciado(grupoDetalle, geoFlora.sillaParque, materiales.mobiliarioColor, posSillas, calidad.sombras, calidad.sombras);
    montarInstanciado(grupoDetalle, geoFlora.parqueInfantil, materiales.mobiliarioColor, posInfantiles, calidad.sombras, calidad.sombras);
    montarInstanciado(grupoDetalle, geoFlora.canecaBasura, materiales.mobiliarioColor, posCanecas, calidad.sombras, false);
    montarInstanciado(grupoDetalle, geoFlora.dispensadorAgua, materiales.mobiliarioColor, posBebederos, calidad.sombras, false);
    montarInstanciado(grupoDetalle, geoFlora.arbustoParque, materiales.mobiliarioColor, posArbustos, false, calidad.sombras);
    montarInstanciado(grupoDetalle, geoFlora.jardinFloral, materiales.mobiliarioColor, posJardineras, calidad.sombras, calidad.sombras);
    montarInstanciado(grupoDetalle, geoFlora.carretaAmbulante, materiales.mobiliarioColor, posCarretas, calidad.sombras, calidad.sombras);
    montarInstanciado(grupoDetalle, geoFlora.equipoTecho, materiales.equipoTecho, posEquiposTecho, false, true);

    montarInstanciado(grupoDetalle, geoFlora.estacionDomicilios, materiales.mobiliarioColor, posDomicilios, calidad.sombras, calidad.sombras);
    montarInstanciado(grupoDetalle, geoFlora.letreroDomicilios, materiales.letreroDomicilios, posDomicilios, false, false);

    // Semáforos reales por eje NS / EO con luces funcionales independientes
    montarInstanciado(grupoDetalle, geoFlora.semaforoPoste, materiales.mobiliarioColor, posSemaforosTodos, calidad.sombras, false);
    montarInstanciado(grupoDetalle, geoFlora.semaforoLuzRoja, materiales.semaforoNSRojo, posSemaforosNS, false, false);
    montarInstanciado(grupoDetalle, geoFlora.semaforoLuzAmarilla, materiales.semaforoNSAmarillo, posSemaforosNS, false, false);
    montarInstanciado(grupoDetalle, geoFlora.semaforoLuzVerde, materiales.semaforoNSVerde, posSemaforosNS, false, false);
    montarInstanciado(grupoDetalle, geoFlora.semaforoLuzRoja, materiales.semaforoEORojo, posSemaforosEO, false, false);
    montarInstanciado(grupoDetalle, geoFlora.semaforoLuzAmarilla, materiales.semaforoEOAmarillo, posSemaforosEO, false, false);
    montarInstanciado(grupoDetalle, geoFlora.semaforoLuzVerde, materiales.semaforoEOVerde, posSemaforosEO, false, false);

    // Señalización vertical colombiana (PARE, No Parquear, Giro a la izquierda, Giro a la derecha)
    montarInstanciado(grupoDetalle, geoFlora.posteSenal, materiales.mobiliarioColor, posSenalesTodas, calidad.sombras, false);
    montarInstanciado(grupoDetalle, geoFlora.placaSenal, materiales.senalPare, posSenalPare, false, false);
    montarInstanciado(grupoDetalle, geoFlora.placaSenal, materiales.senalNoParquear, posSenalNoParquear, false, false);
    montarInstanciado(grupoDetalle, geoFlora.placaSenal, materiales.senalGiroIzq, posSenalGiroIzq, false, false);
    montarInstanciado(grupoDetalle, geoFlora.placaSenal, materiales.senalGiroDer, posSenalGiroDer, false, false);

    montarInstanciado(grupoDetalle, geoFlora.paraderoBus, materiales.mobiliarioColor, posParaderos, calidad.sombras, calidad.sombras);
    montarInstanciado(grupoDetalle, geoFlora.terrazaSombrilla, materiales.mobiliarioColor, posTerrazas, calidad.sombras, calidad.sombras);
    montarInstanciado(grupoDetalle, geoFlora.totemBase, materiales.mobiliarioColor, posTotems, calidad.sombras, false);
    montarInstanciado(grupoDetalle, geoFlora.totemPanel, materiales.totemNeon, posTotems, false, false);
    montarInstanciado(grupoDetalle, geoFlora.hidrante, materiales.mobiliarioColor, posHidrantes, false, false);
    montarInstanciado(grupoDetalle, geoFlora.parasolCasa, materiales.mobiliarioColor, posParasolesCasa, calidad.sombras, calidad.sombras);
    montarInstanciado(grupoDetalle, geoFlora.parasolComercio, materiales.mobiliarioColor, posParasolesComercio, calidad.sombras, calidad.sombras);
    montarInstanciado(grupoDetalle, geoFlora.antejardinCasa, materiales.mobiliarioColor, posAntejardines, calidad.sombras, calidad.sombras);
    montarInstanciado(grupoDetalle, geoFlora.acopioBasura, materiales.mobiliarioColor, posAcopiosBasura, calidad.sombras, calidad.sombras);
  }

  // 5. Etiquetas de lugares y calles
  const etiquetas = [];
  if (calidad.etiquetas && datos.n && datos.n.length > 0) {
    let callesCont = 0;
    for (const item of datos.n) {
      const [textoCrudo, ex, ez, tipoEtiq] = item;
      const texto = nombreEtiqueta(textoCrudo);
      const esCalle = tipoEtiq === 'calle';
      if (esCalle) {
        if (callesCont >= 3) continue;
        callesCont++;
      }
      const sp = crearSpriteEtiqueta(texto, esCalle);
      if (!sp) continue;
      const y = alturaFn(ex, ez) + (esCalle ? 7.2 : 18.5);
      sp.position.set(ex, y, ez);
      grupo.add(sp);
      etiquetas.push(sp);
    }
  }

  return {
    cx: datos.cx,
    cz: datos.cz,
    datos,
    grupo,
    grupoDetalle,
    capas,
    instancias: grupo.userData.instancias,
    instanciasDetalle: grupoDetalle.userData.instancias,
    instanciasArboles: grupoArboles.userData.instancias,
    instanciasLejanas: grupoLejano.userData.instancias,
    terrenoMesh,
    superficiesSuelo,
    superficiesCalzada,
    edificios: edificiosMeta,
    vias: datos.v || [],
    parques: datos.a || [],
    semaforos: semaforosMeta,
    faroles: farolesMeta,
    domicilios: domiciliosCelda,
    moriches: morichesCelda,
    skatepark,
    intercambiador,
    zonaCancha,
    etiquetas,
    exclusionesCancha: exclusionesConcha,
  };
}

export function disponerCelda3D(celdaObj) {
  if (!celdaObj || !celdaObj.grupo) return;
  for (const c of celdaObj.capas || []) {
    if (c.userData?.geoPlazaBase && c.userData.geoPlazaBase !== c.geometry) c.userData.geoPlazaBase.dispose();
    c.geometry.dispose();
  }
  celdaObj.indiceSuelo = null;
  celdaObj.colisiones = null;
  celdaObj._mallaAgua = undefined;
  celdaObj._sueloAgua = null;
  celdaObj.grupo.traverse((obj) => {
    if (obj.isInstancedMesh) {
      obj.dispose();
    } else if ((obj.isMesh || obj.isLineSegments) && obj.geometry) {
      obj.geometry.dispose();
    }
    if (obj.isSprite) liberarSpriteEtiqueta(obj);
  });
  celdaObj.grupo.clear();
  celdaObj.capas = [];
  celdaObj.etiquetas = [];
}
