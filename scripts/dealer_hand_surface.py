"""Join the palm, finger webs and digits into one smooth skinned surface."""
import numpy as np
from scipy.ndimage import binary_fill_holes, gaussian_filter
from scipy.spatial import cKDTree


def join_hand(parts, spacing=.0016):
    points=[]; triangles=[]; influences=[]
    for verts,faces,weights in parts:
        triangles.append(faces+len(influences))
        points.append(verts); influences.extend(weights)
    points=np.vstack(points); triangles=np.vstack(triangles)
    origin=points.min(axis=0)-spacing*4
    grid_points=(points-origin)/spacing
    shape=np.ceil(grid_points.max(axis=0)).astype(int)+5
    shell=np.zeros(shape,dtype=bool)
    tris=grid_points[triangles]
    steps=np.maximum(1,np.ceil(np.linalg.norm(tris-np.roll(tris,1,axis=1),axis=2).max(axis=1)*2).astype(int))
    for count in np.unique(steps):
        tri=tris[steps==count]
        i,j=np.tril_indices(count+1)
        uv=np.c_[j,i-j]/count
        samples=tri[:,0,None,:]+(tri[:,1]-tri[:,0])[:,None,:]*uv[None,:,0,None]+(tri[:,2]-tri[:,0])[:,None,:]*uv[None,:,1,None]
        shell[tuple(samples.round().astype(int).reshape(-1,3).T)]=True
    field=gaussian_filter(binary_fill_holes(shell).astype('f4'),1.15)
    # Surface nets place one vertex at the mean of the cell's isosurface crossings.
    offsets=np.array([[i,j,k] for i in (0,1) for j in (0,1) for k in (0,1)])
    dims=shape-1
    def corners(offset):
        return field[tuple(slice(i,i+n) for i,n in zip(offset,dims))]
    low=field[:-1,:-1,:-1].copy(); high=low.copy()
    for off in offsets:
        low=np.minimum(low,corners(off)); high=np.maximum(high,corners(off))
    level=.61
    cells=np.argwhere((low<level)&(high>=level))
    values=np.array([field[tuple((cells+o).T)] for o in offsets])
    average=np.zeros_like(cells,dtype=float); count=np.zeros(len(cells))
    for i,a in enumerate(offsets):
        for j,b in enumerate(offsets[i+1:],i+1):
            if np.sum(np.abs(a-b))!=1:continue
            cross=(values[i]>=level)!=(values[j]>=level)
            t=(level-values[i,cross])/(values[j,cross]-values[i,cross])
            average[cross]+=a+(b-a)*t[:,None]; count[cross]+=1
    vertices=(cells+average/count[:,None])*spacing+origin
    ids=np.full(dims,-1,dtype='i4'); ids[tuple(cells.T)]=np.arange(len(cells))
    polygons=[]
    for axis in range(3):
        a,b=(axis+1)%3,(axis+2)%3
        edge=np.eye(3,dtype=int)[axis]; axes=np.eye(3,dtype=int)
        source=corners(np.zeros(3,dtype=int))
        cross=np.argwhere((source>=level)!=(corners(edge)>=level))
        quad=np.column_stack([ids[tuple((cross-o).T)] for o in [axes[a]+axes[b],axes[b],np.zeros(3,dtype=int),axes[a]]])
        flip=source[tuple(cross.T)]<level
        quad[flip]=quad[flip,::-1]
        polygons.extend([quad[:,[0,1,2]],quad[:,[0,2,3]]])
    faces=np.vstack(polygons)
    # Smooth the grid sampling without shrinking the knuckles and fingertips.
    edges=np.concatenate([faces[:,[0,1]],faces[:,[1,2]],faces[:,[2,0]]])
    edges=np.unique(np.sort(edges,axis=1),axis=0)
    both=np.r_[edges,edges[:,::-1]]
    degree=np.bincount(both[:,0],minlength=len(vertices))[:,None]
    for gain in [.65,-.28]*5:
        total=np.zeros_like(vertices)
        np.add.at(total,both[:,0],vertices[both[:,1]])
        vertices+=gain*(total/degree-vertices)
    # Blend from the authored skin around each web and keep fingertips on their own bones.
    dist,near=cKDTree(points).query(vertices,k=5)
    coefficients=1/np.maximum(spacing*.25,dist)**2
    coefficients/=coefficients.sum(axis=1)[:,None]
    joint_ids=sorted({joint for row in influences for joint in row})
    source=np.array([[row.get(j,0) for j in joint_ids] for row in influences])
    dense=(source[near]*coefficients[:,:,None]).sum(axis=1)
    weights=[{joint_ids[j]:row[j] for j in np.flatnonzero(row>1e-5)} for row in dense]
    return vertices,faces,weights
