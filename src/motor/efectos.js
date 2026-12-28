import * as THREE from 'three';
import {
  BloomEffect,
  BrightnessContrastEffect,
  EffectComposer,
  EffectPass,
  FXAAEffect,
  HueSaturationEffect,
  RenderPass,
  SMAAEffect,
  SMAAPreset,
  ToneMappingEffect,
  ToneMappingMode,
  VignetteEffect,
} from 'postprocessing';
import { LoopSubdivision } from 'three-subdivide';

/**
 * Uniforms globales compartidos para el sombreado cinematográfico de personajes y fauna
 * (rim-light solar/neón cálido + wrap lighting suave para eliminar aspecto plano/cuadriculado).
 */
export const UNIFORMS_PERSONAJE = {
  uRimColor: { value: new THREE.Color(0xffe0a8) },
  uRimIntensidad: { value: 0.34 },
  uWrapFuerza: { value: 0.22 },
  uSunDir: { value: new THREE.Vector3(0.55, 0.72, 0.42).normalize() },
};

/**
 * Aplica subdivisión orgánica Loop (three-subdivide) a una geometría para eliminar
 * aristas duras y lograr siluetas suaves y esculpidas en personajes, ropa y fauna.
 */
export function subdividirOrganico(geo, iteraciones = 1, opciones = {}) {
  if (!geo || iteraciones <= 0) return geo;
  try {
    const sub = LoopSubdivision.modify(geo, iteraciones, {
      split: false,
      uvSmooth: true,
      preserveEdges: false,
      flatOnly: false,
      maxTriangles: 32000,
      ...opciones,
    });
    if (sub && sub.attributes?.position?.count > 0) {
      sub.computeVertexNormals();
      sub.computeBoundingSphere();
      return sub;
    }
  } catch {
    // Respaldo seguro: conservar la geometría original con normales suaves
  }
  if (!geo.attributes?.normal) geo.computeVertexNormals();
  return geo;
}

/**
 * Inyecta iluminación cinematográfica estilo GTA VI (rim-light Fresnel direccional +
 * suavizado subsurface en piel/telas + gradiente sutil de profundidad) en materiales PBR.
 */
export function aplicarShaderPersonaje(material, opciones = {}) {
  if (!material || material.userData?._shaderPersonajeAplicado) return material;
  const {
    fuerzaRim = 1.0,
    fuerzaWrap = 1.0,
    tinteSubsurface = 0xfff0dd,
  } = opciones;

  const colorWrap = new THREE.Color(tinteSubsurface);
  const claveCache = `casanare_personaje_v1_${fuerzaRim.toFixed(2)}_${fuerzaWrap.toFixed(2)}_${colorWrap.getHexString()}`;

  material.customProgramCacheKey = () => claveCache;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = UNIFORMS_PERSONAJE.uRimColor;
    shader.uniforms.uRimIntensidad = UNIFORMS_PERSONAJE.uRimIntensidad;
    shader.uniforms.uWrapFuerza = UNIFORMS_PERSONAJE.uWrapFuerza;
    shader.uniforms.uSunDir = UNIFORMS_PERSONAJE.uSunDir;
    shader.uniforms.uRimEscala = { value: fuerzaRim };
    shader.uniforms.uWrapEscala = { value: fuerzaWrap };
    shader.uniforms.uWrapTinte = { value: colorWrap };

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vCasanareWorldNormal;`
      )
      .replace(
        '#include <defaultnormal_vertex>',
        `#include <defaultnormal_vertex>
        vec3 _casNorm = objectNormal;
        #ifdef USE_INSTANCING
          _casNorm = mat3(instanceMatrix) * _casNorm;
        #endif
        vCasanareWorldNormal = normalize(mat3(modelMatrix) * _casNorm);`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uRimColor;
        uniform float uRimIntensidad;
        uniform float uWrapFuerza;
        uniform vec3 uSunDir;
        uniform float uRimEscala;
        uniform float uWrapEscala;
        uniform vec3 uWrapTinte;
        varying vec3 vCasanareWorldNormal;`
      )
      .replace(
        '#include <dithering_fragment>',
        `vec3 _vView = normalize(vViewPosition);
        vec3 _vNorm = normalize(normal);
        float _fresnel = pow(1.0 - clamp(abs(dot(_vNorm, _vView)), 0.0, 1.0), 2.5);
        vec3 _wNorm = normalize(vCasanareWorldNormal);
        float _sunAlign = clamp(dot(_wNorm, normalize(uSunDir)) * 0.55 + 0.45, 0.0, 1.0);
        float _topBoost = clamp(_wNorm.y * 0.4 + 0.6, 0.25, 1.0);
        vec3 _rim = uRimColor * (_fresnel * uRimIntensidad * uRimEscala * _sunAlign * _topBoost);
        float _hemiSoft = clamp(_wNorm.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 _wrap = diffuseColor.rgb * uWrapTinte * (uWrapFuerza * uWrapEscala * 0.24 * (0.45 + 0.55 * _hemiSoft));
        gl_FragColor.rgb += _rim + _wrap;
        #include <dithering_fragment>`
      );
  };

  material.userData._shaderPersonajeAplicado = true;
  material.needsUpdate = true;
  return material;
}

/**
 * Actualiza los parámetros de rim-light de personajes y fauna según el ambiente activo.
 */
export function configurarRimAmbiente(ambiente) {
  const esNoche = ambiente?.esNoche ?? 0;
  const esAtardecer = ambiente?.id === 'atardecer';
  const esManana = ambiente?.id === 'manana';

  if (esNoche > 0.5) {
    UNIFORMS_PERSONAJE.uRimColor.value.setHex(0x6be8ff);
    UNIFORMS_PERSONAJE.uRimIntensidad.value = 0.44;
    UNIFORMS_PERSONAJE.uWrapFuerza.value = 0.16;
  } else if (esAtardecer) {
    UNIFORMS_PERSONAJE.uRimColor.value.setHex(0xffa65c);
    UNIFORMS_PERSONAJE.uRimIntensidad.value = 0.48;
    UNIFORMS_PERSONAJE.uWrapFuerza.value = 0.28;
  } else if (esManana) {
    UNIFORMS_PERSONAJE.uRimColor.value.setHex(0xfff0c8);
    UNIFORMS_PERSONAJE.uRimIntensidad.value = 0.36;
    UNIFORMS_PERSONAJE.uWrapFuerza.value = 0.24;
  } else {
    UNIFORMS_PERSONAJE.uRimColor.value.setHex(0xffe7b8);
    UNIFORMS_PERSONAJE.uRimIntensidad.value = 0.34;
    UNIFORMS_PERSONAJE.uWrapFuerza.value = 0.22;
  }

  if (ambiente?.dirSol) {
    UNIFORMS_PERSONAJE.uSunDir.value
      .set(ambiente.dirSol[0], ambiente.dirSol[1], ambiente.dirSol[2])
      .normalize();
  }
}

/**
 * Pipeline de post-procesado cinematográfico basado en la librería `postprocessing`.
 * Combina SMAA (suavizado antialiasing anti-píxeles), Bloom con mipmapBlur (neón y brillo solar),
 * ACES Filmic Tone Mapping y gradación de color cálida estilo GTA VI en un único EffectPass.
 */
export class GestorPostprocesado {
  constructor(renderizador, escena, camara, calidad, ambiente) {
    this.renderizador = renderizador;
    this.escena = escena;
    this.camara = camara;
    this.calidad = calidad;
    this.activo = false;
    this.composer = null;
    this.bloomEffect = null;
    this.hueSatEffect = null;
    this.brightContrastEffect = null;
    this.vignetteEffect = null;

    this._construir(calidad, ambiente);
  }

  _construir(calidad, ambiente) {
    this.disponer();
    this.calidad = calidad;

    try {
      // SMAA / FXAA ya suaviza bordes sin duplicar el fillrate con MSAA en FBO
      const multisampling = calidad.id === 'alto' ? 2 : 0;

      this.composer = new EffectComposer(this.renderizador, {
        frameBufferType: THREE.HalfFloatType,
        multisampling,
      });

      const renderPass = new RenderPass(this.escena, this.camara);
      this.composer.addPass(renderPass);

      const esBajo = calidad.id === 'bajo';
      const esNoche = ambiente?.esNoche ?? 0;
      const esAtardecer = ambiente?.id === 'atardecer';

      const efectos = [];
      if (esBajo) {
        // FXAA en un único pase ligero: elimina bordes pixelados manteniendo fluidez en celular
        efectos.push(new FXAAEffect());
        this.bloomEffect = null;
      } else {
        const presetSmaa = calidad.id === 'alto' ? SMAAPreset.HIGH : SMAAPreset.MEDIUM;
        efectos.push(new SMAAEffect({ preset: presetSmaa }));
        this.bloomEffect = new BloomEffect({
          mipmapBlur: true,
          luminanceThreshold: esNoche > 0.5 ? 0.60 : 1.06,
          luminanceSmoothing: 0.24,
          intensity: esNoche > 0.5 ? 0.78 : esAtardecer ? 0.36 : 0.18,
          radius: 0.62,
        });
        efectos.push(this.bloomEffect);
      }

      // Gradación cromática equilibrada y natural (colores realistas del Llano sin sobresaturación)
      this.hueSatEffect = new HueSaturationEffect({
        hue: 0.0,
        saturation: esNoche > 0.5 ? 0.10 : esAtardecer ? 0.08 : 0.045,
      });
      this.brightContrastEffect = new BrightnessContrastEffect({
        brightness: 0.008,
        contrast: esNoche > 0.5 ? 0.075 : 0.06,
      });
      efectos.push(this.hueSatEffect, this.brightContrastEffect);

      // Viñeta cinematográfica muy sutil para enmarcar el horizonte
      this.vignetteEffect = new VignetteEffect({
        eskil: false,
        offset: 0.38,
        darkness: esNoche > 0.5 ? 0.38 : 0.19,
      });
      efectos.push(this.vignetteEffect);

      const toneMappingEffect = new ToneMappingEffect({
        mode: ToneMappingMode.ACES_FILMIC,
      });
      efectos.push(toneMappingEffect);

      const effectPass = new EffectPass(this.camara, ...efectos);
      this.composer.addPass(effectPass);

      // Con ToneMappingEffect en el composer, el renderer entrega escena lineal sin doble mapeo
      this.renderizador.toneMapping = THREE.NoToneMapping;
      this.renderizador.info.autoReset = false;
      this.activo = true;
    } catch {
      this.activo = false;
      this.composer = null;
      this.renderizador.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderizador.info.autoReset = true;
    }
  }

  actualizarAmbiente(ambiente) {
    if (!this.activo) return;
    const esNoche = ambiente?.esNoche ?? 0;
    const esAtardecer = ambiente?.id === 'atardecer';

    if (this.bloomEffect) {
      this.bloomEffect.luminanceMaterial.threshold = esNoche > 0.5 ? 0.60 : 1.06;
      this.bloomEffect.intensity = esNoche > 0.5 ? 0.78 : esAtardecer ? 0.36 : 0.18;
    }

    if (this.hueSatEffect) {
      this.hueSatEffect.saturation = esNoche > 0.5 ? 0.10 : esAtardecer ? 0.08 : 0.045;
    }
    if (this.brightContrastEffect) {
      this.brightContrastEffect.contrast = esNoche > 0.5 ? 0.075 : 0.06;
    }
    if (this.vignetteEffect) {
      this.vignetteEffect.darkness = esNoche > 0.5 ? 0.38 : 0.19;
    }
  }

  redimensionar(ancho, alto) {
    if (this.activo && this.composer) {
      this.composer.setSize(ancho, alto, false);
    }
  }

  renderizar(dt) {
    this.renderizador.info.reset();
    if (this.activo && this.composer) {
      this.composer.render(dt);
    } else {
      this.renderizador.render(this.escena, this.camara);
    }
  }

  disponer() {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
    if (this.renderizador) {
      this.renderizador.info.autoReset = true;
    }
    this.bloomEffect = null;
    this.hueSatEffect = null;
    this.brightContrastEffect = null;
    this.vignetteEffect = null;
    this.activo = false;
  }
}
