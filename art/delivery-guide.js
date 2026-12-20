// Rebuild the Hint button portrait from the project root with Baku.
// ba --session guide script art/delivery-guide.js --root "$PWD"
// ba --session guide render.frame --path "$PWD/pictures/delivery-guide.png" --engine CYCLES --samples 32
// ba --session guide session.shutdown
await ba.session.reset({width:192,height:192,fps:24});
const scene = C.scene;
scene.render.film_transparent = true;
scene.view_settings.view_transform = 'Standard';
function material(name, color, glow = 0) {
    const m = D.materials.new(name);
    m.use_nodes = true;
    const shader = m.node_tree.nodes.get('Principled BSDF');
    m.diffuse_color = shader.inputs.get('Base Color').default_value = [...color,1];
    shader.inputs.get('Roughness').default_value = .35;
    shader.inputs.get('Emission Color').default_value = [...color,1];
    shader.inputs.get('Emission Strength').default_value = glow;
    return m;
}
const purple = material('Lilac',[.46,.32,.94]), white = material('Pearl',[.85,.78,1]);
const dark = material('Visor',[.012,.025,.06]), mint = material('Mint',[.24,1,.86],1.2);
const gold = material('Gold',[1,.47,.045],.15);
function box(name,location,dimensions,paint,radius) {
    bpy.ops.mesh.primitive_cube_add({size:1,location});
    const o = C.object;
    o.name = name;
    o.dimensions = dimensions;
    bpy.ops.object.transform_apply({location:false,rotation:false,scale:true});
    o.data.materials.append(paint);
    const edge = o.modifiers.new('Soft edges','BEVEL');
    edge.width = radius;
    edge.segments = 6;
    o.modifiers.new('Normals','WEIGHTED_NORMAL');
}
box('Head',[0,0,1.18],[1.68,1.12,1.07],purple,.26);
box('Visor',[0,-.52,1.16],[1.41,.2,.77],dark,.1);
box('Antenna',[-.46,0,1.83],[.09,.09,.28],dark,.035);
box('Beacon',[-.46,0,2],[.26,.26,.26],gold,.11);
box('Body',[0,0,.4],[1.25,.84,.72],purple,.18);
for (const s of [-1,1]) {
    box('Eye',[s*.33,-.625,1.19],[.165,.06,.33],mint,.03);
    box('Ear',[s*.84,0,1.15],[.19,.47,.47],gold,.09);
    box('Arm',[s*.69,-.32,.44],[.32,.83,.36],purple,.12);
    box('Hand',[s*.53,-.82,.38],[.32,.41,.42],white,.13);
}
box('Tile',[0,-.8,.43],[.83,.38,.83],gold,.105);
bpy.ops.object.text_add({location:[0,-.995,.43],rotation:[Math.PI/2,0,0]});
const text = C.object.data;
text.body = '?';
text.align_x = text.align_y = 'CENTER';
text.size = .87;
text.offset = .019;
text.extrude = .008;
text.materials.append(dark);
function aim(o) {
    o.rotation_euler = Vector([0,0,1]).sub(o.location).to_track_quat('-Z','Y').to_euler();
}
bpy.ops.object.camera_add({location:[-2.6,-10,3.55]});
const camera = scene.camera = C.object;
camera.data.type = 'ORTHO';
camera.data.ortho_scale = 2.46;
aim(camera);
for (const [location,energy] of [[[-3,-4,5],350],[[4,-3,2],180],[[2,2,4],480]]) {
    bpy.ops.object.light_add({type:'AREA',location});
    C.object.data.energy = energy;
    C.object.data.size = 4;
    aim(C.object);
}
C.view_layer.update();
