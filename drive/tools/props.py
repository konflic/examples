"""Run with USD Python, passing the two NVIDIA geometries.usd files, cone first."""
from pxr import Usd, UsdGeom
import json,sys,subprocess
from tempfile import TemporaryDirectory
with TemporaryDirectory() as tmp:
    meshes=[]
    for path in sys.argv[1:]:
        stage=Usd.Stage.Open(path)
        geom=next(UsdGeom.Mesh(p) for p in stage.TraverseAll() if p.IsA(UsdGeom.Mesh))
        vs=[list(v) for v in geom.GetPointsAttr().Get()]
        ids=iter(geom.GetFaceVertexIndicesAttr().Get())
        faces=[[next(ids) for _ in range(n)] for n in geom.GetFaceVertexCountsAttr().Get()]
        meshes.append((vs,faces))
    with open(tmp+'/props.json','w') as f:
        json.dump(meshes,f)
    subprocess.run(['blender','-b','--factory-startup','--python-expr',"""
import bpy,json,sys
out=[]
for vs,fs in json.load(open(sys.argv[-1])):
    mesh=bpy.data.meshes.new('prop')
    mesh.from_pydata(vs,[],fs)
    o=bpy.data.objects.new('prop',mesh)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active=o
    m=o.modifiers.new('Weld','WELD')
    m.merge_threshold=.0002
    m=o.modifiers.new('Simplify','DECIMATE')
    m.ratio=.013
    deps=bpy.context.evaluated_depsgraph_get()
    mesh=o.evaluated_get(deps).data
    mesh.calc_loop_triangles()
    out.append([[round(t*10000) for v in mesh.vertices for t in (v.co.x,v.co.z,-v.co.y)],
                [i for tri in mesh.loop_triangles for i in tri.vertices]])
json.dump(out,open('drive/props.json','w'),separators=(',',':'))
""",'--',tmp+'/props.json'],check=True)
