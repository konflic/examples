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
    bpy.ops.mesh.primitive_cylinder_add(vertices=48 if r>.15 else 24,radius=r,depth=d,location=p,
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

shell=[(-2.20,.88,.22,.93,.78),(-2.06,1.005,.19,1.0,.83),(-1.48,1.04,.18,1.04,.89),
      (-.7,.96,.17,.98,.85),(.6,.95,.17,.96,.82),(1.4,1,.17,.92,.79),
      (2.03,.96,.18,.79,.78),(2.24,.82,.22,.7,.74)]
loft(shell,'paint',.045)
# Cut the arches back far enough for steering and body roll.
body=groups['paint'][0]
for side in [-1,1]:
    for y in [-1.39,1.39]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=36,radius=.434,depth=.68,
            location=(side*.96,y,.36),rotation=(0,pi/2,0))
        cutter=bpy.context.object
        cutter.hide_render=True
        cut=body.modifiers.new('Wheel well','BOOLEAN')
        cut.operation='DIFFERENCE'
        cut.object=cutter
# Separate the recessed well normals from the outer panels. Otherwise
# smoothing the boolean cuts pulls dark triangles across the fenders.
split=body.modifiers.new('Panel edges','EDGE_SPLIT')
split.split_angle=.86

def moulding(sections,paint):
    n=len(sections[0])
    faces=[list(range(n)), list(range((len(sections)-1)*n,len(sections)*n))]
    for j in range(1,len(sections)):
        for i in range(n):
            a=j*n+i
            b=j*n+(i+1)%n
            faces.append([a-n,b-n,b,a])
    mesh=bpy.data.meshes.new(paint)
    mesh.from_pydata([v for section in sections for v in section],[],faces)
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    o=bpy.data.objects.new(paint,mesh)
    bpy.context.collection.objects.link(o)
    finish(o,paint)

def width(y):
    for (a,x,*_),(b,w,*_) in zip(shell,shell[1:]):
        if a<=y<=b:
            return x+(w-x)*(y-a)/(b-a)

for side in [-1,1]:
    for axle in [-1.39,1.39]:
        lip,liner=[],[]
        for j in range(41):
            a=-.367+(pi+.734)*j/40
            def point(r,offset):
                y=axle+r*math.cos(a)
                z=.36+r*math.sin(a)
                return (side*(width(y)+offset-max(0,.27-z)*.64),y,z)
            lip.append([point(.422,-.03),point(.423,.009),point(.438,.018),
                        point(.453,.011),point(.474,-.012)])
            liner.append([point(.412,-.283),point(.413,.004),point(.426,.003),point(.428,-.284)])
        moulding(lip,'paint')
        moulding(liner,'black')
        # A dark backing keeps the painted inside wall out of sight.
        moulding([[(side*x,axle+r*math.cos(a),.36+r*math.sin(a))
                   for x,r in [(.623,.014),(.623,.428),(.64,.428),(.64,.014)]]
                  for a in [-.367+(pi+.734)*j/40 for j in range(41)]],'black')
    # Blend the valance returns into the lower corners of the body.
    for sign,points in [
        (-1,[(.82,2.214),(.921,2.171),(.994,2.048),(1.003,1.83)]),
        (1,[(.78,2.261),(.88,2.164),(.956,2.019),(.964,1.834)])]:
        moulding([[(side*(x-.113),sign*y,.181),(side*x,sign*y,.171),
                   (side*(x+.009),sign*y,.211),(side*(x-.015),sign*(y-.016),.317),
                   (side*(x-.117),sign*(y-.016),.294)] for x,y in points],'paint')
loft([(-1.69,.84,.83,1.01,.73),(-.59,.83,.88,1.385,.645),
      (.34,.817,.84,1.39,.65),(1.2,.84,.77,.96,.75)],'glass',.04)
box((0,-.12,1.39),(1.34,1.04,.065),'paint',.032)
box((0,-2.208,.756),(1.785,.054,.26),'trim',.025)
box((0,-2.239,.765),(1.61,.012,.026),'red',.004)
box((0,-2.222,.465),(.595,.045,.20),'trim')
box((0,-2.182,.232),(1.84,.13,.166),'trim',.04)
box((0,-2.21,.145),(1.87,.15,.043),'kit.black')
box((0,-2.00,1.097),(1.808,.205,.048),'wing.paint',.025,(-.13,0,0))
box((0,-2.099,1.116),(1.79,.017,.018),'wing.trim')
box((0,-.74,1.353),(.64,.02,.025),'red')
for i in range(7):
    box((0,-1.51+i*.102,1.09+i*.034),(1.32,.014,.009),'defrost',.002)
for s in [-1,1]:
    moulding([[(s*(w-.081),y-.07,z),(s*w,y-.051,z+.014),(s*w,y+extension,z),
               (s*(w-.079),y+extension,z-.042)] for w,y,z,extension in
              [(.85,-1.66,.994,.377),(.817,-1.27,1.146,.274),(.757,-.92,1.275,.154),(.685,-.594,1.389,.081)]],'paint')
    box((s*.742,.752,1.178),(.095,1.04,.064),'paint',.024,(-.47,0,-s*.135))
    moulding([[(s*x,y,z) for x,y in [(w,-.425),(w,-.311),(w-.06,-.311),(w-.06,-.425)]]
              for z,w in [(.971,.849),(1.305,.844),(1.394,.672)]],'trim')
    box((s*.661,-2,1.043),(.073,.135,.134),'wing.trim')
    box((s*.898,-1.993,1.112),(.036,.222,.071),'wing.paint')
    box((s*.642,-2.237,.765),(.474,.035,.18),'red',.017)
    for z in [.72,.814]:
        box((s*.647,-2.261,z),(.446,.018,.036),'lamp',.008)
    for i in range(3):
        box((s*(.472+i*.17),-2.276,.761),(.018,.014,.152),'trim',.003)
    box((s*.755,-2.199,.46),(.19,.035,.034),'red')
    # Recessed projector pair, LED eyebrow and amber corner reflector.
    box((s*.581,2.183,.557),(.55,.142,.19),'black',.036)
    for k in [.47,.683]:
        cylinder((s*k,2.257,.56),.067,.023,'chrome','y')
        cylinder((s*k,2.274,.56),.052,.017,'lens','y')
        cylinder((s*k,2.286,.56),.029,.009,'led','y')
    box((s*.576,2.263,.643),(.511,.018,.02),'led',.008)
    box((s*.814,2.26,.548),(.03,.022,.118),'amber',.006)
    box((s*.861,2.165,.43),(.032,.16,.037),'amber')
    # Recessed intake louvres and running lamps.
    box((s*.667,2.246,.319),(.298,.071,.165),'trim',.024)
    for i in range(3):
        box((s*.667,2.285,.269+i*.04),(.24,.018,.018),'black',.004)
    box((s*.664,2.284,.396),(.247,.021,.022),'led')
    # Canopy seals, door reveals, skirts, fender slats and seat bolsters.
    box((s*.833,-.067,.975),(.036,1.99,.048),'black')
    for Y,X in [(-.72,.962),(.732,.962)]:
        box((s*X,Y,.563),(.019,.009,.612),'seam',.003,(.025,0,0))
    box((s*.962,0,.276),(.052,1.92,.124),'trim',.022)
    box((s*.985,.01,.275),(.022,1.81,.031),'paint')
    for i in range(3):
        box((s*.966,.84,.484+i*.067),(.038,.144,.024),'black',.005,(.13,0,0))
    box((s*.396,-.248,1.033),(.472,.159,.372),'trim',.06,(-.13,0,0))
    box((s*.396,-.31,1.225),(.283,.154,.182),'black',.052)
    box((s*.396,-.389,1.235),(.095,.021,.019),'chrome')
    box((s*.395,.681,.977),(.704,.183,.095),'trim')
    # Side indicator and brake lens fasteners.
    box((s*.983,-.336,.845),(.016,.145,.011),'chrome')
    box((s*.921,-2.047,.62),(.02,.179,.048),'red')
    for i in range(4):
        box((s*(.497+.096*i),-2.27,.766),(.057,.012,.021),'red',.003)
    box((s*1.01,.63,1.012),(.27,.19,.143),'paint',.052)
    box((s*1.01,.535,1.019),(.209,.025,.089),'glass')
    box((s*.911,.642,.965),(.2,.099,.098),'trim')
    box((s*.959,-.317,.839),(.038,.22,.04),'trim')
    box((s*.97,0,.178),(.093,1.96,.076),'kit.trim')
    for i in range(2):
        cylinder((s*(.602+i*.143),-2.244,.238),.069,.145,'chrome','y')
        cylinder((s*(.602+i*.143),-2.32,.238),.052,.012,'black','y')
for i in range(-2,3):
    box((i*.18,-2.215,.201),(.022,.14,.123),'kit.black')

# Cabin tray hides the exterior shell through the lightest tint.
box((0,-.224,.993),(1.524,1.93,.074),'black',.025)
box((0,.688,1.027),(1.48,.224,.08),'trim',.032)
box((-.395,.537,1.079),(.336,.147,.089),'black',.036)
box((0,.59,1.072),(.251,.078,.099),'black',.016)
box((0,.55,1.072),(.212,.01,.063),'lens',.005)
box((0,.237,1.049),(.138,.69,.038),'trim',.01)
box((0,.443,1.309),(.291,.047,.093),'black',.013)
box((0,.425,1.347),(.041,.045,.089),'trim')
bpy.ops.mesh.primitive_torus_add(major_segments=32,minor_segments=8,major_radius=.132,minor_radius=.017,
    location=(-.392,.368,1.059),rotation=(1.34,0,0))
finish(bpy.context.object,'black')
box((-.392,.36,1.06),(.246,.031,.027),'trim')
cylinder((-.392,.361,1.06),.039,.044,'chrome','y')
for s in [-1,1]:
    box((s*.394,-.178,1.106),(.412,.08,.173),'seam',.034)
    for t in [-1,1]:
        box((s*.394+t*.186,-.094,1.081),(.086,.202,.126),'black',.027)
    box((s*.389,-.231,1.249),(.173,.025,.02),'seam')
    box((s*.704,-.17,1.046),(.047,.064,.209),'black')
    # Front lip and side skirts frame the lower grille.
    box((s*.766,2.127,.211),(.232,.238,.064),'paint',.026)
    box((s*.834,2.18,.365),(.083,.16,.247),'paint',.023)
    box((s*.933,.101,.196),(.082,1.74,.043),'chrome')
box((0,2.213,.209),(1.601,.149,.061),'paint',.02)
box((0,2.206,.163),(1.721,.189,.044),'kit.black',.013)
# Grille, brightwork, hood vents and rear valance.
box((0,2.247,.354),(.973,.076,.241),'trim',.039)
for i in range(5):
    box((0,2.287,.278+.038*i),(.891,.013,.018),'black',.003)
for i in range(-6,7):
    box((i*.065,2.29,.36),(.009,.009,.169),'seam',0)
box((0,2.243,.572),(.499,.03,.118),'black')
for i in range(3):
    box(((i-1)*.042,2.267,.571),(.027,.015,.066),'chrome',.002,(0,.32,0))
for s in [-1,1]:
    box((s*.461,1.466,.905),(.273,.382,.025),'trim',.012,(-.199,0,0))
    for j in range(5):
        box((s*.461,1.348+j*.062,.949-j*.0125),(.238,.034,.022),'black',.004,(-.24,0,0))
    box((s*.819,-2.213,.343),(.128,.036,.048),'red')
    for j in range(5):
        box((s*.298,-2.207,.55+j*.028),(.203,.023,.009),'trim',0)
for i in range(3):
    box(((i-1)*.049,-2.256,.765),(.029,.013,.081),'chrome',.002,(0,.32,0))

# Export one wheel about its axle, with the rim facing out along +X.
# The runtime shares this geometry and mirrors it for the left side.
cylinder((0,0,0),.36,.25,'wheel.black')
cylinder((.118,0,0),.272,.018,'wheel.chrome')
cylinder((.127,0,0),.243,.01,'wheel.trim')
cylinder((.132,0,0),.175,.007,'wheel.brake')
for j in range(5):
    a=2*pi*j/5
    box((.137,-.133*math.sin(a),.133*math.cos(a)),(.027,.052,.222),
        'wheel.alloy',.008,(a,0,0))
    cylinder((.152,-.049*math.sin(a),.049*math.cos(a)),.01,.012,'wheel.black')
cylinder((.14,0,0),.071,.035,'wheel.chrome')
cylinder((.155,0,0),.026,.018,'wheel.paint')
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
