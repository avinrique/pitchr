"""Build the dealer's sleeves and articulated hands in a relaxed working pose."""
import numpy as np
from scipy.spatial.transform import Rotation
from scipy.interpolate import PchipInterpolator
from dealer_hand_surface import join_hand


def unit(v):
    return v / max(1e-9, np.linalg.norm(v))


def build_arms(bones, add_surface, materials):
    """Each surface is bound in model space. Palm coordinates share the card plane at runtime."""
    skin_parts=[]
    contact_points={}
    scale = 1.18
    origin = np.array([.052, .962, -.045])

    def joint(name, point, parent):
        bones.append((name, np.asarray(point), parent))
        return len(bones)-1

    def loft(rows, reference, material, segments=20, open_ends=False):
        # Each row specifies centre, cross-section radii and skin weights.
        centers = np.array([row[0] for row in rows])
        tangents = np.gradient(centers, axis=0)
        vertices, weights, faces, uvs = [], [], [], []
        lateral = reference.copy()
        longitudinal = np.r_[0,np.cumsum(np.linalg.norm(np.diff(centers,axis=0),axis=1))]
        longitudinal /= longitudinal[-1]
        for i, (_, radius_a, radius_b, weight) in enumerate(rows):
            t = unit(tangents[i])
            # Transport the previous frame around the elbow so the cuff never twists.
            a = unit(lateral - t * np.dot(lateral, t))
            lateral = a
            b = np.cross(t, a)
            for j in range(segments):
                phi = j * 2*np.pi/segments
                v=longitudinal[i]
                fold=1.
                if material==materials['suit']:
                    crease=lambda center,width: np.exp(-((v-center)/width)**2)
                    fold += .095*crease(.54+.026*np.cos(phi+.4),.029)-.060*crease(.59+.023*np.cos(phi+.4),.022)
                    fold += .05*crease(.74+.014*np.sin(phi),.019)+.022*np.cos(3*phi+.7)*np.sin(np.pi*v)
                vertices.append(centers[i]+fold*(radius_a*np.cos(phi)*a+radius_b*np.sin(phi)*b))
                uvs.append([j/segments,v])
                weights.append(weight)
            if i:
                for j in range(segments):
                    k = (j+1) % segments
                    v = (i-1)*segments
                    faces.extend([[v+j,v+k,v+j+segments],[v+k,v+k+segments,v+j+segments]])
        for end, flip in ([] if open_ends else [(0,True),(len(rows)-1,False)]):
            for i in range(1,segments-1):
                f = [end*segments,end*segments+i,end*segments+i+1]
                faces.append(f[::-1] if flip else f)
        if material==materials['skin']:
            skin_parts.append((np.array(vertices),np.array(faces),weights))
            return
        # Duplicate the wrap seam for texture coordinates while sharing its normals.
        uv=np.array(uvs); verts=np.array(vertices); faces=np.array(faces)
        wrap=np.where(np.ptp(uv[faces,0],axis=1)>.5)[0]
        seam={}
        for f in wrap:
            for j,v in enumerate(faces[f]):
                if uv[v,0]<.5:
                    if v not in seam:
                        seam[v]=len(vertices); vertices.append(verts[v]); weights.append(weights[v]); uvs.append([uv[v,0]+1,uv[v,1]])
                    faces[f,j]=seam[v]
        add_surface(np.array(vertices),faces,weights,material,np.array(uvs),seam)

    for side, sign in [('L',-1),('R',1)]:
        shoulder = np.array([-.209,.537,.061] if sign<0 else [.145,.534,-.008])
        deck = Rotation.from_euler('YXZ',[-.14,-.59,.10]).as_matrix()
        yaw = .16 if sign<0 else -.11
        neutral = deck@Rotation.from_rotvec([0,0,yaw]).as_matrix()
        grip = np.array([0.,1.489,.352])+deck@np.array([sign*.148, -.039 if sign<0 else .036, .00172])
        wrist = (grip-origin)/scale
        pole = (np.array([sign*.345,1.257,.090])-origin)/scale
        aim = unit(wrist-shoulder)
        distance = np.linalg.norm(wrist-shoulder)
        along = (.266**2-.258**2+distance**2)/(2*distance)
        elbow = shoulder+along*aim+np.sqrt(.266**2-along**2)*unit(pole-shoulder-aim*np.dot(pole-shoulder,aim))
        upper = joint('upper_'+side, shoulder,0)
        fore = joint('fore_'+side,elbow,upper)
        hand = joint('hand_'+side,wrist,fore)
        arm, lower = elbow-shoulder,wrist-elbow
        rows = []
        for d, wide, thick in [(-.31,.020,.029),(-.24,.057,.062),(-.14,.084,.084),(-.02,.089,.092),(.19,.084,.087),
                                (.43,.073,.077),(.68,.066,.069),(.80,.064,.066),(.90,.062,.064)]:
            rows.append((shoulder+arm*d,wide,thick,{upper:1}))
        rows.append((elbow,.062,.064,{upper:.5,fore:.5}))
        for d, wide, thick in [(.06,.063,.065),(.12,.064,.065),(.18,.061,.062),(.23,.059,.061),(.32,.056,.058),(.50,.052,.054),
                                (.71,.047,.049),(.83,.042,.045),(.88,.039,.042),(.926,.038,.040)]:
            rows.append((elbow+lower*d,wide,thick,{fore:1}))
        loft(rows,np.array([0.,0.,1.]),materials['suit'],32,open_ends=True)
        # A narrow bound edge gives the sleeve opening a clean silhouette.
        loft([(elbow+lower*d,.040,.042,{fore:1}) for d in [.911,.919,.929]],
             np.array([0.,0.,1.]),materials['welt'],32,open_ends=True)
        direction = np.array([-sign,1,1])/scale

        def p(x,y,z):
            return wrist+np.array([x,y,z])*direction

        hand_ref = np.array([0.,1.,0.])
        # The back of the hand faces the player. The palm ends before the
        # card edge, leaving space between the four metacarpal heads.
        palm_rows = [(.014,0,-.004,.025,.018),(.032,.001,-.001,.032,.019),
                     (.048,.001,.006,.038,.017),(.059,0,.010,.040,.014),
                     (.068,-.001,.013,.037,.012),(.074,-.001,.014,.026,.008)]
        incoming=neutral.T@unit(lower)
        palm=[(wrist+incoming*d/scale,a/scale,b/scale,{hand:1}) for d,a,b in
              [(-.064,.027,.022),(-.043,.026,.021),(-.021,.023,.018),(0,.022,.017)]]
        palm.extend((p(x,y,z),a/scale,b/scale,{hand:1}) for x,y,z,a,b in palm_rows)
        loft(palm,hand_ref,materials['skin'],32)

        digits=[]
        for digit,v,base_u,reach,radius,splay in [
                ('index', .030,.065,.065,.0087,.011),
                ('middle',.010,.069,.071,.0091,.003),
                ('ring',-.011,.066,.065,.0083,-.004),
                ('pinky',-.030,.057,.052,.0068,-.012)]:
            # An MCP arch, a raised middle joint and a flattened terminal pad
            # give each finger its own silhouette and face contact.
            knots=np.array([0,.15,.38,.51,.68,.80,.89,.95,1.])
            heights=np.array([.012,.018,.026,.027,.020,.0126,.0078,.0068,.0067])
            widths=radius*np.array([.86,1.,.94,1.,.83,.80,.80,.68,.12])
            depths=np.array([.010,.009,.008,.008,.0068,.0064,.0060,.0048,.0010])*(.83 if digit=='pinky' else 1.)
            widths[-1]=radius*.16
            # Hold the fleshy underside tangent to the varnish on even the smallest fingertip.
            heights[-3:]=depths[-3:]+[.00085,.0010,.0013]
            side_curve=splay*np.array([0,.20,.46,.61,.78,.87,.94,.98,1.])
            sample=PchipInterpolator(knots,np.c_[base_u+reach*knots,v+side_curve,heights,widths,depths])
            base=joint(digit+'_'+side,p(*sample(0)[:3]),hand)
            bend=joint(digit+'_bend_'+side,p(*sample(.51)[:3]),base)
            rows=[]
            for t in np.linspace(0,1,25):
                u,y,z,wide,deep=sample(t)
                weight=np.clip((t-.41)/.20,0,1)
                rows.append((p(u,y,z),wide/scale,deep/scale,{base:1-weight,bend:weight}))
            loft(rows,hand_ref,materials['skin'],20)
            digits.append((sample,radius,bend))

        # The thumb has a separate web and passes around the end of the
        # packet to oppose the fingers on the reverse face.
        thumb_path=np.array([
            [.021,.013,-.002,.016,.012], [.032,.027,-.002,.016,.013],
            [.043,.042,-.004,.014,.012], [.054,.054,-.008,.012,.011],
            [.065,.062,-.014,.011,.010], [.079,.066,-.013,.0105,.0088],
            [.092,.064,-.013,.010,.0085], [.104,.060,-.012,.009,.0070],
            [.111,.057,-.010,.004,.0036], [.113,.056,-.010,.0012,.0011]])
        t=np.linspace(0,1,len(thumb_path))
        curve=PchipInterpolator(t,thumb_path)
        thumb=joint('thumb_'+side,p(*thumb_path[0,:3]),hand)
        tip=joint('thumb_bend_'+side,p(*thumb_path[5,:3]),thumb)
        rows=[]
        for u in np.linspace(0,1,25):
            x,y,z,a,b=curve(u)
            w=np.clip((u-.44)/.21,0,1)
            rows.append((p(x,y,z),a/scale,b/scale,{thumb:1-w,tip:w}))
        loft(rows,hand_ref,materials['skin'],20)
        vertices,faces,weights=join_hand(skin_parts)
        skin_parts.clear()
        # The nail beds, creases and knuckles have continuous colour on the
        # same surface as the pads, so a nail cannot float or flicker on a card.
        local=(vertices-wrist)/direction
        x,y,z=local.T
        colour=np.ones((len(vertices),3))
        for sample,radius,bend in digits:
            # Store an actual point on the terminal pad in its joint space.
            # The renderer uses this to settle on the exposed card surface.
            candidates=np.array([i for i,row in enumerate(weights) if row.get(bend,0)>.95])
            distal=candidates[x[candidates]>x[candidates].max()-.012]
            sole=distal[np.argsort(z[distal])[:16]]
            footprint=np.unique([sole[0],sole[np.argmin(x[sole])],sole[np.argmax(x[sole])],
                                 sole[np.argmin(y[sole])],sole[np.argmax(y[sole])]])
            contact_points[bend]=(vertices[footprint]-bones[bend][1]).tolist()
            start=sample(0)[0]; length=sample(1)[0]-start
            t=np.clip((x-start)/length,0,1)
            mid=sample(t)
            lateral=(y-mid[:,1])/np.maximum(.001,mid[:,3])
            top=np.clip((z-mid[:,2])/(mid[:,4]+.0003),0,1)
            body=np.exp(-1.6*lateral**2)*top
            warm=np.exp(-((t-.48)/.12)**2)*body
            crease=np.exp(-((t-.47-.017*lateral**2)/.025)**2)*body
            colour-=warm[:,None]*[.032,.075,.083]+crease[:,None]*[.033,.047,.042]
            # The nail is inset along the distal phalanx, with a rounded cuticle.
            oval=((t-.846)/.116)**2+(lateral/.72)**2
            nail=np.clip((1-oval)*5,0,1)*np.clip((top-.37)*4,0,1)
            colour+=nail[:,None]*[.061,-.165,-.126]
            ridge=np.exp(-((oval-.98)/.18)**2)*top
            colour-=ridge[:,None]*[.018,.035,.033]
        # The warmer thumb pad is on the far face, opposite the other digits.
        thumb_pad=np.exp(-((x-.096)/.024)**2-((y-.064)/.014)**2-((z+.017)/.011)**2)
        colour-=thumb_pad[:,None]*[.012,.055,.049]
        add_surface(vertices,faces,weights,materials['skin'],np.zeros((len(vertices),2)),{},colour)
    return contact_points
