# Film de lancement (app/intro.webm) : le logo se construit pièce par pièce. Rendu : Blender (pip install bpy).
#   python film.py l=1920 h=1080 s=12 dos=images     (un aperçu : l=640 h=360 ; quelques instants seulement : t=0,1.5,2.3)
#   python son.py                                     → son.wav
#   ffmpeg -framerate 30 -i images/%04d.png -i son.wav -vf noise=alls=2:allf=t -c:v libvpx-vp9 -crf 24 -b:v 0 -pix_fmt yuv420p -c:a libopus -b:a 160k ../../app/intro.webm
# Il faut titre.ttf et sous.ttf à côté : Mona Sans 650 (largeur 112) et 480, tirées de app/polices avec fontTools.varLib.instancer.
import bpy, bmesh, math, sys, os
from mathutils import Vector, Euler, Matrix
A=dict(a.split("=") for a in sys.argv[1:] if "=" in a)
L,H=int(A.get("l",1280)),int(A.get("h",720)); ECH=int(A.get("s",32)); IPS=int(A.get("ips",30)); DOS=A.get("dos","images")
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; T=lambda s: s*IPS+1
# ---------- formes ----------
P=lambda x,y: ((x-450)/450,-(y-450)/450)
def arc(p0,c,p1,n=14): return [((1-t)**2*p0[0]+2*(1-t)*t*c[0]+t*t*p1[0],(1-t)**2*p0[1]+2*(1-t)*t*c[1]+t*t*p1[1]) for t in [i/n for i in range(n+1)]]
BARRE=[(172,309),(257,198)]+arc((588,198),(655,200),(701,253))+[(557,384)]+arc((557,328),(556,309),(538,309),6)
COCHE=[(184,374),(419,374),(521,474),(778,243),(778,376),(521,607),(388,474),(310,474),(310,667),(184,770)]
COIN=[(376,546),(475,643),(376,643)]
def piece(nom,pts,ep,mat,centre):
    bm=bmesh.new(); v=[bm.verts.new((P(*p)[0]-centre[0],P(*p)[1]-centre[1],0)) for p in pts]; f=bm.faces.new(v); bm.normal_update()
    if f.normal.z<0: f.normal_flip()
    r=bmesh.ops.extrude_face_region(bm,geom=[f]); bmesh.ops.translate(bm,verts=[e for e in r["geom"] if isinstance(e,bmesh.types.BMVert)],vec=(0,0,ep)); bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    me=bpy.data.meshes.new(nom); bm.to_mesh(me); o=bpy.data.objects.new(nom,me); S.collection.objects.link(o); o.data.materials.append(mat)
    b=o.modifiers.new("b","BEVEL"); b.width=.016; b.segments=4; b.limit_method="ANGLE"; b.angle_limit=math.radians(28); b.harden_normals=True
    for q in me.polygons: q.use_smooth=True
    return o
def tour(nom,profil,mat,n=256): # solide de révolution autour de Z
    bm=bmesh.new(); an=[[bm.verts.new((r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z)) for r,z in profil] for i in range(n)]
    for i in range(n):
        for k in range(len(profil)-1): bm.faces.new((an[i][k],an[(i+1)%n][k],an[(i+1)%n][k+1],an[i][k+1]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new(nom); bm.to_mesh(me); o=bpy.data.objects.new(nom,me); S.collection.objects.link(o); me.materials.append(mat)
    for q in me.polygons: q.use_smooth=True
    return o
# ---------- matières ----------
def mat(nom,**k):
    m=bpy.data.materials.new(nom); m.use_nodes=True; b=m.node_tree.nodes["Principled BSDF"]
    for a,v in k.items(): b.inputs[a.replace("_"," ")].default_value=v
    return m,b,m.node_tree
lin=lambda h: tuple(((c/255+.055)/1.055)**2.4 if c/255>.04045 else c/255/12.92 for c in (int(h[i:i+2],16) for i in (0,2,4)))+(1,)
blanc,_,_=mat("blanc",Base_Color=lin("FFFFFF"),Emission_Color=lin("E8F0FF"),Emission_Strength=.16,Roughness=.3,Coat_Weight=.6,Coat_Roughness=.08)
acier,ba,nt=mat("acier",Base_Color=lin("8D9BB4"),Metallic=1,Roughness=.24)
laque,bl,nt=mat("laque",Metallic=.55,Roughness=.36,Coat_Weight=.7,Coat_Roughness=.16)
co=nt.nodes.new("ShaderNodeTexCoord"); sx=nt.nodes.new("ShaderNodeSeparateXYZ"); ma=nt.nodes.new("ShaderNodeMapRange"); ma.inputs["From Min"].default_value=-1; ma.inputs["From Max"].default_value=.55; cr=nt.nodes.new("ShaderNodeValToRGB")
nt.links.new(co.outputs["Object"],sx.inputs[0]); nt.links.new(sx.outputs["Y"],ma.inputs["Value"]); nt.links.new(ma.outputs[0],cr.inputs[0]); nt.links.new(cr.outputs[0],bl.inputs["Base Color"])
cr.color_ramp.elements[0].color=lin("00B4EC"); cr.color_ramp.elements[1].color=lin("02102E"); e=cr.color_ramp.elements.new(.42); e.color=lin("044A86")
gorge,_,_=mat("gorge",Base_Color=lin("05080F"),Roughness=.5)
# anneau de progression : la lumière avance, bronze, argent, or, saphir, diamant
lum=bpy.data.materials.new("lum"); lum.use_nodes=True; nt=lum.node_tree; nt.nodes.clear(); N=nt.nodes.new; k=nt.links.new
co=N("ShaderNodeTexCoord"); sx=N("ShaderNodeSeparateXYZ"); at=N("ShaderNodeMath"); at.operation="ARCTAN2"; k(co.outputs["Object"],sx.inputs[0]); k(sx.outputs["X"],at.inputs[0]); k(sx.outputs["Y"],at.inputs[1]) # 0 en haut, sens des aiguilles
dv=N("ShaderNodeMath"); dv.operation="DIVIDE"; dv.inputs[1].default_value=2*math.pi; k(at.outputs[0],dv.inputs[0]); fr=N("ShaderNodeMath"); fr.operation="FLOORED_MODULO"; fr.inputs[1].default_value=1; k(dv.outputs[0],fr.inputs[0])
pr=N("ShaderNodeValue"); pr.name="progres"; d=N("ShaderNodeMath"); d.operation="SUBTRACT"; k(pr.outputs[0],d.inputs[0]); k(fr.outputs[0],d.inputs[1])
al=N("ShaderNodeMapRange"); al.inputs["From Min"].default_value=0; al.inputs["From Max"].default_value=.004; k(d.outputs[0],al.inputs["Value"])
te=N("ShaderNodeMapRange"); te.inputs["From Min"].default_value=0; te.inputs["From Max"].default_value=.05; te.inputs["To Min"].default_value=3.2; te.inputs["To Max"].default_value=1; k(d.outputs[0],te.inputs["Value"])
cr=N("ShaderNodeValToRGB"); k(fr.outputs[0],cr.inputs[0]); R=cr.color_ramp; T5=("F0641E","C3D2EA","FFA400","1E5BFF","22E0FF"); R.elements[0].color=lin(T5[0]); R.elements[1].color=lin(T5[4]) # bronze, argent, or, saphir, diamant : un cinquième chacun
for i_ in range(1,5):
    for p_,h_ in ((i_/5-.018,T5[i_-1]),(i_/5+.018,T5[i_])): R.elements.new(p_).color=lin(h_)
fo=N("ShaderNodeValue"); fo.name="force"; m1=N("ShaderNodeMath"); m1.operation="MULTIPLY"; k(al.outputs[0],m1.inputs[0]); k(te.outputs[0],m1.inputs[1]); m2=N("ShaderNodeMath"); m2.operation="MULTIPLY"; k(m1.outputs[0],m2.inputs[0]); k(fo.outputs[0],m2.inputs[1])
em=N("ShaderNodeEmission"); k(cr.outputs[0],em.inputs[0]); k(m2.outputs[0],em.inputs[1]); ou=N("ShaderNodeOutputMaterial"); k(em.outputs[0],ou.inputs[0])
# ---------- objets ----------
piv=bpy.data.objects.new("pivot",None); S.collection.objects.link(piv)
def bis(r0,r1,z0,z1,b=.02): return [(r0,z0),(r1-b,z0),(r1-b*.3,z0+b*.3),(r1,z0+b),(r1,z1-b),(r1-b*.3,z1-b*.3),(r1-b,z1),(r0,z1)]
disque=tour("disque",[(0,-.1),(1.03,-.1),(1.03,.0),(0,.0)],laque)
canal=tour("canal",[(.955,-.03),(1.03,-.03)],gorge); feu=tour("feu",[(.968,-.018),(.98,-.008),(1.005,-.008),(1.017,-.018)],lum)
bord=tour("bord",[(1.03,-.13),(1.03,.028),(1.036,.036),(1.045,.04),(1.105,.04),(1.118,.034),(1.125,.02),(1.125,-.11),(1.118,-.124),(1.105,-.13),(1.03,-.13)],acier)
levre=tour("levre",[(1.008,.0),(1.011,.012),(1.018,.016),(1.026,.012),(1.03,-.03)],acier)
EP=.13; cs={"barre":(P(430,285)),"coche":(P(480,500)),"coin":(P(405,610))}
barre=piece("barre",BARRE,EP,blanc,cs["barre"]); coche=piece("coche",COCHE,EP,blanc,cs["coche"]); coin=piece("coin",COIN,EP,blanc,cs["coin"])
mm=bpy.data.materials.new("halo"); mm.use_nodes=True; nh=mm.node_tree; nh.nodes.clear(); he=nh.nodes.new("ShaderNodeEmission"); he.inputs[0].default_value=lin("1B9BFF"); ho=nh.nodes.new("ShaderNodeOutputMaterial"); nh.links.new(he.outputs[0],ho.inputs[0])
halo=tour("halo",[(.8,-.14),(1.04,-.14)],mm)
for o in (disque,canal,feu,bord,levre,barre,coche,coin,halo): o.parent=piv
murm,_,_=mat("mur",Base_Color=lin("0F1C38"),Roughness=.62,Specular_IOR_Level=.2)
me=bpy.data.meshes.new("mur"); me.from_pydata([(-14,-9,0),(14,-9,0),(14,9,0),(-14,9,0)],[],[(0,1,2,3)]); mur=bpy.data.objects.new("mur",me); S.collection.objects.link(mur); mur.location=(0,0,-.62); me.materials.append(murm)
# le nom : il sort de derrière la médaille
bord_mot=bpy.data.objects.new("bord_mot",None); S.collection.objects.link(bord_mot)
def texte(nom,t,police,taille,x,y,m):
    c=bpy.data.curves.new(nom,"FONT"); c.body=t; c.font=bpy.data.fonts.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),f"{police}.ttf")); c.size=taille; c.extrude=.018 if police=="titre" else .006; c.bevel_depth=.004 if police=="titre" else .0015; c.bevel_resolution=2; c.align_x="LEFT"; c.materials.append(m); o=bpy.data.objects.new(nom,c); S.collection.objects.link(o); o.location=(x,y,0); return o
def encre(nom,h,rug):
    m,b,n=mat(nom,Base_Color=lin(h),Emission_Color=lin(h),Emission_Strength=.3,Roughness=rug); g=n.nodes.new("ShaderNodeNewGeometry"); sp=n.nodes.new("ShaderNodeSeparateXYZ"); v=n.nodes.new("ShaderNodeValue"); v.name="lim"; c=n.nodes.new("ShaderNodeMath"); c.operation="GREATER_THAN"; n.links.new(g.outputs["Position"],sp.inputs[0]); n.links.new(sp.outputs["X"],c.inputs[0]); n.links.new(v.outputs[0],c.inputs[1]); n.links.new(c.outputs[0],b.inputs["Alpha"]); return m,v
e1,lim1=encre("encre1","F4F7FC",.3); e2,lim2=encre("encre2","A9BBD6",.4)
mot=texte("mot","PSSN","titre",1.0,0,0,e1); sous=texte("sous","Achievement Tracker","sous",.3,0,0,e2); bpy.context.view_layer.update(); sous.data.size*=mot.dimensions.x/sous.dimensions.x; bpy.context.view_layer.update(); LM=mot.dimensions.x; print("largeur",LM,sous.dimensions.x)
# éclats de métal projetés à l'impact, aux couleurs des trophées
import random; al_=random.Random(7); ecl=[]
mets=[mat("ecl"+h,Base_Color=lin(h),Metallic=1,Roughness=.25)[0] for h in ("DDE6F4","8FB4FF","3E7BFF","5FEAFF","F4F8FF")]
for i in range(46):
    an=2*math.pi*(i+al_.random()*.8)/46; t=.016+.034*al_.random()**2; bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,verts=bm.verts,vec=(t*1.6,t,t*.35)); bmesh.ops.bevel(bm,geom=bm.edges[:],offset=t*.08,segments=2,affect="EDGES"); me=bpy.data.meshes.new("ecl"); bm.to_mesh(me); bm.free(); me.materials.append(mets[int(((an/(2*math.pi))%1)*5)]); o=bpy.data.objects.new("ecl",me); S.collection.objects.link(o)
    ecl.append((o,(math.sin(an)*1.0,math.cos(an)*1.0,-.05),(math.sin(an)*(1.1+2.6*al_.random()),math.cos(an)*(1.1+2.6*al_.random()),.4+3.4*al_.random()**1.6),tuple(al_.uniform(-14,14) for _ in range(3))))
# ---------- lumières ----------
def aire(nom,pos,vers,tx,ty,W,c="FFFFFF"):
    li=bpy.data.lights.new(nom,"AREA"); li.shape="RECTANGLE"; li.size=tx; li.size_y=ty; li.energy=W; li.color=lin(c)[:3]; o=bpy.data.objects.new(nom,li); S.collection.objects.link(o); o.location=pos; o.rotation_euler=(Vector(vers)-Vector(pos)).to_track_quat("-Z","Y").to_euler(); return o
cle=aire("cle",(-3.2,3.4,4.2),(0,0,0),3.2,2.0,230); bande=aire("bande",(3.6,-.6,2.6),(0,0,0),.35,4.5,120,"BFD8FF"); dessus=aire("dessus",(0,4.2,.6),(0,0,0),5,.6,130,"DCE9FF"); contre=aire("contre",(-2.5,-3.2,-1.6),(0,0,0),4,1.2,160,"1E8BFF"); balai=aire("balai",(-5,2,3.2),(0,0,0),.5,3.4,0)
w=bpy.data.worlds.new("w"); S.world=w; w.use_nodes=True; w.node_tree.nodes["Background"].inputs[0].default_value=lin("0A1222"); w.node_tree.nodes["Background"].inputs[1].default_value=.35
# ---------- caméra ----------
cam=bpy.data.cameras.new("cam"); co=bpy.data.objects.new("cam",cam); S.collection.objects.link(co); S.camera=co; cam.sensor_width=36; cible=bpy.data.objects.new("cible",None); S.collection.objects.link(cible); co.rotation_mode="QUATERNION"
cam.dof.use_dof=True; point=bpy.data.objects.new("point",None); S.collection.objects.link(point); cam.dof.focus_object=point
# ---------- animation : u = temps en secondes ----------
def lisse(x): x=max(0,min(1,x)); return x*x*x*(x*(6*x-15)+10)
def expo(x): x=max(0,min(1,x)); return 1 if x>=1 else 1-2**(-9*x)
def part(x): x=max(0,min(1,x)); return x**3
def mixe(a,b,t): return tuple(x+(y-x)*t for x,y in zip(a,b)) if isinstance(a,tuple) else a+(b-a)*t
IMPACT=2.35; FIN=5.1; NB=round((FIN-.1)*IPS)
def courbe(cles,u): # clés (temps, valeur) reliées en douceur, sans jamais s'arrêter net (Hermite)
    if u<=cles[0][0]: return cles[0][1]
    if u>=cles[-1][0]: return cles[-1][1]
    i=next(i for i in range(len(cles)-1) if cles[i][0]<=u<cles[i+1][0]); vec=isinstance(cles[0][1],tuple); V=lambda j: cles[j][1] if vec else (cles[j][1],)
    pente=lambda j: tuple(0 for _ in V(j)) if j in (0,len(cles)-1) else tuple((b-a)/(cles[j+1][0]-cles[j-1][0]) for a,b in zip(V(j-1),V(j+1)))
    h=cles[i+1][0]-cles[i][0]; t=(u-cles[i][0])/h; a,b,ma,mb=V(i),V(i+1),pente(i),pente(i+1)
    r=tuple((2*t**3-3*t*t+1)*p+(t**3-2*t*t+t)*h*q+(-2*t**3+3*t*t)*s+(t**3-t*t)*h*m for p,s,q,m in zip(a,b,ma,mb)); return r if vec else r[0]
def poser(u):
    # l'anneau : il court d'abord, ralentit, puis se ferme à l'impact
    pr.outputs[0].default_value=courbe([(-.4,-.02),(.0,.05),(.9,.46),(1.7,.8),(2.12,.93),(IMPACT,1.03)],u)
    apres=u-IMPACT; fo.outputs[0].default_value=.8+(2.2*math.exp(-apres*5) if apres>=0 else 0)-(.06*lisse(apres/1.2) if apres>0 else 0)
    # les pièces : chacune arrive de loin, tourne, et se pose ; la coche en dernier, d'un coup
    def pose(o,nom,t0,d,de,rot,e=expo):
        x=e((u-t0)/d); x0,y0=cs[nom]; o.location=(x0+de[0]*(1-x),y0+de[1]*(1-x),.0+de[2]*(1-x)); o.rotation_euler=Euler(tuple(r*(1-x) for r in rot))
    pose(barre,"barre",.85,1.15,(-1.5,1.3,2.3),(1.5,.7,-.9)); pose(coin,"coin",1.35,.85,(.9,-1.3,1.6),(-1.2,1.4,2.2))
    frappe=lambda x: 0 if x<=0 else 1 if x>=1 else .34*lisse(x/.62) if x<.62 else .34+.66*part((x-.62)/.38) # elle s'approche, retient, puis frappe
    pose(coche,"coche",1.0,IMPACT-1.0,(1.5,.75,1.75),(-.75,.95,.55),frappe)
    # la médaille : de profil, puis face à nous ; à l'impact elle encaisse et revient
    recul=math.sin(max(0,apres)*11)*math.exp(-max(0,apres)*4.6) if apres>0 else 0
    piv.rotation_euler=Euler((courbe([(0,-.95),(1.1,-.72),(2.2,-.2),(3.1,0),(FIN,.02)],u)+.05*recul,courbe([(0,-.55),(1.1,.28),(2.2,.26),(3.2,-.06),(FIN,-.13)],u)-.03*recul,courbe([(0,-.5),(1.2,-.22),(2.4,-.03),(3,0),(FIN,0)],u)),"XYZ")
    x_fin=-(2.25+.34+LM)/2+1.125; xm=x_fin+1.125+.34; g=lisse((u-3.0)/.95); piv.location=(x_fin*g,0,-.09*recul); M=Matrix.Translation(piv.location)@piv.rotation_euler.to_matrix().to_4x4()
    # caméra : elle suit la tête de lumière, puis recule jusqu'à la médaille entière
    a=2*math.pi*(pr.outputs[0].default_value+.012); he_=Vector((math.sin(a),math.cos(a),0))*.99; ta=Vector((math.cos(a),-math.sin(a),0))
    pc=M@(he_*1.18-ta*.62+Vector((0,0,.5))); pv=M@(he_*.93+ta*.02)
    k=lisse((u-.35)/1.45); loin=Vector(courbe([(0,(-.6,-1.6,2.6)),(1.2,(-.5,-1.0,3.6)),(2.35,(.1,-.2,5.2)),(2.75,(.05,-.1,5.9)),(3.9,(0,0,9.7)),(FIN,(0,0,9.45))],u))
    pos=pc.lerp(loin,k); vis=pv.lerp(Vector((0,0,0)),k); co.location=pos; cible.location=vis; point.location=pv.lerp(Vector((0,0,.08)),k)
    fz=(vis-pos).normalized(); dr=fz.cross(Vector((0,1,0))).normalized(); ha=dr.cross(fz); q=Matrix((dr,ha,-fz)).transposed().to_quaternion()
    if poser.q and q.dot(poser.q)<0: q.negate()
    poser.q=q.copy(); co.rotation_quaternion=q
    # le nom suit la médaille, caché tant qu'il est derrière elle
    x=expo((u-3.12)/1.1); lim1.outputs[0].default_value=lim2.outputs[0].default_value=piv.location.x+1.1
    mot.location=(xm-(LM+.3)*(1-x),-.13,-.05); x=expo((u-3.26)/1.1); sous.location=(xm+.02-(LM+.3)*(1-x),-.6,-.05)
    v=max(0,apres); fr_=(1-math.exp(-2.6*v))/2.6
    for o,p,vit,ro in ecl:
        o.location=(p[0]+vit[0]*fr_*1.7,p[1]+vit[1]*fr_*1.7-1.1*v*v,p[2]+vit[2]*fr_*1.7); o.rotation_euler=tuple(w_*fr_*1.6 for w_ in ro); o.scale=(1,1,1) if 0<apres<2 else (0,0,0)
    he.inputs[1].default_value=courbe([(0,1.0),(1.6,1.6),(IMPACT-.05,2.5),(IMPACT+.1,48),(3.1,15),(FIN,12)],u)
    cam.lens=courbe([(0,46),(.9,44),(2.35,50),(3.2,50),(FIN,50)],u); cam.dof.aperture_fstop=courbe([(0,2.2),(.9,2.0),(1.8,3.2),(2.6,8),(FIN,9)],u)
    # une lame de lumière passe sur le logo une fois posé
    b=lisse((u-2.75)/1.15); balai.location=(-5+10*b,2.2,3.0); balai.rotation_euler=(Vector((0,0,0))-Vector(balai.location)).to_track_quat("-Z","Y").to_euler(); balai.data.energy=210*math.sin(math.pi*max(0,min(1,(u-2.75)/1.15)))
    cle.data.energy=courbe([(0,150),(1.2,190),(IMPACT,230),(FIN,235)],u)
poser.q=None
def cle_tout(f):
    co.keyframe_insert("rotation_quaternion",frame=f)
    for o,*_ in ecl: [o.keyframe_insert(c,frame=f) for c in ("location","rotation_euler","scale")]
    for v in (lim1.outputs[0],lim2.outputs[0],he.inputs[1]): v.keyframe_insert("default_value",frame=f)
    for o in (piv,barre,coche,coin,co,cible,point,balai,mot,sous):
        o.keyframe_insert("location",frame=f)
        if o not in (co,cible,point,mot,sous): o.keyframe_insert("rotation_euler",frame=f)
    pr.outputs[0].keyframe_insert("default_value",frame=f); fo.outputs[0].keyframe_insert("default_value",frame=f); cam.keyframe_insert("lens",frame=f); cam.dof.keyframe_insert("aperture_fstop",frame=f); balai.data.keyframe_insert("energy",frame=f); cle.data.keyframe_insert("energy",frame=f)
for f in range(0,NB+2):
    poser((f-1)/IPS+.1); cle_tout(f)
# ---------- rendu ----------
r=S.render; r.engine="CYCLES"; S.cycles.device="CPU"; S.cycles.samples=ECH; S.cycles.use_adaptive_sampling=True; S.cycles.adaptive_threshold=.03; S.cycles.use_denoising=True; S.cycles.denoiser="OPENIMAGEDENOISE"; S.cycles.max_bounces=6; S.cycles.diffuse_bounces=2; S.cycles.glossy_bounces=4; S.cycles.caustics_reflective=False; S.cycles.caustics_refractive=False; S.cycles.sample_clamp_indirect=6
r.resolution_x=L; r.resolution_y=H; r.fps=IPS; r.use_motion_blur=A.get("flou","1")=="1"; r.motion_blur_shutter=.5; r.film_transparent=False; r.use_persistent_data=True; r.threads_mode="AUTO"
S.view_settings.view_transform="Khronos PBR Neutral"; S.view_settings.exposure=.3
r.image_settings.file_format="PNG"; S.frame_start,S.frame_end=1,NB
canal.hide_render=feu.hide_render=True # plus d'anneau de lumière : le logo se construit seul dans sa monture
os.makedirs(DOS,exist_ok=True)
imgs=[int(round(float(t)*IPS))+1 for t in A["t"].split(",")] if "t" in A else range(int(A.get("de",1)),int(A.get("a",NB))+1,int(A.get("pas",1)))
import time
for f in imgs:
    p=f"{DOS}/{f:04d}.png"
    if os.path.exists(p) and "t" not in A: continue
    t0=time.time(); S.frame_set(f); r.filepath=p; bpy.ops.render.render(write_still=True); print("IMG",f,round(time.time()-t0,1),"s",flush=True)
