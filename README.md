# Casanare 3D

Visor cartográfico 3D y juego de exploración urbana en el navegador para tres municipios de Casanare, Colombia: **Tauramena**, **Aguazul** y **Yopal**.

El proyecto es completamente independiente y estático: no utiliza Google Maps, Mapbox, Street View ni APIs de pago, no requiere claves y no necesita servidor de aplicación ni base de datos. Toda la trazabilidad vial, manzanas, aceras, parques y edificios proviene exclusivamente de fuentes cartográficas abiertas (OpenStreetMap, Microsoft Building Footprints, Google Open Buildings v3 y relieve Terrarium/SRTM).

## Qué ofrece

- **Portada de selección de municipio** con cifras reales de celdas y edificios generados para Tauramena, Aguazul y Yopal.
- **Urbanismo 3D de alta definición**:
  - Calzadas de asfalto con cunetas, **demarcación vial colombiana de alto contraste** (doble línea amarilla central en avenidas, línea blanca discontinua en calles locales, flechas direccionales por carril y pasos peatonales tipo cebra) y **separación limpia entre pasto, zonas verdes, sardineles de andén y vías** sin solapamiento.
  - **Señalización vertical colombiana y semáforos funcionales**: señales de **`PARE`**, **`No parquear`**, **`Giro a la izquierda`** y **`Giro a la derecha`** en esquinas y corredores viales, junto a **semáforos activos por ejes N-S / E-O** (`Verde → Amarillo → Rojo`) que los vehículos del tráfico obedecen en tiempo real (frenan en rojo/amarillo y retoman la marcha en verde).
  - **Andenes continuos con losetas de concreto y sardinel elevado**, acoplados al borde exacto de la calzada y a manzanas pavimentadas sin brechas.
  - **Depuración vial automática**: las fachadas se ajustan al paramento para evitar edificaciones atravesadas sobre las calles.
  - **Fachadas arquitectónicas HD, parasoles y antejardines colombianos** (atlas 1024 px con 4 variantes residenciales y 4 comerciales), orientación hacia la vía, muros medianeros limpios, marquesinas 3D, **parasoles / toldos inclinados a rayas** (terracota/crema y verde/oro), **antejardines típicos colombianos** (murete de ladrillo, reja, escalón y flores), reflejos en vidrios y cubiertas variadas (teja de barro con cumbrera, zinc acanalado y losa moderna con parapeto y equipos de azotea).
  - **Alumbrado público nocturno con cables aéreos y ciclo Día / Noche**: postes y **faroles en todas las cuadras** conectados por **tendido aéreo de cables con catenaria**, luminarias que se encienden automáticamente al ocultarse el sol proyectando halos cálidos sobre las calles y luces puntuales dinámicas en las cuadras cercanas, pipeline con **`postprocessing`** (**SMAA** en Alto, **FXAA** en Medio y render directo en Bajo, **Bloom** con `mipmapBlur`, **ACES Filmic Tone Mapping**), domo de cielo atmosférico con sol, nubes y estrellas, selector `Día`, `Mañana`, `Atardecer`, `Noche` y **`Ciclo`** automático continuo (también accesible desde celular).
- **Escenas urbanas, parques equipados, flora florecida, deporte, basura y publicidad**:
  - **Concha Acústica y canchas reales**: la Concha Acústica de Aguazul y las canchas deportivas OSM se modelan como complejos abiertos con **canchas reglamentarias de microfútbol y baloncesto** (piso demarcado, arcos con red, tableros con aro y escenario abierto).
  - **Flora elegante del Llano, decoración arbórea y mobiliario PBR HD**: mayor densidad de árboles florecidos (**Araguaney dorado**, **Ocobo rosa/magenta**, **Acacia coral** y **Guayacán lila**) con **alcorques decorativos con flores** en andenes, palmas de 12 pencas, arbustos con flores, jardineras hexagonales, césped procedural HD, **bancas y sillas de parque con mesas**, **parques infantiles**, **canecas ecológicas**, **dispensadores de agua** y terrazas con sombrillas tropicales.
  - **Comercio callejero, domicilios y acopios de basura**: **carretas de vendedores ambulantes** con ruedas de radios, toldo festoneado, vendedor llanero elegante y frutas esculpidas, estaciones de repartidores (`DOMICILIOS · ZONA REPARTIDORES · EXPRESS 24H`) y **acopios urbanos de basura identificables** en esquinas (contenedores municipal y de reciclaje con ruedas, bolsas negras/blancas anudadas, cajas de cartón y aviso).
  - **Vallas publicitarias iluminadas** en avenidas principales y lugares memorables, además de paraderos de bus acristalados, tótems luminosos neón e hidrantes en esquinas.
- **Ciudad viva (tráfico, peatones 3D animados y fauna con esqueleto real)**:
  - **Flota vehicular de 5 arquetipos esculpidos** con pintura `clearcoat`, vidrios reflectantes, placas y luces LED circulando por carriles reales y respetando semáforos: sedanes fastback (incluidos taxis amarillos), camionetas 4×4 doble cabina, deportivos coupé con alerón GT, **motos de repartidores a domicilio** con maleta térmica y casco, y furgones/busetas urbanas modernas. **Cualquier vehículo del tráfico puede tomarse estilo GTA** acercándose y pulsando `F` / `E` o el botón contextual en pantalla.
  - **Peatones 3D reales con esqueleto articulado de 49 huesos** (`public/modelos/*.glb`, licencia CC0 Quaternius, cargados con `GLTFLoader` + `SkeletonUtils`): 9 modelos humanos adultos realistas con caminado dinámico (inclinación del torso, balanceo de columna y cadera, flexión de rodillas y braceo natural), corredores, vendedores ambulantes y compradores.
  - **Fauna urbana y llanera con extremidades flexibles**: modelos 3D GLB con esqueleto y animaciones `Idle`, `Walk`, `Gallop` y `Eating` (**perros Shiba Inu y Husky corriendo activamente por calles y parques**, **zorros** ágiles y **caballos llaneros**), junto a **capibaras (chigüiros)** con articulación real de 2 segmentos en sus 4 patas y cuello móvil para pastar.
- **Modo Explorador, conducción estilo GTA y audio procedural (Web Audio)**:
  - **A pie**: protagonista Llanero 3D real (`llanero.glb`, esqueleto de 49 huesos con caminado y carrera dinámicos en columna, piernas y brazos), sombrero llanero, camisa blanca marfil, pañuelo carmesí, jean índigo y botas (`7,2 m/s`, `Mayús` para correr con sonido rítmico de pasos).
  - **Bicicleta**: llanero sentado agarrando exactamente los manubrios y pedaleando (`12,5 m/s`, timbre en tecla `H`).
  - **Conducción estilo GTA (`Spark GT` y toma de cualquier vehículo del tráfico)**: animación de entrada y salida por el lado del conductor; al tomar un vehículo del tráfico, el conductor anterior sale corriendo de la cabina; al bajarse (`F` / `E` / `Salir`), el vehículo permanece estacionado en la calle. Incluye **tablero de conducción interactivo en pantalla** con **timón giratorio grande y ergonómico (`136 px` en escritorio / `104 px` en celular)**, **velocímetro con marcha (`R`/`N`/`1`–`5`)**, pedales táctiles/visuales de **`FRENO`** y **`ACELERAR`**, botón **`Bocina`** y **`Salir`**.
  - **Motor de sonido procedural (`src/motor/sonido.js`)**: sin archivos externos, sintetiza en tiempo real un **motor de combustión grave y realista** (subgraves + cuerpo cálido filtrado + escape modulado por pulsos, sin zumbidos agudos), arranque, aceleración, frenado, apertura/cierre de puerta, pasos al caminar/correr y bocinas propias y del tráfico (con control de **Sonido** en el menú).
  - **Avioneta**: vuelo entre `16` y `220 m` sobre el terreno (`36 m/s`), con hélice giratoria, sonido de motor aéreo e inclinación al virar.
- **Visor aéreo** con `OrbitControls`, arrastre natural del mapa, órbita, zoom, recentrado al norte geográfico (`-Z`), inspección de edificios y descenso suave a la calle con doble clic o doble toque.
- **Inspección de edificios** con resaltado sobre el techo y ficha con nombre (si OpenStreetMap lo trae), uso, altura (indicando si es estimada), pisos estimados, área aproximada en m², municipio, coordenadas, fuente y botón **Explorar aquí**.
- **HUD estilo videojuego de mundo abierto** con radar circular giratorio (vías, zonas verdes, agua, lugares, tráfico y auto estacionado), selectores rápidos de **hora del día** y **calidad gráfica** (**`Media`** y **`Alta`**, por defecto **`Alta`**) en escritorio y celular, y un **menú de pausa** con lugares destacados (incluidos *Cruce Calle 15 · Colegio Camilo Torres*, *Parque de Skate* e *Intercambiador Vial* en Aguazul), calidad gráfica, sonido, cambio de municipio, controles y telemetría. En escritorio se muestran velocidad, rumbo, coordenadas, altura y celda sobre el radar; en celular ese recuadro se omite para liberar pantalla.
- **Colisiones físicas sólidas y rendimiento adaptable**: las interacciones vehículo-vehículo (tráfico, estacionados y jugador) usan cajas orientadas 2D (OBB SAT) para impedir que los vehículos se atraviesen o se embeban, y el sistema de estacionados evita postes y farolas. La geometría estática se fusiona por bloques con nivel de detalle lejano, el mobiliario y la flota de 15 arquetipos se dibujan por lotes instanciados, y el monitor de rendimiento ajusta la resolución dinámica (DRS) cuando hace falta.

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

Pruebas unitarias:

```bash
npm test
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
- `W A S D` o flechas: avanzar hacia donde mira la cámara/vehículo, conducir o desplazar el visor aéreo.
- `F` / `E`: abrir puerta y entrar al vehículo, tomar cualquier vehículo cercano del tráfico o salir.
- `H`: bocina del vehículo o timbre de bicicleta.
- Arrastrar ratón: girar cámara en Explorador; desplazar (clic izquierdo) u orbitar (clic derecho) en Visor aéreo.
- Rueda del ratón: acercar o alejar la cámara.
- `C`: alternar preset de cámara (`Seguimiento` / `Cercana` / `Panorámica`).
- `Mayús`: correr a pie.
- `R` / `Espacio` y `Q` / `F`: subir y bajar en avioneta.
- Clic en un edificio (visor aéreo): abre la ficha de inspección.
- Doble clic (visor aéreo): baja al modo explorador en la vía libre más cercana.
- `1` Tauramena, `2` Aguazul, `3` Yopal · `M` alterna Explorador / Visor aéreo · `Escape` cierra paneles o abre el menú.

### Celular
- Selector de calidad gráfica **`Media`** y **`Alta`** (por defecto **`Alta`**, con perfil móvil optimizado para mantener fluidez).
- Joystick virtual y arrastre sobre el lienzo para mirar a pie, en bicicleta o avioneta.
- En modo auto: tablero táctil con timón arrastrable, velocímetro, pedales **`FRENO`** y **`ACELERAR`**, **`Bocina`** y **`Salir`**, además del botón contextual para tomar cualquier vehículo cercano.
- Selector de desplazamiento (`A pie`, `Bicicleta`, `Auto`, `Avioneta`), botón **Correr**, selectores de hora y calidad en la parte superior, menú con lugares y sonido, y botones `Subir` / `Bajar` visibles únicamente en avioneta.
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
├── index.html             # Entrada HTML y estructura semántica del HUD, tablero y modales
├── package.json           # Dependencias (Vite 6, Three.js ^0.172, postprocessing, gsap) y scripts
├── vite.config.js         # Salida en dist/ con base "./" y assets en dist/recursos/
├── vercel.json            # Configuración de despliegue estático en Vercel
├── public/
│   ├── favicon.svg
│   ├── manifest.webmanifest # Manifiesto PWA instalable en Android y escritorio
│   ├── icono-192.png, icono-512.png
│   ├── sw.js                # Service Worker con precarga del app shell y caché acotada de celdas
│   ├── modelos/             # 13 personajes/fauna GLB (CC0) + 2 vehículos héroe Meshopt (CC-BY) + 4 tráfico GLB (CC0)
│   └── datos/               # Cartografía pregenerada (indice.json, manifest, minimapa y celdas .json.gz)
├── source/
│   ├── construir.py       # Pipeline cartográfico abierto con depuración vial y cebras
│   ├── requirements.txt
│   └── LEEME.md           # Documentación detallada del pipeline
├── tests/                 # Pruebas unitarias (node:test)
└── src/
    ├── main.js            # Arranque de la app y registro del Service Worker PWA
    ├── estilos.css
    └── motor/
        ├── aplicacion.js  # Escena, modos, cámara, secuencia GTA de puertas, tablero y modal
        ├── calidad.js     # Perfiles Bajo / Medio / Alto, sombras suaves y presupuestos LOD
        ├── carga.js       # Carga progresiva y decodificación gzip tolerante
        ├── efectos.js     # Postprocesado SMAA/FXAA/Bloom, ACES Filmic y shader de personajes
        ├── entrada.js     # Teclado, ratón, joystick táctil, timón/pedales y gestos aéreos
        ├── estilo.js      # Paleta urbana/llanera, cielo atmosférico y entorno HDRI/PMREM local
        ├── fauna.js       # Mascotas corriendo, zorros, caballos GLB y capibaras articulados
        ├── fusion.js      # Fusión de piezas de un modelo en una sola malla
        ├── lotes.js       # Lotes instanciados y bloques estáticos con LOD lejano
        ├── mallas.js      # Calles PBR, fachadas 3D (balcones, cornisas, pilastras, AO) y flora orgánica
        ├── minimapa.js    # Radar circular giratorio en canvas
        ├── modelos3d.js   # Cargador GLTF con MeshoptDecoder, vehículos GLB y rig humano
        ├── mundo.js       # Streaming de celdas, LOD de mobiliario, colisiones 2D y resaltado
        ├── peatones.js    # Peatones 3D reales con esqueleto sobre andenes y parques
        ├── personajes.js  # Llanero, bicicleta, vehículos héroe GLB con clearcoat, NPCs y avioneta
        ├── proyeccion.js  # Proyección métrica local (X este, Z sur, Y arriba)
        ├── redVial.js     # Grafo vial continuo entre celdas
        ├── rendimiento.js # Detección de capacidades GPU, Resolución Dinámica (DRS) y telemetría FPS
        ├── sonido.js      # Motor de audio procedural Web Audio (motor, pasos, puertas, bocinas)
        ├── superficie.js  # Índice espacial de alturas del suelo y rejilla de búsqueda
        ├── texturas.js    # Texturas procedurales HD (1024 px), mapas de relieve y rugosidad
        └── trafico.js     # Tráfico vehicular instanciado GLB capturable estilo GTA sobre grafo real
```

## PWA y caché local inteligente

Casanare 3D incluye manifiesto web (`public/manifest.webmanifest`) y Service Worker (`public/sw.js`) diseñados para Android y escritorio:
- **App Shell y recursos compilados**: se precargan al instalar el Service Worker (versionado en cada compilación). La navegación usa *Network-First* y los recursos con hash *Cache-First*.
- **Índice, manifiestos y minimapas**: se precargan y se mantienen en una caché permanente.
- **Modelos 3D GLB y texturas locales (`/modelos/`)**: estrategia *Cache-First*, evitando descargas repetidas de vehículos, personajes y fauna.
- **Celdas cartográficas (`/datos/`)**: estrategia *Network-First* con caché **acotada a 160 celdas**, permitiendo revisitas offline sin saturar el almacenamiento con todo el mapa 3D.

## Fuentes de datos y atribución

Casanare 3D utiliza únicamente datos geográficos abiertos y modelos 3D locales con licencias libres (sin APIs comerciales ni de pago):

### Cartografía y relieve
- **OpenStreetMap** — © colaboradores de OpenStreetMap, licencia [ODbL](https://www.openstreetmap.org/copyright): red vial, edificios, parques, plazas, agua y topónimos.
- **Microsoft Global ML Building Footprints** — huellas de edificios (quadkeys `032233000` y `032233001`), licencia ODbL.
- **Google Open Buildings v3** — tesela `8e7`, filtrada a confianza `≥ 0,70`, licencia CC BY 4.0 / ODbL.
- **Relieve Terrarium** — teselas de elevación zoom 14 derivadas de SRTM (NASA/USGS) y fuentes públicas abiertas.

### Texturas de superficie (`public/texturas/`)
- **Poly Haven**, licencia CC0: Asphalt 02, Concrete Pavement, Painted Plaster Wall y Red Brick 03. Detalle en `CREDITOS.md`.

### Modelos 3D locales (`public/modelos/`)
- **Personajes y fauna animada (13 modelos GLB)** — Quaternius (licencia CC0 1.0).
- **Flota de tráfico urbano instanciado (`flota_sedan.glb`, `flota_pickup.glb`, `flota_coupe.glb`, `flota_furgon.glb`, `flota_moto.glb` y sus LOD lejanos)** — modelos CC0 de tevy.dev, horneados a un material con clearcoat. La camioneta héroe no se instancia en la calle.
- **Vehículos héroe comprimidos con Meshopt (licencia CC-BY 4.0)**:
  - `auto_camioneta.glb` (Nissan Frontier Crew Cab) — autor `David_Holiday`, optimizado vía `pedrosoandre/carros` (CC Attribution).
  - `auto_deportivo.glb` (Honda Civic) — autor `rifdanzz`, optimizado vía `pedrosoandre/carros` (CC Attribution).
