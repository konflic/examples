"""blender -b --factory-startup --python drive/tools/car.py"""
import bpy, bmesh, json, math
from math import pi
bpy.ops.wm.read_factory_settings(use_empty=True)
groups = {}

def finish(o, paint, bevel=0):
    if bevel:
        m=o.modifiers.new('Edges','BEVEL')
        m.width=bevel
        m.segments=2
    groups.setdefault(paint,[]).append(o)

def box(p,d,paint='paint',bevel=.012,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=p)
    o=bpy.context.object
    o.dimensions=d
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.rotation_euler=rot
    finish(o,paint,bevel)

def cylinder(p,r,d,paint,axis='x'):
    bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=r,depth=d,location=p,
        rotation=(0,pi/2,0) if axis=='x' else (pi/2,0,0))
    finish(bpy.context.object,paint,min(.016,d/4))

def loft(sections,paint,bevel):
    vs=[]
    for y,w,lo,hi,top in sections:
        vs.extend([(x,y,z) for x,z in [(-w*.93,lo),(-w,lo+.09),(-w,hi-.09),(-top,hi),
                                        (top,hi),(w,hi-.09),(w,lo+.09),(w*.93,lo)]])
    fs=[list(range(8)),list(range(len(vs)-8,len(vs)))]
    for j in range(8,len(vs),8):
        for i in range(8):
            k=j+(i+1)%8
            fs.append([j+i-8,k-8,k,j+i])
    mesh=bpy.data.meshes.new(paint)
    mesh.from_pydata(vs,[],fs)
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    o=bpy.data.objects.new(paint,mesh)
    bpy.context.collection.objects.link(o)
    finish(o,paint,bevel)

loft([(-2.20,.88,.22,.93,.78),(-2.06,1.005,.19,1.0,.83),(-1.48,1.04,.18,1.04,.89),
      (-.7,.96,.17,.98,.85),(.6,.95,.17,.96,.82),(1.4,1,.17,.92,.79),
      (2.03,.96,.18,.79,.78),(2.24,.82,.22,.7,.74)],'paint',.045)
# Cut the arches back far enough for steering and body roll.
body=groups['paint'][0]
for side in [-1,1]:
    for y in [-1.39,1.39]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=36,radius=.455,depth=.68,
            location=(side*.96,y,.36),rotation=(0,pi/2,0))
        cutter=bpy.context.object
        cutter.hide_render=True
        cut=body.modifiers.new('Wheel well','BOOLEAN')
        cut.operation='DIFFERENCE'
        cut.object=cutter
loft([(-1.69,.84,.83,1.01,.73),(-.59,.83,.88,1.385,.645),
      (.34,.817,.84,1.39,.65),(1.2,.84,.77,.96,.75)],'glass',.04)
box((0,-.12,1.39),(1.34,1.04,.065),'paint',.032)
box((0,-2.208,.756),(1.785,.054,.26),'trim',.025)
box((0,-2.239,.765),(1.61,.012,.026),'red',.004)
box((0,-2.222,.465),(.595,.045,.20),'trim')
box((0,-2.182,.232),(1.84,.13,.166),'trim',.04)
box((0,-2.21,.145),(1.87,.15,.043),'black')
box((0,-2.00,1.097),(1.98,.24,.062),'trim',.025,(-.13,0,0))
box((0,-2.119,1.116),(1.93,.017,.024),'paint')
box((0,-.74,1.353),(.64,.02,.025),'red')
for i in range(7):
    box((0,-1.51+i*.102,1.09+i*.034),(1.32,.014,.009),'defrost',.002)
for s in [-1,1]:
    box((s*.735,-1.134,1.185),(.109,1.22,.072),'paint',.028,(.325,0,s*.088))
    box((s*.742,.752,1.178),(.095,1.04,.064),'paint',.024,(-.47,0,-s*.135))
    box((s*.763,-.24,1.156),(.061,.108,.484),'trim',.01,(0,-s*.31,0))
    box((s*.661,-2,1.043),(.073,.135,.134),'trim')
    box((s*.974,-1.993,1.116),(.052,.28,.098),'paint')
    box((s*.642,-2.237,.765),(.474,.035,.18),'red',.017)
    for z in [.72,.814]:
        box((s*.647,-2.261,z),(.446,.018,.036),'lamp',.008)
    for i in range(3):
        box((s*(.472+i*.17),-2.276,.761),(.018,.014,.152),'trim',.003)
    box((s*.755,-2.199,.46),(.19,.035,.034),'red')
    box((s*.625,2.184,.577),(.423,.082,.107),'chrome')
    box((s*1.01,.63,1.012),(.27,.19,.143),'paint',.052)
    box((s*1.01,.535,1.019),(.209,.025,.089),'glass')
    box((s*.911,.642,.965),(.2,.099,.098),'trim')
    box((s*.959,-.317,.839),(.038,.22,.04),'trim')
    box((s*.97,0,.178),(.093,1.96,.076),'trim')
    for i in range(2):
        cylinder((s*(.602+i*.143),-2.244,.238),.069,.145,'chrome','y')
        cylinder((s*(.602+i*.143),-2.32,.238),.052,.012,'black','y')
for i in range(-2,3):
    box((i*.18,-2.215,.201),(.022,.14,.123),'black')

# Export one wheel about its axle, with the rim facing out along +X.
# The runtime shares this geometry and mirrors it for the left side.
cylinder((0,0,0),.36,.25,'wheel.black')
cylinder((.12,0,0),.272,.031,'wheel.chrome')
cylinder((.137,0,0),.243,.012,'wheel.trim')
cylinder((.144,0,0),.175,.009,'wheel.brake')
for j in range(5):
    a=2*pi*j/5
    box((.16,-.133*math.sin(a),.133*math.cos(a)),(.027,.052,.222),
        'wheel.alloy',.008,(a,0,0))
    cylinder((.178,-.049*math.sin(a),.049*math.cos(a)),.01,.012,'wheel.black')
cylinder((.158,0,0),.071,.035,'wheel.chrome')
cylinder((.175,0,0),.026,.018,'wheel.paint')
for j in range(24):
    a=pi*j/12
    box((0,-.357*math.sin(a),.357*math.cos(a)),(.21,.036,.008),
        'wheel.tread',0,(a,0,0))

deps=bpy.context.evaluated_depsgraph_get()
out={}
for name,objects in groups.items():
    verts,indices=[],[]
    for obj in objects:
        mesh=obj.evaluated_get(deps).data
        mesh.calc_loop_triangles()
        offset=len(verts)//3
        for v in mesh.vertices:
            x,y,z=obj.matrix_world@v.co
            verts.extend([round(t*1000) for t in (x,z,-y)])
        for tri in mesh.loop_triangles:
            indices.extend(i+offset for i in tri.vertices)
    out[name]=[verts,indices]
with open('drive/coupe.json','w') as f:
    json.dump(out,f,separators=(',',':'))
