"""Pack a city PBF and Terrarium z12 tiles. Run in source data directory."""
import gzip, json, math, re, sys
from collections import Counter
from clearance import pack
import osmium
import places
from regions import Region
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, map_coordinates, distance_transform_edt
from shapely.geometry import LineString, Polygon

region = Region(sys.argv[2]) if len(sys.argv)>2 else None
source = region.name+'.pbf' if region else 'sf.pbf'
places.region = region
extras = places.Places()
Path(sys.argv[1]).mkdir(parents=True,exist_ok=True)

def project(node):
    if region:
        return region.project(node)
    return round((node.lon + 122.44)*88100, 1), round((37.76-node.lat)*111000, 1)

classes = dict(motorway=9, trunk=8, primary=7, secondary=6, tertiary=5,
               residential=4, unclassified=3, living_street=2, service=1)
roads, buildings, parks, lights, trees = [], [], [], set(), []
degree = Counter()
bridges, tunnels, rail = {}, [], []
# Surface stretches of Muni and the Peninsula corridor, ordered by direction.
routes = {331003151:'F',160305461:'F',122595702:'E',706534251:'E',
          142961070:'C',144783747:'C',685523690:'T',145486768:'T',
          401138586:'N',158628364:'N',119709558:'Caltrain',8920472:'Caltrain',
          639288326:'Caltrain',389800281:'Caltrain'}
bores = {8921175:9,26938250:9,417099350:13,23874453:7.25,59766608:7.25}
if region:
    routes,bores = {},{}
    from regions import water_members, water_polygons
    groups,banks = water_members(source)

class Extract(osmium.SimpleHandler):
    def node(self, n):
        if region:
            extras.node(n)
        if n.tags.get('highway') == 'traffic_signals':
            lights.add(project(n))
        if n.tags.get('natural') == 'tree':
            x,z = project(n)
            if max(abs(x),abs(z)) < 8100:
                trees.append([round(x),round(z)])

    def way(self, w):
        if region:
            if len(w.nodes)<2 or not w.nodes[0].location.valid():
                return
            if w.id in banks:
                banks[w.id]=[project(n) for n in w.nodes if n.location.valid()]
            if max(map(abs, project(w.nodes[0])))>8250:
                return
            extras.way(w)
        t = w.tags
        if region and t.get('railway') in ('tram','light_rail') and t.get('bridge')!='yes' and t.get('tunnel')!='yes' and t.get('location')!='underground':
            pts = []
            for n in w.nodes:
                if n.location.valid():
                    point = project(n)
                    if not pts or point!=pts[-1]:
                        pts.append(point)
            if len(pts)>1 and LineString(pts).length>300 and not t.get('service'):
                rail.append(['T',pts])
        kind = t.get('highway','')
        road = classes.get(kind, 3 if kind.endswith('_link') else 0)
        house = 'building' in t and t['building'] != 'no'
        green = t.get('leisure') in ('park','garden','golf_course','pitch') or t.get('landuse') in ('grass','forest','recreation_ground','cemetery') or t.get('natural') in ('wood','scrub','grassland','water')
        if not (road or house or green or w.id in bores or w.id in routes) or len(w.nodes)<2:
            return
        coords = [project(n) for n in w.nodes if n.location.valid()]
        if not coords or max(map(abs, coords[0])) > 8250:
            return
        if w.id in routes:
            rail.append([routes[w.id],coords])
            return
        if w.id in bores:
            tunnels.append([t.get('name'),8,bores[w.id],int(w.id!=417099350),0,0,
                            *[round(v*10) for p in coords for v in p]])
            return
        if house and (t.get('location')=='underground' or t.get('layer','').startswith('-')
                      or t.get('max_level','').startswith('-')):
            return
        if house or green:
            if len(coords)<4 or coords[0]!=coords[-1]:
                return
            poly = Polygon(coords).simplify(.85 if house else 2, preserve_topology=False)
            if poly.is_empty or poly.area<14 or poly.geom_type!='Polygon':
                return
            pts = [round(v*4) for p in list(poly.exterior.coords)[:-1] for v in p]
            if not house:
                parks.append([int(t.get('natural')=='water'), *pts])
                return
            def number(k):
                m = re.match(r'[0-9.]+',t.get(k,''))
                return float(m[0]) if m and m[0]!='.' and m[0].count('.')<2 else 0
            h = number('height') or number('building:levels')*3.3
            if "'" in t.get('height','') or 'ft' in t.get('height',''):
                h *= .3048
            if not h:
                h = 4 if t['building'] in ('garage','garages','shed') else (7 + w.id%5)
                if region and h>4:
                    h = {'Dublin':8, 'Paris':15, 'Moscow':17, 'HongKong':26}[region.name]+w.id%7
            buildings.append([min(330, max(3,round(h))),*pts])
        elif road and len(coords)>1 and t.get('area')!='yes' and t.get('tunnel')!='yes':
            if road==1 and (t.get('service')!='alley' or not t.get('name')):
                return
            oneway = t.get('oneway') in ('yes','1','-1') or road==9
            lanes = t.get('lanes','')
            n = int(lanes) if lanes.isdigit() else (3 if road>=7 else 2)
            width = max((0,4,6,9,11,12,13,14,10,10)[road], min(24, n*3+(4 if 3<=road<=7 else 0)))
            if oneway and road<=7 and n<3:
                width = min(width,10)
            name=t.get('name','')
            if region and region.name=='HongKong':
                name=t.get('name:en',name)
            if region and t.get('oneway')=='-1':
                coords.reverse()
            layer=t.get('layer','1')
            deck=t.get('bridge') in ('yes','viaduct') and name!='Golden Gate Bridge'
            roads.append((name,road,width,int(oneway),coords,max(1,int(layer) if layer.isdigit() else 1) if deck else 0))
            for a,b in zip(coords,coords[1:]):
                degree[a]+=1
                degree[b]+=1

# Untagged ways can be parts of water boundaries. Only filter nodes.
node_filter = osmium.filter.KeyFilter('highway','natural','amenity','leisure','shop',
                                     'tourism','man_made','emergency').enable_for(osmium.osm.NODE)
Extract().apply_file(source,locations=True,filters=[node_filter])
if region:
    places.write(sys.argv[1])
    parks.extend(water_polygons(groups,banks))
    print('Extracted',len(roads),'ways and',len(buildings),'buildings',flush=True)
streets = []
for name,kind,width,oneway,pts,layer in roads:
    start = 0
    for end,b in enumerate(pts[1:],1):
        if degree[b] < 3 and end<len(pts)-1 and b not in lights:
            continue
        line = LineString(pts[start:end+1]).simplify(.45)
        start = end
        if line.length<.5:
            continue
        def junction(p):
            return 2 if p in lights else int(degree[p]>=3)
        coords = list(line.coords)
        if layer:
            bridges[len(streets)] = layer
        streets.append([name,kind,width,oneway,junction(coords[0]),junction(coords[-1]),
                        *[round(v*10) for p in coords for v in p]])

with gzip.GzipFile(sys.argv[1]+'/levels.bin','wb',mtime=0) as f:
    f.write(json.dumps([bridges,tunnels,rail],separators=(',',':')).encode())

# Resample at 8 m. Pull the surface toward the road centreline to soften cross-slopes.
xs,ys=region.tiles() if region else (range(653,657), range(1582,1585))
src = np.vstack([np.hstack([np.array(Image.open(f'{x}-{y}.png').convert('RGB')) for x in xs]) for y in ys]).astype(float)
dem = src[:,:,0]*256+src[:,:,1]+src[:,:,2]/256-32768
grid = np.arange(-8192,8193,8)
lon,lat,east,north = (region.lon,region.lat,region.east,region.north) if region else (-122.44,37.76,88100,111000)
u = ((grid/east+lon+180)/360*4096-xs.start)*256-.5
v = ((1-np.arcsinh(np.tan(np.radians(lat-grid/north)))/np.pi)*2048-ys.start)*256-.5
height = map_coordinates(dem,np.meshgrid(v,u,indexing='ij'),order=1)
if region and region.name in ('HongKong','Dublin'):
    height[height<.35]=-2
height = gaussian_filter(np.maximum(-3,height),1.25)
mask = Image.new('L',height.shape,1)
draw = ImageDraw.Draw(mask)
for i,r in enumerate(streets):
    if region and i in bridges: continue
    draw.line([round(1024+p/80) for p in r[6:]],fill=0)
dist,indices = distance_transform_edt(mask,return_indices=True)
if region:
    from regions import road_grades
    height = road_grades(height,dist)
blend = np.exp(-dist**2/2.5)
height = gaussian_filter(height*(1-blend)+np.maximum(.9,height[tuple(indices)])*blend,1.05)
height = np.maximum(-2,height)
# Delta coding makes the terrain cheap to transfer.
with gzip.GzipFile(sys.argv[1]+'/height.bin','wb',mtime=0) as f:
    f.write(np.diff(np.rint(height*10).astype('<i2').ravel(),prepend=np.int16(0)).tobytes())
if '--stage' in sys.argv:
    # Separate the large OSM reader and GEOS passes on memory-limited hosts.
    with open(region.name+'-footprints.json','w') as f:
        json.dump([streets,buildings,parks,trees],f,separators=(',',':'))
else:
    pack(sys.argv[1],streets,buildings,parks,trees,height)
