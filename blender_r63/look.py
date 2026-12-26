"""Disposable R63 lighting study for the entire shot. No file saves."""
from pathlib import Path
import os
import bpy

scene = bpy.context.scene
master = Path(bpy.data.filepath).resolve()
root = master.parents[1]
if (master != Path(os.environ['XH_EXPECT_SCENE']).resolve() or
        (root/'.baidi-copy').read_text() != str(root) or
        scene.get('revision') != 'v0.1.1 / R62'):
    raise RuntimeError('需要校验过的 R62 副本')

# Preserve linked maps and local wear. Reduce the finish roughness slightly
# instead of replacing the incoming procedural signal with a constant.
factors = {'坐凳 · 铸铁旧漆':.82, '白堤 · 行迹灰石':.86, '坐凳 · 沿纹磨蚀':.94}
seen=set()
for material in bpy.data.materials:
    k=next((key for key in factors if material.name.startswith(key)),None)
    if not k or not material.node_tree:
        continue
    tree=material.node_tree
    for shader in list(tree.nodes):
        if shader.type!='BSDF_PRINCIPLED':
            continue
        roughness=shader.inputs['Roughness']
        if roughness.is_linked:
            source=roughness.links[0].from_socket
            node=tree.nodes.new('ShaderNodeMath')
            node.operation='MULTIPLY'
            node.label='R63 · 湿面'
            node.location=(shader.location.x-190,shader.location.y-160)
            node.inputs[1].default_value=factors[k]
            tree.links.new(source,node.inputs[0])
            tree.links.new(node.outputs[0],roughness)
        else:
            roughness.default_value=max(.18,roughness.default_value*factors[k])
        seen.add(k)

if set(factors)!=seen:
    raise RuntimeError('核对材质对应关系 '+str(set(factors)-seen))
# Broad, warm rake across the measured bench, staying out of the saved scene.
from mathutils import Vector
source=bpy.data.lights.new('R63 · 白堤侧光','AREA')
source.energy=85
source.shape='DISK'
source.size=4.8
source.color=(1,.84,.69)
light=bpy.data.objects.new(source.name,source)
scene.collection.objects.link(light)
light.location=(541.3,1567.7,4.5)
light.rotation_euler=(Vector((538.65,1564.74,1.04))-light.location).to_track_quat('-Z','Y').to_euler()
print('R63 trial',sorted(seen),source.name)
