import bpy as b, math as m, os
b.ops.wm.read_factory_settings(use_empty=True)
def mat(n,c,metal=0):
 a=b.data.materials.new(n);a.use_nodes=True;p=a.node_tree.nodes['Principled BSDF'];p.inputs['Base Color'].default_value=(*c,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=.16 if metal else .55;return a
chrome=mat('Chrome',(.78,.8,.83),1);dark=mat('Rubber',(.055,.06,.07));glass=mat('Glass',(.82,.93,1));stone=mat('Stone',(.78,.68,.56));white=mat('Wall',(.96,.95,.94));blue=mat('Pipe',(.01,.52,.87));oak=mat('Oak',(.42,.23,.11))
def obj(n,a,x,y,z):
 o=b.context.object;o.location=(x,-z,y);o.name=n;o.data.materials.append(a);return o
def cyl(n,a,x,y,z,r,h,rot=0):
 b.ops.mesh.primitive_cylinder_add(vertices=64 if r>.02 else 12,radius=r,depth=h,rotation=(rot,0,0));o=obj(n,a,x,y,z)
 for p in o.data.polygons:p.use_smooth=len(p.vertices)==4
 if r>.02:
  f=o.modifiers.new('Edge','BEVEL');f.width=min(.005,h*.2);f.segments=3
 return o
def box(n,a,x,y,z,w,h,d):
 b.ops.mesh.primitive_cube_add(size=1);o=obj(n,a,x,y,z);o.scale=(w,d,h)
def save(n):
 b.ops.wm.save_as_mainfile(filepath=os.path.abspath(n+'.blend'));b.ops.export_scene.gltf(filepath=os.path.abspath('dist/'+n+'.glb'));b.ops.object.select_all(action='SELECT');b.ops.object.delete()
cyl('Rose',chrome,0,1.62,0,.195,.058)
cyl('Base',dark,0,1.587,0,.184,.009)
cyl('Stem',chrome,0,1.84,0,.028,.4)
cyl('Collar',chrome,0,1.68,0,.05,.08)
for k in range(1,5):
 for j in range(k*6):
  t=j*m.pi/(3*k);cyl('Jet',chrome,.041*k*m.sin(t),1.577,.041*k*m.cos(t),.007,.018)
for y in [.024,.777]:
 b.ops.mesh.primitive_torus_add(major_radius=.32,minor_radius=.006,major_segments=96,minor_segments=10);obj('Lip',chrome,0,y,0)
cyl('Vessel',glass,0,.40,0,.32,.75)
save('shower')
for x in [-1,0,1]:
 for y in range(3):box('Tile',stone,x,y+.5,-.78,.997,.997,.05)
box('Tray',stone,0,-.03,0,3,.06,1.6)
box('Mirror',chrome,-.93,1.4,-.735,.8,.85,.03)
box('Vanity',oak,-.94,.55,-.48,.85,.58,.53)
box('Basin',white,-.94,.9,-.48,.86,.14,.54)
box('Screen',glass,-.44,1,0,.01,2,1.4)
cyl('Drain',chrome,.6,.01,.35,.10,.015)
cyl('Tap',chrome,-.94,1.06,-.66,.024,.24)
cyl('Spout',chrome,-.94,1.16,-.56,.024,.22,m.pi/2)
save('room')
for i in range(6):
 box('Floor',white,0,i*.55,0,2.2,.065,1)
 box('Wall',stone,0,i*.55+.27,-.46,2.2,.54,.06)
 for x in [-1.06,0,.76,1.06]:box('Wall',white,x,i*.55+.27,0,.045,.54,1)
 box('Window',glass,-.52,i*.55+.25,.45,1,.44,.025)
 box('Cabinet',oak,.34,i*.55+.14,0,.53,.26,.31)
 box('Branch',blue,.8,i*.55+.4,.51,.4,.035,.035)
box('Roof',white,0,3.3,0,2.3,.1,1.1)
cyl('Riser',blue,.98,1.5,.54,.035,3.4)
cyl('Tank',blue,-.4,-.27,0,.34,.44)
cyl('Pump',chrome,.55,-.25,0,.19,.5,m.pi/2)
box('Ground',stone,0,-.54,0,3,.08,1.7)
save('building')
