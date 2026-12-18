"""Build the seated dealer from the unrigged Y-up portrait (optionally simplified).

Usage: python rig-dealer.py input.glb output.glb
Offline dependencies: numpy, scipy, Pillow. The website only needs the GLB.
"""
import io
import json
import struct
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra

src, out = map(Path, sys.argv[1:3])
raw = src.read_bytes()
size = struct.unpack_from('<I', raw, 12)[0]
source = json.loads(raw[20:20 + size])
source_bin = raw[28 + size:]
types = {5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}
widths = {'VEC3': 3, 'VEC4': 4, 'VEC2': 2, 'SCALAR': 1}


def read(accessor):
    a = source['accessors'][accessor]
    view = source['bufferViews'][a['bufferView']]
    dtype = np.dtype(types[a['componentType']])
    width = widths[a['type']]
    return np.ndarray((a['count'], width), dtype, buffer=source_bin,
                      offset=view.get('byteOffset', 0) + a.get('byteOffset', 0),
                      strides=(view.get('byteStride', width * dtype.itemsize), dtype.itemsize))


def source_image(index):
    view = source['bufferViews'][source['images'][source['textures'][index]['source']]['bufferView']]
    start = view.get('byteOffset', 0)
    return Image.open(io.BytesIO(source_bin[start:start + view['byteLength']])).convert('RGB')


parts = []
triangles = []
base = 0
for mesh in source['meshes']:
    for primitive in mesh['primitives']:
        attr = primitive['attributes']
        parts.append([read(attr[name]) for name in ('POSITION', 'NORMAL', 'TEXCOORD_0')])
        triangles.append(read(primitive['indices']).astype('i4').reshape(-1, 3) + base)
        base += len(parts[-1][0])
pos, normal, uv = (np.concatenate(column) for column in zip(*parts))
tri = np.concatenate(triangles)
material = source['materials'][0]
pbr = material['pbrMetallicRoughness']
atlas = source_image(pbr['baseColorTexture']['index'])
rgb = np.asarray(atlas)[(uv[:, 1]*atlas.height).astype(int).clip(0, atlas.height-1),
                        (uv[:, 0]*atlas.width).astype(int).clip(0, atlas.width-1)].astype(float)
skin = (rgb[:, 0] > 75) & (rgb[:, 0] > rgb[:, 1]*1.12) & (rgb[:, 0] > rgb[:, 2]*1.15)
bones = [
    ('body', (0, 0, 0), None), ('head', (-.045, .568, .04), 0),
    ('upper_L', (-.209, .537, .061), 0), ('fore_L', (-.263, .300, .033), 2),
    ('hand_L', (-.271, .037, .120), 3), ('fingers_L', (-.267, -.045, .129), 4),
    ('tip_L', (-.254, -.093, .126), 5), ('upper_R', (.145, .534, -.008), 0),
    ('fore_R', (.27, .327, -.063), 7), ('hand_R', (.132, .264, .092), 8),
    ('fingers_R', (.077, .307, .176), 9), ('tip_R', (.026, .352, .201), 10),
]
joints = np.array([b[1] for b in bones])


def smooth(lo, hi, value):
    t = np.clip((value-lo)/(hi-lo), 0, 1)
    return t*t*(3-2*t)


def line_distance(points, start, end):
    axis = end - start
    t = np.clip((points-start)@axis / (axis@axis), 0, 1)
    return np.linalg.norm(points-start-t[:, None]*axis, axis=1)


def arm_distance(points, first):
    return np.column_stack([line_distance(points, joints[i], joints[i+1]) for i in range(first, first+4)])


# The scan has a hand fused to its jacket and a sleeve fused to its waist.
# Classify across UV seams using surface distances. Split triangles at those
# contacts before binding so no triangle can bridge the chest and moving wrist.
points, representatives, inv = np.unique(pos.round(5), axis=0, return_index=True, return_inverse=True)
inv = inv.ravel()
edges = inv[tri[:, [0, 1, 1, 2, 2, 0]]].reshape(-1, 2)
edges = np.unique(np.sort(edges, axis=1), axis=0)
length = np.linalg.norm(points[edges[:, 0]] - points[edges[:, 1]], axis=1)
graph = coo_matrix((length, edges.T), shape=(len(points), len(points))).tocsr()
graph = graph + graph.T
x, y, z = points.T
left = arm_distance(points, 2).min(axis=1)
right = arm_distance(points, 7).min(axis=1)
right_hand = (x > -.012) & (x < .168) & (y > .205) & (y < .412) & (z > .085)
hand_skin = skin[representatives] & right_hand
left_edge = np.interp(y, [-.12, .06, .25, .34, .48, .58], [-.236, -.248, -.236, -.21, -.195, -.18])
left_seed = (x < left_edge-.007) & (left < .090) & (y > -.112) & (y < .547)
right_seed = ((x > .155) & (right < .085) & (y > .211) & (y < .535)) | hand_skin
torso_seed = ((x > left_edge+.015) | (y < -.114)) & ((x < .11) | (right > .117))
torso_seed &= ~hand_skin
torso_seed |= (y > .60) | (y < -.12)
# Colour is informative at the painted hand/lapel contact, but fingers can
# border a fold. Surface distances let each surface retain a continuous binding.
seeds = [torso_seed, left_seed, right_seed]
dist = np.array([dijkstra(graph, directed=False, indices=np.flatnonzero(s), min_only=True) for s in seeds])
region = dist.argmin(axis=0)
face_region = np.column_stack([(region[inv[tri]] == side).sum(axis=1) for side in range(3)]).argmax(axis=1)
# One index per (textured source vertex, moving surface).
keys, surf_tri = np.unique(tri*3+face_region[:, None], return_inverse=True)
surf_tri = surf_tri.reshape(-1, 3)
original, region = keys//3, keys%3
p = pos[original].astype('f8')
n = normal[original].astype('f8')
tex = uv[original]
x, y, z = p.T
# Bake the skirt, thighs and shins in a seated bind pose. The jacket and the
# free hand have separate vertices at the seam and keep their original shape.
def sit(vertices, body):
    def rotate(v, origin, radians):
        delta = v-origin
        c, s = np.cos(radians), np.sin(radians)
        return origin+np.column_stack([delta[:, 0], c*delta[:, 1]-s*delta[:, 2], s*delta[:, 1]+c*delta[:, 2]])
    h = vertices[:, 1]
    knee = np.array([-.04, -.414, .034])
    hip = np.array([-.044, .018, .052])
    aligned = vertices.copy()
    # Her standing stride put the ankles on opposite sides of the original knee pivot.
    # Bring the shins below their respective knees before bending the skirt.
    aligned[:,2] -= .63*(vertices[:,2]-.025)*(1-smooth(-.61,-.315,h))*body
    bent = rotate(aligned, knee, 1.48*(1-smooth(-.485, -.345, h))*body)
    return rotate(bent, hip, -1.50*(1-smooth(-.085, .106, h))*body)


body = (region == 0).astype(float)
bent = sit(p, body)
# Transform normals with the cofactor of the local deformation gradient.
axes = [sit(p+axis*.00005, body)-sit(p-axis*.00005, body) for axis in np.eye(3)]
normals = sum(np.cross(axes[(i+1)%3], axes[(i+2)%3])*n[:, i:i+1] for i in range(3))
normals /= np.maximum(1e-20, np.linalg.norm(normals, axis=1)[:, None])

# Cap both surfaces of each opened contact. UV seams are welded for finding
# the contour only; the source UV islands above remain intact.
from collections import defaultdict
from scipy.sparse.csgraph import connected_components
woven = inv[original]*3+region
boundary = woven[surf_tri[:, [0, 1, 1, 2, 2, 0]]].reshape(-1, 2)
_, unique_edge, count = np.unique(np.sort(boundary, axis=1), axis=0, return_index=True, return_counts=True)
boundary = boundary[unique_edge[count == 1]]
boundary = boundary[(np.isin(boundary[:, 0]//3, np.flatnonzero(np.bincount(np.unique(woven)//3, minlength=len(points)) > 1))) &
                    (np.isin(boundary[:, 1]//3, np.flatnonzero(np.bincount(np.unique(woven)//3, minlength=len(points)) > 1)))]
lookup = dict(zip(woven, range(len(woven))))
caps = []
if len(boundary):
    ids, local = np.unique(boundary, return_inverse=True)
    local = local.reshape(-1, 2)
    matrix = coo_matrix((np.ones(len(local)), local.T), shape=(len(ids), len(ids)))
    _, components = connected_components(matrix, directed=False)
    for component in np.unique(components):
        ring = np.array([lookup[k] for k in ids[components == component]])
        if len(ring) < 3:
            continue
        pairs = boundary[components[local[:, 0]] == component]
        caps.append((ring, np.array([[lookup[b], lookup[a]] for a, b in pairs])))

doc = {'asset': {'version': '2.0', 'generator': 'Pitch Roulette seated dealer'},
       'scene': 0, 'scenes': [{'nodes': [0, 1]}], 'nodes': [{'name': 'Seated executive', 'mesh': 0, 'skin': 0}],
       'bufferViews': [], 'accessors': [], 'images': [], 'textures': [], 'materials': [], 'meshes': []}
bin_data = bytearray()


def view(data):
    while len(bin_data)%4:
        bin_data.append(0)
    doc['bufferViews'].append({'buffer': 0, 'byteOffset': len(bin_data), 'byteLength': len(data)})
    bin_data.extend(data)
    return len(doc['bufferViews'])-1


def accessor(array, kind, component=5126, bounds=False):
    a = np.asarray(array, dtype=types[component])
    entry = {'bufferView': view(a.tobytes()), 'type': kind, 'componentType': component, 'count': len(a)}
    if bounds:
        entry.update(min=a.min(axis=0).tolist(), max=a.max(axis=0).tolist())
    doc['accessors'].append(entry)
    return len(doc['accessors'])-1


def image_texture(img, quality):
    stream = io.BytesIO()
    img.save(stream, 'JPEG', quality=quality, optimize=True, subsampling=0)
    i = len(doc['images'])
    doc['images'].append({'bufferView': view(stream.getvalue()), 'mimeType': 'image/jpeg'})
    doc['textures'].append({'source': i})
    return {'index': i}


# Restrict the brass piping to saturated violet dye. Keep skin and hair intact.
color = np.array(atlas, dtype=float)
r, g, b = color.transpose(2, 0, 1)
dye = smooth(9, 33, np.minimum(r-g, b-g))*smooth(-5, 8, b-r*.61)
value = .50*r+.30*b+.20*g
gold = np.stack([value*1.05+27, value*.86+21, value*.58+12], axis=2)
tinted = np.clip(color+(gold-color)*dye[:, :, None], 0, 255).astype('uint8')
doc['materials'].append({'name': 'Salon tailoring', 'doubleSided': True,
    'pbrMetallicRoughness': {'baseColorTexture': image_texture(Image.fromarray(tinted), 92),
       'roughnessFactor': 1, 'metallicFactor': 0}, 'normalTexture': {**image_texture(source_image(material['normalTexture']['index']), 90), 'scale': .36}})
doc['materials'].append({'name':'Jacket lining', 'doubleSided': True, 'pbrMetallicRoughness':
                         {'baseColorFactor':[.023, .028, .043, 1], 'metallicFactor':0, 'roughnessFactor':.87}})
doc['materials'].append({'name':'Palm', 'doubleSided':True, 'pbrMetallicRoughness':
                         {'baseColorFactor':[.71, .44, .32, 1], 'metallicFactor':0, 'roughnessFactor':.82}})

def geometry(v, normals, coords, w):
    order = np.argsort(-w, axis=1, kind='stable')[:, :4]
    selected = np.take_along_axis(w, order, axis=1)
    selected /= selected.sum(axis=1)[:, None]
    return {'POSITION': accessor(v, 'VEC3', bounds=True), 'NORMAL': accessor(normals, 'VEC3'),
            'TEXCOORD_0': accessor(coords, 'VEC2'), 'JOINTS_0': accessor(order, 'VEC4', 5123),
            'WEIGHTS_0': accessor(selected, 'VEC4')}


# Keep the photographic torso, face and seated lower body. The scan fused
# the palm to the jacket, so moving it could never produce an intact hand.
from dealer_arms import build_arms
bones = bones[:2]
surfaces = []
def add_surface(vertices, faces, sparse_weights, material, coords, seam, colour=None):
    fn = np.cross(vertices[faces[:,1]]-vertices[faces[:,0]], vertices[faces[:,2]]-vertices[faces[:,0]])
    ns = np.zeros_like(vertices)
    for i in range(3):
        np.add.at(ns,faces[:,i],fn)
    for original,duplicate in seam.items():
        ns[original]+=ns[duplicate]; ns[duplicate]=ns[original]
    ns /= np.maximum(1e-16,np.linalg.norm(ns,axis=1)[:,None])
    surfaces.append((vertices,faces,ns,sparse_weights,material,coords,colour))

def matte(name,rgb,roughness):
    linear = [((c/255+.055)/1.055)**2.4 for c in rgb]
    doc['materials'].append({'name':name,'doubleSided':True,'pbrMetallicRoughness':
        {'baseColorFactor':[*linear,1],'metallicFactor':0,'roughnessFactor':roughness}})
    return len(doc['materials'])-1

# Sample the intact hanging sleeve to wrap the new articulated tailoring in the
# portrait's own cloth. Wrap the sampling coordinate across its cylindrical seam.
from scipy.spatial import cKDTree
keep=(region==1)&(p[:,1]>.045)&(p[:,1]<.547)
sleeve=p[keep]; h=sleeve[:,1]
levels=np.linspace(.045,.547,34)
centres=np.array([np.median(sleeve[np.abs(h-level)<.019][:,[0,2]],axis=0) for level in levels])
angle=np.arctan2(sleeve[:,2]-np.interp(h,levels,centres[:,1]),sleeve[:,0]-np.interp(h,levels,centres[:,0]))/(2*np.pi)
cloth=np.clip(rgb[original[keep]],9,92)
# Eliminate stray seam, skin and brass pixels from the cloth swatch.
cloth_ok=(cloth[:,2]>=cloth[:,0])&(cloth[:,1]>cloth[:,0])&(cloth[:,0]<69)
data=np.column_stack([angle,(.547-h)/.502])[cloth_ok]
data=np.vstack([data+[-1,0],data,data+[1,0]])
cloth=np.tile(cloth[cloth_ok],(3,1))
vv,uu=np.mgrid[0:1:384j,-.5:.5:256j]
ds,ids=cKDTree(data).query(np.c_[uu.ravel(),vv.ravel()],k=4)
ws=1/np.maximum(.001,ds)**2
base=(cloth[ids]*ws[:,:,None]).sum(axis=1)/ws.sum(axis=1)[:,None]
weave=(.8*np.sin(uu*2*np.pi*86)+.55*np.cos(vv*2*np.pi*174))[:,:,None]
swatch=Image.fromarray(np.clip(base.reshape(384,256,3)+weave,0,255).astype('uint8'))
fabric=len(doc['materials'])
doc['materials'].append({'name':'Tailored sleeves','doubleSided':True,'pbrMetallicRoughness':
    {'baseColorTexture':image_texture(swatch,95),'metallicFactor':0,'roughnessFactor':.88}})
contact_points=build_arms(bones,add_surface,{'suit':fabric,
    'welt':matte('Cuff binding',(98,79,58),.77),'skin':matte('Hands',(226,185,172),.69)})
joints=np.array([b[1] for b in bones])
weights=np.zeros((len(p),len(bones)))
weights[:,1]=smooth(.515,.69,y)
weights[:,0]=1-weights[:,1]
faces=surf_tri[face_region==0]
# Replace the whole damaged fabric panel, including the ragged skin-coloured
# islands around the fused hand. Its outer seam lies in intact jacket fabric.
fc=p[faces].mean(axis=1)
az=np.arctan2(fc[:,2]-.065,fc[:,0]+.045)
panel=(fc[:,1]>.165)&(fc[:,1]<.414)&(az>-.98)&(az<1.32)
def textile_edges(f):
    return f[:,[0,1,1,2,2,0]].reshape(-1,2)
def edge_keys(edges):
    pair=np.sort(inv[original[edges]],axis=1).astype('int64')
    return pair[:,0]*len(points)+pair[:,1]
kept_edges=textile_edges(faces[~panel])
cut_keys=edge_keys(textile_edges(faces[panel]))
rim=kept_edges[np.isin(edge_keys(kept_edges),cut_keys)]
# Join copies of each UV-seam point before triangulating the repair.
rim_keys=inv[original[rim]]
_, reps, back=np.unique(rim_keys,return_index=True,return_inverse=True)
rim=rim.ravel()[reps][back].reshape(-1,2)
caps=[(ring,edges) for ring,edges in caps if not (region[ring[0]]==0 and p[ring,0].min()>0 and p[ring,1].max()<.42)]
caps.append((np.unique(rim),rim))
faces=faces[~panel]
ids,ix=np.unique(faces,return_inverse=True)
primitives=[{'attributes':geometry(bent[ids],normals[ids],tex[ids],weights[ids]),
             'indices':accessor(ix.ravel(),'SCALAR',5125),'material':0}]
# Reconstruct the jacket at the old hand-to-waist contact in (angle,height).
# A fan across a concave cut crosses its own contour and flashes triangular
# slivers. Triangulating inside the measured outline keeps the facing closed.
from scipy.spatial import Delaunay
from scipy.interpolate import RBFInterpolator
def coat_uv(v):
    return np.column_stack([np.arctan2(v[:,2]-.065,v[:,0]+.045)/(2*np.pi)+.5,
                            np.clip((.56-v[:,1])/.54,0,1)])
for ring,pairs in caps:
    if region[ring[0]]!=0: continue
    ids,local=np.unique(pairs,return_inverse=True)
    v=bent[ids]; w=weights[ids]; ns=normals[ids]
    if pairs is rim:
        origin2=np.array([-.045,.065])
        xz=v[:,[0,2]]-origin2
        angles=np.arctan2(xz[:,1],xz[:,0])
        uv=np.column_stack([angles*.17,v[:,1]])
        edge=local.reshape(-1,2)
        def inside(q):
            odd=np.zeros(len(q),dtype=bool)
            for u0,u1 in uv[edge]:
                if abs(u1[1]-u0[1])<1e-12:continue
                cross=((u0[1]>q[:,1])!=(u1[1]>q[:,1]))
                odd ^= cross & (q[:,0]<(u1[0]-u0[0])*(q[:,1]-u0[1])/(u1[1]-u0[1])+u0[0])
            return odd
        xx,yy=np.mgrid[uv[:,0].min():uv[:,0].max():.007,uv[:,1].min():uv[:,1].max():.007]
        grid=np.c_[xx.ravel(),yy.ravel()]
        grid=grid[inside(grid)&(cKDTree(uv).query(grid)[0]>.0025)]
        q=np.vstack([uv,grid])
        rad=RBFInterpolator(uv,np.linalg.norm(xz,axis=1),smoothing=.00006,neighbors=20)(grid)
        a=grid[:,0]/.17
        allv=np.vstack([v,np.c_[origin2[0]+rad*np.cos(a),grid[:,1],origin2[1]+rad*np.sin(a)]])
        faces=Delaunay(q).simplices
        faces=faces[inside(q[faces].mean(axis=1))][:,::-1]
        alln=np.zeros_like(allv)
        normals2=np.cross(allv[faces[:,1]]-allv[faces[:,0]],allv[faces[:,2]]-allv[faces[:,0]])
        for j in range(3):np.add.at(alln,faces[:,j],normals2)
        alln[:len(v)]=ns
        alln/=np.maximum(1e-14,np.linalg.norm(alln,axis=1)[:,None])
        allw=np.zeros((len(allv),len(bones)));allw[:,0]=1
        attr=geometry(allv,alln,coat_uv(allv),allw)
    else:
        faces=np.column_stack([local.reshape(-1,2),np.full(len(pairs),len(ids))])
        allv=np.vstack([v,v.mean(axis=0)])
        attr=geometry(allv,np.vstack([ns,ns[0]]),coat_uv(allv),np.vstack([w,w.mean(axis=0)]))
    primitives.append({'attributes':attr,'indices':accessor(faces.ravel(),'SCALAR',5125),'material':fabric})
# Batch the small hand surfaces by material so digit articulation costs no extra draw calls.
for material in sorted({s[4] for s in surfaces}):
    vs=[]; ns=[]; fs=[]; ws=[]; uvs=[]; colours=[]; offset=0
    for v,f,n,sparse,mat,coords,colour in surfaces:
        if mat!=material: continue
        w=np.zeros((len(v),len(bones)))
        for i,row in enumerate(sparse):
            for joint,weight in row.items(): w[i,joint]=weight
        if colour is not None: colours.append(colour)
        vs.append(v);ns.append(n);ws.append(w);uvs.append(coords);fs.append(f+offset);offset+=len(v)
    attr=geometry(np.vstack(vs),np.vstack(ns),np.vstack(uvs),np.vstack(ws))
    if colours: attr['COLOR_0']=accessor(np.clip(np.vstack(colours),0,1), 'VEC3')
    primitives.append({'attributes':attr,'indices':accessor(np.vstack(fs).ravel(),'SCALAR',5125),'material':material})
doc['meshes'].append({'name': 'Tailored portrait', 'primitives': primitives})
ibm = np.tile(np.eye(4), (len(bones), 1, 1))
for i, (name, point, parent) in enumerate(bones):
    doc['nodes'].append({'name': name, 'translation': (joints[i]-(joints[parent] if parent is not None else 0)).tolist()})
    if i in contact_points:
        doc['nodes'][-1]['extras']={'contactPatch':contact_points[i]}
    if parent is not None:
        doc['nodes'][parent+1].setdefault('children', []).append(i+1)
    ibm[i, 3, :3] = -joints[i]
doc['skins'] = [{'name': 'Dealer', 'joints': list(range(1, len(bones)+1)), 'skeleton':1, 'inverseBindMatrices':accessor(ibm, 'MAT4')}]
while len(bin_data)%4:
    bin_data.append(0)
doc['buffers'] = [{'byteLength':len(bin_data)}]
meta = json.dumps(doc, separators=(',', ':')).encode()
meta += b' '*(-len(meta)%4)
out.write_bytes(struct.pack('<III', 0x46546c67, 2, len(bin_data)+len(meta)+28)+struct.pack('<II',len(meta),0x4e4f534a)+meta+
                struct.pack('<II',len(bin_data),0x004e4942)+bin_data)
print(f'{len(surf_tri):,} triangles, {len(caps)} contact patches, {out.stat().st_size:,} bytes')
