# Pipeline cartográfico de Casanare 3D

Este directorio contiene el generador de cartografía 3D (`construir.py`), encargado de transformar datos geográficos abiertos en celdas ligeras listas para servir de forma estática desde `public/datos/`.

## Requisitos

- **Python 3.10 o superior**
- Paquetes Python (`source/requirements.txt`):
  ```bash
  pip install -r source/requirements.txt
  ```
  Dependencias: `pillow`, `numpy` y `shapely`.
- **`osmium-tool`** (recomendado para recortar rápidamente el PBF nacional de Colombia):
  ```bash
  sudo apt-get install osmium-tool
  ```
  Si `osmium` no está instalado en el sistema, el script consulta automáticamente los servidores públicos de Overpass en orden de respaldo, sin necesidad de claves.

## Ejecución

Desde la raíz del repositorio:

```bash
# Construir los tres municipios configurados en ciudades.json
python3 source/construir.py

# Construir únicamente un municipio (actualizando indice.json)
python3 source/construir.py --ciudad aguazul
```

También está disponible el atajo `npm run cartografia`.

## Fuentes abiertas consultadas

1. **OpenStreetMap (ODbL)**:
   - PBF de Colombia (Geofabrik): `https://download.geofabrik.de/south-america/colombia/colombia-latest.osm.pbf`
   - Respaldo Overpass (en orden):
     1. `https://overpass.kumi.systems/api/interpreter`
     2. `https://overpass.private.coffee/api/interpreter`
     3. `https://maps.mail.ru/osm/tools/overpass/api/interpreter`
     4. `https://overpass-api.de/api/interpreter`
2. **Microsoft Global ML Building Footprints**:
   - Índice `dataset-links.csv`, quadkeys `032233000` y `032233001`.
3. **Google Open Buildings v3**:
   - Índice `tiles.geojson` y tesela `8e7` (`8e7_buildings.csv.gz`), conservando únicamente huellas con `confidence >= 0.70`.
4. **Relieve Terrarium (zoom 14)**:
   - `https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png` (derivado de SRTM NASA/USGS y fuentes abiertas).

## Etapas del procesamiento

1. **Extracción OSM** y saneamiento de cadenas con mojibake.
2. **Clasificación** de vías, edificios (uso y altura medida o estimada), áreas verdes, plazas, agua y topónimos.
3. **Proyección local** en metros desde el origen de cada municipio (`X` este, `Z` sur, `Y` arriba, norte en `-Z`).
4. **Depuración vial y de paramento**:
   - Recorte de áreas verdes y plazas contra las calzadas vehiculares.
   - Ajuste a paramento y recorte de edificaciones OSM que invadían calzadas o aceras (protegido con `make_valid` y manejo seguro de excepciones).
   - Integración de huellas externas (Microsoft y Google Open Buildings) filtrando invasiones sobre vías, agua, parques o edificios existentes.
5. **Poligonización vial, manzanas y andenes continuos**:
   - Poligonización de la red vial nodada con Shapely y recorte exacto al borde de calzada.
   - Generación de andenes perimetrales continuos alrededor de las manzanas urbanas (divididos en polígonos simples sin huecos para triangulación limpia) más franjas viales complementarias.
6. **Completado urbano** en núcleos de manzanas urbanas de hasta `28 000 m²` con baja cobertura, alineado detrás del andén y respetando parques, plazas, agua y paramentos (máximo `28` viviendas de relleno por manzana, etiquetadas como `Completado urbano` y fuente `relleno`).
7. **Detección de intersecciones y pasos cebra**: identificación de nodos urbanos con `≥ 3` brazos en la red nodada para generar coordenadas y orientación de pasos peatonales (`x` en cada celda).
8. **Muestreo de relieve Terrarium** (`17 × 17` muestras por celda de `256 m`), relativo a la altura real del origen.
9. **Empaquetado** en `public/datos/`:
   - `indice.json`
   - `<ciudad>/manifest.json`
   - `<ciudad>/minimapa.json.gz`
   - `<ciudad>/celdas/<cx>_<cz>.json.gz`

10. **Ajuste final** (`source/ajustar_celdas.py`): retira de la calzada y del andén los restos de zonas verdes y alinea cada edificación desviada con la calle de su propia manzana. Se ejecuta al terminar `construir.py`.
11. **Riberas** (`source/naturaleza.py`): abre las zonas verdes sobre el agua y guarda en `rb` de cada celda los puntos de orilla, su tipo de agua y las palmas de moriche de los ríos.

## Caché local

Todas las descargas intermedias (PBF, GeoJSON, teselas Terrarium y huellas filtradas) se guardan en `source/cache/`. Esta carpeta está excluida en `.gitignore` y **no debe publicarse**.
