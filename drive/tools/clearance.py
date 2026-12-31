"""Trim building footprints to the actual roadway widths at export time."""
from collections import defaultdict
import gzip
import json
from pathlib import Path
import numpy as np
import shapely as geo


def road_lines(streets):
    # All surface streets and elevated decks. Tunnel interiors are beneath
    # the surface and have dedicated portals in levels.js.
    line = np.array([geo.LineString(np.array(s[6:]).reshape(-1, 2) / 10) for s in streets])
    width = np.array([s[2] / 2 for s in streets])
    return line, width


def polygons(buildings):
    return np.array([geo.Polygon(np.array(b[1:]).reshape(-1, 2) / 4) for b in buildings])


def check(streets, buildings):
    line, width = road_lines(streets)
    base = polygons(buildings)
    if not geo.is_valid(base).all():
        raise ValueError('Invalid packed footprints')
    i, j = geo.STRtree(base).query(line, predicate='dwithin', distance=width + 1.1)
    if len(i):
        raise ValueError(f'{len(i)} buildings in roadway setbacks, first at {streets[i[0]]} {base[j[0]]}')
    print(f'Checked {len(base)} footprints against {len(line)} streets and decks')


def clear_streets(streets, buildings):
    line, width = road_lines(streets)
    base = polygons(buildings)
    # Reserve room for storefront projections as well as a quarter-metre
    # quantization margin. Only intersecting footprints need a boolean cut.
    setback = width + 2.45
    groups = defaultdict(list)
    i, j = geo.STRtree(base).query(line, predicate='dwithin', distance=setback)
    buffers = {}
    for street, building in zip(i, j):
        if street not in buffers:
            buffers[street] = line[street].buffer(setback[street], quad_segs=6)
        groups[building].append(buffers[street])
    valid = geo.is_valid(base)
    output = []
    for k, shape in enumerate(base):
        if valid[k] and k not in groups:
            output.append(buildings[k])
            continue
        if not valid[k]:
            shape = shape.buffer(0)
        if k in groups:
            shape = shape.difference(geo.union_all(groups[k]))
        # Avoid leaving isolated slivers or filling a new hole with a roof.
        # The runtime format stores just one exterior ring per building.
        shape = geo.set_precision(shape.simplify(.18), .25)
        for part in geo.get_parts(shape):
            if part.area < 14 or part.area < .035 * base[k].area or part.interiors:
                continue
            if part.buffer(-.9).is_empty:
                continue
            points = [round(v * 4) for p in list(part.exterior.coords)[:-1] for v in p]
            output.append([buildings[k][0], *points])
    check(streets, output)
    return output


if __name__ == '__main__':
    with gzip.open(Path(__file__).resolve().parents[1] / 'city.bin') as f:
        streets, buildings, *_ = json.load(f)
    check(streets, buildings)
