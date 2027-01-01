"""Run blender -b -t 4 -P art/build.py from project root, Blender 4.3."""
import bpy, os, random, math
from mathutils import Vector as V
from math import sin,cos,pi,tau
from random import uniform as U
random.seed(147)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
sc.render.fps=24
sc.frame_start=1;sc.frame_end=25
dest=os.path.abspath('public/models/forge')
os.makedirs(dest,exist_ok=True)
def xyz(p):return p[0],-p[2],p[1]
def rgb(c):
 return tuple((int(c[i:i+2],16)/255)**2.2 for i in (0,2,4))
mat=bpy.data.materials.new('Forge • enameled metal')
mat.use_nodes=True
nodes=mat.node_tree.nodes
bs=nodes.get('Principled BSDF')
bs.inputs['Metallic'].default_value=.24;bs.inputs['Roughness'].default_value=.58
vc=nodes.new('ShaderNodeVertexColor'); vc.layer_name='Pigment';vc.location=(-460,260)
mat.node_tree.links.new(vc.outputs[0],bs.inputs['Base Color'])
def begin(name):
 global group
 group=bpy.data.collections.new(name)
 sc.collection.children.link(group)
def reset():
 global verts,faces,shades
 verts=[];faces=[];shades=[]
reset()
def face(points,c,k=1):
 n=len(verts)
 verts.extend(xyz(v) for v in points)
 faces.append(tuple(range(n,n+len(points))))
 shades.extend([tuple(min(1,a*k) for a in rgb(c))+(1,)]*len(points))
def obj(name,pos=(0,0,0),parent=None):
 mesh=None
 if verts:
  mesh=bpy.data.meshes.new(name)
  mesh.from_pydata(verts,[],faces);mesh.update()
  mesh.materials.append(mat)
  colors=mesh.color_attributes.new(name='Pigment',type='BYTE_COLOR',domain='POINT')
  colors.data.foreach_set('color',[v for col in shades for v in col])
 o=bpy.data.objects.new(name,mesh);group.objects.link(o)
 o.parent=parent;o.location=xyz(pos)
 reset()
 return o
def export(name,offset,anim=False):
 bpy.ops.object.select_all(action='DESELECT')
 for ob in group.objects:ob.select_set(True)
 bpy.context.view_layer.objects.active=group.objects[0]
 bpy.ops.export_scene.gltf(filepath=os.path.join(dest,name+'.glb'),use_selection=True,export_format='GLB',export_vertex_color='ACTIVE',export_animations=anim,export_animation_mode='NLA_TRACKS',export_force_sampling=True,export_frame_range=False)
 for ob in group.objects:
  if not ob.parent:ob.location+=V(xyz(offset))
# Circular sections along a tapered spine. Local forward = +Z in the game.
def tube(points,radii,c,n=7,rough=0):
 pts=list(map(V,points)); rings=[];a=None
 for i,p in enumerate(pts):
  d=(pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
  if a is None:a=V((1,0,0)) if abs(d.x)<.9 else V((0,0,1))
  b=d.cross(a).normalized();a=b.cross(d).normalized()
  r=radii[i];x,y=r if isinstance(r,tuple) else (r,r)
  rings.append([p+(a*(x*cos(t*tau/n))+b*(y*sin(t*tau/n)))*(1+U(-rough,rough)) for t in range(n)])
 for j,row in enumerate(rings[1:]):
  for i in range(n):
   q=(i+1)%n
   face([rings[j][i],rings[j][q],row[q],row[i]],c if type(c)==str else c[j],U(.83,1.09))
 face(rings[0][::-1],c if type(c)==str else c[0]);face(rings[-1],c if type(c)==str else c[-1])
def bar(a,b,r,s,c,n=6):tube([a,b],[r,s],c,n)
def oval(p,r,c,n=8,rough=0):
 x,y,z=p;w,h,d=r
 tube([(x,y+h*k,z) for k in (-.98,-.57,.12,.73,1)],[(w*t,d*t) for t in (.2,.82,1,.74,.14)],c,n,rough)
def gem(a,b,r,c):
 mid=V(a).lerp(V(b),.56)
 tube([a,mid,b],[.22*r,r,.025],c,5)
def anim(o,name,func,frames=24):
 o.animation_data_create()
 base=o.location.copy()
 for i in range(9):
  x,y,z,up=func(i/8)
  o.rotation_euler=(x,-z,y);o.location.z=base.z+up
  for path in ('rotation_euler','location'):o.keyframe_insert(data_path=path,frame=1+i*frames/8)
 action=o.animation_data.action;action.name=o.name+' | '+name
 o.animation_data.action=None
 tr=o.animation_data.nla_tracks.new();tr.name=name;tr.strips.new(name,1,action);tr.mute=True
 o.rotation_euler=(0,0,0);o.location=base
def preview():
 for o in group.objects:
  if o.animation_data:o.animation_data.nla_tracks[0].mute=False
gold='d69a45';pale='fff0be';steel='7789a4';dark='192033';black='10111e';bone='d7cab3'
# Wing spars, layered lamellae, horns, articulated heads and whip tails.
for idx,name in enumerate(['abyssal_drake','inferno_dragon','nemesis_dragon']):
 begin(name)
 base,edge,web,hot,cold=[('291d38','834359','832034','ff6933','fed197'),('6b190e','e6551e','ea7022','ffdd4b','fff6b1'),('142952','207d9b','2872b4','5deafe','dcffff')][idx]
 ice=idx==2
 tube([(0,0,-12),(0,0,-6),(0,1,1),(0,1,6),(0,2,10)],[(2,2),(4.8,4.1),(6,5.4),(5.3,5),(3,3)],base,12)
 tube([(0,-1,-7),(0,-2,1),(0,-1,6),(0,1,10)],[3.2,3.7,3,2.1],edge,9)
 for s in [-1,1]:
  for j in range(7):
   z=7-2.45*j; x=5.2-.085*(j-2)**2
   gem((s*x,.6,z+2),(s*(x+1.1),1.2,z-2.3),1.5,edge)
   bar((s*(x+.3),2,z+.8),(s*(x+1.1),1.6,z-1.7),.31,.08,hot,4)
  for z in (-6,5):
   tube([(s*3,0,z),(s*5,-3,z+.7),(s*5.5,-5.6,z-2.2),(s*5,-6,z-.2)],[2.3,1.7,.85,.8],base)
   for x in [-.66,0,.66]:bar((s*5+x,-6,z-.4),(s*5+x,-6.7,z+1.3),.45,.01,pale,5)
  for j in range(3):
   gem((s*3,3.3,6-j*2),(s*(7+j),6,2-j*2),1,edge if j else gold)
 # Saddle, rider, high pommel, backrest and pennant
 oval((0,5,.5),(3,1.5,3.8),'78381c')
 oval((0,6.2,-2.2),(2.3,1.6,1.1),'5a2a14',6)
 gem((0,5.2,3.6),(0,7.2,4.4),.75,gold)
 oval((0,7,1),(2.25,2.6,1.5),steel)
 oval((0,10,2),(1.55,1.65,1.5),dark)
 bar((0,9.7,2),(0,10,3.55),1.31,.58,gold)
 for s in (-1,1):
  oval((s*2,8,1),(1.15,.87,1.3),gold)
  bar((s*2,8,1),(s*1.5,6,4),.68,.5,steel)
  bar((s*1.5,6,4),(s*2,3,9),.14,.11,gold)
  gem((s*.6,10,2),(s*1.9,12,0),.45,pale)
  bar((s*1,6,1),(s*3.5,3.5,2),1.1,.68,dark)
 # Secondary silhouettes are joined into the trunk, never new draw calls.
 for side in [-1,1]:
  for j in range(5):
   z=5-j*2.7
   if ice:
    gem((side*3.2,2,z),(side*(10+j),5-j*.6,z-10),1.1,hot)
   elif idx==1:
    gem((side*2.6,3.2,z),(side*(5+j*.6),8+.8*sin(j),z-7),1.42,'ff8a22')
    gem((side*2.7,4,z),(side*(4+j*.6),7.3,z-5),.82,hot)
   else:
    bar((side*4,1.3,z),(side*6.8,2.4,z-3),.76,.01,steel,5)
 body=obj(name)
 for s in [-1,1]:
  face([(0,0,0),(2*s,0,0),(3*s,-1,-6),(s*1.5,-1.3,-10),(0,-1,-7)],'ffffff')
 obj('Pennant',(0,8.6,.6),body)
 tube([(0,0,0),(0,2,4),(0,4.6,7),(0,4,10)],[3.5,2.9,2.4,2.8],base,10)
 for j in range(4):
  gem((0,2+j*1.1,j*2),(0,6+j*1.2,j*2-2.5),1.25,hot if idx==1 else edge)
 oval((0,4.6,10),(3.45,3,4.3),edge,10)
 tube([(0,4.5,11),(0,4.1,14),(0,3.8,16)],[(3,2.1),(2.3,1.5),(2,.9)],base)
 for s in [-1,1]:
  tube([(s*1.85,6,9),(s*3.7,7.8,7),(s*4.6,9,3),(s*(5+idx),11,1)],[1.55,1.12,.66,.035],[gold,bone,pale])
  for j in range(3):gem((s*2,4+j*.6,11-j),(s*(5+j*.75),4+j*1.45,7-j),1.06,edge if j!=1 else gold)
  gem((s*1,6,13),(s*3.8,6.4,10.6),.76,cold)
  gem((s*1,6.35,13.3),(s*3.65,7.8,9.4),.8,base)
  for j in range(4):bar((s*1.7,3.3,15.6-j),(s*1.6,2.1,15.8-j),.35,.01,pale,4)
 gem((0,6,13),(0,9,6),1.05,hot)
 head=obj('Crown',(0,1,7),body)
 tube([(0,0,0),(0,-.2,3),(0,0,6)],[(2,.8),(2.25,.7),(1.6,.45)],edge)
 oval((0,.54,4),(1.5,.44,1.7),hot)
 gem((0,-.4,5.4),(0,-1.5,4.2),.55,edge)
 for s in [-1,1]:
  bar((s*1.3,.3,5.2),(s*1.2,1.2,5.3),.26,.01,pale,4)
 jaw=obj('Mandible',(0,2.65,10),head)
 for s,label in [(-1,'Port'),(1,'Starboard')]:
  span=14 if not ice else 10
  elbow=(s*span,5,4)
  tube([(0,0,0),(s*6,2,-3),elbow],[2.35,1.62,1.05],base)
  gem((s*6,2,-3),(s*8,5,-9),1.4,gold)
  face([(0,0,0),elbow,(s*span,1,-11),(0,-1,-12)],web)
  bar((0,0,0),elbow,.48,.21,edge)
  wing=obj(label,(s*3.6,2,3),body)
  tips=[(31,2,5),(28,0,-7),(23,-2,-17),(14,-3,-22),(6,-4,-24),(0,-4,-15)]
  if idx==1:tips=[(x*1.15,y+1,z*1.12) for x,y,z in tips]
  if ice:tips=[(22,4,-2),(20,2,-11),(15,0,-17),(10,-2,-21),(5,-3,-24),(0,-4,-15)]
  tips=[V((s*x,y,z)) for x,y,z in tips]
  for i,t in enumerate(tips):
   m=t*.6+V((0,1,1.8))
   tube([(0,0,0),m,t],[1.22 if not i else .65,.74 if not i else .42,.03],[base if not i else edge,hot],5)
   if i:
    a=tips[i-1];b=t;notch=(a+b)*.395+V((0,1,0))
    for l,r in [(a,notch),(notch,b)]:
     mid=l.lerp(r,.5)*.55+V((0,1.5,0))
     face([(0,0,0),l,mid],web,.85)
     face([(0,0,0),mid,r],web,1.14)
     face([mid,l,r],web,.64)
     bar(l,r,.16,.09,hot,3)
     bar(mid*.37,mid*1.45,.24,.015,hot,3)
     # Scalloped bands on the upper membrane.
     for f in [.38,.62,.82]:
      u=l.lerp(mid,f);v=r.lerp(mid,f)
      ridge=(u+v)*.5+V((0,.29,0))
      face([u,v,ridge],edge,1.38)
     if idx==1:gem(mid*.8,l*1.12,.5,hot)
     if ice:gem(mid*.81,l*1.25,.83,cold)
  gem((0,0,0),(s*3,3,5),1.16,pale)
  tip=obj(label+'Fan',elbow,wing)
  anim(wing,'Flight',lambda t:(.1*cos(t*tau),0,s*(.18+.46*sin(t*tau)),0))
  anim(tip,'Flight',lambda t:(0,0,s*(-.2+.5*sin(t*tau-1.1)),0))
 parent=body
 for i in range(6):
  length=8 if ice else 5.6;r=3.15-i*.46
  bar((0,0,.7),(0,0,-length-.2),r,r-.36,base,8)
  for s in [-1,1]:
   gem((s*r*.45,r*.64,0),(s*r*1.1,r+1.25,-4),r*.45,edge)
  gem((0,r*.58,1),(0,r+2,-3),.8,hot)
  if ice:
   for s in [-1,1]:gem((s*r,0,0),(s*(r+4),2,-7),.85,hot)
  if idx==1:
   gem((0,r*.68,1),(0,r+3.6,-6),1.25,'ff8a12')
  if i==5:
   for s in [-1,1]:gem((0,0,-2),(s*3,1,-10),1.35,hot)
   gem((0,0,-1),(0,1,-14),2.25,edge)
  parent=obj('Whip'+str(i),(0,0,-9 if not i else -length),parent)
  anim(parent,'Flight',lambda t:(.09*sin(t*tau-i*.7),.18*cos(t*tau-i*.62),0,0))
 anim(head,'Flight',lambda t:(.09*sin(t*tau),.1*cos(t*tau),0,0))
 export(name,((idx-1)*115,22,0));preview()
# Armored classes and the barrow guard. Animation tracks are shared by name.
for idx,name in enumerate(['player_damage_dealer','player_support','barrow_skeleton']):
 begin(name)
 cleric=idx==1;dead=idx==2
 plate=[dark,'d3e1dc','53444c'][idx];edge=[steel,'f2be63','b4865c'][idx]
 cloth=['a91d3a','137783','3f2536'][idx];power=['ff9056','71ffff','98ffbe'][idx]
 root=obj(name)
 tube([(0,-.6,0),(0,1,0),(0,4.9,0),(0,6.8,0)],[(2,1.5),(1.7,1.25),(3.38,1.95),(2,1.25)],plate,10)
 for i in range(4):
  for s in [-1,1]:
   bar((0,i*1.3+.6,1.42+i*.14),(s*(2.1+i*.3),i*1.3+1.5,0),.48,.35,bone if dead else edge)
 oval((0,0,0),(2.75,1.1,1.8),'593322')
 gem((0,-.5,1.9),(0,1,1.9),.78,gold)
 gem((0,3.6,2),(0,6.6,2),.85,gold)
 gem((0,4.1,2.45),(0,6.1,2.45),.46,power)
 for s in [-1,1]:
  for i in range(3):
   oval((s*(2+.18*i),-.7-i*.85,0),(1,.85,1.9),edge if i==1 else plate,6)
   gem((s*1.5,5,-.6),(s*(4+i*.6),7+i*.8,-2),.64,edge)
 torso=obj('Cuirass',(0,10.2,0),root)
 oval((0,1,0),(2,2.38,1.94),bone if dead else plate,10)
 oval((0,.64,1.5),(1.68,1,.72),black)
 for s in [-1,1]:
  gem((s*.05,.75,2.3),(s*1.54,1.11,2),.29,power)
  gem((s*.1,1.3,2.22),(s*2.36,2.25,.45),.5,bone if dead else gold)
  if dead:
   for j in range(3):bar((s*(j*.35+.13),.3,2.15),(s*(j*.35+.13),-.56,2.05),.13,.105,bone,4)
  else:
   gem((s*1.65,0,1.3),(s*(3.3 if cleric else 2.2),4.4,-1.1),.74,gold)
   bar((s*1.58,1,1),(s*.89,-1.36,1.4),.65,.38,edge)
 if not dead:
  gem((0,-.75,2.11),(0,3.7,.9),.44,gold)
  tube([(0,3,0),(0,4.1,-1),(0,3,-3.6),(0,.6,-5.8)],[.45,.79,.52,.01],cloth)
 helm=obj('Visor',(0,7.55,0),torso)
 for j in range(-3,4):
  x=j*.77
  face([(x*.7,0,0),((x+.77)*.7,0,0),((x+.77)*1.38,-10-1.2*cos(j*3),-2),(x*1.38,-10-1.2*cos((j-1)*3),-2.3)],cloth,.7 if j%2 else 1.4)
 cape=obj('Cape',(0,6.2,-1.38),torso)
 limbs=[]
 for s in [-1,1]:
  oval((s*.3,0,0),(2,1.7,2.22),edge)
  oval((s*.4,.46,0),(1.87,1.65,2.08),plate)
  gem((s*1,.45,0),(s*2.35,2.6,-.4),.65,gold)
  bar((0,0,0),(s*.7,-3,-.55),.88,.66,bone if dead else dark)
  arm=obj('Pauldron',(s*3.15,5.18,0),torso)
  tube([(0,.3,0),(0,-.5,0),(0,-2.85,.28)],[.82,1.1,.65],[gold,plate])
  oval((0,-3.2,.5),(.87,1.07,1),edge)
  if s==1:
   bar((0,-3.2,-2.7),(0,-3.2,9),.24,.24,gold)
   if cleric:
    for u in [-1,1]:
     tube([(0,-3,7),(u*1.65,-3,9),(0,-3,11)],[.58,.32,.14],gold)
    gem((0,-3,8),(0,-3,11.5),1.08,power)
   else:
    bar((0,-5,2),(0,-1,2),.3,.3,gold)
    gem((0,-3,1),(0,-3,12),.92,steel)
    gem((0,-3,2),(0,-3,10),.44,power)
  else:
   oval((-1,-3,0),(.65,3.95,3.1),gold)
   oval((-1.3,-3,0),(.58,3.62,2.89),plate)
   gem((-2,-6.6,0),(-2,.6,0),.61,edge)
   gem((-2,-3,-2.3),(-2,-3,2.3),.62,edge)
  hand=obj('Bracer',(s*.7,-3,-.55),arm)
  if s==1 and not dead:
   obj('WeaponTip',(0,-3.0,11.6),hand)
  bar((0,0,0),(0,-4.5,.36),1.18,.87,bone if dead else dark)
  thigh=obj('Thigh',(s*1.35,10.3,0),root)
  tube([(0,0,0),(0,-1.1,0),(0,-4.6,-.42)],[1.17,1.27,.78],[edge,plate])
  oval((0,-4.76,.27),(1.09,.99,1.87),dark)
  gem((0,.62,1),(0,-2.6,1.02),.72,gold)
  leg=obj('Greave',(0,-4.5,.36),thigh)
  limbs.append((s,arm,hand,thigh,leg))
 for state,frames in [('idle',72),('walk',24),('run',16),('attack_1',12),('attack_2',16),('cast',20),('hit',8),('death',24)]:
  amp={'run':.84,'walk':.5}.get(state,0)
  attack=state.startswith('attack');cast=state=='cast';hit=state=='hit';fall=state=='death'
  def pulse(t):return sin(t*pi)**2
  def stride(t):return amp*sin(t*tau)
  def slash(t):return pulse(t)*sin((t-.53)*tau)
  anim(torso,state,lambda t:(.07+.24*amp-.34*hit*pulse(t)+.38*attack*slash(t)-1.44*fall*t,.22*stride(t)+1.34*attack*slash(t),.11*stride(t),.14*sin(t*tau)+.46*abs(stride(t))-8.1*fall*t*t),frames)
  anim(cape,state,lambda t:(.18+.54*amp+.14*sin(t*tau-.65)+.5*pulse(t)*cast,.13*sin(t*tau),0,0),frames)
  for s,arm,hand,thigh,leg in limbs:
   anim(arm,state,lambda t:(.05+s*stride(t)-.08*cos(t*tau)-2.45*cast*pulse(t)-(1.7*pulse(t)-slash(t))*attack*(1 if s>0 else .33),s*attack*pulse(t)*.52,s*(.17+.7*cast*pulse(t)),0),frames)
   anim(hand,state,lambda t:(-.69-.45*amp-.36*pulse(t)*cast+.3*slash(t)*attack,0,0,0),frames)
   anim(thigh,state,lambda t:(-.12-s*stride(t)-.13*amp-1.2*fall*t,0,s*.085,0),frames)
   anim(leg,state,lambda t:(.17+amp*max(0,s*cos(t*tau))*1.25,0,0,0),frames)
 export(name,((idx-1)*26,0,-70),True);preview()
# Original grimdark Void Boss & Elite/Ultra Boss with 8 shared NLA animations.
for bidx,bname in enumerate(['void_boss','elite_boss']):
 begin(bname)
 is_void=bidx==0
 plate='1a122b' if is_void else '241d24'
 edge='7c3aed' if is_void else 'b86b2b'
 cloth='3b0764' if is_void else '7f1d1d'
 power='e879f9' if is_void else 'ff5a1a'
 core='f0abfc' if is_void else 'fde047'
 root=obj(bname)
 # Sculpted torso: fractured obsidian shards around singularity core (void) or horned dread-plate (elite)
 tube([(0,-1.2,0),(0,1.4,0),(0,6.2,0),(0,9.2,0)],[(2.6,1.9),(2.1,1.6),(4.6,2.8),(3.0,1.9)],plate,10)
 if is_void:
  oval((0,4.5,1.2),(2.1,2.6,1.8),power,8)
  oval((0,4.5,1.8),(1.1,1.5,1.1),core,7)
  for s in [-1,1]:
   for k in range(3):
    gem((s*(2.2+k*.9),1.8+k*2.2,-.6),(s*(4.8+k*1.1),4.8+k*2.6,-2.8),.95,edge if k!=1 else power)
    bar((s*1.8,6.5+k*.9,1.2),(s*(3.4+k*.7),8.8+k*1.1,-.8),.42,.08,core,4)
 else:
  oval((0,4.6,2.2),(2.2,2.4,1.2),edge,8)
  gem((0,2.8,2.7),(0,6.8,2.7),.9,power)
  for s in [-1,1]:
   for k in range(4):
    bar((0,k*1.6+1.0,2.0),(s*(2.8+k*.4),k*1.6+2.2,0),.58,.36,edge,5)
    gem((s*2.2,6.2,-.8),(s*(5.6+k*.6),9.5+k*.9,-2.8),.85,gold if k==0 else edge)
 torso=obj('Cuirass',(0,12.5,0),root)
 # Boss head / floating rune crown (void) or colossal horned warhelm (elite)
 oval((0,1.4,0),(2.5,3.0,2.4),plate,10)
 oval((0,.9,1.85),(2.0,1.25,.8),black,8)
 if is_void:
  for ex in (-1.05,0,1.05):
   oval((ex,1.05+(0.45 if ex==0 else 0),2.45),(.36,.36,.36),core,6)
  for k in range(5):
   a=(k-2)*.48
   gem((sin(a)*2.2,3.4,cos(a)*1.4-.6),(sin(a)*3.8,7.4,cos(a)*2.2-1.8),.78,power if k==2 else edge)
 else:
  for s in [-1,1]:
   gem((s*.2,.95,2.55),(s*1.85,1.25,2.15),.35,power)
   tube([(s*1.9,2.4,.5),(s*4.4,4.8,-.2),(s*5.8,8.2,-1.6)],[1.05,.65,.06],[gold,bone],6)
  gem((0,2.8,1.8),(0,6.4,.6),.7,gold)
 helm=obj('Visor',(0,9.8,0),torso)
 # Tattered astral veil / crimson war-mantle
 for j in range(-3,4):
  x=j*1.05
  face([(x*.75,0,0),((x+1.05)*.75,0,0),((x+1.05)*1.55,-13.5-1.5*cos(j*3),-2.6),(x*1.55,-13.5-1.5*cos((j-1)*3),-2.8)],cloth,.75 if j%2 else 1.35)
 cape=obj('Cape',(0,8.2,-1.9),torso)
 limbs=[]
 for s in [-1,1]:
  oval((s*.4,0,0),(2.8,2.3,2.9),edge,8)
  oval((s*.55,.55,0),(2.4,2.0,2.5),plate,8)
  gem((s*1.3,.6,0),(s*3.6,3.8,-.6),.95,power if is_void else gold)
  bar((0,0,0),(s*.9,-4.2,-.6),1.15,.85,dark,6)
  arm=obj('Pauldron',(s*4.5,6.8,0),torso)
  tube([(0,.4,0),(0,-.8,0),(0,-3.8,.35)],[1.05,1.35,.82],[edge,plate],6)
  if s==1:
   # Primary weapon: Spatial Void Scythe (void) or Executioner Greathammer/Halberd (elite)
   bar((0,-4.2,-4.5),(0,-4.2,13.5),.36,.34,edge if is_void else gold,6)
   if is_void:
    tube([(0,-4.2,12.5),(3.2,-4.2,14.5),(6.8,-4.2,11.0),(8.2,-4.2,6.5)],[1.1,.85,.45,.04],[power,core,edge],6)
    gem((0,-4.2,11.5),(0,-4.2,16.2),1.1,core)
   else:
    oval((0,-4.2,11.8),(2.8,2.1,2.2),plate,8)
    gem((0,-4.2,11.8),(0,-4.2,16.5),1.35,power)
    for u in [-1,1]:gem((u*2.2,-4.2,11.8),(u*4.6,-4.2,12.2),.95,gold)
  else:
   if is_void:
    oval((-1.2,-4.0,1.2),(1.85,1.85,1.85),power,8)
    oval((-1.2,-4.0,1.2),(1.0,1.0,1.0),core,6)
   else:
    oval((-1.4,-4.0,0),(.9,5.2,4.0),gold,8)
    oval((-1.7,-4.0,0),(.75,4.6,3.6),plate,8)
    gem((-2.6,-4.0,-2.8),(-2.6,-4.0,2.8),.82,power)
  hand=obj('Bracer',(s*.9,-4.2,-.6),arm)
  bar((0,0,0),(0,-5.8,.45),1.48,1.05,plate,6)
  thigh=obj('Thigh',(s*1.85,12.6,0),root)
  tube([(0,0,0),(0,-1.5,0),(0,-6.0,-.5)],[1.45,1.58,.96],[edge,plate],6)
  oval((0,-6.2,.35),(1.38,1.2,2.35),dark,6)
  leg=obj('Greave',(0,-5.8,.45),thigh)
  limbs.append((s,arm,hand,thigh,leg))
 for state,frames in [('idle',72),('walk',24),('run',16),('attack_1',12),('attack_2',16),('cast',20),('hit',8),('death',24)]:
  amp={'run':.78,'walk':.46}.get(state,0)
  attack=state.startswith('attack');cast=state=='cast';hit=state=='hit';fall=state=='death'
  def pulse(t):return sin(t*pi)**2
  def stride(t):return amp*sin(t*tau)
  def slash(t):return pulse(t)*sin((t-.53)*tau)
  hover=1.2*sin(0) if not is_void else 0
  anim(torso,state,lambda t:(.06+.22*amp-.32*hit*pulse(t)+.42*attack*slash(t)-1.44*fall*t,.2*stride(t)+1.4*attack*slash(t),.1*stride(t),(.9*sin(t*tau) if is_void else .18*sin(t*tau))+.48*abs(stride(t))-9.6*fall*t*t),frames)
  anim(cape,state,lambda t:(.2+.5*amp+.18*sin(t*tau-.65)+.55*pulse(t)*cast,.15*sin(t*tau),0,0),frames)
  for s,arm,hand,thigh,leg in limbs:
   anim(arm,state,lambda t:(.06+s*stride(t)-.08*cos(t*tau)-2.5*cast*pulse(t)-(1.8*pulse(t)-slash(t))*attack*(1 if s>0 else .35),s*attack*pulse(t)*.55,s*(.2+.75*cast*pulse(t)),0),frames)
   anim(hand,state,lambda t:(-.65-.42*amp-.38*pulse(t)*cast+.35*slash(t)*attack,0,0,0),frames)
   anim(thigh,state,lambda t:(-.12-s*stride(t)-.12*amp-1.2*fall*t,0,s*.09,0),frames)
   anim(leg,state,lambda t:(.16+amp*max(0,s*cos(t*tau))*1.2,0,0,0),frames)
 export(bname,((bidx*38)-19,0,-118),True);preview()
# One rigid mesh per scenery species, grouped for instanced drawing.
begin('Wildlands')
for j,name in enumerate(['oak','conifer','frost_pine','dead_tree','charred_pine']):
 wood=['533329','503d37','555461','564040','261e28'][j]
 h=[33,47,48,37,42][j]
 tube([(0,0,0),(1,4,1),(-1,14,1),(1,23,-1),(0,h,0)],[4.6,2.75,2,1.45,.15],wood,7,.19)
 for k in range(6):
  a=k*2.4
  bar((0,3,0),(7*cos(a),.2,7*sin(a)),1.8,.24,wood,4)
 for k in range(18 if j in [1,2] else 10):
  a=k*2.4;y=(.27+.64*k/(18 if j in [1,2] else 10))*h;rad=15*(1-.66*y/h)
  if j==0:rad*=1.42
  x=cos(a)*rad;z=sin(a)*rad
  tube([(0,y,0),(x*.66,y+2,z*.66),(x,y+6,z)],[1.37,.82,.17],wood,4)
  if j==0:
   oval((x,y+8,z),(8.8,7,8.6),random.choice(['44532a','60782e','859237','486231']),7,.32)
   oval((x+2,y+12,z),(6.8,4,7.2),'718846',5,.25)
   for leaf in range(24):
    a=leaf*2.4
    q=V((x+9*cos(a),y+U(5,14),z+9*sin(a)))
    tip=q+V((cos(a)*3,U(-2,2),sin(a)*3))
    wt=V((-sin(a)*1.85,1,cos(a)*1.85))
    face([q-wt,q+wt,tip],random.choice(['38542d','597233','92a644','85923e']))
  if j in [1,2]:
   c=random.choice(['1d4741','35614b','285742']) if j==1 else '537688'
   tube([(x,y-2,z),(x*.68,y+2,z*.68),(x*.23,y+9,z*.23)],[rad*.49,rad*.56,.21],[c,'659261' if j==1 else 'dae8ed'],7,.34)
  if j>2:
   bar((x*.56,y+1.8,z*.56),(x*.92,y+7.3,z*.38),.7,.04,wood,4)
   if j==4:gem((x*.45,y+2,z*.45),(x*.8,y+5,z*.8),.45,'ff6e2a')
 obj(name,(j*42-84,0,80))
for j,name in enumerate(['rock','bush','crystal_spire','fallen_log','stump','flowers','cattail','gravestone']):
 if j==0:
  for k in range(5):
   r=8/(1+.42*k)
   oval((sin(k*3)*k*2,r*.63,cos(k*3)*k*1.52),(r,r*.82,r*.87),random.choice(['666674','696468','524e54']),6,.38)
 elif j==1:
  for k in range(9):
   oval((sin(k*2)*5,3+k%3,cos(k*2)*4),(4,3+k%3,4),['526728','778332','3a532e'][k%3],5,.32)
 elif j==2:
  for k in range(6):
   x=sin(2.4*k)*k*1.4;z=cos(2.4*k)*k*1.4
   tube([(x,0,z),(1.3*x,24-3*k,1.3*z),(1.7*x,31-3.5*k,1.7*z)],[3.8,3,.03],['3c7aae','80f1fc'],5,.2)
 elif j in [3,4]:
  a=V((-10,3,0) if j==3 else (0,0,0));b=V((9,3,1) if j==3 else (0,8,0))
  tube([a,b,b+(b-a)*.013],[4.4,3.8,3.2],['543225','bf8b5a'],8,.15)
  for k in range(3):bar(a.lerp(b,.33+k*.15),a.lerp(b,.45+k*.15)+V((2,5,k*2)),1.15,.5,'533229',4)
 elif j in [5,6]:
  for k in range(8):
   x=U(-4,4);z=U(-3,3);h=U(3,7)+3*(j==6)
   bar((x*.6,0,z),(x,h,z),.42,.18,'718542',3)
   gem((x,h-.5,z),(x,h+(3 if j==6 else 1.6),z),.62 if j==6 else 1.28,'8c4629' if j==6 else ['ffb553','fbe4c2','b78ddb'][k%3])
 else:
  tube([(0,0,0),(0,2,0),(1,11,0),(1,14,0)],[(6,3),(4,2),(4,2),(2,1.6)],'716f6d',7,.12)
  for s in [-1,1]:
   bar((.9,4,2*s),(.9,12,2*s),.36,.36,'302c36',4)
   bar((-1.4,9,2*s),(3,9,2*s),.36,.36,'302c36',4)
 obj(name,(j*25-87,0,120))
for j,name in enumerate(['cow','cat','dog','rat','rabbit','chicken','raven']):
 size=[1.2,.59,.78,.38,.49,.51,.54][j]
 coat=['e0c7ab','b77847','94503a','685457','d6b996','e2bf94','232236'][j]
 bird=j>=5
 oval((0,6,0),(3.1,3,4.8),coat)
 if not j:
  for s in [-1,1]:oval((s*2.3,6.8,-1),(1,1.85,2.1),'4b3430',6)
 for s in [-1,1]:
  for z in ([0] if bird else [-2.78,2.78]):
   bar((s*1.6,5,z),(s*1.6,.6,z),1 if not bird else .44,.48,coat,5)
   oval((s*1.6,.6,z+.32),(.75,.62,1),dark,5)
  if bird:oval((s*2.41,6.5,-.5),(1.18,2.25,3.7),'884829' if j==5 else '394050',5)
  else:
   bar((s*1.6,9,4),(s*2.45,11+(4 if j==4 else 0),3.62),1.12,.26,coat,5)
   if j==0:bar((s*1.7,9,4),(s*3.89,10.44,4),.72,.11,pale,5)
  oval((s*1.58,8.4,5.58),(.4,.5,.49),black,5)
 oval((0,8,4),(2.38,2.35,2.09),coat,7)
 if bird:
  bar((0,8,5),(0,7.7,8),1,.03,gold,5)
  if j==5:oval((0,10,4),(.54,1.5,1.23),'c42924',5)
 else:oval((0,7,6.02),(1.47,.91,1.06),'d28d73' if not j else '38272a',6)
 tube([(0,7,-3),(.4,8,-5),(.8,10 if j else 4,-7)],[.8,.66,.22],coat,5)
 verts=[tuple(a*size for a in v) for v in verts]
 obj(name,(j*20-60,0,145))
# Rugged shelf that fits over an impassable tile, rendered in one cliff batch.
for k in range(5):
 x=-6+k*3.1; z=U(-2,2); h=U(4,9)
 tube([(x,0,z),(x+.4,h*.6,z),(x+.78,h,z-.6)],[(3,7),(3,6),(2.1,4.9)],['443b3b','686056'],5,.15)
 for side in [-1,1]:
  gem((x,0,z+side*4),(x+side*2,h*.6,z+side*6),1.63,'60564f')
obj('escarpment',(90,0,145))
export('wildlands',(0,0,0))
sc.frame_set(1)
# Expose a clean overhead inspection view on open.
for ob in bpy.context.selected_objects:ob.select_set(False)
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  area.spaces.active.region_3d.view_distance=270
  area.spaces.active.shading.color_type='VERTEX'
  area.spaces.active.overlay.show_floor=False
# The inspection camera frames only the three mounts. All other collections
# remain editable in the viewport and can be re-enabled for hero renders.
for coll in list(sc.collection.children)[3:]:coll.hide_render=True
for name in ['abyssal_drake','inferno_dragon','nemesis_dragon']:
 bpy.data.objects[name].rotation_euler.z=.52
begin('Inspection studio')
def studio(name,data,place):
 ob=bpy.data.objects.new(name,data);group.objects.link(ob);ob.location=place
 ob.rotation_euler=(V((0,0,23))-ob.location).to_track_quat('-Z','Y').to_euler()
 return ob
sc.world=bpy.data.worlds.new('Twilight')
sc.world.color=(.009,.013,.028)
sc.camera=studio('Flight line',bpy.data.cameras.new('Ortho'),(0,-100,179))
sc.camera.data.type='ORTHO';sc.camera.data.ortho_scale=345;sc.camera.data.clip_end=1000
for label,power,col,pos in [('Sun',3.8,(1,.845,.69),(-40,-60,115)),('Azure edge',4,(.42,.67,1),(60,130,55)),('Fill',1.3,(.66,.78,1),(50,-50,65))]:
 lamp=bpy.data.lights.new(label,'SUN')
 lamp.energy=power;lamp.color=col;lamp.angle=.24
 studio(label,lamp,pos)
sc.render.engine='CYCLES'
sc.cycles.samples=14
sc.cycles.use_denoising=False
sc.render.resolution_x=1680;sc.render.resolution_y=600;sc.render.resolution_percentage=100
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.render.filepath='//Flight.png'
sc.frame_set(6)
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':
  area.spaces.active.overlay.show_extras=False
  area.spaces.active.region_3d.view_perspective='CAMERA'
  area.spaces.active.region_3d.view_camera_zoom=10
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('art/Realms.blend'),compress=True)
