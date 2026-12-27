# Casanare 3D

Visor cartográfico 3D y juego de exploración urbana en el navegador para tres municipios de Casanare, Colombia: **Tauramena**, **Aguazul** y **Yopal**.

El proyecto es completamente independiente y estático: no utiliza Google Maps, Mapbox, Street View ni APIs de pago, no requiere claves y no necesita servidor de aplicación ni base de datos. Toda la trazabilidad vial, manzanas, aceras, parques y edificios proviene exclusivamente de fuentes cartográficas abiertas (OpenStreetMap, Microsoft Building Footprints, Google Open Buildings v3 y relieve Terrarium/SRTM).

## Qué ofrece

- **Portada de selección de municipio** con cifras reales de celdas y edificios generados para Tauramena, Aguazul y Yopal.
- **Urbanismo 3D de alta definición**:
  - Calzadas de asfalto con cunetas, demarcación vial colombiana, sellos de intersección y **pasos peatonales (cebras)** en cruces urbanos reales.
  - **Andenes continuos con losetas de concreto y sardinel elevado**, acoplados al borde exacto de la calzada y a manzanas pavimentadas sin brechas.
  - **Depuración vial automática**: las fachadas se ajustan al paramento para evitar edificaciones atravesadas sobre las calles.
  - **Fachadas arquitectónicas HD** (atlas 1024 px con 4 variantes residenciales y 4 comerciales), orientación hacia la vía, muros medianeros limpios, marquesinas 3D, reflejos en vidrios y cubiertas variadas (teja de barro con cumbrera, zinc acanalado y losa moderna con parapeto y equipos de azotea).
  - **Iluminación, post-procesado cinematográfico y atmósfera tropical estilo GTA VI**: pipeline con **`postprocessing`** (**SMAA** en Medio/Alto y **FXAA** ligero en Bajo para eliminar bordes pixelados, **Bloom** con `mipmapBlur`, **ACES Filmic Tone Mapping**, gradación cromática y viñeta sutil), domo de cielo atmosférico con nubes y estrellas, y transiciones suaves con **`gsap`** al alternar `Día`, `Mañana`, `Atardecer` y `Noche` o cambiar de cámara y vehículo.
- **Escenas urbanas, parques equipados, flora florecida, deporte y publicidad**:
  - **Concha Acústica y canchas reales**: la Concha Acústica de Aguazul y las canchas deportivas OSM se modelan como complejos abiertos con **canchas reglamentarias de microfútbol y baloncesto** (piso demarcado, arcos con red, tableros con aro y escenario abierto).
  - **Flora elegante del Llano, mobiliario PBR HD y pasto orgánico sin lineado**: árboles con sombreado suave esculpidos con racimos delicados de flores de Casanare (**Araguaney dorado**, **Ocobo rosa/magenta** y **Acacia coral**), palmas de 12 pencas, arbustos suavizados con flores, jardineras hexagonales, césped procedural HD con mapa de relieve, **bancas y sillas de parque con mesas** en acabado PBR con textura fina de madera/metal, **parques infantiles**, **canecas ecológicas**, **dispensadores de agua** y terrazas con sombrillas tropicales.
  - **Comercio callejero y domicilios**: **carretas de vendedores ambulantes** con ruedas de radios, toldo festoneado, vendedor llanero elegante y frutas esculpidas, además de estaciones de repartidores (`DOMICILIOS · ZONA REPARTIDORES · EXPRESS 24H`).
  - **Vallas publicitarias iluminadas** en avenidas principales y lugares memorables, además de semáforos modernos en intersecciones con pasos cebra, paraderos de bus acristalados, tótems luminosos neón e hidrantes en esquinas.
- **Ciudad viva (tráfico, peatones subdivididos con vestuario acorde y fauna articulada)**:
  - **Flota vehicular de 5 arquetipos esculpidos** con pintura `clearcoat`, vidrios reflectantes, placas y luces LED circulando por carriles reales: sedanes fastback (incluidos taxis amarillos), camionetas 4×4 doble cabina, deportivos coupé con alerón GT, **motos de repartidores a domicilio** con maleta térmica y casco, y furgones/busetas urbanas modernas.
  - **Peatones orgánicos con vestuario acorde y extremidades articuladas en 2 segmentos**: siluetas suavizadas con **`three-subdivide` (`LoopSubdivision`)** y shader rim-light/subsurface; variedad real de ropa tropical moderna (camisas manga corta con antebrazos de piel, jeans y tenis, mujeres con vestidos veraniegos y cabello largo, llaneros modernos con sombrero *pelo e' guama* y botas, corredores en pantaloneta, compradores entrando y saliendo de almacenes, vendedores con carreta y domiciliarios), con flexión de rodillas, codos y amortiguación fluida.
  - **Fauna urbana y llanera articulada**: **perros** (4 patas al trote alterno y cola en movimiento con collar rojo), **capibaras (chigüiros)** subdivididos con 4 patas articuladas y pastoreo suave, y **ardillas** saltando con cola esponjosa ondulante.
- **Modo Explorador** en tercera persona sobre calles reales, con cuatro formas de desplazamiento procedurales y tres vistas de cámara (`Seguimiento`, `Cercana`, `Panorámica`, tecla `C` con transición `gsap`):
  - **A pie**: protagonista llanero moderno suavizado con `LoopSubdivision` y shader rim-light, camisa de lino marfil con mangas arremangadas, reloj, pañuelo discreto ceñido al cuello, jean índigo oscuro, botas de cuero, gafas aviador, sombrero *pelo e' guama* y locomoción continua con flexión de cadera, rodilla, tobillo y codos (`7,2 m/s`, `Mayús` para correr).
  - **Bicicleta**: llanero pedaleando (`12,5 m/s`).
  - **Spark GT blanco**: carrocería esculpida con cabina polarizada semitransparente que deja ver tablero, pantalla central, volante, asientos y conductor, barras de techo, doble escape cromado, luces LED y conos luminosos nocturnos (`20 m/s`).
  - **Avioneta**: vuelo entre `16` y `220 m` sobre el terreno (`36 m/s`), con hélice giratoria e inclinación al virar.
- **Visor aéreo** con `OrbitControls`, arrastre natural del mapa, órbita, zoom, recentrado al norte geográfico (`-Z`), inspección de edificios y descenso suave a la calle con doble clic o doble toque.
- **Inspección de edificios** con resaltado sobre el techo y ficha con nombre (si OpenStreetMap lo trae), uso, altura (indicando si es estimada), pisos estimados, área aproximada en m², municipio, coordenadas, fuente y botón **Explorar aquí**.
- **HUD y minimapa 2D** con coordenadas, altura, celda activa, velocidad y rumbo, puntos clave, radar discreto de tráfico, calidad gráfica en escritorio (`Bajo`, `Medio`, `Alto`) y controles táctiles dedicados en celular (joystick virtual y botones `Subir`/`Bajar` en avioneta).

## Cobertura actual pregenerada (`public/datos/`)

| Municipio | Celdas (256 m) | Edificios | Manzanas | Tramos de acera | Pasos cebra | Altura base (m s. n. m.) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Tauramena** | 272 | 7 594 | 455 | 3 619 | 2 017 | 464,59 |
| **Aguazul** | 361 | 10 499 | 624 | 4 442 | 2 688 | 282,49 |
| **Yopal** | 1 156 | 34 873 | 2 817 | 19 386 | 11 897 | 337,22 |

## Requisitos

- **Node.js 18 o superior** (para desarrollo y compilación con Vite 6).
- **Python 3.10 o superior** (solo si deseas regenerar la cartografía).
- Navegador con soporte **WebGL 2**.

## Uso local

```bash
npm install
npm run dev
```

Compilación de producción (salida estática en `dist/` con recursos en `dist/recursos/`):

```bash
npm run build
npm run preview
```

Regenerar la cartografía de los tres municipios (o uno solo):

```bash
npm run cartografia
# o para un municipio puntual:
python3 source/construir.py --ciudad aguazul
```

Consulta [source/LEEME.md](source/LEEME.md) para ver el detalle completo del pipeline cartográfico y sus dependencias.

## Controles

### Escritorio
- `W A S D` o flechas: avanzar hacia donde mira la cámara/vehículo y desplazarse lateralmente o girar.
- Arrastrar ratón: girar cámara en Explorador; desplazar (clic izquierdo) u orbitar (clic derecho) en Visor aéreo.
- Rueda del ratón: acercar o alejar la cámara.
- `C`: alternar preset de cámara (`Seguimiento` / `Cercana` / `Panorámica`).
- `Mayús`: correr a pie.
- `R` / `Espacio` y `F` / `Ctrl`: subir y bajar en avioneta.
- Clic en un edificio (visor aéreo): abre la ficha de inspección.
- Doble clic (visor aéreo): baja al modo explorador en la vía libre más cercana.
- `1` Tauramena, `2` Aguazul, `3` Yopal · `M` alterna Explorador / Visor aéreo · `Escape` cierra la ficha.

### Celular
- Calidad inicial automática en **Bajo** (puntero grueso o ancho menor a `820 px`).
- Joystick virtual y arrastre sobre el lienzo para mirar en modo Explorador.
- Selector de desplazamiento (`A pie`, `Bicicleta`, `Spark GT`, `Avioneta`) y botones `Subir` / `Bajar` visibles únicamente en avioneta.
- En Visor aéreo: un dedo desplaza (o orbita), pellizco hace zoom, toque corto inspecciona edificios, doble toque baja a la calle y barra aérea compacta en la parte inferior.

## Despliegue estático gratuito

La aplicación es 100 % estática: basta con servir el contenido de `dist/` (con `base: "./"` y soporte en cliente tanto para `.json.gz` crudos como descomprimidos por el servidor).

### Cloudflare Pages
1. Conecta el repositorio en **Cloudflare Pages**.
2. Configura:
   - **Comando de compilación**: `npm run build`
   - **Directorio de salida**: `dist`
   - **Versión de Node**: `18` o superior (`NODE_VERSION=20`).
3. Despliega. No requiere funciones ni variables secretas.

### Vercel
El repositorio incluye [`vercel.json`](vercel.json) ya configurado (`npm run build` y salida `dist`):
1. Importa el repositorio en **Vercel** o ejecuta `npx vercel --prod`.
2. Vercel detecta automáticamente la configuración estática y sirve `dist/` sin servidor backend.

## Estructura del proyecto

```text
├── ciudades.json          # Parámetros de Tauramena, Aguazul, Yopal y fuentes abiertas
├── index.html             # Entrada HTML y estructura semántica del HUD y modales
├── package.json           # Dependencias (Vite 6, Three.js ^0.172) y scripts
├── vite.config.js         # Salida en dist/ con base "./" y assets en dist/recursos/
├── vercel.json            # Configuración de despliegue estático en Vercel
├── public/
│   ├── favicon.svg
│   └── datos/             # Cartografía pregenerada (indice.json, manifest, minimapa y celdas .json.gz)
├── source/
│   ├── construir.py       # Pipeline cartográfico abierto con depuración vial y cebras
│   ├── requirements.txt
│   └── LEEME.md           # Documentación detallada del pipeline
└── src/
    ├── main.js
    ├── estilos.css
    └── motor/
        ├── aplicacion.js  # Escena, modos, cámara, iluminación, HUD y modal de inspección
        ├── calidad.js     # Perfiles Bajo / Medio / Alto, niebla y presupuestos de tráfico/LOD
        ├── carga.js       # Carga progresiva y decodificación gzip tolerante
        ├── entrada.js     # Teclado, ratón, joystick táctil y gestos aéreos
        ├── estilo.js      # Paleta urbana/llanera, cielo atmosférico y entorno PMREM
        ├── mallas.js      # Geometrías fusionadas por celda, calles, cebras, fachadas, techos y flora
        ├── minimapa.js    # Minimapa 2D en canvas con vías, manzanas y tráfico cercano
        ├── mundo.js       # Streaming de celdas, LOD de mobiliario, colisiones 2D y resaltado
        ├── peatones.js    # Peatones articulados e instanciados sobre andenes y parques
        ├── personajes.js  # Llanero, bicicleta, Spark GT blanco y avioneta procedurales
        ├── proyeccion.js  # Proyección métrica local (X este, Z sur, Y arriba)
        ├── texturas.js    # Texturas procedurales HD (1024 px) y atlas arquitectónicos
        └── trafico.js     # Tráfico vehicular instanciado sobre grafo real de carriles
```

## Fuentes de datos y atribución

Casanare 3D utiliza únicamente datos geográficos abiertos y nunca inventa nombres, usos, alturas medidas ni coordenadas:

- **OpenStreetMap** — © colaboradores de OpenStreetMap, licencia [ODbL](https://www.openstreetmap.org/copyright): red vial, edificios, parques, plazas, agua y topónimos.
- **Microsoft Global ML Building Footprints** — huellas de edificios (quadkeys `032233000` y `032233001`), licencia ODbL.
- **Google Open Buildings v3** — tesela `8e7`, filtrada a confianza `≥ 0,70`, licencia CC BY 4.0 / ODbL.
- **Relieve Terrarium** — teselas de elevación zoom 14 derivadas de SRTM (NASA/USGS) y fuentes públicas abiertas.
