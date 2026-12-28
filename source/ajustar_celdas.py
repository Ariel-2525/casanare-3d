#!/usr/bin/env python3
"""Ajuste de celdas ya generadas: áreas fuera de la calzada y edificios alineados a su manzana.

Se ejecuta al final de construir.py y también puede aplicarse sobre public/datos:
    python3 source/ajustar_celdas.py [--ciudad aguazul]
"""
from __future__ import annotations

import argparse
import gzip
import json
import math
import re
import sys
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

from shapely import affinity
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import nearest_points, polygonize, unary_union
from shapely.strtree import STRtree

RAIZ = Path(__file__).resolve().parent.parent
DIR_DATOS = RAIZ / "public" / "datos"
VERSION_AJUSTE = 1

ANCHO_VIA = {"primaria": 10.6, "secundaria": 8.8, "terciaria": 7.4, "residencial": 6.2, "servicio": 4.4}
ANCHO_ACERA = 1.85

SINGULARES = re.compile(
    r"iglesia|catedral|parroquia|capilla|templo|coliseo|estadio|centro comercial|terminal|hospital|"
    r"clinica|alcaldia|gobernacion|plaza|concha|colegio|universidad|institucion|polideportivo|"
    r"teatro|museo|aeropuerto|mercado|centro de|escuela|batallon|club"
)

AREA_MAX = 900.0
DESVIO_MIN = math.radians(3.0)
DESVIO_MAX_MANZANA = math.radians(30.0)
DESVIO_MAX_LIBRE = math.radians(10.0)


def normalizar(t: str) -> str:
    t = unicodedata.normalize("NFD", t or "")
    return "".join(c for c in t if unicodedata.category(c) != "Mn").lower()


def poligono(anillo) -> Polygon | None:
    if not anillo or len(anillo) < 3:
        return None
    p = Polygon(anillo)
    if not p.is_valid:
        p = p.buffer(0)
    if p.is_empty:
        return None
    if p.geom_type != "Polygon":
        partes = [g for g in getattr(p, "geoms", []) if g.geom_type == "Polygon"]
        if not partes:
            return None
        p = max(partes, key=lambda g: g.area)
    return p


def piezas(geom, area_min=1.0) -> list[Polygon]:
    if geom is None or geom.is_empty:
        return []
    if geom.geom_type == "Polygon":
        return [geom] if geom.area >= area_min else []
    out = []
    for g in getattr(geom, "geoms", []):
        out.extend(piezas(g, area_min))
    return out


def sin_huecos(p: Polygon, area_min=2.0, nivel=0) -> list[Polygon]:
    if not p.interiors:
        return [p]
    x0, z0, x1, z1 = p.bounds
    c = p.interiors[0].centroid
    if nivel > 8:
        return []
    if x1 - x0 >= z1 - z0:
        cajas = [box(x0 - 1, z0 - 1, c.x, z1 + 1), box(c.x, z0 - 1, x1 + 1, z1 + 1)]
    else:
        cajas = [box(x0 - 1, z0 - 1, x1 + 1, c.y), box(x0 - 1, c.y, x1 + 1, z1 + 1)]
    out = []
    for cj in cajas:
        for q in piezas(p.intersection(cj), area_min):
            out.extend(sin_huecos(q, area_min, nivel + 1))
    return out


def anillo(p: Polygon, simplificar=0.2) -> list[list[float]] | None:
    q = p.simplify(simplificar, preserve_topology=True) if simplificar else p
    if q.is_empty or q.geom_type != "Polygon":
        q = p
    pts = []
    for x, z in list(q.exterior.coords)[:-1]:
        pt = [round(x, 1), round(z, 1)]
        if not pts or pts[-1] != pt:
            pts.append(pt)
    if len(pts) > 1 and pts[0] == pts[-1]:
        pts.pop()
    return pts if len(pts) >= 3 else None


class Indice:
    def __init__(self, geoms):
        self.geoms = list(geoms)
        self.tree = STRtree(self.geoms) if self.geoms else None

    def cerca(self, g):
        return [int(i) for i in self.tree.query(g)] if self.tree is not None else []


def red_vial(celdas, celda_m):
    """Segmentos de vía vehicular recortados a su propia celda, sin duplicar el solape."""
    segs, anchos = [], []
    for (cx, cz), d in celdas.items():
        caja = box(cx * celda_m, cz * celda_m, (cx + 1) * celda_m, (cz + 1) * celda_m)
        for tipo, _, pts in d.get("v", []):
            if tipo not in ANCHO_VIA or len(pts) < 2:
                continue
            g = LineString(pts).intersection(caja)
            for ln in getattr(g, "geoms", [g]):
                if ln.geom_type != "LineString" or ln.length < 0.2:
                    continue
                segs.append(ln)
                anchos.append(ANCHO_VIA[tipo])
    return segs, anchos


def despejar_calzada(celdas, segs, anchos):
    """Retira de las áreas y aceras cualquier resto que invada la calzada."""
    calzadas = [s.buffer(w / 2 + 0.6, quad_segs=4) for s, w in zip(segs, anchos)]
    idx = Indice(calzadas)
    tocadas = 0
    for d in celdas.values():
        aceras = [p for p in (poligono(a) for a in d.get("k", [])) if p is not None]
        ia = Indice(aceras)
        edificios = [p for p in (poligono(e[1]) for e in d.get("e", [])) if p is not None]
        ie = Indice(edificios)
        nuevas = []
        for tipo, an in d.get("a", []):
            p = poligono(an)
            if p is None:
                continue
            recortes = [calzadas[i] for i in idx.cerca(p) if calzadas[i].intersects(p)]
            if tipo in ("parque", "verde"):
                # El pasto queda detrás del andén, que conserva su propia altura.
                recortes += [aceras[i] for i in ia.cerca(p) if aceras[i].intersects(p)]
                # Una zona con muchas construcciones no se eleva como meseta.
                ocupado = sum(edificios[i].intersection(p).area for i in ie.cerca(p) if edificios[i].intersects(p))
                if tipo == "verde" and ocupado > 0.25 * p.area:
                    recortes += [edificios[i].buffer(0.5) for i in ie.cerca(p) if edificios[i].intersects(p)]
            if not recortes:
                nuevas.append([tipo, an])
                continue
            union = unary_union(recortes)
            resto = p.difference(union).buffer(-0.25, quad_segs=1).buffer(0.25, quad_segs=1).intersection(p).difference(union)
            for q in piezas(resto, 8.0):
                for r in sin_huecos(q, 8.0):
                    a2 = anillo(r, 0.3)
                    if a2:
                        nuevas.append([tipo, a2])
            tocadas += 1
        d["a"] = nuevas

        aguas = []
        for an in d.get("w", []):
            p = poligono(an)
            if p is None:
                continue
            recortes = [calzadas[i] for i in idx.cerca(p) if calzadas[i].intersects(p)]
            if not recortes:
                aguas.append(an)
                continue
            for q in piezas(p.difference(unary_union(recortes)), 8.0):
                for r in sin_huecos(q, 8.0):
                    a2 = anillo(r, 0.3)
                    if a2:
                        aguas.append(a2)
        d["w"] = aguas

        estricto = idx
        aceras_n = []
        for an in d.get("k", []):
            p = poligono(an)
            if p is None:
                continue
            cerca = [i for i in estricto.cerca(p)]
            choques = [segs[i].buffer(anchos[i] / 2 - 0.15, quad_segs=3) for i in cerca]
            choques = [c for c in choques if c.intersects(p) and c.intersection(p).area > 0.05]
            if not choques:
                aceras_n.append(an)
                continue
            for q in piezas(p.difference(unary_union(choques)), 4.0):
                for r in sin_huecos(q, 4.0):
                    a2 = anillo(r, 0.2)
                    if a2:
                        aceras_n.append(a2)
        d["k"] = aceras_n
    return tocadas


def angulo_rect(p: Polygon) -> float:
    r = list(p.minimum_rotated_rectangle.exterior.coords)
    a, b, c = r[0], r[1], r[2]
    if math.dist(b, c) > math.dist(a, b):
        a, b = b, c
    return math.atan2(b[1] - a[1], b[0] - a[0])


def desvio(desde: float, hacia: float) -> float:
    """Giro mínimo, entre -45° y 45°, para alinear dos direcciones ortogonales."""
    d = (hacia - desde) % (math.pi / 2)
    return d - math.pi / 2 if d > math.pi / 4 else d


def orientacion_dominante(p: Polygon) -> tuple[float, float]:
    """Dirección modal de los bordes de una manzana y su coherencia."""
    sx = sy = tot = 0.0
    cs = list(p.exterior.coords)
    for a, b in zip(cs, cs[1:]):
        l = math.dist(a, b)
        t = 4 * math.atan2(b[1] - a[1], b[0] - a[0])
        sx += l * math.cos(t)
        sy += l * math.sin(t)
        tot += l
    return math.atan2(sy, sx) / 4, (math.hypot(sx, sy) / tot if tot else 0)


def direccion_via(ln: LineString, pt: Point):
    s = ln.project(pt)
    a = ln.interpolate(max(0.0, s - 8))
    b = ln.interpolate(min(ln.length, s + 8))
    if a.distance(b) < 2:
        cs = ln.coords
        return math.atan2(cs[-1][1] - cs[0][1], cs[-1][0] - cs[0][0]), 0.0
    ang = math.atan2(b.y - a.y, b.x - a.x)
    # Curvatura alrededor del frente.
    a2 = ln.interpolate(max(0.0, s - 20))
    m = ln.interpolate(s)
    b2 = ln.interpolate(min(ln.length, s + 20))
    curva = 0.0
    if a2.distance(m) > 5 and m.distance(b2) > 5:
        t1 = math.atan2(m.y - a2.y, m.x - a2.x)
        t2 = math.atan2(b2.y - m.y, b2.x - m.x)
        curva = abs((t2 - t1 + math.pi) % (2 * math.pi) - math.pi)
    return ang, curva


def alinear_edificios(celdas, segs, anchos):
    lista, refs = [], []
    for d in celdas.values():
        for e in d.get("e", []):
            p = poligono(e[1])
            if p is None:
                continue
            lista.append(p)
            refs.append(e)

    # Manzanas cerradas reconstruidas desde la red vial.
    red = unary_union(segs)
    manzanas = [m for m in polygonize(red) if 250 < m.area < 120000]
    im = Indice(manzanas)
    dom = [orientacion_dominante(m) for m in manzanas]

    principales = [i for i, w in enumerate(anchos) if w > 5]
    iv = Indice([segs[i] for i in principales])
    calzada = [s.buffer(w / 2 + 1.2, quad_segs=2) for s, w in zip(segs, anchos)]
    ic = Indice(calzada)
    ie = Indice(lista)
    actual = list(lista)

    exclusion = []
    for d in celdas.values():
        for t, an in d.get("a", []):
            if t in ("cancha", "concha_canchas", "plaza", "parqueadero", "estacion"):
                p = poligono(an)
                if p is not None:
                    exclusion.append(p)
        for an in d.get("w", []):
            p = poligono(an)
            if p is not None:
                exclusion.append(p)
    ix = Indice(exclusion)

    def choque_via(g):
        return sum(calzada[j].intersection(g).area for j in ic.cerca(g) if calzada[j].intersects(g))

    def vecinos(i, g):
        return [j for j in ie.cerca(g.buffer(4.0)) if j != i]

    # Asignación de cada edificio a su manzana y a la calle de enfrente.
    info = []
    for i, p in enumerate(lista):
        c = p.centroid
        m_id = next((j for j in im.cerca(c) if manzanas[j].contains(c)), None)
        cand = iv.cerca(c.buffer(45))
        if not cand:
            info.append((c, m_id, None, 0))
            continue
        k = min(cand, key=lambda j: iv.geoms[j].distance(c))
        vi = principales[k]
        info.append((c, m_id, vi, segs[vi].distance(c) - anchos[vi] / 2))

    # Paramento de cada frente de manzana: mediana de los retiros existentes.
    frentes: dict[tuple[int, int], list[float]] = {}
    retiro = [None] * len(lista)
    for i, p in enumerate(lista):
        c, m_id, vi, dist = info[i]
        if m_id is None or vi is None:
            continue
        r = segs[vi].distance(p) - anchos[vi] / 2
        retiro[i] = r
        if 0 <= r < 12:
            frentes.setdefault((m_id, vi), []).append(r)
    paramento = {}
    for k, rs in frentes.items():
        if len(rs) >= 2:
            rs.sort()
            paramento[k] = max(ANCHO_ACERA + 0.1, rs[len(rs) // 2])

    ajustados = 0
    por_fuente: dict[str, int] = {}
    for i, p in enumerate(lista):
        meta = refs[i][2] if len(refs[i]) > 2 else {}
        uso = meta.get("u", "")
        if uso == "Equipamiento" or SINGULARES.search(normalizar(meta.get("n", ""))):
            continue
        area = p.area
        if area < 16 or area > AREA_MAX:
            continue
        rect = p.minimum_rotated_rectangle
        if rect.geom_type != "Polygon" or area / rect.area < 0.86:
            continue
        if len(p.simplify(0.3).exterior.coords) > 9:
            continue
        c, m_id, vi, dist = info[i]
        if vi is None:
            continue
        via = segs[vi]
        ang_via, curva = direccion_via(via, c)
        if curva > math.radians(8):
            continue
        propio = angulo_rect(p)

        if m_id is not None:
            dom_ang, coh = dom[m_id]
            objetivo = ang_via if retiro[i] < 18 else dom_ang
            if retiro[i] >= 18 and coh < 0.6:
                continue
            giro = desvio(propio, objetivo)
            limite = DESVIO_MAX_MANZANA
        else:
            if dist > 30:
                continue
            giro = desvio(propio, ang_via)
            limite = DESVIO_MAX_LIBRE
        if abs(giro) < DESVIO_MIN or abs(giro) > limite:
            continue

        nuevo = affinity.rotate(p, giro, origin=c, use_radians=True)

        # Frentes: acercar suavemente a la línea de paramento de la cuadra.
        if m_id is not None and (m_id, vi) in paramento and retiro[i] < 12:
            r_n = via.distance(nuevo) - anchos[vi] / 2
            delta = paramento[(m_id, vi)] - r_n
            delta = max(-1.5, min(1.5, delta))
            q = nearest_points(via, c)[0]
            dx, dz = c.x - q.x, c.y - q.y
            ln = math.hypot(dx, dz)
            if ln > 0.1 and abs(delta) > 0.15:
                nuevo = affinity.translate(nuevo, dx / ln * delta, dz / ln * delta)

        base_via = choque_via(p)
        vec = vecinos(i, nuevo)
        base_ov = {j: actual[j].intersection(p).area for j in vec}

        def valido(g):
            if choque_via(g) > base_via + 0.05:
                return False
            for j in vec:
                o = actual[j]
                if g.intersects(o) and g.intersection(o).area > base_ov[j] + 0.2:
                    return False
            for j in ix.cerca(g):
                if g.intersection(exclusion[j]).area > p.intersection(exclusion[j]).area + 0.5:
                    return False
            return True

        elegido = None
        for escala, g0 in ((1.0, nuevo), (1.0, affinity.rotate(p, giro, origin=c, use_radians=True))):
            for s in (escala, 0.96, 0.92):
                g = g0 if s == 1.0 else affinity.scale(g0, s, s, origin=g0.centroid)
                a2 = anillo(g, 0)
                g2 = poligono(a2) if a2 else None
                if g2 is not None and g2.area > area * 0.8 and valido(g2):
                    elegido = (g2, a2)
                    break
            if elegido:
                break
        if not elegido:
            continue
        actual[i] = elegido[0]
        refs[i][1] = elegido[1]
        ajustados += 1
        f = meta.get("f", "?")
        por_fuente[f] = por_fuente.get(f, 0) + 1
    return ajustados, len(lista), por_fuente


def ajustar_ciudad(cid: str, forzar=False) -> dict | None:
    dir_c = DIR_DATOS / cid
    ruta_m = dir_c / "manifest.json"
    man = json.loads(ruta_m.read_text(encoding="utf-8"))
    if man.get("ajuste") == VERSION_AJUSTE and not forzar:
        print(f"[{cid}] Ya ajustada.")
        return None
    celda_m = man["proyeccion"]["celda"]
    celdas, rutas = {}, {}
    for f in sorted((dir_c / "celdas").glob("*.json.gz")):
        d = json.loads(gzip.decompress(f.read_bytes()))
        k = (d["cx"], d["cz"])
        celdas[k] = d
        rutas[k] = f
    segs, anchos = red_vial(celdas, celda_m)
    vistos = {}
    for d in celdas.values():
        for t, _, pts in d.get("v", []):
            if t in ANCHO_VIA and len(pts) > 1:
                vistos[(t, tuple(map(tuple, pts)))] = (LineString(pts), ANCHO_VIA[t])
    completos = list(vistos.values())
    areas = despejar_calzada(celdas, [s for s, _ in completos], [w for _, w in completos])
    ajustados, total, por_fuente = alinear_edificios(celdas, segs, anchos)
    for k, d in celdas.items():
        raw = json.dumps(d, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        rutas[k].write_bytes(gzip.compress(raw, compresslevel=6, mtime=0))
    man["ajuste"] = VERSION_AJUSTE
    man["estadisticas"]["edificiosAlineados"] = ajustados
    man["generado"] = datetime.now(timezone.utc).isoformat()
    ruta_m.write_text(json.dumps(man, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[{cid}] Áreas despejadas: {areas}. Edificios alineados: {ajustados}/{total} {por_fuente}", flush=True)
    from naturaleza import naturaleza_ciudad
    naturaleza_ciudad(cid, forzar=True)
    return {"areas": areas, "ajustados": ajustados, "total": total, "fuentes": por_fuente}


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ciudad")
    ap.add_argument("--forzar", action="store_true")
    a = ap.parse_args()
    indice = json.loads((DIR_DATOS / "indice.json").read_text(encoding="utf-8"))
    for c in indice["ciudades"]:
        if not a.ciudad or c["id"] == a.ciudad:
            ajustar_ciudad(c["id"], a.forzar)
    return 0


if __name__ == "__main__":
    sys.exit(main())
