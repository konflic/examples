"""Recover through tunnels in the same projection as the city street extract."""
import gzip
import json
import sys
from pathlib import Path
from collections import Counter
import osmium
from shapely.geometry import LineString
from shapely import STRtree
from regions import Region

root = Path(__file__).resolve().parents[1]
city, source = sys.argv[1:3]
sf = city == 'SanFrancisco'
region = None if sf else Region(city)
folder = root if sf else root/'maps'/city
classes = dict(motorway=9, trunk=8, primary=7, secondary=6, tertiary=5, residential=4,
               unclassified=3, living_street=2)
def project(n):
    x,z = region.project(n) if region else (round((n.lon+122.44)*88100,1),round((37.76-n.lat)*111000,1))
    return round(x*10),round(z*10)

def read(name):
    with gzip.open(folder/(name+'.bin')) as f:
        return json.load(f)
streets = read('city')[0]
bridges, existing, rail = read('levels')[:3]
surface = {p for line in streets for p in (tuple(line[6:8]),tuple(line[-2:]))}
known = {p for line in existing for p in (tuple(line[6:8]),tuple(line[-2:]))}
ways = []
class Tunnels(osmium.SimpleHandler):
    def way(self,w):
        t=w.tags
        kind=t.get('highway','')
        road=classes.get(kind,3 if kind.endswith('_link') else 0)
        if not road or t.get('tunnel')!='yes' or t.get('area')=='yes':
            return
        coords=[project(n) for n in w.nodes if n.location.valid()]
        if len(coords)<2 or max(map(abs,coords[0]))>85000:
            return
        if sf and (t.get('name')=='Dwight D. Eisenhower Highway' or coords[0] in known or coords[-1] in known or 'Yerba Buena' in t.get('name','')):
            return
        if t.get('oneway')=='-1':
            coords.reverse()
        one=int(t.get('oneway') in ('yes','1','-1') or road==9)
        lanes=t.get('lanes','')
        count=int(lanes) if lanes.isdigit() else 2
        width=min(19,max(6 if one else 8,count*3.35+1.6))
        name=t.get('name:en','') if city=='HongKong' else ''
        ways.append([name or t.get('name',''),road,round(width,1),one,coords])

Tunnels().apply_file(source,locations=True,filters=[
    osmium.filter.TagFilter(('tunnel','yes')).enable_for(osmium.osm.WAY)])

# Join through ways to actual street endpoints. Prune isolated underground
# stubs, including private branches and exits outside the playable extract.
links = []
for name,road,width,one,pts in ways:
    line=LineString(pts).simplify(3)
    if line.length<30 or max(abs(v) for p in (pts[0],pts[-1]) for v in p)>81100:
        continue
    coords=[(int(x),int(z)) for x,z in line.coords]
    links.append([name,road,width,one,coords])
while True:
    counts=Counter(p for *_,pts in links for p in (pts[0],pts[-1]))
    keep=[l for l in links if all(p in surface or counts[p]>1 for p in (l[-1][0],l[-1][-1]))]
    if len(keep)==len(links):
        break
    links=keep
connected=set(surface)
while True:
    n=len(connected)
    for *_,pts in links:
        if pts[0] in connected or pts[-1] in connected:
            connected.update([pts[0],pts[-1]])
    if len(connected)==n:
        break
result=[[name,road,width,one,0,0,*[v for p in pts for v in p]]
        for name,road,width,one,pts in links if pts[0] in connected]
print(city,len(result),'connected links from',len(ways),'tunnel ways')
# A shared OSM endpoint is a junction. For untagged interior crossings
# promote the through road only where the data supports grade separation.
lines=[LineString(list(zip(s[6::2],s[7::2]))) for s in streets]
extra={}
i,j=STRtree(lines).query(lines,predicate='crosses')
for a,b in zip(i,j):
    if a>=b or str(a) in bridges or str(b) in bridges:
        continue
    def priority(k):
        s=streets[k]
        return ('tunnel' in s[0].lower(),s[1],lines[k].length)
    k=int(max([a,b],key=priority))
    point=lines[a].intersection(lines[b])
    if point.geom_type!='Point' or lines[k].length<140:
        continue
    if min(min(lines[n].project(point),lines[n].length-lines[n].project(point)) for n in (a,b))<8:
        continue
    if streets[k][1]>=7 or priority(k)[0]:
        extra[k]=-1 if priority(k)[0] else 1
print(city,'inferred spans',extra)
with gzip.GzipFile(folder/'levels.bin','wb',mtime=0) as f:
    f.write(json.dumps([bridges,existing,rail,result,extra],separators=(',',':')).encode())
