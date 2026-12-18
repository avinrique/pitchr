"""Add a small GPU skin to the licensed portrait. No external Python packages.
Usage: python3 scripts/rig-dealer.py input.glb output.glb [basecolor.rgb]
Optional RGB: uint32 little-endian width/height followed by RGB pixels.
Landmarks are in the original model's Y-up coordinates.
"""
import json, math, struct, sys
from pathlib import Path
source,output=sys.argv[1:3]
texture=Path(sys.argv[3]).read_bytes() if len(sys.argv)>3 else None
if texture: texw,texh=struct.unpack_from('<II',texture)
raw=Path(source).read_bytes();json_size=struct.unpack_from('<I',raw,12)[0]
doc=json.loads(raw[20:20+json_size]);binary=bytearray(raw[28+json_size:])
# bone name, absolute rest position, parent; child ends also support IK aiming.
bones=[('body',(0,0,0),None),('head',(0,.56,0),'body'),
 ('upper_L',(-.175,.53,.065),'body'),('fore_L',(-.245,.245,.075),'upper_L'),
 ('hand_L',(-.265,.045,.12),'fore_L'),('fingers_L',(-.265,-.025,.125),'hand_L'),('tip_L',(-.257,-.085,.125),'fingers_L'),
 ('upper_R',(.17,.53,-.012),'body'),('fore_R',(.27,.335,-.045),'upper_R'),
 ('hand_R',(.145,.26,.12),'fore_R'),('fingers_R',(.08,.31,.18),'hand_R'),('tip_R',(.025,.36,.195),'fingers_R')]
index={name:i for i,(name,_,_) in enumerate(bones)}
def smooth(a,b,x):
 t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)
def distance(p,a,b):
 v=[b[i]-a[i] for i in range(3)];t=max(0,min(1,sum((p[i]-a[i])*v[i] for i in range(3))/sum(x*x for x in v)))
 return math.sqrt(sum((p[i]-a[i]-t*v[i])**2 for i in range(3)))
def weights(p,skin=False):
 x,y,z=p
 left=smooth(.155,.235,-x)*(1-smooth(.49,.64,y))*smooth(-.16,-.10,y)
 right=smooth(.14,.225,x)*smooth(.24,.37,y)*(1-smooth(.49,.64,y))
 # On the hip-side arm the forearm and hand cross in front of the jacket.
 for a,b,r in [(8,9,.065),(9,10,.055),(10,11,.045)]:
  if skin and a>=9:r=.09
  proximity=1-smooth(r*.55,r,distance(p,bones[a][1],bones[b][1]))
  front=smooth(.04,.13,z) if x<.17 else 1
  right=max(right,proximity*front*smooth(.18,.23,y)*(1 if skin else smooth(.13,.19,x)))
 if -.01<x<.20 and .20<y<.44 and (z>.155 or skin and z>.10):
  return [index['hand_R'],index['fingers_R'],0,0],[.95,.05,0,0]
 side='L' if left>=right else 'R';arm=max(left,right)
 values={0:1-arm}
 if arm>.001:
  ids=[index[n+'_'+side] for n in ['upper','fore','hand','fingers']]
  scores=[]
  for k in ids:
   dist=distance(p,bones[k][1],bones[k+1][1]);scores.append(math.exp(-dist*dist/(2*.035*.035)))
  total=sum(scores)
  if total:
   for k,s in zip(ids,scores):values[k]=arm*s/total
 head=smooth(.52,.65,y)
 if head>.001:values={k:v*(1-head) for k,v in values.items()};values[1]=head
 top=sorted(values.items(),key=lambda kv:kv[1],reverse=True)[:4];total=sum(v for _,v in top)
 return [k for k,_ in top]+[0]*(4-len(top)),[v/total for _,v in top]+[0]*(4-len(top))
def add(data,component,count,kind):
 while len(binary)%4:binary.append(0)
 view=len(doc['bufferViews']);doc['bufferViews'].append({'buffer':0,'byteOffset':len(binary),'byteLength':len(data)})
 binary.extend(data);accessor=len(doc['accessors']);doc['accessors'].append({'bufferView':view,'componentType':component,'count':count,'type':kind})
 return accessor
start=len(doc['nodes']);joints=[]
for name,pos,parent in bones:
 parentpos=bones[index[parent]][1] if parent else (0,0,0)
 node={'name':name,'translation':[pos[i]-parentpos[i] for i in range(3)]}
 joints.append(len(doc['nodes']));doc['nodes'].append(node)
 if parent:doc['nodes'][start+index[parent]].setdefault('children',[]).append(len(doc['nodes'])-1)
for scene in doc['scenes']:scene['nodes'].append(start)
matrices=bytearray()
for _,(x,y,z),_ in bones:matrices.extend(struct.pack('<16f',1,0,0,0,0,1,0,0,0,0,1,0,-x,-y,-z,1))
ibm=add(matrices,5126,len(bones),'MAT4');doc['skins']=[{'name':'DealerUpperBody','joints':joints,'inverseBindMatrices':ibm,'skeleton':start}]
for node in doc['nodes']:
 if 'mesh' in node:node['skin']=0
for mesh in doc['meshes']:
 for primitive in mesh['primitives']:
  a=doc['accessors'][primitive['attributes']['POSITION']];v=doc['bufferViews'][a['bufferView']]
  offset=v.get('byteOffset',0)+a.get('byteOffset',0);stride=v.get('byteStride',12);js=bytearray();ws=bytearray()
  uv_a=doc['accessors'][primitive['attributes']['TEXCOORD_0']];uv_v=doc['bufferViews'][uv_a['bufferView']]
  uv_offset=uv_v.get('byteOffset',0)+uv_a.get('byteOffset',0);uv_stride=uv_v.get('byteStride',8)
  for i in range(a['count']):
   p=struct.unpack_from('<fff',binary,offset+i*stride)
   skin=False
   if texture:
    u,v=struct.unpack_from('<ff',binary,uv_offset+i*uv_stride);tx=min(texw-1,max(0,int(u*texw)));ty=min(texh-1,max(0,int(v*texh)))
    off=8+(ty*texw+tx)*3;r,g,b=texture[off:off+3];skin=(r+g+b>210) or (r>35 and r>g*1.18 and r>b*1.08)
   j,w=weights(p,skin);js.extend(struct.pack('<4H',*j));ws.extend(struct.pack('<4f',*w))
  primitive['attributes']['JOINTS_0']=add(js,5123,a['count'],'VEC4');primitive['attributes']['WEIGHTS_0']=add(ws,5126,a['count'],'VEC4')
doc['buffers'][0]['byteLength']=len(binary)
meta=json.dumps(doc,separators=(',',':')).encode();meta+=b' '*((-len(meta))%4);binary+=b'\0'*((-len(binary))%4)
size=12+8+len(meta)+8+len(binary)
Path(output).write_bytes(struct.pack('<III',0x46546c67,2,size)+struct.pack('<II',len(meta),0x4e4f534a)+meta+struct.pack('<II',len(binary),0x004e4942)+binary)
print('Rigged GLB:',size,'bytes;',len(bones),'bones')
