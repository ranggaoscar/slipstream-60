"""Original Kestrel W60 electric alpine relay racer. Blender 4.4+; no textures or downloads.
Editable assembly is saved first. Production export batches the same surfaces by material.
Blender +Y is the nose, +Z up. Coordinates are art units, not engineering specifications.
"""
from pathlib import Path
from math import cos,sin,pi
import bpy, bmesh
from mathutils import Vector
P=Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0

def finish(name,col,metal=0,rough=.35,emit=0,coat=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*col,1);m.use_nodes=True
    s=m.node_tree.nodes.get('Principled BSDF');s.inputs['Base Color'].default_value=(*col,1)
    s.inputs['Metallic'].default_value=metal;s.inputs['Roughness'].default_value=rough
    s.inputs['Coat Weight'].default_value=coat;s.inputs['Emission Color'].default_value=(*col,1);s.inputs['Emission Strength'].default_value=emit
    return m
ivory=finish('Ceramic white | flight surfaces',(.79,.83,.78),.32,.30,coat=.32)
gold=finish('Marigold | lacquer',(.94,.245,.026),.24,.27,coat=.42)
coal=finish('Graphite composite',(.027,.042,.053),.48,.34)
steel=finish('Bead-blasted titanium',(.28,.32,.34),.84,.30)
window=finish('Petrol | canopy',(.012,.095,.135),.62,.11,coat=.85)
nozzle=finish('Heat-stained alloy',(.19,.118,.088),.87,.33)
glow=finish('Ice-blue turbine light',(.19,.76,1),.12,.22,2.2)

def mesh(name,vertices,faces,mats,indices=None,smooth=False):
    me=bpy.data.meshes.new(name);me.from_pydata(vertices,[],faces);me.update()
    for m in mats:me.materials.append(m)
    for i,p in enumerate(me.polygons):
        p.material_index=indices[i] if indices else 0;p.use_smooth=smooth
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.to_mesh(me);bm.free()
    ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob);return ob

def loft(name,stations,mats,segments=48, paint=None,x=0):
    # y, half-breadth, height of waterline, depth above/below it
    v=[];f=[];idx=[]
    for y,w,z,h in stations:
        for j in range(segments):
            a=2*pi*j/segments;v.append((x+w*cos(a),y,z+h*sin(a)))
    for i in range(len(stations)-1):
        for j in range(segments):
            k=(j+1)%segments;a=i*segments;b=a+segments
            f.append((a+j,a+k,b+k,b+j));idx.append(paint(i,sin(2*pi*(j+.5)/segments)) if paint else 0)
    f.extend([tuple(reversed(range(segments))),tuple(range(len(v)-segments,len(v)))]);idx.extend([0,0]);return mesh(name,v,f,mats,idx,True)

def ribbon(name,rings,material,closed=False):
    v=[p for ring in rings for p in ring];n=len(rings[0]);f=[]
    for i in range(len(rings)-1):
        for j in range(n if closed else n-1):
            k=(j+1)%n;f.append((n*i+j,n*i+k,n*(i+1)+k,n*(i+1)+j))
    return mesh(name,v,f,[material],smooth=True)

def profile(y,w,z,h,angle,x=0): return (x+w*cos(angle),y,z+h*sin(angle))
def band(name,y,w,z,h,depth,material,x=0):
    return ribbon(name,[[profile(y+dy,w,z,h,j*2*pi/48,x) for j in range(48)] for dy in (-depth/2,depth/2)],material,True)

loft('Carbon keel and ceramic pressure hull', [(-2.05,.22,.12,.17),(-1.92,.39,.12,.23),(-1.56,.52,.13,.31),(-.9,.62,.13,.35),(-.2,.63,.155,.37),(.55,.55,.17,.33),(1.22,.435,.14,.255),(1.8,.285,.10,.17),(2.34,.105,.065,.082),(2.57,.016,.045,.022)], [ivory,coal,gold],64,lambda i,h:1 if h<-.26 else (2 if i>=7 or -.26<h<-.05 else 0))
# A continuous dark rubber seal with a raised, curved, tinted bubble, not a faceted plate.
loft('Canopy seal',[(-1.04,.095,.44,.04),(-.77,.35,.414,.105),(-.1,.42,.43,.12),(.54,.337,.436,.095),(1.16,.13,.358,.045),(1.28,.012,.330,.016)],[coal])
canopy=[(-.94,.065,.455,.065),(-.73,.313,.46,.25),(-.4,.389,.466,.342),(-.04,.391,.472,.365),(.37,.35,.468,.313),(.72,.263,.44,.226),(1.01,.155,.402,.137),(1.22,.014,.358,.019)]
loft('Teardrop glazing',canopy,[window],64)
for k in [1,5]:
    y,w,z,h=canopy[k];band('Canopy transverse bow',y,w+.006,z,h+.007,.032,steel)
# Airfoil sections: actual thickness, upper camber, sweep, dihedral, painted and metallic panels.
def foil(name,side,sections,mats):
    vertices=[];faces=[];idx=[]; steps=22
    for x,front,back,z,h,col in sections:
        for j in range(steps):
            a=2*pi*j/steps;t=(1-cos(a))*.5
            vertices.append((side*x,front+(back-front)*t,z+.04*sin(pi*t)+h*sin(a)*(1-.58*t)))
    for i in range(len(sections)-1):
        for j in range(steps):
            k=(j+1)%steps;a=i*steps;b=a+steps
            faces.append((a+j,a+k,b+k,b+j));idx.append(2 if j>=steps//2 else (3 if j==0 else sections[i][5]))
    faces.extend([tuple(range(steps)),tuple(range(len(vertices)-steps,len(vertices)))]);idx.extend([2,1]);return mesh(name,vertices,faces,mats,idx,True)
wing=[(.39,1.10,-1.47,.075,.145,0),(.7,.86,-1.60,.088,.141,0),(1.12,.45,-1.72,.105,.112,0),(1.56,.02,-1.82,.135,.097,0),(1.67,-.08,-1.83,.149,.083,2),(1.72,-.14,-1.83,.156,.08,1),(2.12,-.53,-1.86,.22,.068,1),(2.42,-.87,-1.88,.30,.04,2),(2.53,-1.17,-1.78,.34,.023,1),(2.56,-1.40,-1.70,.35,.016,1)]
for d in [-1,1]:
    foil('Port wing' if d<0 else 'Starboard wing',d,wing,[ivory,gold,coal,steel]);x=d*.73
    loft('Drive nacelle', [(-1.92,.255,.14,.24),(-1.68,.34,.13,.31),(-1.27,.378,.10,.365),(-.5,.37,.075,.35),(.13,.31,.09,.295),(.52,.255,.105,.24),(.65,.204,.1,.185)], [ivory,coal,gold],48,lambda i,h:1 if h<-.1 else (2 if i==4 or h>.9 else 0),x)
    for y,w,z,h,m in [(-1.66,.344,.13,.316,coal),(-1.82,.30,.13,.28,steel),(.61,.237,.102,.22,steel)]:band('Nacelle band',y,w,z,h,.043,m,x)
    # Recessed exhaust: outer shoulder and convergent inside throat share a radial profile.
    rings=[(-1.69,.33),(-1.91,.315),(-2.06,.265),(-2.065,.222),(-1.93,.18)]
    ribbon('Exhaust rolled bell',[[profile(y,r,.14,r,j*2*pi/40,x) for j in range(40)] for y,r in rings],nozzle,True)
    loft('Turbine aperture',[(-1.951,.184,.14,.184),(-1.94,.187,.14,.187)],[glow],40,x=x)
    loft('Spindle',[(-2.04,.025,.14,.025),(-1.96,.085,.14,.085),(-1.939,.087,.14,.087)],[coal],32,x=x)
    loft('Intake throat',[(.651,.199,.101,.179),(.659,.185,.101,.167)],[coal],44,x=x)
    for j in range(12):
        a=j*pi/6; verts=[(x+r*cos(a+o),y,.14+r*sin(a+o)) for r,o,y in [(.081,0,-1.972),(.196,.13,-1.975),(.19,.33,-1.971),(.087,.24,-1.973)]]
        mesh('Turbine vanes',verts,[(0,1,2,3)],[steel])
    for j in range(5):
        y=-.62-j*.126
        v=[(x+dx,y+dy,.452-abs(dx)*.12) for dx,dy in [(-.145,0),(.145,0),(.136,-.046),(-.138,-.046)]];mesh('Cooling louvre',v,[(0,1,2,3)],[coal])
    # Swept cantilever tail: stacked airfoil sections, contrasting rudder and band.
    tail=[(.29,-.88,-1.85,.125,0),(.47,-1.06,-1.94,.14,0),(.81,-1.46,-2.04,.105,1),(.91,-1.58,-2.06,.083,2),(1.02,-1.74,-2.09,.048,1)]
    verts=[];faces=[];ids=[]
    for z,front,back,th,_ in tail:
        for w,y in [(0,front),(th,(front+back)*.50),(th*.32,back),(-th*.32,back),(-th,(front+back)*.50)]:verts.append((d*(.76+(z-.29)*.32+w*.40),y,z))
    for i in range(len(tail)-1):
        for j in range(5):faces.append((i*5+j,i*5+(j+1)%5,(i+1)*5+(j+1)%5,(i+1)*5+j));ids.append(2 if j==2 else tail[i][4]);
    faces.extend([(0,1,2,3,4),(20,21,22,23,24)]);ids.extend([0,1]);mesh('Canted stabiliser',verts,faces,[ivory,gold,coal],ids)
    for x0,x1 in [(1.03,1.49),(1.81,2.11)]:
        v=[(d*xx,-1.37-.32*(xx-1.03)+dy,.18+(xx-1.03)*.087) for xx,dy in [(x0,0),(x1,0),(x1,-.014),(x0,-.014)]];mesh('Flap joint',v,[(0,1,2,3)],[coal])
# Original race stencil: individually cut stripes and numerals, no font dependency.
segments=[((.04,.42),(.24,.42)),((.255,.39),(.255,.24)),((.255,.19),(.255,.045)),((.04,.02),(.24,.02)),((.025,.045),(.025,.19)),((.025,.24),(.025,.39)),((.04,.216),(.24,.216))]
for n,enabled in enumerate([[0,2,3,4,5,6],[0,1,2,3,4,5]]):
    for j in enabled:
        (x1,y1),(x2,y2)=segments[j];v=Vector((x2-x1,y2-y1));v.normalize();dx,dy=-v.y*.022,v.x*.022
        points=[(x1+dx,y1+dy),(x2+dx,y2+dy),(x2-dx,y2-dy),(x1-dx,y1-dy)]
        verts=[(.98+n*.31+x+y*.10,-1.12+y,.243+.051*(n*.31+x)) for x,y in points];mesh('Race stencil 60',verts,[(0,1,2,3)],[coal])
for j in range(3):
    x=-1.14-j*.16;mesh('Team flash',[(x,-.57,.256),(x-.072,-.605,.256),(x-.20,-1.00,.26),(x-.128,-.97,.26)],[(0,1,2,3)],[gold])
bpy.ops.wm.save_as_mainfile(filepath=str(P/'tools/kestrel.blend'))
bpy.ops.object.select_all(action='SELECT');bpy.context.view_layer.objects.active=bpy.context.selected_objects[0];bpy.ops.object.join();bpy.context.active_object.name='Kestrel W60 | flight assembly'
bpy.ops.export_scene.gltf(filepath=str(P/'public/models/kestrel.glb'),export_format='GLB',export_apply=True,export_texcoords=False,export_tangents=False)
