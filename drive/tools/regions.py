"""Map projection and Mapzen Terrarium tile coverage for each city."""
import math
from pathlib import Path

centers = {'Dublin': (-6.26, 53.347), 'Paris': (2.345, 48.856),
           'Moscow': (37.617, 55.752), 'HongKong': (114.17, 22.303)}

class Region:
    def __init__(self, name):
        self.lon, self.lat = centers[name]
        self.east = 111320 * math.cos(math.radians(self.lat))
        self.north = 111100
        self.name = name

    def project(self, node):
        return (round((node.lon-self.lon)*self.east, 1),
                round((self.lat-node.lat)*self.north, 1))

    def tile(self, x, z):
        lat = math.radians(self.lat-z/self.north)
        return ((self.lon+x/self.east+180)/360*4096,
                (1-math.asinh(math.tan(lat))/math.pi)*2048)

    def tiles(self):
        a,b = self.tile(-8300,-8300)
        c,d = self.tile(8300,8300)
        return range(int(a),int(c)+1),range(int(b),int(d)+1)

if __name__ == '__main__':
    import subprocess
    for name in centers:
        cols,rows = Region(name).tiles()
        for x in cols:
            for z in rows:
                path = Path(f'{x}-{z}.png')
                if not path.exists():
                    subprocess.run(['curl','-fsSL','--retry','3','--max-time','35',
                        f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/12/{x}/{z}.png',
                        '-o',str(path)],check=True)
        print(name,len(cols)*len(rows),'tiles',flush=True)

def water_members(source):
    """Retain the way IDs of mapped river banks, including islands."""
    import osmium
    groups = []
    class Water(osmium.SimpleHandler):
        def relation(self, r):
            if r.tags.get('natural')=='water' or r.tags.get('waterway')=='riverbank':
                groups.append([m.ref for m in r.members if m.type=='w'])
    Water().apply_file(source)
    return groups,{i:None for group in groups for i in group}


def water_polygons(groups, banks):
    from shapely import build_area, MultiLineString, box, get_parts
    from shapely.ops import split
    from shapely.geometry import LineString
    bounds = box(-8220,-8220,8220,8220)
    for ids in groups:
        lines = [banks[i] for i in ids if banks[i] and len(banks[i])>1]
        if not lines:
            continue
        shape = build_area(MultiLineString(lines)).intersection(bounds)
        todo = list(get_parts(shape))
        while todo:
            p = todo.pop()
            if p.geom_type!='Polygon' or p.area<15:
                continue
            if p.interiors:
                # The packed format has no holes. Split across an island
                # instead of filling streets and buildings inside its ring.
                x = p.interiors[0].centroid.x
                parts = split(p, LineString([(x,-8300),(x,8300)]))
                if len(parts.geoms)>1:
                    todo.extend(parts.geoms)
                continue
            yield [1,*[round(v*4) for pt in list(p.simplify(.65).exterior.coords)[:-1] for v in pt]]


def road_grades(height, distance):
    """Suppress surface-model roof spikes where they affect driving."""
    import numpy as np
    from scipy.ndimage import grey_opening, gaussian_filter
    road = distance <= 1
    steep = np.hypot(*np.gradient(height, 8)) > .24
    if np.mean(steep[road]) < .01:
        return height
    smooth = gaussian_filter(grey_opening(height, size=17), 4)
    # Bound changes across the carriageway mesh. Propagate cuts and
    # fills only along a connected road strip, never across open water.
    z,x = np.nonzero(distance[1:-1,1:-1] <= 3)
    idx = (z+1)*height.shape[1]+x+1
    grade = np.where(distance<=3,np.maximum(smooth,1.3),np.inf).ravel()
    offsets = np.array([1,-1,height.shape[1],-height.shape[1]])
    neighbors = idx[:,None]+offsets
    for _ in range(80):
        new = np.minimum(grade[idx],np.min(grade[neighbors],axis=1)+1.08)
        if np.array_equal(new,grade[idx]):
            break
        grade[idx]=new
    level = grade.reshape(height.shape)
    surface = np.where(distance<=3,level,smooth)
    weight = np.clip((7-distance)/4,0,1)
    # Blend back to the original coast and mountain slopes away from streets.
    weight[(height<0)&(distance>2)] = 0
    return height*(1-weight)+surface*weight
