"""Pack secondary OSM features from the same sf.pbf used by city.py."""
from collections import Counter
import gzip
import json
import sys

import osmium
from shapely.geometry import LineString, Polygon


region = None

def exact(p):
    if region:
        return region.project(p)
    return (round((p.lon + 122.44)*88100, 1), round((37.76-p.lat)*111000, 1))

def project(p):
    if region:
        return tuple(round(v) for v in exact(p))
    return round((p.lon + 122.44)*88100), round((37.76-p.lat)*111000)


features = []
points = []
street_items = []
shops = []
furniture = {
    'bench': 'bench', 'bicycle_parking': 'bike', 'bicycle_rental': 'bike',
    'waste_basket': 'bin', 'post_box': 'post', 'parking_entrance': 'access'
}
# Sign indices correspond to the same eight generic designs as the atlas.
signs = {'cafe': 2, 'restaurant': 3, 'fast_food': 4, 'bar': 5, 'pub': 5,
         'hotel': 6, 'bakery': 7, 'supermarket': 1, 'convenience': 1}


class Places(osmium.SimpleHandler):
    def node(self, n):
        t = n.tags
        x,z = project(n)
        if max(abs(x),abs(z)) >= 8100 or t.get('location')=='underground':
            return
        if t.get('highway') == 'bus_stop':
            points.append([x,z])
        item = furniture.get(t.get('amenity'))
        if t.get('emergency')=='fire_hydrant':
            item = 'hydrant'
        elif t.get('highway')=='street_lamp':
            item = 'lamp'
        elif t.get('man_made')=='street_cabinet':
            item = 'utility'
        elif t.get('leisure')=='picnic_table':
            item = 'picnic'
        if item:
            street_items.append([item,x,z])
        use = t.get('shop') or t.get('amenity') or t.get('tourism')
        if use in signs or (t.get('shop') and use!='vacant'):
            shops.append([signs.get(use,0),x,z])

    def way(self, w):
        t = w.tags
        if t.get('tunnel') == 'yes' or t.get('location') == 'underground' or (region and t.get('bridge') == 'yes'):
            return
        kind = None
        if t.get('highway') in ('path','footway','pedestrian','cycleway','steps'):
            if t.get('footway') in ('crossing','sidewalk'):
                return
            kind = 'path'
        elif t.get('railway') in ('light_rail','tram','rail'):
            kind = 'rail'
        elif t.get('highway') == 'service':
            kind = 'drive'
        elif t.get('amenity') == 'parking' and t.get('parking','surface') == 'surface':
            kind = 'lot'
        elif t.get('landuse') in ('port','industrial','construction'):
            kind = 'yard'
        elif t.get('natural') in ('sand','beach'):
            kind = 'sand'
        elif t.get('natural') in ('heath','scrub','wood','grassland') or t.get('landuse') in ('meadow','grass','forest'):
            kind = 'lawn'
        elif t.get('leisure') in ('pitch','playground','tennis','golf_course'):
            kind = 'field'
        elif t.get('leisure') == 'marina':
            kind = 'marina'
        if not kind or len(w.nodes)<2:
            return
        pts = [project(n) for n in w.nodes if n.location.valid()]
        if len(pts)<2 or max(map(abs,pts[0]))>8500:
            return
        if kind == 'rail':
            # Use the same decimetre coordinates as the running paths in
            # city.py. Even a very short switch can join two long ways.
            coords = []
            for n in w.nodes:
                if n.location.valid():
                    point = exact(n)
                    if not coords or coords[-1] != point:
                        coords.append(point)
            if len(coords) >= 2:
                features.append([kind, *[v for point in coords for v in point]])
            return
        if kind in ('drive','path'):
            line = LineString(pts).simplify(1.05)
            if line.length<6:
                return
            pts = line.coords
        else:
            if len(pts)<4 or pts[0]!=pts[-1]:
                return
            area = Polygon(pts).simplify(1.4, preserve_topology=False)
            if area.is_empty or area.area<70 or area.geom_type!='Polygon':
                return
            pts = list(area.exterior.coords)[:-1]
        features.append([kind,*[int(n) for p in pts for n in p]])


def write(folder):
    print(len(features),len(points),Counter(p[0] for p in street_items),len(shops),'shop points')
    with gzip.GzipFile(folder+'/places.bin','wb',mtime=0) as f:
        f.write(json.dumps([features,points,street_items,shops],separators=(',',':')).encode())

if __name__ == '__main__':
    Places().apply_file('sf.pbf',locations=True)
    write(sys.argv[1])
