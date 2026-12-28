#!/usr/bin/env python3
"""Riberas para la naturaleza: despeja el agua tapada por pasto y marca orillas y moriches.

    python3 source/naturaleza.py [--ciudad aguazul]

Cada celda con agua guarda `rb` (hábitat):
    o: [[x, z, nx, nz, clase, fondo, ribera], ...] puntos de orilla; la normal (nx, nz) sale del agua.
       clase 0 río, 1 caño, 2 laguna. `fondo` es el agua libre hacia dentro y `ribera` la tierra
       libre hacia fuera, ambas en metros.
    p: [[x, z, escala], ...] palmas de moriche de las riberas de los ríos.
"""
from __future__ import annotations

import argparse
import gzip
import json
import math
import random
import sys
from datetime import datetime, timezone

from shapely.geometry import LineString, Point, box
from shapely.ops import unary_union
from shapely.prepared import prep

from ajustar_celdas import ANCHO_VIA, DIR_DATOS, Indice, anillo, piezas, poligono, sin_huecos

VERSION_NATURALEZA = 1
RIO, CANO, LAGUNA = 0, 1, 2
PASO_ORILLA = 9.0


def alcance_libre(ok, x, z, nx, nz, maximo, paso=1.0):
    d = 0.0
    while d < maximo and ok(x + nx * (d + paso), z + nz * (d + paso)):
        d += paso
    return d


def clasificar(g) -> int:
    ancho = 2 * g.area / max(g.length, 1)
    caja = g.minimum_rotated_rectangle
    if caja.geom_type != "Polygon":
        return CANO
    cs = list(caja.exterior.coords)
    l1, l2 = math.dist(cs[0], cs[1]), math.dist(cs[1], cs[2])
    alargue = max(l1, l2) / max(min(l1, l2), 0.1)
    relleno = g.area / max(caja.area, 1)
    if relleno > 0.55 and alargue < 3.2 and ancho > 4.0:
        return LAGUNA
    return RIO if ancho >= 14 else CANO


def preparar(celdas, celda_m):
    aguas, vias, senderos, edificios, prohibidos, manzanas, verdes = [], [], [], [], [], [], []
    for d in celdas.values():
        aguas += [p for p in map(poligono, d.get("w", [])) if p is not None]
        for t, _, pts in d.get("v", []):
            if len(pts) < 2:
                continue
            if t in ANCHO_VIA:
                vias.append(LineString(pts).buffer(ANCHO_VIA[t] / 2, quad_segs=2))
            else:
                senderos.append(LineString(pts).buffer(1.6, quad_segs=1))
        edificios += [p for p in (poligono(e[1]) for e in d.get("e", [])) if p is not None]
        prohibidos += [p for p in map(poligono, d.get("k", [])) if p is not None]
        manzanas += [p for p in map(poligono, d.get("m", [])) if p is not None]
        verdes += [p for p in (poligono(a) for t, a in d.get("a", []) if t in ("verde", "parque")) if p is not None]
        prohibidos += [p for p in (poligono(a) for t, a in d.get("a", []) if t not in ("verde", "parque")) if p is not None]
    if not aguas:
        return {}

    # Los puentes parten un mismo río: se unen los tramos para clasificarlo entero.
    unido = unary_union([a.buffer(0.4, quad_segs=1) for a in aguas])
    grupos = piezas(unary_union([a.buffer(9, quad_segs=1) for a in piezas(unido)]))
    clases, cuerpos = [], []
    iu = piezas(unido)
    iiu = Indice(iu)
    for g in grupos:
        partes = [iu[i] for i in iiu.cerca(g) if g.contains(iu[i].representative_point())]
        if not partes:
            continue
        propias = [clasificar(p) for p in partes]
        if all(k == LAGUNA for k in propias):
            for p in partes:
                cuerpos.append(p)
                clases.append(LAGUNA)
            continue
        cuerpo = unary_union(partes)
        cuerpos.append(cuerpo)
        k = clasificar(cuerpo)
        clases.append(k if k != LAGUNA else CANO)
    icu = Indice(cuerpos)

    iv, isd, ie, ip = Indice(vias), Indice(senderos), Indice(edificios), Indice(prohibidos)

    def toca(idx, x, z, r=0.0):
        q = Point(x, z).buffer(r, quad_segs=2) if r > 0 else Point(x, z)
        return any(idx.geoms[i].intersects(q) for i in idx.cerca(q))

    im, ive = Indice(manzanas), Indice(verdes)

    def predio(x, z):
        # Dentro de una manzana urbana, el terreno junto a una construcción es predio privado.
        if not toca(im, x, z):
            return False
        return toca(ie, x, z, 2.5) or (not toca(ive, x, z) and toca(ie, x, z, 10))

    agua_total = prep(unary_union(aguas))
    cuenta = {"ribera": 0, "moriches": 0, "areas": 0, "clases": [clases.count(k) for k in (RIO, CANO, LAGUNA)]}
    for (cx, cz), d in celdas.items():
        d.pop("rb", None)
        propias = [p for p in map(poligono, d.get("w", [])) if p is not None]
        caja = box(cx * celda_m, cz * celda_m, (cx + 1) * celda_m, (cz + 1) * celda_m)
        cerca_agua = caja.buffer(24)
        vecinas = [cuerpos[i] for i in icu.cerca(cerca_agua)]
        if not vecinas:
            continue
        # El pasto y los parques se abren alrededor del agua.
        tapas = propias
        nuevas = []
        for t, an in d.get("a", []):
            p = poligono(an) if tapas and t in ("verde", "parque", "plaza") else None
            cortes = [w for w in tapas if p is not None and w.intersects(p) and w.intersection(p).area > 1.0]
            if not cortes:
                nuevas.append([t, an])
                continue
            cuenta["areas"] += 1
            for q in piezas(p.difference(unary_union(cortes)), 6.0):
                for r in sin_huecos(q, 6.0):
                    a2 = anillo(r, 0.25)
                    if a2:
                        nuevas.append([t, a2])
        d["a"] = nuevas
        if not propias:
            continue

        # Un mismo cauce puede venir duplicado: se funde en una sola lámina.
        fundida = unary_union(propias)
        if fundida.area < sum(p.area for p in propias) - 0.5 or len(propias) > 1:
            nuevas_w = []
            for q in piezas(fundida, 8.0):
                for r in sin_huecos(q, 8.0):
                    a2 = anillo(r, 0.25)
                    if a2:
                        nuevas_w.append(a2)
            d["w"] = nuevas_w

        local_agua = unary_union([v.intersection(cerca_agua) for v in vecinas])
        mojado = prep(local_agua.buffer(-0.4, quad_segs=1))
        tierra_ok = lambda x, z: not toca(iv, x, z, 1.2) and not toca(ie, x, z, 2.0) and not toca(isd, x, z) and not toca(ip, x, z) and not predio(x, z) and not mojado.contains(Point(x, z)) and not agua_total.contains(Point(x, z))
        agua_ok = lambda x, z: mojado.contains(Point(x, z))

        rng = random.Random(f"{cx}:{cz}:ribera")
        orillas, moriches = [], []
        for i in icu.cerca(caja):
            clase = clases[i]
            borde = cuerpos[i].boundary.intersection(caja)
            for ln in getattr(borde, "geoms", [borde]):
                if ln.geom_type != "LineString" or ln.length < 2:
                    continue
                s = rng.uniform(0, min(PASO_ORILLA, ln.length))
                while s < ln.length:
                    q = ln.interpolate(s)
                    a = ln.interpolate(max(0, s - 3))
                    b = ln.interpolate(min(ln.length, s + 3))
                    s += PASO_ORILLA * rng.uniform(0.75, 1.25)
                    tx, tz = b.x - a.x, b.y - a.y
                    tl = math.hypot(tx, tz)
                    if tl < 0.5:
                        continue
                    nx, nz = -tz / tl, tx / tl
                    if mojado.contains(Point(q.x + nx * 1.2, q.y + nz * 1.2)):
                        nx, nz = -nx, -nz
                    if not mojado.contains(Point(q.x - nx * 1.2, q.y - nz * 1.2)) or mojado.contains(Point(q.x + nx * 1.2, q.y + nz * 1.2)):
                        continue
                    # Los cortes junto a puentes y calzadas no son orilla natural.
                    if toca(iv, q.x, q.y, 4.0):
                        continue
                    fondo = alcance_libre(agua_ok, q.x, q.y, -nx, -nz, 24, 1.0)
                    if fondo < 2:
                        continue
                    ribera = alcance_libre(tierra_ok, q.x, q.y, nx, nz, 14, 1.0) if not mojado.contains(Point(q.x + nx, q.y + nz)) else 0.0
                    orillas.append([round(q.x, 1), round(q.y, 1), round(nx, 2), round(nz, 2), clase, int(fondo), int(ribera)])

                    if clase != RIO or ribera < 3:
                        continue
                    # Grupos irregulares de moriche, separados de la orilla a distintas distancias.
                    grupo = 0.5 + 0.5 * math.sin(q.x * 0.045 + q.y * 0.031)
                    if rng.random() > 0.04 + 0.3 * grupo * grupo:
                        continue
                    for _ in range(1 if rng.random() < 0.6 else 2):
                        dd = rng.uniform(2.0, min(ribera, 12.0))
                        lat = rng.uniform(-5, 5)
                        mx = q.x + nx * dd - nz * lat
                        mz = q.y + nz * dd + nx * lat
                        if not caja.contains(Point(mx, mz)):
                            continue
                        if any((mx - o[0]) ** 2 + (mz - o[1]) ** 2 < 16 for o in moriches):
                            continue
                        if local_agua.distance(Point(mx, mz)) < 1.5 or not tierra_ok(mx, mz) or toca(iv, mx, mz, 5.0) or toca(ie, mx, mz, 4.0) or toca(ip, mx, mz, 1.5) or toca(im, mx, mz, 1.0):
                            continue
                        moriches.append([round(mx, 1), round(mz, 1), round(rng.uniform(0.65, 1.4), 2)])
        if orillas or moriches:
            d["rb"] = {"o": orillas, "p": moriches}
            cuenta["ribera"] += len(orillas)
            cuenta["moriches"] += len(moriches)
    return cuenta


def naturaleza_ciudad(cid: str, forzar=False):
    dir_c = DIR_DATOS / cid
    ruta_m = dir_c / "manifest.json"
    man = json.loads(ruta_m.read_text(encoding="utf-8"))
    if man.get("naturaleza") == VERSION_NATURALEZA and not forzar:
        print(f"[{cid}] Riberas ya preparadas.")
        return None
    celdas, rutas = {}, {}
    for f in sorted((dir_c / "celdas").glob("*.json.gz")):
        d = json.loads(gzip.decompress(f.read_bytes()))
        k = (d["cx"], d["cz"])
        celdas[k] = d
        rutas[k] = f
    cuenta = preparar(celdas, man["proyeccion"]["celda"])
    for k, d in celdas.items():
        raw = json.dumps(d, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        gz = gzip.compress(raw, compresslevel=6, mtime=0)
        if gz != rutas[k].read_bytes():
            rutas[k].write_bytes(gz)
    man["naturaleza"] = VERSION_NATURALEZA
    man["generado"] = datetime.now(timezone.utc).isoformat()
    ruta_m.write_text(json.dumps(man, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"[{cid}] {cuenta}", flush=True)
    return cuenta


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--ciudad")
    ap.add_argument("--forzar", action="store_true")
    a = ap.parse_args()
    sys.stdout.reconfigure(line_buffering=True)
    indice = json.loads((DIR_DATOS / "indice.json").read_text(encoding="utf-8"))
    for c in indice["ciudades"]:
        if not a.ciudad or c["id"] == a.ciudad:
            naturaleza_ciudad(c["id"], a.forzar)
    return 0


if __name__ == "__main__":
    sys.exit(main())
