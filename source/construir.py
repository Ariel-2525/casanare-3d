#!/usr/bin/env python3
"""
Pipeline cartográfico de Casanare 3D.

Descarga, recorta, integra y empaqueta datos abiertos para los municipios
parametrizados en ciudades.json:
  - OpenStreetMap (PBF vía osmium-tool o respaldo Overpass)
  - Microsoft Global ML Building Footprints
  - Google Open Buildings v3 (confianza >= 0.70)
  - Relieve Terrarium (zoom 14, derivado de SRTM NASA/USGS)

Uso:
  python3 source/construir.py
  python3 source/construir.py --ciudad yopal
"""

from __future__ import annotations

import argparse
import concurrent.futures
import csv
import gzip
import hashlib
import json
import math
import os
import re
import shutil
import subprocess
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image
from shapely import make_valid
from shapely.geometry import (
    GeometryCollection,
    LineString,
    MultiLineString,
    MultiPolygon,
    Point,
    Polygon,
    box,
    shape,
)
from shapely.ops import polygonize, unary_union
from shapely.strtree import STRtree
from shapely import wkt as shapely_wkt

RAIZ = Path(__file__).resolve().parent.parent
RUTA_CIUDADES = RAIZ / "ciudades.json"
DIR_CACHE = RAIZ / "source" / "cache"
DIR_DATOS = RAIZ / "public" / "datos"

METROS_LAT = 111320.0
USER_AGENT = "Casanare3D-Cartografia/1.0 (+https://www.openstreetmap.org/copyright)"

ANCHO_VIA = {
    "primaria": 10.6,
    "secundaria": 8.8,
    "terciaria": 7.4,
    "residencial": 6.2,
    "servicio": 4.4,
    "peatonal": 2.6,
}

VIAS_VEHICULARES = {"primaria", "secundaria", "terciaria", "residencial", "servicio"}
VIAS_CON_ACERA = {"primaria", "secundaria", "terciaria", "residencial"}

USO_COMERCIO = {
    "commercial",
    "retail",
    "supermarket",
    "kiosk",
    "office",
    "mall",
    "shop",
    "store",
    "hotel",
    "bank",
}
USO_EQUIPAMIENTO = {
    "school",
    "hospital",
    "church",
    "chapel",
    "cathedral",
    "civic",
    "government",
    "public",
    "university",
    "college",
    "kindergarten",
    "fire_station",
    "stadium",
    "sports_hall",
    "grandstand",
    "clinic",
    "mosque",
    "temple",
    "library",
    "museum",
    "courthouse",
    "police",
    "townhall",
    "transportation",
    "train_station",
    "terminal",
}
AMENITY_EQUIPAMIENTO = {
    "school",
    "hospital",
    "clinic",
    "doctors",
    "pharmacy",
    "place_of_worship",
    "townhall",
    "police",
    "fire_station",
    "courthouse",
    "library",
    "community_centre",
    "university",
    "college",
    "kindergarten",
    "social_facility",
    "public_building",
    "bus_station",
    "theatre",
    "cinema",
    "arts_centre",
    "post_office",
}
AMENITY_COMERCIO = {
    "bank",
    "restaurant",
    "cafe",
    "fast_food",
    "bar",
    "pub",
    "marketplace",
    "fuel",
    "pharmacy",
    "veterinary",
    "car_wash",
}
USO_INDUSTRIAL = {
    "industrial",
    "warehouse",
    "hangar",
    "factory",
    "manufacture",
    "storage_tank",
    "silo",
    "barn",
}
USO_VIVIENDA = {
    "house",
    "residential",
    "apartments",
    "detached",
    "semidetached_house",
    "terrace",
    "dormitory",
    "bungalow",
    "cabin",
    "farm",
    "static_caravan",
    "stilt_house",
    "hut",
}


# ---------------------------------------------------------------------------
# Utilidades generales, texto y proyección
# ---------------------------------------------------------------------------

def log(msg: str) -> None:
    print(f"[cartografía] {msg}", flush=True)


def corregir_mojibake(texto: Any) -> str:
    """Corrige cadenas OSM con doble codificación UTF-8/Latin-1."""
    if not texto or not isinstance(texto, str):
        return ""
    s = texto.strip()
    if not s:
        return ""
    marcadores = ("Ã", "Â", "â€", "â€™", "â€œ", "â€", "ï»¿")
    for _ in range(2):
        if not any(m in s for m in marcadores):
            break
        try:
            candidato = s.encode("latin1").decode("utf-8")
        except (UnicodeEncodeError, UnicodeDecodeError):
            break
        antes = sum(s.count(m) for m in marcadores)
        despues = sum(candidato.count(m) for m in marcadores)
        if despues < antes:
            s = candidato
        else:
            break
    s = re.sub(r"\s+", " ", s).strip()
    return s


def normalizar_busqueda(texto: str) -> str:
    s = unicodedata.normalize("NFKD", texto.lower())
    return "".join(c for c in s if not unicodedata.combining(c))


def ruido_determinista(x: float, z: float, sal: str = "") -> float:
    """Devuelve un flotante determinista en [0, 1) a partir de coordenadas."""
    clave = f"{x:.2f},{z:.2f},{sal}".encode("utf-8")
    h = hashlib.blake2b(clave, digest_size=8).digest()
    return int.from_bytes(h, "big") / float(1 << 64)


class ProyeccionLocal:
    """Proyección métrica plana centrada en el origen de cada municipio."""

    def __init__(self, lat_origen: float, lon_origen: float):
        self.lat_origen = float(lat_origen)
        self.lon_origen = float(lon_origen)
        self.metros_lat = METROS_LAT
        self.metros_lon = METROS_LAT * math.cos(math.radians(self.lat_origen))

    def geo_a_local(self, lat: float, lon: float) -> tuple[float, float]:
        x = (lon - self.lon_origen) * self.metros_lon
        z = (self.lat_origen - lat) * self.metros_lat
        return x, z

    def local_a_geo(self, x: float, z: float) -> tuple[float, float]:
        lat = self.lat_origen - z / self.metros_lat
        lon = self.lon_origen + x / self.metros_lon
        return lat, lon

    def proyectar_anillo_lonlat(self, coords: list[list[float]]) -> list[tuple[float, float]]:
        return [
            (
                (lon - self.lon_origen) * self.metros_lon,
                (self.lat_origen - lat) * self.metros_lat,
            )
            for lon, lat in coords
        ]

    def proyectar_geometria_lonlat(self, geom: Any) -> Any:
        if geom is None or geom.is_empty:
            return None
        gtype = geom.geom_type
        try:
            if gtype == "Point":
                x, z = self.geo_a_local(geom.y, geom.x)
                return Point(x, z)
            if gtype == "LineString":
                pts = [self.geo_a_local(lat, lon) for lon, lat in geom.coords]
                return LineString(pts) if len(pts) >= 2 else None
            if gtype == "MultiLineString":
                lines = [self.proyectar_geometria_lonlat(g) for g in geom.geoms]
                lines = [g for g in lines if g is not None and not g.is_empty]
                return MultiLineString(lines) if lines else None
            if gtype == "Polygon":
                ext = [self.geo_a_local(lat, lon) for lon, lat in geom.exterior.coords]
                if len(ext) < 4:
                    return None
                ints = []
                for ring in geom.interiors:
                    r = [self.geo_a_local(lat, lon) for lon, lat in ring.coords]
                    if len(r) >= 4:
                        ints.append(r)
                return segura(Polygon(ext, ints))
            if gtype == "MultiPolygon":
                polys = []
                for p in geom.geoms:
                    pp = self.proyectar_geometria_lonlat(p)
                    polys.extend(extraer_poligonos(pp))
                return segura(MultiPolygon(polys)) if polys else None
            if gtype == "GeometryCollection":
                parts = [self.proyectar_geometria_lonlat(g) for g in geom.geoms]
                parts = [g for g in parts if g is not None and not g.is_empty]
                return GeometryCollection(parts) if parts else None
        except Exception:
            return None
        return None


def segura(geom: Any) -> Any:
    """Repara geometrías inválidas protegiendo contra TopologyException."""
    if geom is None or geom.is_empty:
        return None
    try:
        if not geom.is_valid:
            geom = make_valid(geom)
        if geom is None or geom.is_empty:
            return None
        return geom
    except Exception:
        try:
            g = geom.buffer(0)
            return None if (g is None or g.is_empty) else g
        except Exception:
            return None


def extraer_poligonos(geom: Any, area_min: float = 1.0) -> list[Polygon]:
    g = segura(geom)
    if g is None:
        return []
    out: list[Polygon] = []
    if isinstance(g, Polygon):
        if g.area >= area_min:
            out.append(g)
    elif isinstance(g, (MultiPolygon, GeometryCollection)):
        for sub in g.geoms:
            out.extend(extraer_poligonos(sub, area_min=area_min))
    return out


def extraer_lineas(geom: Any, largo_min: float = 0.5) -> list[LineString]:
    g = segura(geom)
    if g is None:
        return []
    out: list[LineString] = []
    if isinstance(g, LineString):
        if g.length >= largo_min:
            out.append(g)
    elif isinstance(g, (MultiLineString, GeometryCollection)):
        for sub in g.geoms:
            out.extend(extraer_lineas(sub, largo_min=largo_min))
    return out


def partir_sin_huecos(
    geom: Any,
    area_min: float = 10.0,
    span_max: float = 58.0,
    _nivel: int = 0,
) -> list[Polygon]:
    """Divide anillos con huecos interiores o tramos muy extensos en polígonos simples sin huecos."""
    out: list[Polygon] = []
    for poly in extraer_poligonos(geom, area_min=area_min):
        x0, z0, x1, z1 = poly.bounds
        ancho = x1 - x0
        alto = z1 - z0
        tiene_huecos = len(poly.interiors) > 0
        excede_span = max(ancho, alto) > span_max

        if (not tiene_huecos and not excede_span) or _nivel >= 6:
            if tiene_huecos:
                # Último recurso: corte por el centroide del primer hueco
                hc = poly.interiors[0].centroid
                cajas = [
                    box(x0 - 1.0, z0 - 1.0, hc.x, z1 + 1.0),
                    box(hc.x, z0 - 1.0, x1 + 1.0, z1 + 1.0),
                ]
                for cj in cajas:
                     sub = segura(poly.intersection(cj))
                     for sp in extraer_poligonos(sub, area_min=area_min):
                         if len(sp.interiors) == 0:
                             out.append(sp)
            else:
                out.append(poly)
            continue

        if tiene_huecos:
            hc = poly.interiors[0].centroid
            cx_corte, cz_corte = float(hc.x), float(hc.y)
            # Asegurar que la línea de corte quede dentro de la caja
            if not (x0 + 0.2 < cx_corte < x1 - 0.2):
                cx_corte = (x0 + x1) * 0.5
            if not (z0 + 0.2 < cz_corte < z1 - 0.2):
                cz_corte = (z0 + z1) * 0.5
        else:
            cx_corte = (x0 + x1) * 0.5
            cz_corte = (z0 + z1) * 0.5

        if ancho >= alto:
            mitades = [
                box(x0 - 1.0, z0 - 1.0, cx_corte, z1 + 1.0),
                box(cx_corte, z0 - 1.0, x1 + 1.0, z1 + 1.0),
            ]
        else:
            mitades = [
                box(x0 - 1.0, z0 - 1.0, x1 + 1.0, cz_corte),
                box(x0 - 1.0, cz_corte, x1 + 1.0, z1 + 1.0),
            ]

        for mitad in mitades:
            try:
                rec = segura(poly.intersection(mitad))
                if rec is not None:
                    out.extend(
                        partir_sin_huecos(
                            rec,
                            area_min=area_min,
                            span_max=span_max,
                            _nivel=_nivel + 1,
                        )
                    )
            except Exception:
                pass
    return out


def anillo_redondeado(poly: Polygon, decimales: int = 1, simplificar: float = 0.25) -> list[list[float]] | None:
    try:
        p = poly.simplify(simplificar, preserve_topology=True) if simplificar > 0 else poly
        if p.is_empty or not isinstance(p, Polygon):
            p = poly
        coords = list(p.exterior.coords)
        if len(coords) < 4:
            return None
        # Quitar el punto de cierre repetido para compactar JSON
        if coords[0] == coords[-1]:
            coords = coords[:-1]
        if len(coords) < 3:
            return None
        pts = [[round(float(x), decimales), round(float(z), decimales)] for x, z in coords]
        # Eliminar consecutivos duplicados tras redondear
        limpio = [pts[0]]
        for pt in pts[1:]:
            if pt != limpio[-1]:
                limpio.append(pt)
        if len(limpio) > 1 and limpio[-1] == limpio[0]:
            limpio.pop()
        return limpio if len(limpio) >= 3 else None
    except Exception:
        return None


def linea_redondeada(line: LineString, decimales: int = 1, simplificar: float = 0.35) -> list[list[float]] | None:
    try:
        l = line.simplify(simplificar, preserve_topology=False) if simplificar > 0 else line
        if l.is_empty or not isinstance(l, LineString):
            l = line
        pts = [[round(float(x), decimales), round(float(z), decimales)] for x, z in l.coords]
        limpio = [pts[0]]
        for pt in pts[1:]:
            if pt != limpio[-1]:
                limpio.append(pt)
        return limpio if len(limpio) >= 2 else None
    except Exception:
        return None


# ---------------------------------------------------------------------------
# Descargas y caché local
# ---------------------------------------------------------------------------

def descargar_archivo(url: str, destino: Path, descripcion: str = "", timeout: int = 120) -> Path:
    destino.parent.mkdir(parents=True, exist_ok=True)
    if destino.exists() and destino.stat().st_size > 0:
        return destino

    temporal = destino.with_suffix(destino.suffix + ".part")
    etiqueta = descripcion or destino.name
    for intento in range(1, 4):
        try:
            log(f"Descargando {etiqueta} (intento {intento})...")
            req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                total = int(resp.headers.get("Content-Length") or 0)
                descargado = 0
                ultimo_reporte = time.monotonic()
                with open(temporal, "wb") as f:
                    while True:
                        bloque = resp.read(1024 * 256)
                        if not bloque:
                            break
                        f.write(bloque)
                        descargado += len(bloque)
                        ahora = time.monotonic()
                        if total > 5_000_000 and ahora - ultimo_reporte > 4.0:
                            pct = descargado * 100.0 / total
                            log(f"  {etiqueta}: {descargado / 1e6:.1f} / {total / 1e6:.1f} MB ({pct:.0f}%)")
                            ultimo_reporte = ahora
            os.replace(temporal, destino)
            log(f"Descargado {etiqueta}: {destino.stat().st_size / 1e6:.1f} MB")
            return destino
        except Exception as err:
            log(f"Error descargando {etiqueta}: {err}")
            if temporal.exists():
                try:
                    temporal.unlink()
                except OSError:
                    pass
            if intento == 3:
                raise
            time.sleep(2 * intento)
    return destino


# ---------------------------------------------------------------------------
# Paso 1: OpenStreetMap (osmium-tool o Overpass)
# ---------------------------------------------------------------------------

def extraer_osm_ciudad(ciudad: dict[str, Any], fuentes: dict[str, Any]) -> list[dict[str, Any]]:
    cid = ciudad["id"]
    r = ciudad["recorte"]
    huella = hashlib.sha1(json.dumps(r, sort_keys=True).encode()).hexdigest()[:8]
    geojson_cache = DIR_CACHE / f"osm_{cid}_{huella}.geojson"

    if geojson_cache.exists() and geojson_cache.stat().st_size > 100:
        log(f"[{cid}] Usando OSM en caché: {geojson_cache.name}")
        with open(geojson_cache, "r", encoding="utf-8") as f:
            data = json.load(f)
        return data.get("features", [])

    osmium_bin = shutil.which("osmium")
    if osmium_bin:
        pbf_col = DIR_CACHE / "colombia-latest.osm.pbf"
        descargar_archivo(fuentes["pbfColombia"], pbf_col, "Colombia OSM PBF", timeout=300)

        pbf_ciudad = DIR_CACHE / f"osm_{cid}.osm.pbf"
        bbox_str = f"{r['oeste']},{r['sur']},{r['este']},{r['norte']}"
        log(f"[{cid}] Recortando PBF con osmium ({bbox_str})...")
        subprocess.run(
            [
                osmium_bin,
                "extract",
                "-b",
                bbox_str,
                "--strategy=complete_ways",
                "--overwrite",
                "-o",
                str(pbf_ciudad),
                str(pbf_col),
            ],
            check=True,
        )

        log(f"[{cid}] Exportando recorte OSM a GeoJSON...")
        subprocess.run(
            [
                osmium_bin,
                "export",
                "--attributes",
                "type,id",
                "--overwrite",
                "-o",
                str(geojson_cache),
                str(pbf_ciudad),
            ],
            check=True,
        )
        with open(geojson_cache, "r", encoding="utf-8") as f:
            data = json.load(f)
        return data.get("features", [])

    # Respaldo Overpass cuando no hay osmium-tool
    log(f"[{cid}] osmium-tool no disponible; consultando Overpass público...")
    return descargar_overpass_ciudad(ciudad, fuentes["overpass"], geojson_cache)


def descargar_overpass_ciudad(
    ciudad: dict[str, Any], endpoints: list[str], geojson_cache: Path
) -> list[dict[str, Any]]:
    cid = ciudad["id"]
    r = ciudad["recorte"]
    bbox = f"{r['sur']},{r['oeste']},{r['norte']},{r['este']}"
    consulta = f"""[out:json][timeout:180];
(
  way["highway"]({bbox});
  way["building"]({bbox});
  relation["building"]({bbox});
  way["leisure"]({bbox});
  relation["leisure"]({bbox});
  way["landuse"]({bbox});
  relation["landuse"]({bbox});
  way["natural"]({bbox});
  relation["natural"]({bbox});
  way["waterway"]({bbox});
  relation["waterway"]({bbox});
  way["amenity"]({bbox});
  relation["amenity"]({bbox});
  node["name"]({bbox});
);
out body;
>;
out skel qt;
"""
    raw_json = None
    ultimo_error = None
    for endpoint in endpoints:
        try:
            log(f"[{cid}] Probando Overpass: {endpoint}")
            payload = urllib.parse.urlencode({"data": consulta}).encode("utf-8")
            req = urllib.request.Request(
                endpoint,
                data=payload,
                headers={
                    "User-Agent": USER_AGENT,
                    "Content-Type": "application/x-www-form-urlencoded; charset=utf-8",
                },
            )
            with urllib.request.urlopen(req, timeout=200) as resp:
                raw_json = json.loads(resp.read().decode("utf-8"))
            if raw_json and "elements" in raw_json:
                break
        except Exception as err:
            ultimo_error = err
            log(f"[{cid}] Overpass falló en {endpoint}: {err}")

    if not raw_json or "elements" not in raw_json:
        raise RuntimeError(f"No fue posible descargar OSM desde Overpass: {ultimo_error}")

    features = overpass_a_geojson(raw_json)
    geojson_cache.parent.mkdir(parents=True, exist_ok=True)
    with open(geojson_cache, "w", encoding="utf-8") as f:
        json.dump({"type": "FeatureCollection", "features": features}, f, ensure_ascii=False)
    return features


def overpass_a_geojson(data: dict[str, Any]) -> list[dict[str, Any]]:
    nodes: dict[int, tuple[float, float]] = {}
    ways: dict[int, list[tuple[float, float]]] = {}
    features: list[dict[str, Any]] = []

    for el in data.get("elements", []):
        if el.get("type") == "node":
            nodes[el["id"]] = (el["lon"], el["lat"])
            tags = el.get("tags")
            if tags:
                features.append(
                    {
                        "type": "Feature",
                        "geometry": {"type": "Point", "coordinates": [el["lon"], el["lat"]]},
                        "properties": tags,
                    }
                )

    for el in data.get("elements", []):
        if el.get("type") == "way":
            coords = [nodes[nid] for nid in el.get("nodes", []) if nid in nodes]
            if len(coords) >= 2:
                ways[el["id"]] = coords
                tags = el.get("tags") or {}
                if not tags:
                    continue
                cerrada = len(coords) >= 4 and coords[0] == coords[-1]
                es_area = cerrada and (
                    tags.get("area") == "yes"
                    or any(
                        k in tags
                        for k in ("building", "landuse", "leisure", "water", "natural", "amenity")
                    )
                )
                if "highway" in tags and tags.get("area") != "yes":
                    es_area = False
                if "waterway" in tags and tags.get("waterway") != "riverbank":
                    es_area = False
                if es_area:
                    geom = {"type": "Polygon", "coordinates": [[[x, y] for x, y in coords]]}
                else:
                    geom = {"type": "LineString", "coordinates": [[x, y] for x, y in coords]}
                features.append({"type": "Feature", "geometry": geom, "properties": tags})

    for el in data.get("elements", []):
        if el.get("type") == "relation":
            tags = el.get("tags") or {}
            if not tags or tags.get("type") != "multipolygon":
                continue
            outers = []
            for m in el.get("members", []):
                if m.get("type") == "way" and m.get("role") in ("outer", ""):
                    pts = ways.get(m["ref"])
                    if pts and len(pts) >= 4 and pts[0] == pts[-1]:
                        outers.append([[x, y] for x, y in pts])
            if outers:
                geom = (
                    {"type": "Polygon", "coordinates": [outers[0]]}
                    if len(outers) == 1
                    else {"type": "MultiPolygon", "coordinates": [[o] for o in outers]}
                )
                features.append({"type": "Feature", "geometry": geom, "properties": tags})
    return features


# ---------------------------------------------------------------------------
# Paso 2: Clasificación OSM
# ---------------------------------------------------------------------------

def clasificar_via(tags: dict[str, Any]) -> str | None:
    hw = str(tags.get("highway") or "").lower().strip()
    if not hw or hw in ("proposed", "construction", "abandoned", "razed", "bus_stop", "crossing", "street_lamp", "traffic_signals", "turning_circle", "milestone"):
        return None
    if hw in ("motorway", "trunk", "primary", "motorway_link", "trunk_link", "primary_link"):
        return "primaria"
    if hw in ("secondary", "secondary_link"):
        return "secundaria"
    if hw in ("tertiary", "tertiary_link"):
        return "terciaria"
    if hw in ("residential", "living_street", "unclassified", "road"):
        return "residencial"
    if hw in ("service", "track"):
        return "servicio"
    if hw in ("pedestrian", "footway", "path", "cycleway", "steps", "bridleway"):
        return "peatonal"
    return None


def clasificar_uso_edificio(tags: dict[str, Any]) -> str:
    b = str(tags.get("building") or "").lower().strip()
    amenity = str(tags.get("amenity") or "").lower().strip()
    shop = str(tags.get("shop") or "").lower().strip()
    office = str(tags.get("office") or "").lower().strip()

    if b in USO_COMERCIO or shop or office or amenity in AMENITY_COMERCIO:
        return "Comercio"
    if b in USO_EQUIPAMIENTO or amenity in AMENITY_EQUIPAMIENTO:
        return "Equipamiento"
    if b in USO_INDUSTRIAL:
        return "Industrial"
    if b in USO_VIVIENDA:
        return "Vivienda"
    if b == "yes" or not b:
        return "Edificación"
    return "Edificación"


def parsear_altura_osm(valor: Any) -> float | None:
    if valor is None:
        return None
    s = str(valor).strip().lower().replace(",", ".")
    if not s:
        return None
    m = re.match(r"^([0-9]+(?:\.[0-9]+)?)\s*(m|metros|ft|'|)?$", s)
    if not m:
        return None
    num = float(m.group(1))
    unidad = m.group(2)
    if unidad in ("ft", "'"):
        num *= 0.3048
    if 2.0 <= num <= 120.0:
        return round(num, 1)
    return None


def parsear_pisos_osm(valor: Any) -> float | None:
    if valor is None:
        return None
    s = str(valor).strip().replace(",", ".")
    m = re.match(r"^([0-9]+(?:\.[0-9]+)?)$", s)
    if not m:
        return None
    pisos = float(m.group(1))
    if 1.0 <= pisos <= 40.0:
        return pisos
    return None


def estimar_altura(uso: str, area: float, cx: float, cz: float, b_tag: str = "") -> float:
    r = ruido_determinista(cx, cz, f"alt-{uso}")
    if b_tag == "apartments":
        base = 9.5 + r * 6.5
    elif uso == "Comercio":
        if area > 450:
            base = 6.2 + r * 4.2
        elif area > 180:
            base = 4.8 + r * 3.0
        else:
            base = 3.8 + r * 2.2
    elif uso == "Equipamiento":
        if area > 500:
            base = 6.8 + r * 4.5
        else:
            base = 5.0 + r * 3.2
    elif uso == "Industrial":
        base = 5.6 + r * 3.6
    elif uso == "Vivienda":
        if area > 260:
            base = 5.4 + r * 2.8
        elif area > 120:
            base = 3.8 + r * 2.4
        else:
            base = 3.2 + r * 1.6
    elif uso == "Completado urbano":
        base = 3.3 + r * 2.6
    else:
        # Edificación genérica (OSM building=yes, Microsoft, Open Buildings)
        if area > 600:
            base = 6.8 + r * 4.8
        elif area > 240:
            base = 5.0 + r * 3.0
        elif area > 110:
            base = 3.8 + r * 2.4
        else:
            base = 3.1 + r * 1.7
    return round(max(2.8, min(120.0, base)), 1)


def clasificar_area_verde(tags: dict[str, Any]) -> str | None:
    leisure = str(tags.get("leisure") or "").lower().strip()
    landuse = str(tags.get("landuse") or "").lower().strip()
    natural = str(tags.get("natural") or "").lower().strip()
    place = str(tags.get("place") or "").lower().strip()
    hw = str(tags.get("highway") or "").lower().strip()
    amenity = str(tags.get("amenity") or "").lower().strip()

    if place == "square" or (hw == "pedestrian" and tags.get("area") == "yes") or amenity == "marketplace":
        return "plaza"
    if amenity == "parking" and str(tags.get("parking") or "surface").lower() in ("surface", "street_side"):
        return "parqueadero"
    if amenity in ("bicycle_parking", "bicycle_rental", "motorcycle_parking"):
        return "estacion"
    if leisure in ("pitch", "stadium", "sports_centre", "track"):
        return "cancha"
    if leisure in ("park", "garden", "playground", "common", "recreation_ground"):
        nombre_norm = normalizar_busqueda(corregir_mojibake(tags.get("name", "")))
        if nombre_norm.startswith("plaza") or nombre_norm.startswith("plazoleta"):
            return "plaza"
        return "parque"
    if landuse in ("recreation_ground", "village_green", "grass", "meadow", "forest", "orchard", "cemetery") or natural in ("wood", "scrub", "grassland", "heath", "wetland"):
        return "verde"
    return None


def clasificar_agua(tags: dict[str, Any]) -> str | None:
    natural = str(tags.get("natural") or "").lower().strip()
    water = str(tags.get("water") or "").lower().strip()
    waterway = str(tags.get("waterway") or "").lower().strip()
    landuse = str(tags.get("landuse") or "").lower().strip()

    if natural == "water" or water or landuse in ("reservoir", "basin") or waterway == "riverbank":
        return "agua"
    if waterway in ("river", "stream", "canal", "drain", "ditch"):
        return waterway
    return None


# ---------------------------------------------------------------------------
# Paso 4: Microsoft Building Footprints y Google Open Buildings v3
# ---------------------------------------------------------------------------

def preparar_cache_microsoft(fuentes: dict[str, Any], bbox_global: tuple[float, float, float, float]) -> Path:
    huella = hashlib.sha1(json.dumps([bbox_global, fuentes["microsoftQuadkeys"]]).encode()).hexdigest()[:8]
    cache_casanare = DIR_CACHE / f"ms_casanare_{huella}.jsonl"
    if cache_casanare.exists() and cache_casanare.stat().st_size > 10:
        return cache_casanare

    indice_csv = DIR_CACHE / "ms_dataset-links.csv"
    descargar_archivo(fuentes["microsoftIndice"], indice_csv, "Índice Microsoft Buildings")

    quadkeys = set(fuentes["microsoftQuadkeys"])
    urls_qk: list[tuple[str, str]] = []
    with open(indice_csv, "r", encoding="utf-8", errors="replace") as f:
        reader = csv.DictReader(f)
        for row in reader:
            qk = (row.get("QuadKey") or row.get("quadkey") or "").strip().strip('"')
            url = (row.get("Url") or row.get("url") or "").strip().strip('"')
            if qk in quadkeys and url.startswith("https://"):
                urls_qk.append((qk, url))

    # Quitar duplicados manteniendo orden
    vistos = set()
    urls_unicas = []
    for qk, url in urls_qk:
        if (qk, url) not in vistos:
            vistos.add((qk, url))
            urls_unicas.append((qk, url))

    log(f"Microsoft: {len(urls_unicas)} archivo(s) para quadkeys {sorted(quadkeys)}")

    oeste_g, sur_g, este_g, norte_g = bbox_global
    temp = cache_casanare.with_suffix(".jsonl.part")
    total_extraidos = 0
    with open(temp, "w", encoding="utf-8") as fout:
        for idx, (qk, url) in enumerate(urls_unicas):
            gz_path = DIR_CACHE / f"ms_{qk}_{idx}.geojsonl.gz"
            descargar_archivo(url, gz_path, f"Microsoft quadkey {qk}", timeout=180)
            with gzip.open(gz_path, "rt", encoding="utf-8", errors="replace") as fin:
                for linea in fin:
                    linea = linea.strip()
                    if not linea:
                        continue
                    try:
                        feat = json.loads(linea)
                    except json.JSONDecodeError:
                        continue
                    geom = feat.get("geometry")
                    if not geom or geom.get("type") != "Polygon":
                        continue
                    anillos = geom.get("coordinates")
                    if not anillos or not anillos[0]:
                        continue
                    lon0, lat0 = anillos[0][0][0], anillos[0][0][1]
                    if not (oeste_g <= lon0 <= este_g and sur_g <= lat0 <= norte_g):
                        continue
                    props = feat.get("properties") or {}
                    h_val = props.get("height", -1)
                    try:
                        h_num = float(h_val)
                    except (TypeError, ValueError):
                        h_num = -1.0
                    fout.write(json.dumps({"c": anillos[0], "h": h_num}, separators=(",", ":")) + "\n")
                    total_extraidos += 1

    os.replace(temp, cache_casanare)
    log(f"Microsoft: {total_extraidos} huellas en la zona de Casanare cacheadas en {cache_casanare.name}")
    return cache_casanare


def preparar_cache_open_buildings(fuentes: dict[str, Any], bbox_global: tuple[float, float, float, float]) -> Path:
    huella = hashlib.sha1(
        json.dumps([bbox_global, fuentes["openBuildingsTesela"], fuentes.get("openBuildingsConfianzaMin", 0.70)]).encode()
    ).hexdigest()[:8]
    cache_casanare = DIR_CACHE / f"ob_casanare_{huella}.jsonl"
    if cache_casanare.exists() and cache_casanare.stat().st_size > 10:
        return cache_casanare

    # Cachear el índice de teselas como referencia verificable
    indice_ob = DIR_CACHE / "ob_tiles.geojson"
    try:
        descargar_archivo(fuentes["openBuildingsIndice"], indice_ob, "Índice Google Open Buildings", timeout=60)
    except Exception as err:
        log(f"Aviso: no se pudo descargar el índice tiles.geojson ({err}); se continúa con la tesela {fuentes['openBuildingsTesela']}.")

    tesela = fuentes["openBuildingsTesela"]
    url = fuentes["openBuildingsUrl"].format(tile=tesela)
    gz_path = DIR_CACHE / f"ob_{tesela}_buildings.csv.gz"
    descargar_archivo(url, gz_path, f"Google Open Buildings tesela {tesela}", timeout=300)

    conf_min = float(fuentes.get("openBuildingsConfianzaMin", 0.70))
    oeste_g, sur_g, este_g, norte_g = bbox_global

    log(f"Filtrando Google Open Buildings ({tesela}, confianza >= {conf_min:.2f}) para Casanare...")
    temp = cache_casanare.with_suffix(".jsonl.part")
    total_extraidos = 0
    filas = 0
    with gzip.open(gz_path, "rt", encoding="utf-8", errors="replace", newline="") as fin, open(
        temp, "w", encoding="utf-8"
    ) as fout:
        reader = csv.reader(fin)
        encabezado = next(reader, None)
        if not encabezado:
            raise RuntimeError("Archivo CSV de Open Buildings vacío.")
        idx_lat = encabezado.index("latitude")
        idx_lon = encabezado.index("longitude")
        idx_conf = encabezado.index("confidence")
        idx_geom = encabezado.index("geometry")
        for row in reader:
            filas += 1
            if len(row) <= idx_geom:
                continue
            try:
                lat = float(row[idx_lat])
                if lat < sur_g or lat > norte_g:
                    continue
                lon = float(row[idx_lon])
                if lon < oeste_g or lon > este_g:
                    continue
                conf = float(row[idx_conf])
                if conf < conf_min:
                    continue
            except ValueError:
                continue
            fout.write(
                json.dumps(
                    {"lat": lat, "lon": lon, "conf": round(conf, 3), "wkt": row[idx_geom]},
                    separators=(",", ":"),
                )
                + "\n"
            )
            total_extraidos += 1
            if filas % 2_000_000 == 0:
                log(f"  Open Buildings escaneadas: {filas / 1e6:.1f} M filas, {total_extraidos} en Casanare...")

    os.replace(temp, cache_casanare)
    log(f"Google Open Buildings: {total_extraidos} huellas en Casanare cacheadas en {cache_casanare.name}")
    return cache_casanare


# ---------------------------------------------------------------------------
# Paso 7: Relieve Terrarium
# ---------------------------------------------------------------------------

class MuestreadorTerrarium:
    def __init__(self, url_tpl: str, zoom: int = 14):
        self.url_tpl = url_tpl
        self.zoom = zoom
        self.n = 1 << zoom
        self.dir_tiles = DIR_CACHE / "terrarium"
        self.dir_tiles.mkdir(parents=True, exist_ok=True)
        self._cache_arr: dict[tuple[int, int], np.ndarray] = {}

    def latlon_a_tesela_f(self, lat: float, lon: float) -> tuple[float, float]:
        lat_rad = math.radians(max(-85.0511, min(85.0511, lat)))
        tx = (lon + 180.0) / 360.0 * self.n
        ty = (1.0 - math.asinh(math.tan(lat_rad)) / math.pi) / 2.0 * self.n
        return tx, ty

    def precargar_recorte(self, sur: float, oeste: float, norte: float, este: float) -> None:
        tx0, ty0 = self.latlon_a_tesela_f(norte, oeste)
        tx1, ty1 = self.latlon_a_tesela_f(sur, este)
        x_min, x_max = int(math.floor(tx0)) - 1, int(math.floor(tx1)) + 1
        y_min, y_max = int(math.floor(ty0)) - 1, int(math.floor(ty1)) + 1
        pendientes = []
        for tx in range(x_min, x_max + 1):
            for ty in range(y_min, y_max + 1):
                ruta = self.dir_tiles / f"{self.zoom}_{tx}_{ty}.png"
                if not ruta.exists() or ruta.stat().st_size == 0:
                    pendientes.append((tx, ty, ruta))

        if pendientes:
            log(f"Descargando {len(pendientes)} teselas Terrarium z{self.zoom}...")

            def bajar(item: tuple[int, int, Path]) -> None:
                tx, ty, ruta = item
                url = self.url_tpl.format(z=self.zoom, x=tx, y=ty)
                descargar_archivo(url, ruta, f"Terrarium {self.zoom}/{tx}/{ty}", timeout=60)

            with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
                list(pool.map(bajar, pendientes))

    def _cargar_tesela(self, tx: int, ty: int) -> np.ndarray:
        clave = (tx, ty)
        arr = self._cache_arr.get(clave)
        if arr is not None:
            return arr
        ruta = self.dir_tiles / f"{self.zoom}_{tx}_{ty}.png"
        if not ruta.exists():
            url = self.url_tpl.format(z=self.zoom, x=tx, y=ty)
            descargar_archivo(url, ruta, f"Terrarium {self.zoom}/{tx}/{ty}", timeout=60)
        with Image.open(ruta) as img:
            rgb = np.asarray(img.convert("RGB"), dtype=np.float32)
        elev = (rgb[:, :, 0] * 256.0 + rgb[:, :, 1] + rgb[:, :, 2] / 256.0) - 32768.0
        self._cache_arr[clave] = elev
        return elev

    def _pixel(self, gx: int, gy: int) -> float:
        tx = gx // 256
        ty = gy // 256
        px = gx % 256
        py = gy % 256
        arr = self._cargar_tesela(tx, ty)
        return float(arr[py, px])

    def elevacion(self, lat: float, lon: float) -> float:
        tx_f, ty_f = self.latlon_a_tesela_f(lat, lon)
        gx_f = tx_f * 256.0 - 0.5
        gy_f = ty_f * 256.0 - 0.5
        gx0 = int(math.floor(gx_f))
        gy0 = int(math.floor(gy_f))
        fx = gx_f - gx0
        fy = gy_f - gy0
        v00 = self._pixel(gx0, gy0)
        v10 = self._pixel(gx0 + 1, gy0)
        v01 = self._pixel(gx0, gy0 + 1)
        v11 = self._pixel(gx0 + 1, gy0 + 1)
        return (
            v00 * (1.0 - fx) * (1.0 - fy)
            + v10 * fx * (1.0 - fy)
            + v01 * (1.0 - fx) * fy
            + v11 * fx * fy
        )


# ---------------------------------------------------------------------------
# Construcción por municipio
# ---------------------------------------------------------------------------

def construir_municipio(
    ciudad: dict[str, Any],
    cfg: dict[str, Any],
    cache_ms: Path,
    cache_ob: Path,
    terrarium: MuestreadorTerrarium,
) -> dict[str, Any]:
    t0 = time.monotonic()
    cid = ciudad["id"]
    nombre_ciudad = ciudad["nombre"]
    celda_m = int(cfg["celda"])
    muestras = int(cfg["muestrasTerreno"])
    fuentes = cfg["fuentes"]
    rec = ciudad["recorte"]
    origen = ciudad["origen"]

    log(f"=== Construyendo municipio: {nombre_ciudad} ({cid}) ===")
    proy = ProyeccionLocal(origen["lat"], origen["lon"])

    # Límites locales exactos del recorte
    x_oeste, z_norte = proy.geo_a_local(rec["norte"], rec["oeste"])
    x_este, z_sur = proy.geo_a_local(rec["sur"], rec["este"])
    min_x, max_x = min(x_oeste, x_este), max(x_oeste, x_este)
    min_z, max_z = min(z_norte, z_sur), max(z_norte, z_sur)
    min_cx = int(math.floor(min_x / celda_m))
    max_cx = int(math.floor(max_x / celda_m))
    min_cz = int(math.floor(min_z / celda_m))
    max_cz = int(math.floor(max_z / celda_m))
    bbox_local = box(min_x, min_z, max_x, max_z)

    log(
        f"[{cid}] Grilla: cx [{min_cx}..{max_cx}] ({max_cx - min_cx + 1}), "
        f"cz [{min_cz}..{max_cz}] ({max_cz - min_cz + 1}) => "
        f"{(max_cx - min_cx + 1) * (max_cz - min_cz + 1)} celdas"
    )

    # 1. Extraer OSM
    osm_features = extraer_osm_ciudad(ciudad, fuentes)
    log(f"[{cid}] OSM: {len(osm_features)} entidades cargadas")

    # 2. Clasificar OSM y proyectar a coordenadas locales
    vias: list[tuple[str, str, LineString]] = []
    edificios: list[dict[str, Any]] = []
    areas_verdes: list[tuple[str, str, Polygon]] = []
    aguas: list[Polygon] = []
    etiquetas_lugares: list[tuple[str, float, float, int]] = []  # nombre, x, z, prioridad
    candidatos_puntos: list[dict[str, Any]] = []

    for feat in osm_features:
        props = feat.get("properties") or {}
        geom_raw = feat.get("geometry")
        if not geom_raw or not props:
            continue
        try:
            g_geo = shape(geom_raw)
        except Exception:
            continue
        if g_geo.is_empty:
            continue

        nombre = corregir_mojibake(props.get("name", ""))
        g_loc = proy.proyectar_geometria_lonlat(g_geo)
        if g_loc is None or g_loc.is_empty:
            continue
        if not g_loc.intersects(bbox_local):
            continue

        # Guardar candidatos para resolver puntos clave del municipio
        if nombre:
            try:
                c = g_loc.centroid
                candidatos_puntos.append(
                    {
                        "nombre": nombre,
                        "norm": normalizar_busqueda(nombre),
                        "x": float(c.x),
                        "z": float(c.y),
                        "amenity": str(props.get("amenity") or "").lower(),
                        "leisure": str(props.get("leisure") or "").lower(),
                        "building": str(props.get("building") or "").lower(),
                        "place": str(props.get("place") or "").lower(),
                    }
                )
            except Exception:
                pass

        # Vías
        tipo_via = clasificar_via(props)
        if tipo_via and not (props.get("area") == "yes" and tipo_via == "peatonal"):
            for linea in extraer_lineas(g_loc, largo_min=1.5):
                try:
                    recortada = linea.intersection(bbox_local.buffer(12.0))
                    for seg in extraer_lineas(recortada, largo_min=1.5):
                        vias.append((tipo_via, nombre, seg))
                except Exception:
                    vias.append((tipo_via, nombre, linea))

        # Edificios OSM (reclasificando conchas acústicas / canchas deportivas abiertas a áreas deportivas)
        b_tag = str(props.get("building") or "").lower().strip()
        if b_tag and b_tag != "no":
            nom_norm = normalizar_busqueda(nombre) if nombre else ""
            leisure_b = str(props.get("leisure") or "").lower().strip()
            es_concha = "concha" in nom_norm and ("acust" in nom_norm or "custic" in nom_norm)
            es_cancha_abierta = (
                leisure_b == "pitch"
                or ("cancha" in nom_norm and "cubierta" not in nom_norm and "techo" not in nom_norm)
            )
            if es_concha or es_cancha_abierta:
                tipo_dep = "concha_canchas" if es_concha else "cancha"
                etiqueta_dep = "Concha Acústica" if es_concha else nombre
                for poly in extraer_poligonos(g_loc, area_min=25.0):
                    try:
                        rec_p = poly.intersection(bbox_local.buffer(8.0))
                        for sub in extraer_poligonos(rec_p, area_min=25.0):
                            areas_verdes.append((tipo_dep, etiqueta_dep, sub))
                    except Exception:
                        areas_verdes.append((tipo_dep, etiqueta_dep, poly))
                if etiqueta_dep:
                    try:
                        c = g_loc.centroid
                        if bbox_local.contains(c):
                            etiquetas_lugares.append((etiqueta_dep, float(c.x), float(c.y), 4 if es_concha else 3))
                    except Exception:
                        pass
                continue

            uso = clasificar_uso_edificio(props)
            h_medida = parsear_altura_osm(props.get("height"))
            pisos = parsear_pisos_osm(props.get("building:levels"))
            for poly in extraer_poligonos(g_loc, area_min=8.0):
                if poly.area > 80000.0:
                    continue
                c = poly.centroid
                if not bbox_local.contains(c):
                    continue
                if h_medida is not None:
                    alt = h_medida
                    estimada = 0
                elif pisos is not None:
                    alt = round(max(2.8, min(120.0, pisos * 3.0)), 1)
                    estimada = 1
                else:
                    alt = estimar_altura(uso, poly.area, c.x, c.y, b_tag)
                    estimada = 1
                edificios.append(
                    {
                        "poly": poly,
                        "c": c,
                        "alt": alt,
                        "n": nombre,
                        "u": uso,
                        "f": "osm",
                        "e": estimada,
                    }
                )
            if nombre and uso in ("Equipamiento", "Comercio"):
                try:
                    c = g_loc.centroid
                    if bbox_local.contains(c):
                        prio = 2 if uso == "Equipamiento" else 1
                        etiquetas_lugares.append((nombre, float(c.x), float(c.y), prio))
                except Exception:
                    pass
            continue

        # Agua
        tipo_agua = clasificar_agua(props)
        if tipo_agua:
            if tipo_agua == "agua":
                for poly in extraer_poligonos(g_loc, area_min=20.0):
                    try:
                        rec_p = poly.intersection(bbox_local.buffer(8.0))
                        aguas.extend(extraer_poligonos(rec_p, area_min=20.0))
                    except Exception:
                        aguas.append(poly)
            else:
                radio_w = {"river": 12.0, "canal": 4.0, "stream": 3.2, "drain": 2.0, "ditch": 1.6}.get(
                    tipo_agua, 3.0
                )
                for linea in extraer_lineas(g_loc, largo_min=4.0):
                    try:
                        banda = segura(linea.buffer(radio_w, cap_style=2, join_style=2))
                        if banda is not None:
                            rec_b = banda.intersection(bbox_local.buffer(8.0))
                            aguas.extend(extraer_poligonos(rec_b, area_min=20.0))
                    except Exception:
                        pass
            if nombre and tipo_agua in ("river", "agua"):
                try:
                    c = g_loc.centroid
                    if bbox_local.contains(c):
                        etiquetas_lugares.append((nombre, float(c.x), float(c.y), 2))
                except Exception:
                    pass
            continue

        # Áreas verdes / plazas
        tipo_verde = clasificar_area_verde(props)
        if tipo_verde:
            for poly in extraer_poligonos(g_loc, area_min=25.0):
                try:
                    rec_p = poly.intersection(bbox_local.buffer(8.0))
                    for sub in extraer_poligonos(rec_p, area_min=25.0):
                        areas_verdes.append((tipo_verde, nombre, sub))
                except Exception:
                    areas_verdes.append((tipo_verde, nombre, poly))
            if nombre and tipo_verde in ("parque", "plaza", "cancha"):
                try:
                    c = g_loc.centroid
                    if bbox_local.contains(c):
                        etiquetas_lugares.append((nombre, float(c.x), float(c.y), 3))
                except Exception:
                    pass
            continue

        # Etiquetas puntuales relevantes (barrios, parques, equipamientos)
        if nombre:
            place = str(props.get("place") or "").lower()
            amenity = str(props.get("amenity") or "").lower()
            leisure = str(props.get("leisure") or "").lower()
            prio = 0
            if place in ("suburb", "neighbourhood", "quarter", "borough", "town", "city"):
                prio = 3
            elif amenity in ("townhall", "hospital", "university", "bus_station", "marketplace", "school", "place_of_worship"):
                prio = 2
            elif leisure in ("park", "stadium", "sports_centre"):
                prio = 3
            if prio > 0:
                try:
                    c = g_loc.centroid
                    if bbox_local.contains(c):
                        etiquetas_lugares.append((nombre, float(c.x), float(c.y), prio))
                except Exception:
                    pass

    log(
        f"[{cid}] OSM clasificado: {len(vias)} vías, {len(edificios)} edificios, "
        f"{len(areas_verdes)} áreas verdes/plazas, {len(aguas)} cuerpos de agua"
    )

    # Preparar índices espaciales de calzadas, paramentos (calzada + andén) y agua
    buffers_calzada_veh: list[Polygon] = []
    buffers_calzada_exacta: list[Polygon] = []
    buffers_calzada_todas: list[Polygon] = []
    buffers_paramento: list[Polygon] = []

    for tipo, _, linea in vias:
        hw = ANCHO_VIA.get(tipo, 6.2) * 0.5
        try:
            b_calz = segura(linea.buffer(hw + 0.22, cap_style=1, join_style=1, quad_segs=4))
            polys_calz = extraer_poligonos(b_calz, area_min=1.5)
            buffers_calzada_todas.extend(polys_calz)
            if tipo != "peatonal":
                buffers_calzada_veh.extend(polys_calz)
                b_ex = segura(linea.buffer(max(1.2, hw - 0.04), cap_style=1, join_style=1, quad_segs=4))
                buffers_calzada_exacta.extend(extraer_poligonos(b_ex, area_min=1.5))

            margen_par = 1.48 if tipo in VIAS_CON_ACERA else (0.55 if tipo == "servicio" else 0.42)
            b_par = segura(
                linea.buffer(hw + margen_par, cap_style=1, join_style=2, mitre_limit=2.0, quad_segs=3)
            )
            buffers_paramento.extend(extraer_poligonos(b_par, area_min=2.0))
        except Exception:
            pass

    tree_calz_veh = STRtree(buffers_calzada_veh) if buffers_calzada_veh else None
    tree_calz_exacta = STRtree(buffers_calzada_exacta) if buffers_calzada_exacta else None
    tree_calz_todas = STRtree(buffers_calzada_todas) if buffers_calzada_todas else None
    tree_paramento = STRtree(buffers_paramento) if buffers_paramento else None
    tree_agua = STRtree(aguas) if aguas else None

    # Recortar parques, plazas y áreas verdes contra calzadas vehiculares para que nunca tapen el asfalto
    if areas_verdes and tree_calz_exacta is not None:
        areas_limpias: list[tuple[str, str, Polygon]] = []
        for t_verde, nom_v, poly_v in areas_verdes:
            try:
                cerca_c = [
                    buffers_calzada_exacta[i]
                    for i in tree_calz_exacta.query(poly_v)
                    if buffers_calzada_exacta[i].intersects(poly_v)
                ]
                if cerca_c:
                    rec_v = segura(poly_v.difference(unary_union(cerca_c)))
                    for sub_v in extraer_poligonos(rec_v, area_min=20.0):
                        areas_limpias.append((t_verde, nom_v, sub_v))
                else:
                    areas_limpias.append((t_verde, nom_v, poly_v))
            except Exception:
                areas_limpias.append((t_verde, nom_v, poly_v))
        areas_verdes = areas_limpias

    parques_polys = [p for tv, _, p in areas_verdes if tv in ("parque", "plaza", "cancha", "concha_canchas")]
    tree_parques = STRtree(parques_polys) if parques_polys else None

    # Depurar y recortar edificios OSM contra paramentos viales y cuerpos de agua (0 casas sobre calles)
    if edificios and (tree_paramento is not None or tree_agua is not None):
        edificios_depurados: list[dict[str, Any]] = []
        osm_recortados = 0
        osm_descartados = 0
        for ed in edificios:
            poly = ed["poly"]
            area_orig = poly.area
            obstaculos: list[Polygon] = []
            if tree_paramento is not None:
                for idx in tree_paramento.query(poly):
                    bp = buffers_paramento[idx]
                    try:
                        if bp.intersects(poly):
                            obstaculos.append(bp)
                    except Exception:
                        pass
            if tree_agua is not None:
                for idx in tree_agua.query(poly):
                    ag = aguas[idx]
                    try:
                        if ag.intersects(poly):
                            obstaculos.append(ag)
                    except Exception:
                        pass

            if not obstaculos:
                edificios_depurados.append(ed)
                continue

            try:
                diff = segura(poly.difference(unary_union(obstaculos)))
            except Exception:
                diff = None

            subs_validos: list[Polygon] = []
            for sub in extraer_poligonos(diff, area_min=14.0):
                espesor = sub.area / max(1.0, sub.length)
                if espesor < 0.85:
                    continue
                if sub.area >= 24.0 or sub.area >= 0.42 * area_orig:
                    subs_validos.append(sub)

            if subs_validos:
                osm_recortados += 1
                subs_validos.sort(key=lambda g: -g.area)
                for idx_s, sub in enumerate(subs_validos[:2]):
                    c_sub = sub.centroid
                    if not bbox_local.contains(c_sub):
                        continue
                    edificios_depurados.append(
                        {
                            "poly": sub,
                            "c": c_sub,
                            "alt": ed["alt"],
                            "n": ed["n"] if idx_s == 0 else "",
                            "u": ed["u"],
                            "f": ed["f"],
                            "e": ed["e"],
                        }
                    )
            else:
                osm_descartados += 1

        edificios = edificios_depurados
        log(
            f"[{cid}] Depuración vial OSM: {osm_recortados} fachadas ajustadas a paramento, "
            f"{osm_descartados} polígonos sobre calzada eliminados (quedan {len(edificios)})"
        )

    def punto_sobre_via_o_agua(pt: Point) -> bool:
        if tree_paramento is not None:
            for idx in tree_paramento.query(pt):
                try:
                    if buffers_paramento[idx].contains(pt):
                        return True
                except Exception:
                    pass
        if tree_agua is not None:
            for idx in tree_agua.query(pt):
                try:
                    if aguas[idx].contains(pt):
                        return True
                except Exception:
                    pass
        return False

    def integrar_huellas_externas(
        candidatos: list[tuple[Polygon, float, str]], fuente_nombre: str
    ) -> int:
        if not candidatos:
            return 0
        existentes_polys = [e["poly"] for e in edificios]
        tree_exist = STRtree(existentes_polys) if existentes_polys else None
        agregados_polys: list[Polygon] = []
        agregados = 0

        lote_polys: list[Polygon] = []
        tree_lote = None

        for poly_raw, h_ext, fuente in candidatos:
            if poly_raw.area < 14.0 or poly_raw.area > 45000.0:
                continue
            c0 = poly_raw.centroid
            if not bbox_local.contains(c0):
                continue
            if punto_sobre_via_o_agua(c0):
                continue

            # Descartar huellas satelitales falsas sobre parques, plazas o canchas
            if tree_parques is not None:
                en_parque = False
                for idx_p in tree_parques.query(poly_raw):
                    try:
                        if parques_polys[idx_p].intersection(poly_raw).area > 0.22 * poly_raw.area:
                            en_parque = True
                            break
                    except Exception:
                        pass
                if en_parque:
                    continue

            # Descartar si invade significativamente la calzada vehicular/peatonal
            if tree_calz_todas is not None:
                area_calz = 0.0
                for idx_c in tree_calz_todas.query(poly_raw):
                    try:
                        if buffers_calzada_todas[idx_c].intersects(poly_raw):
                            area_calz += buffers_calzada_todas[idx_c].intersection(poly_raw).area
                            if area_calz > 5.0 or area_calz > 0.10 * poly_raw.area:
                                break
                    except Exception:
                        pass
                if area_calz > 5.0 or area_calz > 0.10 * poly_raw.area:
                    continue

            # Ajustar huella externa contra paramento vial y agua para dejar libre la acera
            poly = poly_raw
            obs_ext: list[Polygon] = []
            if tree_paramento is not None:
                for idx_v in tree_paramento.query(poly):
                    try:
                        if buffers_paramento[idx_v].intersects(poly):
                            obs_ext.append(buffers_paramento[idx_v])
                    except Exception:
                        pass
            if tree_agua is not None:
                for idx_a in tree_agua.query(poly):
                    try:
                        if aguas[idx_a].intersects(poly):
                            obs_ext.append(aguas[idx_a])
                    except Exception:
                        pass
            if obs_ext:
                try:
                    rec_ext = segura(poly.difference(unary_union(obs_ext)))
                    subs_ext = [
                        s
                        for s in extraer_poligonos(rec_ext, area_min=16.0)
                        if s.area >= 0.65 * poly_raw.area and (s.area / max(1.0, s.length)) >= 1.0
                    ]
                    if not subs_ext:
                        continue
                    subs_ext.sort(key=lambda g: -g.area)
                    poly = subs_ext[0]
                except Exception:
                    continue

            c = poly.centroid
            if not bbox_local.contains(c):
                continue

            ocupado = False
            if tree_exist is not None:
                for idx in tree_exist.query(poly):
                    ex = existentes_polys[idx]
                    try:
                        if ex.contains(c):
                            ocupado = True
                            break
                        inter = ex.intersection(poly).area
                        if inter > 0.20 * min(poly.area, ex.area):
                            ocupado = True
                            break
                    except Exception:
                        continue
            if ocupado:
                continue

            if tree_lote is not None:
                for idx in tree_lote.query(poly):
                    ex = agregados_polys[idx]
                    try:
                        if ex.contains(c) or ex.intersection(poly).area > 0.20 * min(poly.area, ex.area):
                            ocupado = True
                            break
                    except Exception:
                        continue
            if ocupado:
                continue

            for ex in lote_polys:
                try:
                    if ex.contains(c) or ex.intersection(poly).area > 0.20 * min(poly.area, ex.area):
                        ocupado = True
                        break
                except Exception:
                    continue
            if ocupado:
                continue

            if 2.0 <= h_ext <= 120.0:
                alt = round(h_ext, 1)
            else:
                alt = estimar_altura("Edificación", poly.area, c.x, c.y)

            edificios.append(
                {
                    "poly": poly,
                    "c": c,
                    "alt": alt,
                    "n": "",
                    "u": "Edificación",
                    "f": fuente,
                    "e": 1,
                }
            )
            lote_polys.append(poly)
            agregados += 1
            if len(lote_polys) >= 400:
                agregados_polys.extend(lote_polys)
                lote_polys.clear()
                tree_lote = STRtree(agregados_polys)

        log(f"[{cid}] {fuente_nombre}: +{agregados} edificios integrados (total: {len(edificios)})")
        return agregados

    # 4a. Integrar Microsoft Building Footprints
    ms_cands: list[tuple[Polygon, float, str]] = []
    if cache_ms.exists():
        with open(cache_ms, "r", encoding="utf-8") as f:
            for linea in f:
                obj = json.loads(linea)
                coords = obj["c"]
                lon0, lat0 = coords[0][0], coords[0][1]
                if not (rec["oeste"] <= lon0 <= rec["este"] and rec["sur"] <= lat0 <= rec["norte"]):
                    continue
                pts = proy.proyectar_anillo_lonlat(coords)
                if len(pts) < 4:
                    continue
                p = segura(Polygon(pts))
                for sub in extraer_poligonos(p, area_min=14.0):
                    ms_cands.append((sub, float(obj.get("h", -1.0)), "microsoft"))
    integrar_huellas_externas(ms_cands, "Microsoft Building Footprints")

    # 4b. Integrar Google Open Buildings v3 (confianza >= 0.70)
    ob_cands: list[tuple[Polygon, float, str]] = []
    if cache_ob.exists():
        with open(cache_ob, "r", encoding="utf-8") as f:
            for linea in f:
                obj = json.loads(linea)
                lat = obj["lat"]
                lon = obj["lon"]
                if not (rec["oeste"] <= lon <= rec["este"] and rec["sur"] <= lat <= rec["norte"]):
                    continue
                try:
                    g_geo = shapely_wkt.loads(obj["wkt"])
                except Exception:
                    continue
                g_loc = proy.proyectar_geometria_lonlat(g_geo)
                for sub in extraer_poligonos(g_loc, area_min=14.0):
                    ob_cands.append((sub, -1.0, "open-buildings"))
    integrar_huellas_externas(ob_cands, "Google Open Buildings v3")

    # Construir índice preliminar de edificios para identificar contexto urbano
    edif_polys = [e["poly"] for e in edificios]
    tree_edif = STRtree(edif_polys) if edif_polys else None

    # 5. Poligonizar red vial => manzanas ajustadas al borde exacto de calzada + andenes continuos sin brechas
    ancho_acera = 1.85
    lineas_red = [linea for tipo, _, linea in vias if tipo in VIAS_VEHICULARES]
    manzanas: list[Polygon] = []
    bloques_con_acera: list[Polygon] = []
    lotes_manzana_relleno: list[Polygon] = []
    aceras: list[Polygon] = []

    if lineas_red:
        try:
            red_nodada = unary_union(lineas_red)
            brutas = list(polygonize(red_nodada))
            log(f"[{cid}] Poligonización vial: {len(brutas)} polígonos candidatos")
            for m in brutas:
                m_val = segura(m)
                if m_val is None or not isinstance(m_val, Polygon):
                    continue
                if not (260.0 <= m_val.area <= 90000.0):
                    continue

                # Recortar exactamente contra las calzadas locales con esquinas redondeadas (0 brecha calle-andén)
                bloque = m_val
                if tree_calz_exacta is not None:
                    cerca_c = [
                        buffers_calzada_exacta[i]
                        for i in tree_calz_exacta.query(bloque)
                        if buffers_calzada_exacta[i].intersects(bloque)
                    ]
                    if cerca_c:
                        try:
                            bloque = segura(bloque.difference(unary_union(cerca_c)))
                        except Exception:
                            bloque = segura(m_val.buffer(-3.1, join_style=1))
                else:
                    bloque = segura(m_val.buffer(-3.1, join_style=1))

                if bloque is None:
                    continue

                if tree_agua is not None:
                    for idx_a in tree_agua.query(bloque):
                        try:
                            if aguas[idx_a].intersects(bloque):
                                bloque = segura(bloque.difference(aguas[idx_a]))
                                if bloque is None:
                                    break
                        except Exception:
                            pass
                if bloque is None:
                    continue

                for sub in extraer_poligonos(bloque, area_min=160.0):
                    if sub.area > 90000.0:
                        continue
                    # Superficie de manzana (ligeramente remetida bajo el bordillo y sin huecos interiores)
                    sup_manzana = segura(sub.buffer(-0.15, join_style=2, mitre_limit=2.0)) or sub
                    for m_pieza in partir_sin_huecos(sup_manzana, area_min=120.0, span_max=280.0):
                        manzanas.append(m_pieza)

                    # Determinar si la manzana es urbana para dotarla de andén perimetral continuo
                    rad_urb = 120.0 if cid == "aguazul" else 38.0
                    es_bloque_urbano = sub.area <= 32000.0 and (
                        tree_edif is not None and len(tree_edif.query(sub.buffer(rad_urb))) > 0
                    )
                    if es_bloque_urbano:
                        bloques_con_acera.append(sub)
                        try:
                            nucleo_lotes = segura(sub.buffer(-ancho_acera, join_style=2, mitre_limit=2.0))
                            if nucleo_lotes is not None and not nucleo_lotes.is_empty:
                                anillo_acera = segura(sub.difference(nucleo_lotes))
                                for l_sub in extraer_poligonos(nucleo_lotes, area_min=75.0 if cid == "aguazul" else 140.0):
                                    lotes_manzana_relleno.append(l_sub)
                            else:
                                anillo_acera = sub
                            if anillo_acera is not None:
                                for fr in partir_sin_huecos(anillo_acera, area_min=10.0, span_max=54.0):
                                    if fr.area <= 2200.0:
                                        aceras.append(fr)
                        except Exception:
                            pass
        except Exception as err:
            log(f"[{cid}] Aviso en poligonización de manzanas: {err}")

    log(f"[{cid}] Manzanas generadas: {len(manzanas)}")

    tree_manzanas = STRtree(manzanas) if manzanas else None
    bloques_acera_buf = [ segura(b.buffer(0.35)) for b in bloques_con_acera ]
    bloques_acera_buf = [ b for b in bloques_acera_buf if b is not None ]
    tree_bloques_acera = STRtree(bloques_acera_buf) if bloques_acera_buf else None

    # Franjas de acera complementarias por vía (para frentes abiertos, parques y avenidas no cerradas)
    for tipo, _, linea in vias:
        if tipo not in VIAS_CON_ACERA or linea.length < 8.0:
            continue
        entorno = linea.buffer(22.0)
        es_urbana = False
        if tree_manzanas is not None and len(tree_manzanas.query(entorno)) > 0:
            es_urbana = True
        elif tree_edif is not None and len(tree_edif.query(entorno)) > 0:
            es_urbana = True
        if not es_urbana:
            continue

        hw = ANCHO_VIA.get(tipo, 6.2) * 0.5
        desplaz = hw + ancho_acera * 0.48
        tramos = [linea]
        if linea.length > 150.0:
            n_tramos = max(2, int(math.ceil(linea.length / 120.0)))
            tramos = []
            for i in range(n_tramos):
                d0 = (i / n_tramos) * linea.length
                d1 = ((i + 1) / n_tramos) * linea.length
                try:
                    pts_t = [linea.interpolate(d0 + (d1 - d0) * t / 4.0) for t in range(5)]
                    ls = LineString([(p.x, p.y) for p in pts_t])
                    if ls.length >= 6.0:
                        tramos.append(ls)
                except Exception:
                    pass

        for tramo in tramos:
            for lado in (1.0, -1.0):
                try:
                    curva = tramo.offset_curve(lado * desplaz, join_style=2, mitre_limit=2.0)
                    if curva is None or curva.is_empty:
                        continue
                    franja = segura(curva.buffer(ancho_acera * 0.52, cap_style=2, join_style=2))
                    if franja is None:
                        continue
                    if tree_calz_exacta is not None:
                        cerca_v = [
                            buffers_calzada_exacta[i]
                            for i in tree_calz_exacta.query(franja)
                            if buffers_calzada_exacta[i].intersects(franja)
                        ]
                        if cerca_v:
                            franja = segura(franja.difference(unary_union(cerca_v)))
                    if franja is None:
                        continue
                    if tree_bloques_acera is not None:
                        cerca_b = [
                            bloques_acera_buf[i]
                            for i in tree_bloques_acera.query(franja)
                            if bloques_acera_buf[i].intersects(franja)
                        ]
                        if cerca_b:
                            franja = segura(franja.difference(unary_union(cerca_b)))
                    if franja is None:
                        continue
                    if tree_agua is not None:
                        for i_a in tree_agua.query(franja):
                            if aguas[i_a].intersects(franja):
                                franja = segura(franja.difference(aguas[i_a]))
                                if franja is None:
                                    break
                    if franja is None:
                        continue
                    for sub in partir_sin_huecos(franja, area_min=12.0, span_max=58.0):
                        if sub.area <= 2200.0:
                            aceras.append(sub)
                except Exception:
                    continue

    log(f"[{cid}] Aceras generadas (andenes continuos y franjas viales): {len(aceras)}")

    # 6. Completado urbano en núcleos de manzanas con baja cobertura (<= 28000 m², máx 28 casas)
    excl_polys = [p for _, _, p in areas_verdes] + aguas
    tree_excl = STRtree(excl_polys) if excl_polys else None
    rellenos_total = 0

    for manzana in lotes_manzana_relleno:
        min_area_m = 85.0 if cid == "aguazul" else 200.0
        if manzana.area > 28000.0 or manzana.area < min_area_m:
            continue

        # Respetar parques, plazas, canchas y agua
        area_excl = 0.0
        excl_locales: list[Polygon] = []
        if tree_excl is not None:
            for i in tree_excl.query(manzana):
                ep = excl_polys[i]
                try:
                    if ep.intersects(manzana):
                        inter = ep.intersection(manzana)
                        area_excl += inter.area
                        excl_locales.append(ep)
                except Exception:
                    pass
        if area_excl > 0.28 * manzana.area:
            continue

        # Cobertura existente en esta manzana
        edifs_locales: list[Polygon] = []
        area_edif = 0.0
        if tree_edif is not None:
            for i in tree_edif.query(manzana):
                ep = edif_polys[i]
                try:
                    if ep.intersects(manzana):
                        edifs_locales.append(ep)
                        area_edif += ep.intersection(manzana).area
                except Exception:
                    pass

        cobertura = area_edif / manzana.area
        if cobertura >= 0.58:
            continue

        tiene_vecinos = len(edifs_locales) > 0
        if not tiene_vecinos and tree_edif is not None:
            radio_vec = 120.0 if cid == "aguazul" else 50.0
            tiene_vecinos = len(tree_edif.query(manzana.buffer(radio_vec))) > 0
        if not tiene_vecinos:
            continue

        # Recorrer frentes de paramento (alineados directamente detrás del andén)
        coords_m = list(manzana.simplify(0.35, preserve_topology=True).exterior.coords)
        casas_manzana: list[Polygon] = []
        edifs_bloque_buf = [p.buffer(1.1) for p in edifs_locales]
        max_casas = 48 if (cid == "aguazul" and manzana.area > 7000.0) else 28
        largo_min = 6.0 if cid == "aguazul" else 9.5

        for i in range(len(coords_m) - 1):
            if len(casas_manzana) >= max_casas or cobertura >= 0.62:
                break
            x0, z0 = coords_m[i]
            x1, z1 = coords_m[i + 1]
            dx, dz = x1 - x0, z1 - z0
            largo = math.hypot(dx, dz)
            if largo < largo_min:
                continue
            ux, uz = dx / largo, dz / largo
            nx1, nz1 = -uz, ux
            mx, mz = (x0 + x1) * 0.5, (z0 + z1) * 0.5
            if manzana.contains(Point(mx + nx1 * 1.5, mz + nz1 * 1.5)):
                nx, nz = nx1, nz1
            elif manzana.contains(Point(mx - nx1 * 1.5, mz - nz1 * 1.5)):
                nx, nz = -nx1, -nz1
            else:
                continue

            pos = 1.1 if cid == "aguazul" else 1.6
            frente_min = 4.6 if cid == "aguazul" else 6.4
            while pos + frente_min < largo - 0.8 and len(casas_manzana) < max_casas and cobertura < 0.62:
                r1 = ruido_determinista(x0 + ux * pos, z0 + uz * pos, "lotew")
                r2 = ruido_determinista(x0 + ux * pos, z0 + uz * pos, "loted")
                frente = min(largo - pos - 0.8, 6.0 + r1 * 2.8)
                if frente < 4.4:
                    break
                fondo_base = 8.4 + r2 * 3.4
                retiro = 0.55 + r1 * 0.65
                if pos + frente > largo - 0.6:
                    break

                bx = x0 + ux * pos + nx * retiro
                bz = z0 + uz * pos + nz * retiro
                lote = None
                for fondo in (fondo_base, 6.2, 4.6):
                    cand = Polygon(
                        [
                            (bx, bz),
                            (bx + ux * frente, bz + uz * frente),
                            (bx + ux * frente + nx * fondo, bz + uz * frente + nz * fondo),
                            (bx + nx * fondo, bz + nz * fondo),
                        ]
                    )
                    if manzana.contains(cand):
                        lote = cand
                        break
                pos += frente + 0.85 + r2 * 0.85

                if lote is None:
                    continue
                choca = False
                for eb in edifs_bloque_buf:
                    if eb.intersects(lote):
                        choca = True
                        break
                if choca:
                    continue
                for ex in excl_locales:
                    if ex.intersects(lote):
                        choca = True
                        break
                if choca:
                    continue
                for cm in casas_manzana:
                    if cm.buffer(0.9).intersects(lote):
                        choca = True
                        break
                if choca:
                    continue
                if tree_paramento is not None:
                    for iv in tree_paramento.query(lote):
                        if buffers_paramento[iv].intersects(lote):
                            choca = True
                            break
                if choca:
                    continue

                c_lote = lote.centroid
                if cid == "aguazul" and 1024 <= c_lote.x <= 1280 and -1792 <= c_lote.y <= -1280:
                    continue
                alt = estimar_altura("Completado urbano", lote.area, c_lote.x, c_lote.y)
                edificios.append(
                    {
                        "poly": lote,
                        "c": c_lote,
                        "alt": alt,
                        "n": "",
                        "u": "Completado urbano",
                        "f": "relleno",
                        "e": 1,
                    }
                )
                casas_manzana.append(lote)
                cobertura += lote.area / manzana.area
                rellenos_total += 1

        # Respaldo para manzanas urbanas de Aguazul que quedaron sin ninguna edificación
        if cid == "aguazul" and len(edifs_locales) == 0 and len(casas_manzana) == 0:
            c_m = manzana.representative_point()
            if not (1024 <= c_m.x <= 1280 and -1792 <= c_m.y <= -1280):
                lote_fb = Polygon([
                    (c_m.x - 2.6, c_m.y - 2.6),
                    (c_m.x + 2.6, c_m.y - 2.6),
                    (c_m.x + 2.6, c_m.y + 2.6),
                    (c_m.x - 2.6, c_m.y + 2.6),
                ])
                if manzana.contains(lote_fb) and not any(ex.intersects(lote_fb) for ex in excl_locales):
                    alt = estimar_altura("Completado urbano", lote_fb.area, c_m.x, c_m.y)
                    edificios.append(
                        {
                            "poly": lote_fb,
                            "c": c_m,
                            "alt": alt,
                            "n": "",
                            "u": "Completado urbano",
                            "f": "relleno",
                            "e": 1,
                        }
                    )
                    rellenos_total += 1

    if cid == "aguazul" and manzanas:
        edif_act = [e["poly"] for e in edificios]
        tree_act = STRtree(edif_act) if edif_act else None
        for m in manzanas:
            if m.area > 28000.0 or m.area < 120.0:
                continue
            cm = m.representative_point()
            if 1024 <= cm.x <= 1280 and -1792 <= cm.y <= -1280:
                continue
            area_ex = 0.0
            if tree_excl is not None:
                for idx_ex in tree_excl.query(m):
                    ep = excl_polys[idx_ex]
                    try:
                        if ep.intersects(m):
                            area_ex += ep.intersection(m).area
                    except Exception:
                        pass
            if area_ex > 0.35 * m.area:
                continue
            if tree_act is not None and any(edif_act[idx].intersects(m) for idx in tree_act.query(m)):
                continue
            nuc = segura(m.buffer(-1.8, join_style=2, mitre_limit=2.0)) or m
            pt_fb = nuc.representative_point()
            for r_fb in (2.8, 2.2):
                lote_fb = Polygon([
                    (pt_fb.x - r_fb, pt_fb.y - r_fb),
                    (pt_fb.x + r_fb, pt_fb.y - r_fb),
                    (pt_fb.x + r_fb, pt_fb.y + r_fb),
                    (pt_fb.x - r_fb, pt_fb.y + r_fb),
                ])
                if m.contains(lote_fb) and (tree_excl is None or not any(excl_polys[idx].intersects(lote_fb) for idx in tree_excl.query(lote_fb))):
                    alt = estimar_altura("Completado urbano", lote_fb.area, pt_fb.x, pt_fb.y)
                    edificios.append({
                        "poly": lote_fb,
                        "c": pt_fb,
                        "alt": alt,
                        "n": "",
                        "u": "Completado urbano",
                        "f": "relleno",
                        "e": 1,
                    })
                    rellenos_total += 1
                    break

    log(f"[{cid}] Completado urbano: +{rellenos_total} casas de relleno (total edificios: {len(edificios)})")

    # Detectar cruces peatonales (cebras) en todas las intersecciones viales urbanas reales
    nodos_viales: dict[tuple[int, int], list[tuple[str, LineString, bool]]] = {}
    if lineas_red:
        try:
            vias_veh_geoms = [lin for t, _, lin in vias if t in VIAS_VEHICULARES]
            vias_veh_tipos = [t for t, _, lin in vias if t in VIAS_VEHICULARES]
            tree_vias_orig = STRtree(vias_veh_geoms) if vias_veh_geoms else None
            red_base = red_nodada if "red_nodada" in locals() else unary_union(lineas_red)
            for seg_n in extraer_lineas(red_base, largo_min=11.0):
                t_seg = "residencial"
                if tree_vias_orig is not None:
                    pm = seg_n.interpolate(0.5, normalized=True)
                    mejor_d = 9.0
                    for idx_vo in tree_vias_orig.query(pm.buffer(3.0)):
                        d_vo = vias_veh_geoms[idx_vo].distance(pm)
                        if d_vo < mejor_d:
                            mejor_d = d_vo
                            t_seg = vias_veh_tipos[idx_vo]
                coords_v = list(seg_n.coords)
                for idx_pt, (px, pz) in enumerate((coords_v[0], coords_v[-1])):
                    clave_n = (int(round(px / 1.2)), int(round(pz / 1.2)))
                    nodos_viales.setdefault(clave_n, []).append((t_seg, seg_n, idx_pt == 0))
        except Exception:
            pass

    cruces_peatonales: list[tuple[float, float, float, float]] = []  # x, z, ang, ancho
    centros_interseccion: list[tuple[float, float]] = []
    edif_final_polys = [e["poly"] for e in edificios]
    tree_edif_final = STRtree(edif_final_polys) if edif_final_polys else None

    for (gx, gz), ramas in nodos_viales.items():
        if len(ramas) < 3:
            continue
        jx, jz = gx * 1.2, gz * 1.2
        if not bbox_local.contains(Point(jx, jz)):
            continue
        if any(math.hypot(jx - ox, jz - oz) < 16.0 for ox, oz in centros_interseccion):
            continue
        pt_j = Point(jx, jz)
        es_inter_urbana = False
        if tree_edif_final is not None and len(tree_edif_final.query(pt_j.buffer(34.0))) > 0:
            es_inter_urbana = True
        elif tree_manzanas is not None and len(tree_manzanas.query(pt_j.buffer(24.0))) > 0:
            es_inter_urbana = True
        if not es_inter_urbana:
            continue

        centros_interseccion.append((jx, jz))
        max_hw = max(ANCHO_VIA.get(t, 6.2) * 0.5 for t, _, _ in ramas)
        angulos_usados: list[float] = []

        for t_rama, lin_rama, desde_inicio in ramas:
            if t_rama not in VIAS_CON_ACERA or lin_rama.length < 15.0:
                continue
            d_cruce = min(lin_rama.length * 0.42, max_hw + 2.8)
            if d_cruce < 4.5:
                continue
            try:
                if desde_inicio:
                    p_c = lin_rama.interpolate(d_cruce)
                    p_dir = lin_rama.interpolate(min(lin_rama.length, d_cruce + 2.2))
                    tx, tz = p_dir.x - p_c.x, p_dir.y - p_c.y
                else:
                    p_c = lin_rama.interpolate(lin_rama.length - d_cruce)
                    p_dir = lin_rama.interpolate(max(0.0, lin_rama.length - d_cruce - 2.2))
                    tx, tz = p_dir.x - p_c.x, p_dir.y - p_c.y
                tl = math.hypot(tx, tz)
                if tl < 0.2:
                    continue
                ang = math.atan2(tz, tx)
                # Evitar dos cebras en el mismo brazo
                if any(abs(((ang - a + math.pi) % (2 * math.pi)) - math.pi) < 0.42 for a in angulos_usados):
                    continue
                angulos_usados.append(ang)
                cruces_peatonales.append(
                    (float(p_c.x), float(p_c.y), float(ang), float(ANCHO_VIA.get(t_rama, 6.2)))
                )
            except Exception:
                continue

    log(f"[{cid}] Intersecciones urbanas con pasos cebra: {len(cruces_peatonales)} cebras")

    # 7. Descargar y muestrear relieve Terrarium
    terrarium.precargar_recorte(rec["sur"], rec["oeste"], rec["norte"], rec["este"])
    altura_base = round(terrarium.elevacion(origen["lat"], origen["lon"]), 2)
    log(f"[{cid}] Altura base real en origen ({origen['nombre']}): {altura_base} m s. n. m.")

    # Resolver puntos clave con coordenadas reales (OSM o definidas en ciudades.json)
    puntos_resueltos: list[dict[str, Any]] = []
    for pt in ciudad.get("puntos", []):
        if "lat" in pt and "lon" in pt:
            px, pz = proy.geo_a_local(pt["lat"], pt["lon"])
            puntos_resueltos.append(
                {
                    "nombre": pt["nombre"],
                    "lat": round(float(pt["lat"]), 6),
                    "lon": round(float(pt["lon"]), 6),
                    "x": round(px, 1),
                    "z": round(pz, 1),
                }
            )
        else:
            patrones = [normalizar_busqueda(p) for p in pt.get("busquedaOsm", [])]
            mejor = None
            mejor_puntaje = -1e9
            for cand in candidatos_puntos:
                for idx_p, pat in enumerate(patrones):
                    if pat and pat in cand["norm"]:
                        dist = math.hypot(cand["x"], cand["z"])
                        bonus = 0.0
                        if cand["leisure"] == "park" or cand["amenity"] == "townhall":
                            bonus += 500.0
                        if cand["norm"] == pat:
                            bonus += 400.0
                        puntaje = (len(patrones) - idx_p) * 300.0 + bonus - dist * 0.12
                        if puntaje > mejor_puntaje:
                            mejor_puntaje = puntaje
                            mejor = cand
                        break
            if mejor is not None:
                lat_p, lon_p = proy.local_a_geo(mejor["x"], mejor["z"])
                log(
                    f"[{cid}] Punto clave '{pt['nombre']}' => OSM '{mejor['nombre']}' "
                    f"({lat_p:.5f}, {lon_p:.5f})"
                )
                puntos_resueltos.append(
                    {
                        "nombre": pt["nombre"],
                        "lat": round(lat_p, 6),
                        "lon": round(lon_p, 6),
                        "x": round(mejor["x"], 1),
                        "z": round(mejor["z"], 1),
                    }
                )
            else:
                log(f"[{cid}] Aviso: punto '{pt['nombre']}' no encontrado en OSM; no se inventan coordenadas.")

    # 8. Repartir por celdas de 256 m
    celdas_datos: dict[tuple[int, int], dict[str, Any]] = {}
    for cx in range(min_cx, max_cx + 1):
        for cz in range(min_cz, max_cz + 1):
            celdas_datos[(cx, cz)] = {
                "cx": cx,
                "cz": cz,
                "h": [],
                "v": [],
                "e": [],
                "a": [],
                "w": [],
                "n": [],
                "m": [],
                "k": [],
                "x": [],
            }

    def rango_celdas(geom: Any, margen: float = 0.0) -> tuple[int, int, int, int]:
        gx0, gz0, gx1, gz1 = geom.bounds
        c0x = max(min_cx, int(math.floor((gx0 - margen) / celda_m)))
        c1x = min(max_cx, int(math.floor((gx1 + margen) / celda_m)))
        c0z = max(min_cz, int(math.floor((gz0 - margen) / celda_m)))
        c1z = min(max_cz, int(math.floor((gz1 + margen) / celda_m)))
        return c0x, c1x, c0z, c1z

    # Edificios -> asignados por centroide (sin duplicar ni cortar edificios)
    conteo_fuentes = {"osm": 0, "microsoft": 0, "open-buildings": 0, "relleno": 0}
    edificios_validos = 0
    for ed in edificios:
        c = ed["c"]
        cx = int(math.floor(c.x / celda_m))
        cz = int(math.floor(c.y / celda_m))
        celda = celdas_datos.get((cx, cz))
        if celda is None:
            continue
        anillo = anillo_redondeado(ed["poly"], decimales=1, simplificar=0.20)
        if anillo is None:
            continue
        celda["e"].append(
            [
                ed["alt"],
                anillo,
                {"n": ed["n"], "u": ed["u"], "f": ed["f"], "e": ed["e"]},
            ]
        )
        conteo_fuentes[ed["f"]] = conteo_fuentes.get(ed["f"], 0) + 1
        edificios_validos += 1

    # Pasos peatonales (cebras) por celda
    for px, pz, ang, ancho_v in cruces_peatonales:
        cx = int(math.floor(px / celda_m))
        cz = int(math.floor(pz / celda_m))
        celda = celdas_datos.get((cx, cz))
        if celda is not None:
            celda["x"].append([round(px, 1), round(pz, 1), round(ang, 3), round(ancho_v, 1)])

    # Vías -> recortadas con margen de 6 m por celda + etiquetas de calle
    calles_por_celda: dict[tuple[int, int, str], tuple[float, float, float]] = {}
    for tipo, nombre, linea in vias:
        c0x, c1x, c0z, c1z = rango_celdas(linea, margen=6.0)
        for cx in range(c0x, c1x + 1):
            for cz in range(c0z, c1z + 1):
                caja = box(
                    cx * celda_m - 6.0,
                    cz * celda_m - 6.0,
                    (cx + 1) * celda_m + 6.0,
                    (cz + 1) * celda_m + 6.0,
                )
                try:
                    rec_l = linea.intersection(caja)
                except Exception:
                    continue
                for seg in extraer_lineas(rec_l, largo_min=1.5):
                    pts = linea_redondeada(seg, decimales=1, simplificar=0.30)
                    if pts:
                        celdas_datos[(cx, cz)]["v"].append([tipo, nombre, pts])
                        if nombre and seg.length >= 25.0:
                            clave = (cx, cz, nombre)
                            prev = calles_por_celda.get(clave)
                            if prev is None or seg.length > prev[2]:
                                mid = seg.interpolate(0.5, normalized=True)
                                if (
                                    cx * celda_m <= mid.x <= (cx + 1) * celda_m
                                    and cz * celda_m <= mid.y <= (cz + 1) * celda_m
                                ):
                                    calles_por_celda[clave] = (float(mid.x), float(mid.y), float(seg.length))

    # Áreas verdes y plazas -> recortadas sin huecos interiores
    for tipo, nombre, poly in areas_verdes:
        c0x, c1x, c0z, c1z = rango_celdas(poly, margen=2.0)
        for cx in range(c0x, c1x + 1):
            for cz in range(c0z, c1z + 1):
                caja = box(
                    cx * celda_m - 2.0,
                    cz * celda_m - 2.0,
                    (cx + 1) * celda_m + 2.0,
                    (cz + 1) * celda_m + 2.0,
                )
                try:
                    rec_p = poly.intersection(caja)
                except Exception:
                    continue
                for sub in partir_sin_huecos(rec_p, area_min=15.0, span_max=300.0):
                    anillo = anillo_redondeado(sub, decimales=1, simplificar=0.35)
                    if anillo:
                        celdas_datos[(cx, cz)]["a"].append([tipo, anillo])

    # Agua -> recortada sin huecos interiores
    for poly in aguas:
        c0x, c1x, c0z, c1z = rango_celdas(poly, margen=2.0)
        for cx in range(c0x, c1x + 1):
            for cz in range(c0z, c1z + 1):
                caja = box(
                    cx * celda_m - 2.0,
                    cz * celda_m - 2.0,
                    (cx + 1) * celda_m + 2.0,
                    (cz + 1) * celda_m + 2.0,
                )
                try:
                    rec_p = poly.intersection(caja)
                except Exception:
                    continue
                for sub in partir_sin_huecos(rec_p, area_min=15.0, span_max=300.0):
                    anillo = anillo_redondeado(sub, decimales=1, simplificar=0.45)
                    if anillo:
                        celdas_datos[(cx, cz)]["w"].append(anillo)

    # Manzanas -> recortadas sin huecos interiores
    for poly in manzanas:
        c0x, c1x, c0z, c1z = rango_celdas(poly, margen=1.0)
        for cx in range(c0x, c1x + 1):
            for cz in range(c0z, c1z + 1):
                caja = box(
                    cx * celda_m - 1.0,
                    cz * celda_m - 1.0,
                    (cx + 1) * celda_m + 1.0,
                    (cz + 1) * celda_m + 1.0,
                )
                try:
                    rec_p = poly.intersection(caja)
                except Exception:
                    continue
                for sub in partir_sin_huecos(rec_p, area_min=28.0, span_max=300.0):
                    anillo = anillo_redondeado(sub, decimales=1, simplificar=0.30)
                    if anillo:
                        celdas_datos[(cx, cz)]["m"].append(anillo)

    # Aceras -> sin huecos interiores
    for poly in aceras:
        c0x, c1x, c0z, c1z = rango_celdas(poly, margen=1.0)
        for cx in range(c0x, c1x + 1):
            for cz in range(c0z, c1z + 1):
                caja = box(
                    cx * celda_m - 1.0,
                    cz * celda_m - 1.0,
                    (cx + 1) * celda_m + 1.0,
                    (cz + 1) * celda_m + 1.0,
                )
                try:
                    rec_p = poly.intersection(caja)
                except Exception:
                    continue
                for sub in partir_sin_huecos(rec_p, area_min=8.0, span_max=140.0):
                    anillo = anillo_redondeado(sub, decimales=1, simplificar=0.22)
                    if anillo:
                        celdas_datos[(cx, cz)]["k"].append(anillo)

    # Etiquetas de lugares (deduplicadas por nombre y distancia)
    etiquetas_lugares.sort(key=lambda item: (-item[3], item[0]))
    etiquetas_aceptadas: list[tuple[str, float, float]] = []
    for nom, ex, ez, _ in etiquetas_lugares:
        nom_norm = normalizar_busqueda(nom)
        duplicada = False
        for nom2, x2, z2 in etiquetas_aceptadas:
            if normalizar_busqueda(nom2) == nom_norm and math.hypot(ex - x2, ez - z2) < 280.0:
                duplicada = True
                break
        if duplicada:
            continue
        cx = int(math.floor(ex / celda_m))
        cz = int(math.floor(ez / celda_m))
        if (cx, cz) in celdas_datos:
            celdas_datos[(cx, cz)]["n"].append([nom, round(ex, 1), round(ez, 1)])
            etiquetas_aceptadas.append((nom, ex, ez))

    # Añadir etiquetas de calles (hasta 5 por celda, las más largas)
    calles_agrupadas: dict[tuple[int, int], list[tuple[str, float, float, float]]] = {}
    for (cx, cz, nom), (mx, mz, largo) in calles_por_celda.items():
        calles_agrupadas.setdefault((cx, cz), []).append((nom, mx, mz, largo))
    for (cx, cz), lista in calles_agrupadas.items():
        lista.sort(key=lambda it: -it[3])
        for nom, mx, mz, _ in lista[:5]:
            celdas_datos[(cx, cz)]["n"].append([nom, round(mx, 1), round(mz, 1), "calle"])

    # Muestrear relieve por celda y escribir .json.gz
    dir_ciudad = DIR_DATOS / cid
    dir_celdas_final = dir_ciudad / "celdas"
    dir_celdas = dir_ciudad / "celdas.nuevo"
    if dir_celdas.exists():
        shutil.rmtree(dir_celdas)
    dir_celdas.mkdir(parents=True, exist_ok=True)

    paso = celda_m / float(muestras - 1)
    celdas_lista: list[list[int]] = []
    for (cx, cz), datos in celdas_datos.items():
        h_arr = []
        x0 = cx * celda_m
        z0 = cz * celda_m
        for iz in range(muestras):
            z = z0 + iz * paso
            for ix in range(muestras):
                x = x0 + ix * paso
                lat, lon = proy.local_a_geo(x, z)
                rel = terrarium.elevacion(lat, lon) - altura_base
                h_arr.append(round(rel, 2))
        datos["h"] = h_arr

        ruta_celda = dir_celdas / f"{cx}_{cz}.json.gz"
        raw = json.dumps(datos, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        with gzip.open(ruta_celda, "wb", compresslevel=6) as gz:
            gz.write(raw)
        celdas_lista.append([cx, cz])

    # Reemplazar las celdas anteriores solo cuando las nuevas están completas
    if dir_celdas_final.exists():
        shutil.rmtree(dir_celdas_final)
    dir_celdas.rename(dir_celdas_final)

    # Minimapa global comprimido (vías principales/residenciales, manzanas, parques, agua)
    mini_vias = []
    for tipo, _, linea in vias:
        if tipo in ("peatonal", "servicio"):
            continue
        pts = linea_redondeada(linea, decimales=0, simplificar=4.0)
        if pts:
            mini_vias.append([tipo[0], pts])  # p, s, t, r

    mini_manzanas = []
    for poly in manzanas:
        anillo = anillo_redondeado(poly, decimales=0, simplificar=3.5)
        if anillo:
            mini_manzanas.append(anillo)

    mini_verdes = []
    for tipo, _, poly in areas_verdes:
        if poly.area < 400.0:
            continue
        anillo = anillo_redondeado(poly, decimales=0, simplificar=4.5)
        if anillo:
            codigo = {"parque": "p", "plaza": "z", "verde": "v", "cancha": "c", "concha_canchas": "c", "parqueadero": "z", "estacion": "z"}.get(tipo, "v")
            mini_verdes.append([codigo, anillo])

    mini_agua = []
    for poly in aguas:
        if poly.area < 400.0:
            continue
        anillo = anillo_redondeado(poly, decimales=0, simplificar=5.0)
        if anillo:
            mini_agua.append(anillo)

    minimapa = {
        "limites": [
            round(min_cx * celda_m, 1),
            round((max_cx + 1) * celda_m, 1),
            round(min_cz * celda_m, 1),
            round((max_cz + 1) * celda_m, 1),
        ],
        "v": mini_vias,
        "m": mini_manzanas,
        "a": mini_verdes,
        "w": mini_agua,
    }
    raw_mini = json.dumps(minimapa, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    with gzip.open(dir_ciudad / "minimapa.json.gz", "wb", compresslevel=6) as gz:
        gz.write(raw_mini)

    # Manifest del municipio
    manifest = {
        "id": cid,
        "nombre": nombre_ciudad,
        "descripcion": ciudad.get("descripcion", ""),
        "atajo": ciudad.get("atajo", ""),
        "origen": {
            "lat": origen["lat"],
            "lon": origen["lon"],
            "nombre": origen["nombre"],
            "alturaBase": altura_base,
        },
        "proyeccion": {
            "metrosLat": round(proy.metros_lat, 4),
            "metrosLon": round(proy.metros_lon, 4),
            "celda": celda_m,
            "muestrasTerreno": muestras,
        },
        "limites": {
            "minX": round(min_cx * celda_m, 1),
            "maxX": round((max_cx + 1) * celda_m, 1),
            "minZ": round(min_cz * celda_m, 1),
            "maxZ": round((max_cz + 1) * celda_m, 1),
            "minCx": min_cx,
            "maxCx": max_cx,
            "minCz": min_cz,
            "maxCz": max_cz,
        },
        "puntos": puntos_resueltos,
        "estadisticas": {
            "celdas": len(celdas_lista),
            "edificios": edificios_validos,
            "manzanas": len(manzanas),
            "aceras": len(aceras),
            "vias": len(vias),
            "fuentes": conteo_fuentes,
        },
        "generado": datetime.now(timezone.utc).isoformat(),
    }
    (dir_ciudad / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    dt = time.monotonic() - t0
    log(
        f"[{cid}] Terminado en {dt:.1f}s -> "
        f"{len(celdas_lista)} celdas, {edificios_validos} edificios "
        f"(OSM {conteo_fuentes['osm']}, MS {conteo_fuentes['microsoft']}, "
        f"OB {conteo_fuentes['open-buildings']}, relleno {conteo_fuentes['relleno']}), "
        f"{len(manzanas)} manzanas, {len(aceras)} aceras."
    )
    return manifest


def actualizar_indice(cfg: dict[str, Any]) -> None:
    entradas = []
    for ciudad in cfg["ciudades"]:
        cid = ciudad["id"]
        ruta_m = DIR_DATOS / cid / "manifest.json"
        if not ruta_m.exists():
            continue
        m = json.loads(ruta_m.read_text(encoding="utf-8"))
        est = m["estadisticas"]
        entradas.append(
            {
                "id": m["id"],
                "nombre": m["nombre"],
                "descripcion": m.get("descripcion", ""),
                "atajo": m.get("atajo", ""),
                "origen": m["origen"],
                "celdas": est["celdas"],
                "edificios": est["edificios"],
                "manzanas": est["manzanas"],
                "aceras": est["aceras"],
            }
        )

    indice = {
        "nombre": "Casanare 3D",
        "generado": datetime.now(timezone.utc).isoformat(),
        "ciudades": entradas,
    }
    DIR_DATOS.mkdir(parents=True, exist_ok=True)
    (DIR_DATOS / "indice.json").write_text(
        json.dumps(indice, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    log(f"Índice actualizado en {DIR_DATOS / 'indice.json'} ({len(entradas)} municipio(s))")


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Construye la cartografía 3D de Casanare a partir de fuentes abiertas."
    )
    parser.add_argument(
        "--ciudad",
        type=str,
        default=None,
        help="Identificador de municipio a construir (ej. tauramena, aguazul, yopal). Sin valor construye todos.",
    )
    args = parser.parse_args()

    cfg = json.loads(RUTA_CIUDADES.read_text(encoding="utf-8"))
    todas = cfg["ciudades"]
    if args.ciudad:
        objetivo = args.ciudad.strip().lower()
        seleccionadas = [c for c in todas if c["id"].lower() == objetivo]
        if not seleccionadas:
            validas = ", ".join(c["id"] for c in todas)
            print(f"Error: municipio '{args.ciudad}' no existe en ciudades.json. Opciones: {validas}", file=sys.stderr)
            return 1
    else:
        seleccionadas = todas

    DIR_CACHE.mkdir(parents=True, exist_ok=True)
    DIR_DATOS.mkdir(parents=True, exist_ok=True)

    # Calcular recorte global de los municipios de ciudades.json para filtrar Microsoft y Open Buildings una sola vez
    oeste_g = min(c["recorte"]["oeste"] for c in todas) - 0.01
    sur_g = min(c["recorte"]["sur"] for c in todas) - 0.01
    este_g = max(c["recorte"]["este"] for c in todas) + 0.01
    norte_g = max(c["recorte"]["norte"] for c in todas) + 0.01
    bbox_global = (oeste_g, sur_g, este_g, norte_g)

    fuentes = cfg["fuentes"]
    cache_ms = preparar_cache_microsoft(fuentes, bbox_global)
    cache_ob = preparar_cache_open_buildings(fuentes, bbox_global)
    terrarium = MuestreadorTerrarium(fuentes["terrarium"], zoom=int(cfg["zoomElevacion"]))

    for ciudad in seleccionadas:
        construir_municipio(ciudad, cfg, cache_ms, cache_ob, terrarium)
        from ajustar_celdas import ajustar_ciudad
        ajustar_ciudad(ciudad["id"], forzar=True)

    actualizar_indice(cfg)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
