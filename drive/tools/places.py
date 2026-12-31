"""Pack secondary OSM features from the same sf.pbf used by city.py."""
from collections import Counter
import gzip
import json
import sys

import osmium
from shapely.geometry import LineString, Polygon


def project(p):
    return round((p.lon + 122.44)*88100), round((37.76-p.lat)*111000)


features = []
points = []


class Places(osmium.SimpleHandler):
    def node(self, n):
        if n.tags.get('highway') == 'bus_stop':
            x,z = project(n)
            if max(abs(x),abs(z)) < 8100:
                points.append([x,z])

    def way(self, w):
        t = w.tags
        if t.get('tunnel') == 'yes' or t.get('location') == 'underground':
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
        if kind in ('drive','rail','path'):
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


Places().apply_file('sf.pbf',locations=True)
print(Counter(p[0] for p in features),len(points),'bus stops')
with gzip.GzipFile(sys.argv[1]+'/places.bin','wb',mtime=0) as f:
    f.write(json.dumps([features,points],separators=(',',':')).encode())
