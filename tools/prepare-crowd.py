"""Prepare only the new moving-character assets. Originals stay in _raw_assets."""
import bpy, os, math, json
from mathutils import Vector, Matrix
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE=os.path.join(ROOT,'_raw_assets/characters')
os.makedirs(BASE+'/derived',exist_ok=True)
def reset():bpy.ops.wm.read_factory_settings(use_empty=True)
def load(name):bpy.ops.import_scene.gltf(filepath=BASE+'/source/'+name+'-original.glb');bpy.context.view_layer.update()
def meshes():return[o for o in bpy.context.scene.objects if o.type=='MESH']
def arm_for(o):return next((m.object for m in o.modifiers if m.type=='ARMATURE'),None)
def export(name):
 bpy.context.view_layer.update();bpy.ops.export_scene.gltf(filepath=BASE+'/derived/'+name+'.glb',export_format='GLB',export_animations=True,export_skins=True,export_morph=True)
def decimate(o,ratio):
 bpy.context.view_layer.objects.active=o;m=o.modifiers.new('WebXR moving character budget','DECIMATE');m.ratio=ratio;bpy.ops.object.modifier_apply(modifier=m.name)
def evaluated_bounds(objects):
 bpy.context.view_layer.update();deps=bpy.context.evaluated_depsgraph_get();pts=[o.matrix_world@v.co for o in objects for v in o.evaluated_get(deps).data.vertices]
 return Vector(tuple(min(v[k]for v in pts)for k in range(3))),Vector(tuple(max(v[k]for v in pts)for k in range(3)))
reset();load('elder');export('elder')
reset();load('women')
blouse=next(o for o in meshes() if any(m and m.name.startswith('Blouse') for m in o.data.materials));selected=arm_for(blouse)
keep={selected}|{o for o in meshes()if arm_for(o)==selected}
for o in list(keep):
 p=o.parent
 while p:keep.add(p);p=p.parent
for o in list(bpy.context.scene.objects):
 if o not in keep:bpy.data.objects.remove(o,do_unlink=True)
for o in meshes():decimate(o,.25)
export('woman')
reset();load('kurta')
for o in meshes():decimate(o,.5)
# Crowd uses a retargeted walk; the vendors keep their untouched original GLB.
for a in list(bpy.data.actions):bpy.data.actions.remove(a)
for o in bpy.context.scene.objects:o.animation_data_clear()
export('crowd-man')
reset();load('police');officers=meshes();lo,hi=evaluated_bounds(officers)
for o in officers:
 o.data.transform(Matrix.Translation((0,0,-lo.z))@o.matrix_world);o.matrix_world=Matrix.Identity(4);decimate(o,.13)
police_height=hi.z-lo.z
load('kurta');source=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE');source.data.pose_position='REST';source_meshes=[o for o in meshes()if o not in officers];slo,shi=evaluated_bounds(source_meshes);scale=police_height/(shi.z-slo.z)
data=bpy.data.armatures.new('PoliceHumanoid');rig=bpy.data.objects.new('PoliceHumanoid',data);bpy.context.collection.objects.link(rig)
bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);bpy.context.view_layer.objects.active=rig;bpy.ops.object.mode_set(mode='EDIT')
created={};transform=Matrix.Translation((0,0,-slo.z*scale))@Matrix.Scale(scale,4)@source.matrix_world
for b in source.data.bones:
 e=data.edit_bones.new(b.name);head=transform@b.head_local;tail=transform@b.tail_local;roll=source.matrix_world.to_3x3()@b.matrix_local.to_3x3()@Vector((0,0,1))
 side='Left' if 'Left' in b.name else 'Right' if 'Right' in b.name else None
 if side and any(s in b.name for s in ['Arm','ForeArm','Hand']):
  upper=next(a for a in source.data.bones if side+'Arm_' in a.name);pivot=transform@upper.head_local
  rotation=Matrix.Rotation(math.radians(35 if side=='Left' else -35),3,'Y')
  head=pivot+rotation@(head-pivot);tail=pivot+rotation@(tail-pivot);roll=rotation@roll
 e.head=head;e.tail=tail if (tail-head).length>.001 else head+Vector((0,0,.005));e.align_roll(roll);e.use_deform=b.use_deform;created[b.name]=e
for b in source.data.bones:
 if b.parent:created[b.name].parent=created[b.parent.name]
bpy.ops.object.mode_set(mode='OBJECT')
for o in list(bpy.context.scene.objects):
 if o!=rig and o not in officers:bpy.data.objects.remove(o,do_unlink=True)
for a in list(bpy.data.actions):bpy.data.actions.remove(a)
bpy.ops.object.select_all(action='DESELECT')
for o in officers:o.select_set(True)
rig.select_set(True);bpy.context.view_layer.objects.active=rig;bpy.ops.object.parent_set(type='ARMATURE_NAME')
# The uploaded officer is static, with disconnected uniform/accessory shells.
# Heat weighting is unstable on those shells. Use deterministic smooth weights
# against the fitted anatomical segments, with rigid head/hat attachment.
segments=[b for b in rig.data.bones if b.use_deform and any(s in b.name for s in ['Hips','Spine','Head_','Neck','Shoulder','Arm_','ForeArm','Hand_','UpLeg','Leg_','Foot_','ToeBase'])]
for o in officers:
 for v in o.data.vertices:
  p=o.matrix_world@v.co;side='Left' if p.x>0 else 'Right'
  if p.z>1.58 and abs(p.x)<.25:choices=[b for b in segments if 'Head_' in b.name]
  elif abs(p.x)>.24 and p.z>.83:choices=[b for b in segments if side in b.name and any(s in b.name for s in ['Shoulder','Arm_','ForeArm','Hand_'])]
  elif p.z<.98:choices=[b for b in segments if ('Hips' in b.name and abs(p.x)<.13)or(side in b.name and any(s in b.name for s in ['UpLeg','Leg_','Foot_','ToeBase']))]
  else:choices=[b for b in segments if any(s in b.name for s in ['Hips','Spine','Neck','Shoulder'])]
  weighted=[]
  for b in choices:
   a=b.head_local;d=b.tail_local-a;t=max(0,min(1,(p-a).dot(d)/max(d.length_squared,1e-9)));dist=(p-a-d*t).length
   weighted.append((1/max(.025,dist)**4,b))
  weighted=sorted(weighted,key=lambda p:p[0],reverse=True)[:4];total=sum(w for w,b in weighted)
  for w,b in weighted:
   group=o.vertex_groups.get(b.name) or o.vertex_groups.new(name=b.name);group.add([v.index],w/total,'REPLACE')
print('POLICE_RIG',len(rig.data.bones),'smooth anatomical weights')
export('police')
