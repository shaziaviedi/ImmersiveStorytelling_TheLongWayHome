"""Run with Blender. Read only copied FBX sources; export derived animated GLBs."""
import bpy, json, os, hashlib
from io_scene_fbx import import_fbx
# Blender 5 ships an older FBX light importer; character source lights are not used.
import_fbx.blen_read_light=lambda *args,**kwargs:bpy.data.lights.new("unused-source-light",type="POINT")
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
reports=[]
for name in ['mother','brother']:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 source=os.path.join(root,'_raw_assets/characters/source',name+'-original.fbx')
 bpy.ops.import_scene.fbx(filepath=source,use_image_search=True)
 scene=bpy.context.scene
 for o in list(scene.objects):
  if o.type in ["LIGHT","CAMERA"]:bpy.data.objects.remove(o,do_unlink=True)
 actions=[{'name':a.name,'frames':list(a.frame_range),'duration':float((a.frame_range[1]-a.frame_range[0])/scene.render.fps)} for a in bpy.data.actions]
 if actions: scene.frame_set(int(actions[0]['frames'][0]))
 report={'character':name,'sha256':hashlib.sha256(open(source,'rb').read()).hexdigest(),'objects':[{'name':o.name,'type':o.type,'dimensions':list(o.dimensions),'scale':list(o.scale)} for o in scene.objects if o.type in ['MESH','ARMATURE']],'bones':[{'name':o.name,'count':len(o.data.bones)} for o in scene.objects if o.type=='ARMATURE'],'actions':actions,'fps':scene.render.fps,'images':[{'name':im.name,'size':list(im.size),'packed':bool(im.packed_file),'file':im.filepath,'exists':os.path.exists(bpy.path.abspath(im.filepath))} for im in bpy.data.images]}
 output=os.path.join(root,'_raw_assets/characters/converted',name+'.glb')
 bpy.ops.export_scene.gltf(filepath=output,export_format='GLB',export_animations=True,export_skins=True,export_morph=True)
 reports.append(report)
open(os.path.join(root,'_raw_assets/characters/conversion-report.json'),'w').write(json.dumps(reports,indent=2))
print(json.dumps(reports,indent=2))
