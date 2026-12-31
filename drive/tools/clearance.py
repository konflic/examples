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


def dry_land(buildings, parks, height):
    # Reject the full footprint if any overlapping terrain cell has a
    # low corner. This covers edges and interiors of long warehouses even
    # when both ends are on land. Allow room for projecting frontage.
    base = polygons(buildings)
    wet = np.round(height * 10) < 2
    cells = wet[1:, 1:] | wet[1:, :-1] | wet[:-1, 1:] | wet[:-1, :-1]
    rejected = set()
    for i, (x, z, X, Z) in enumerate(geo.bounds(base)):
        a, b = max(0, int((x-2)//8)+1024), max(0, int((z-2)//8)+1024)
        section = cells[b:int((Z+2)//8)+1025, a:int((X+2)//8)+1025]
        if section.any():
            row, col = np.nonzero(section)
            u, v = (col+a-1024)*8, (row+b-1024)*8
            if geo.intersects(base[i], geo.box(u-2, v-2, u+10, v+10)).any():
                rejected.add(i)
    # Lakes and basins painted above sea level also need clearance.
    water = polygons([p for p in parks if p[0]])
    if len(water):
        i, _ = geo.STRtree(water).query(base, predicate='intersects')
        rejected.update(i)
    print(f'Excluded {len(rejected)} waterfront and inland water footprints')
    return [p for i, p in enumerate(buildings) if i not in rejected]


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


def pack(folder, streets, buildings, parks, trees, height):
    buildings = dry_land(clear_streets(streets, buildings), parks, height)
    with gzip.GzipFile(Path(folder)/'city.bin','wb',mtime=0) as f:
        f.write(json.dumps([streets,buildings,parks,trees],separators=(',',':')).encode())
    print(len(streets),len(buildings),len(parks),len(trees),float(geo.length(road_lines(streets)[0]).sum())/1000,'km')


if __name__ == '__main__':
    import sys
    if len(sys.argv)==3:
        folder=Path(sys.argv[1])
        with gzip.open(folder / 'height.bin') as f:
            grid = np.frombuffer(f.read(), dtype='<i2').cumsum().reshape(2049, 2049) * .1
        with open(sys.argv[2]) as f:
            pack(folder, *json.load(f), grid)
        sys.exit()
    with gzip.open(Path(__file__).resolve().parents[1] / 'city.bin') as f:
        streets, buildings, parks, _ = json.load(f)
    with gzip.open(Path(__file__).resolve().parents[1] / 'height.bin') as f:
        grid = np.frombuffer(f.read(), dtype='<i2').cumsum().reshape(2049, 2049) * .1
    if len(dry_land(buildings, parks, grid)) != len(buildings):
        raise ValueError('Packed buildings over water')
    check(streets, buildings)
