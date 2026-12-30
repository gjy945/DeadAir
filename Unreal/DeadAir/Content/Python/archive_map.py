"""Level 115. A cool paper repository opening into a burnt loading bay."""
import unreal as u
from math import atan2,cos,degrees,hypot,sin,pi
from surfaces import L,grade_source,motorway_materials


def moving(tag):
    return bool(tag and tag.startswith(("FileTruck","FileParcel","FileWheel","FileReel",
                        "FileMeter","FileLeaf","FileNeedle","FileSignal","FileGlow","FileSwitch")))


def assets(load,manifest,transfer,meshes):
    result={}
    for name,d in manifest["archive"].items():
        mesh=result[name]=load(transfer/d["file"],"/Game/Imported/Archive/"+name,u.StaticMesh)
        if name=="IndexFrame":
            u.DAMapAuthor.use_surface_collision(mesh)
        elif not meshes.get_simple_collision_count(mesh):
            if meshes.add_simple_collisions(mesh,u.ScriptCollisionShapeType.BOX)<0:
                raise RuntimeError(name)
        for slot in mesh.get_editor_property("static_materials"):
            grade_source(slot.get_editor_property("material_interface"),name)
        L.save_loaded_asset(mesh,False)
    return result


def assemble(spawn,body,box,p,mats,bulbs,light,haze,hdr,world):
    p.update(Veil=L.load_asset("/Engine/BasicShapes/Plane"),
             Pin=L.load_asset("/Engine/BasicShapes/Cylinder"),Dot=L.load_asset("/Engine/BasicShapes/Sphere"),
             Strip=L.load_asset("/Engine/BasicShapes/Cube"))
    groups={}
    def pos(x,y,z):return x*100.,y*100.,z*100.
    def slab(name,x,y,z,w,d,h,yaw=0.,solid=True,tag=None):
        a=box(name,pos(x,y,z),pos(w,d,h),tag,yaw)
        if not solid:a.set_actor_enable_collision(False)
        return a
    def part(k,x,y,z,yaw=0.,s=1.,tag=None,solid=False,pitch=0.,bank=0.,mat=None):
        scale=s if isinstance(s,tuple) else (s,s,s)
        if isinstance(mat,str):mat=bulbs[mat] if mat in bulbs else mats[mat]
        rot=u.Rotator(yaw=yaw,pitch=pitch,roll=bank)
        if tag:
            a=body(p[k],pos(x,y,z),yaw,scale,tag,mat,pitch)
            if bank:a.set_actor_rotation(rot,False)
            if not solid:a.set_actor_enable_collision(False)
            return a
        t=u.Transform()
        t.translation=u.Vector(*pos(x,y,z))
        t.rotation=rot.quaternion()
        t.scale3d=u.Vector(*scale)
        groups.setdefault((k,solid,mat),[]).append(t)
    def tube(a,b,d=.042,mat="Rail"):
        x,y,z=a
        dx,dy,dz=b[0]-x,b[1]-y,b[2]-z
        part("Pin",x+dx*.5,y+dy*.5,z+dz*.5,degrees(atan2(dy,dx)),
             (d,d,hypot(dx,dy,dz)),pitch=degrees(atan2(dz,hypot(dx,dy)))-90.,mat=mat)
    def glow(x,y,z,lm,r=676,temp=4330,tag="Scatter",shadow=False,size=19):
        a=light(*pos(x,y,z),tag,lm,r,temp)
        c=a.get_component_by_class(u.PointLightComponent)
        c.set_cast_shadows(shadow)
        c.set_editor_property("volumetric_scattering_intensity",.43)
        c.set_editor_property("source_radius",float(size))
    def batten(x,y,z,tag=None,lit="Opal",lm=875,temp=4430,shadow=False):
        for dx in (-.71,.71):tube((x+dx,y,z+.04),(x+dx,y,5.47),.012)
        part("Strip",x,y,z,(0.),(1.81,.263,.071),mat="Rail")
        for i,dy in enumerate((-.058,.058)):
            part("Pin",x,y+dy,z-.049,0.,(.044,.044,1.69),
                 tag and tag.replace("FileFeed","FileGlow")+str(i),pitch=-90.,mat=lit)
        if lm:glow(x,y,z-.21,lm,705,temp,tag or "Scatter",shadow,28)
    def cable(a,b,sag,d=.021):
        prev=a
        for i in range(1,16):
            t=i/15.
            nextp=tuple(x+(y-x)*t-(4.*sag*t*(1.-t) if j==2 else 0.) for j,(x,y) in enumerate(zip(a,b)))
            tube(prev,nextp,d,"Black")
            prev=nextp
    spawn(u.PlayerStart,*pos(-4.88,.04,1.09),0.)
    # The first shelves and box are the dry continuation of the tiled pool sill.
    slab("WainscotTile",-3.,0.,-.102,6.,3.2,.204)
    slab("Chalk",-3.,0.,3.64,6.,3.2,.18)
    for side in (-1.,1.):
        slab("WainscotTile",-3.,side*1.6,1.82,6.,.16,3.64)
        for x in (-5.32,-2.64):
            part("Books",x,side*1.21,0.,0. if side>0 else 180.,1.12,solid=True)
            for layer in range(4):
                part("Box",x+side*(.11-.06*layer),side*1.152,.058+.388*layer,layer*11.,.84)
    slab("Chalk",-6.,0.,1.82,.13,3.2,3.64)
    part("Box",-1.26,-1.,0.,9.,1.35,solid=True)
    part("Inspection",-1.26,-.99,.46,-8.,1.29,"Torch",True)
    glow(-2.7,-.32,3.23,878,534,5040,shadow=True)
    # The loading bay was carved through an older continuous repository.
    for x,w,floor,ceiling in ((3.5,7.,"Linoleum","Acoustic"),(13.5,13.,"BayFloor","Poured"),
                             (25.5,11.,"Apron","SmokePaint"),(35.5,9.,"Linoleum","Acoustic")):
        slab(floor,x,0.,-.112,w,20.,.224)
        slab(ceiling,x,0.,5.58,w,20.,.22)
        for sign in (-1,1):
            slab("Brine" if x==25.5 else "Limewash",x,sign*10.,2.73,w,.18,5.46)
            slab("Rail",x,sign*9.89,.113,w,.04,.226,solid=False)
    for side in (-1,1):
        slab("Chalk",0.,side*5.75,2.73,.24,8.5,5.46)
        slab("SmokePaint",40.,side*5.345,2.73,.26,9.31,5.46)
    slab("Chalk",0.,0.,4.49,.22,3.,1.94)
    slab("SmokePaint",40.,0.,4.14,.26,1.38,2.64)
    # Boxes stand on the actual three decks of the Tevy rack. Their measured
    # upper surfaces are 1.48, 2.93 and 4.38 metres before scaling.
    bins=0
    def bay(x,y,no,drive=False,spare=False):
        nonlocal bins
        part("IndexRack",x,y,0.,0.,(.916,.936,.924),"FileTruck" if drive else None,True)
        for layer,h in enumerate((0.,1.48,2.93,4.38)):
            for cell in range(9):
                n=113*no+layer*29+cell*13
                if n%11<2 or (spare and n%3) or (drive and layer==0 and cell==0):continue
                x0=x+(cell//3-1)*2.54+(cell%3-1)*.751
                dx=.042*sin(n*1.73)
                dy=.136*cos(n*.79)
                k="IndexParcel" if n%5<2 else "IndexCartons"
                scale=(.78+.031*(n%7))*(.78 if layer==3 else 1.)
                tag="FileParcel"+str(bins) if drive else None
                part(k,x0+dx,y+dy,h*.924+.005,n%13-6,scale,tag)
                bins+=1
    for x in (8.75,11.9,15.05):
        slab("Rail",x,0.,.004,.103,3.51,.009,solid=False)
    for side in (-1,1):
        bay(11.9,side*2.39,3+side)
        bay(11.9,side*4.16,12+side,spare=True)
        bay(11.9,side*7.87,15+side)
        bay(24.,side*8.48,18+side,spare=True)
        bay(34.96,side*8.18,22+side)
        slab("Poured",7.85,side*5.875,2.73,.26,8.25,5.46)
        # Use the opposite edges of the carriage as stops. The bays behind
        # the endcaps can be reached by walking around the far end.
        slab("Rail",7.63,side*2.07,1.435,.53,.54,.065,solid=False)
        part("SoundBox",7.59,side*2.03,1.47,90.+side*8.,1.72)
        part("Strip",7.69,side*2.03,1.255,0.,(.16,.41,.24),mat="Black")
        tube((7.65,side*2.03,1.19),(7.65,side*2.03,.16),.027,"Oxide")
        cable((7.66,side*2.03,.17),(7.62,side*.07,.14),.09,.031)
        for slot in range(4):
            cy=side*2.03+(slot-1.5)*.086
            tube((7.582,cy,1.25),(7.62,cy,1.25),.073,"Rail")
            tube((7.578,cy,1.25),(7.581,cy,1.25),.054,"Black")
            part("Dot",7.571,side*2.03+(slot-1.5)*.086,1.25,s=.054,
                 tag="FileSignal"+("L" if side<0 else "R")+str(slot),mat="Apricot")
        part("IndexDesk",16.97,side*1.64,.001,90.+side*10.,1.05,solid=True)
        part("Tape",16.643,side*1.615,1.24,90.,1.86,"FileTake"+("L" if side<0 else "R"),True,bank=-60.)
    bay(11.9,0.,4,True)
    part("Pin",7.57,0.,.64,s=(.118,.118,1.28),mat="Rail")
    tube((7.249,0.,1.17),(7.6,0.,1.17),.086,"Oxide")
    tube((7.44,0.,1.17),(7.6,0.,1.17),.184)
    tube((7.57,0.,.014),(7.57,0.,.089),.324)
    part("ValveDrum",7.29,0.,1.17,0.,1.47,"FileWheel",True)
    for side in (-1,1):
        tube((7.57,0.,.13),(7.57,.57*side,.026),.06)
        part("Strip",7.58,.51*side,.021,0.,(.22,.32,.042),mat="Rail")
    part("Desk",3.81,2.17,.003,14.,solid=True)
    part("Bakelite",3.4,1.85,.796,-61.,1.34,"FilePhone",True)
    part("Printer",4.43,2.29,.793,191.,1.12)
    part("Swivel",3.39,3.38,0.,162.,solid=True)
    part("IndexFire",2.92,4.41,.006,-36.,1.06)
    for i in range(6):
        part("Cabinet",1.25,-3.32-i*1.14,.004,90.,.91,solid=True)
    part("IndexCartons",5.43,-2.72,.002,21.,1.08,solid=True)
    part("BagCart",6.1,-3.61,.004,-110.,1.16,solid=True)
    for x,y,z,n in ((3.61,0.,3.48,742),(6.72,-4.5,4.2,408),(11.88,-1.24,5.,933),
                    (13.8,1.15,5.,732),(16.77,1.68,4.,927),(13.,6.22,4.56,622),
                    (18.4,-4.7,4.34,482),(3.82,6.8,4.08,675)):
        batten(x,y,z,lm=int(1.85*n),temp=5640 if x<16. else 4540,shadow=(x in (3.61,11.88,16.77)))
    batten(5.93,.3,2.99,lm=1205,temp=6150,shadow=True)
    glow(3.27,2.16,2.46,446,407,4880,shadow=True)
    for sign in (-1,1):
        glow(10.05,sign*1.18,2.58,465,497,5350)
        glow(14.38,sign*1.18,2.56,236,478,4530)
    for x,y in ((4.55,-7.37),(11.4,-6.41),(14.,8.89),(19.41,7.22)):
        glow(x,y,3.81,740,582,4980)
    for x,y in ((4.1,-4.26),(5.81,5.84),(17.96,-7.44),(18.63,6.97)):
        part("Rack",x,y,.004,12.*sin(x),1.1,solid=True)
    # Dry suppression plumbing. Two separate rails frame the original
    # opening cut through to the former pallet loading zone.
    for y in (-3.14,2.14,6.22):
        for x in (2.,7.,12.,17.,22.,27.,32.,37.):
            tube((x-2.5,y,5.11),(x+2.5,y,5.11),.109,"Oxide")
            tube((x,y,4.86),(x,y,5.2),.047)
            tube((x-.115,y,4.87),(x+.115,y,4.87),.034)
            tube((x-2.5,y,5.11),(x-2.43,y,5.11),.16)
    for sign in (-1,1):
        for x in (19.94,30.45):
            slab("SmokePaint",x,sign*7.,2.72,.41,6.,5.44)
            slab("Poured",x,0.,4.98,.44,8.,.96)
            slab("Rail",x-.24,sign*4.,2.22,.09,.11,4.44,solid=False)
    part("RelayBox",19.58,4.88,.86,90.,1.32,"FileSwitch",True)
    part("Strip",19.31,4.87,1.63,0.,(.084,.14,.22),"FileMeter",mat="Apricot")
    part("IndexFire",19.46,-4.67,.01,52.,1.16)
    part("IndexStair",22.88,5.91,.002,-17.,1.22,solid=True)
    part("IndexSafe",28.86,-5.61,.002,-32.,1.08,solid=True)
    for i in range(3):
        x=23.13+1.09*i
        cable((x,-4.06,4.67),(x+.48,-1.49,.035),.22,.054)
        cable((x+.48,-1.49,.035),(x+.64,1.89,.054),.014,.056)
        cable((x+.64,1.89,.054),(x+.26,3.96,4.96),.27,.046)
    for sx in (21.36,26.47,29.88):
        slab("Oxide",sx,-2.36,.012,.41,2.37,.021,solid=False)
    for i in range(13):
        x=25.66+sin(8.16*i)*3.15
        y=7.22 if i%2 else -6.67
        part("IndexParcel" if i%3==0 else "Box",x,y+.42*cos(i),.008,17.*i,.94,solid=True)
    # Collapsed shelf decking and smoke locate the hot patch on the left.
    part("Collapse",27.89,-5.27,-.10,-22.,.82)
    for i in range(7):
        x,y=27.9+1.25*sin(i*2.3),-2.59+.64*cos(i*1.75)
        part("Shale",x,y,.004,89.*i,.26+.06*(i%3))
        part("Veil",x,y,.47+.14*(i%3),43.*i,(2.13,1.65,1.),"FileSignalSmoke"+str(i),pitch=83.,mat=haze)
    for i in range(6):
        x=27.13+.45*i
        part("Strip",x,-3.85,.68+.14*cos(i),-21.+3.*i,(.17,3.09,.091),bank=18.,mat="Oxide")
        part("Shale",22.86+.65*i,3.61+.24*cos(i),.001,12.*i,.19)
    for j in range(3):
        a=(23.72+j*1.09,.82-.63*j,.074)
        for i in range(5):
            b=(a[0]+.031*sin(7*i+2*j),a[1]+.063*cos(3*i+j),a[2]+.057+.035*cos(4*i+j))
            dx,dy,dz=(q-p for p,q in zip(a,b))
            part("Pin",a[0]+dx*.5,a[1]+dy*.5,a[2]+dz*.5,degrees(atan2(dy,dx)),
                 (.014,.014,hypot(dx,dy,dz)),"FileSignalSpark"+str(5*j+i),
                 pitch=degrees(atan2(dz,hypot(dx,dy)))-90.,mat="Opal")
            a=b
    batten(23.04,.34,4.24,"FileFeedA",lm=1540,temp=5360)
    batten(28.24,1.54,4.65,"FileFeedB",lm=1370,temp=5910)
    glow(24.11,.82,.54,0,640,1950,"FileArc",True)
    glow(25.56,5.83,2.51,725,749,4200)
    glow(27.81,-6.51,1.87,633,571,2780)
    glow(28.11,-2.95,.92,0,433,1820,"FileCoals",True)
    cable((20.22,-3.24,4.48),(29.98,-2.62,4.89),2.04,.032)
    # Transfer desk. Each reel is driven separately. The arm shows the same
    # speed error as the change in pitch on the shoulder of the recording.
    part("Desk",34.49,-.03,.002,90.,1.22,solid=True)
    part("Microphone",34.59,-.91,.97,-39.,.61)
    part("SoundBox",34.61,.94,.97,85.,1.43)
    part("Tape",34.098,0.,.972,90.,1.13,"FileDeck",True)
    slab("Rail",34.485,0.,1.338,.23,1.237,.737,solid=False)
    slab("CarbonPile",34.345,0.,1.226,.047,1.17,.456,solid=False)
    for sign in (-1,1):
        y=sign*.337
        part("Reel",34.291,y,1.467-.2448,90.,2.04,"FileReel"+("L" if sign<0 else "R"))
        tube((34.228,y,1.467),(34.42,y,1.467),.071,"Rail")
        tube((34.262,y,1.467),(34.265,y,1.467),.097,"Oxide")
        tube((34.274,y,1.467),(34.307,y,1.467),.316,"Black")
        tube((34.226,sign*.27,1.18),(34.4,sign*.27,1.18),.087,"Rail")
        tube((34.291,sign*.489,1.42),(34.291,sign*.285,1.143),.017,"Black")
        tube((34.291,sign*.285,1.143),(34.291,0.,1.143),.017,"Black")
        for j in range(9):
            part("Strip",34.358,sign*(.405+.019*j),1.09,s=(.038,.009,.137),mat="Black")
    part("Strip",34.229,0.,1.467,s=(.06,.34,.34),mat="Rail")
    part("Strip",34.191,0.,1.467,s=(.019,.31,.31),mat="Black")
    tube((34.139,0.,1.43),(34.208,0.,1.43),.042,"Oxide")
    part("Strip",34.16,0.,1.43,0.,(.018,.016,.242),"FileNeedle",mat="Opal")
    for i in range(6):
        y=(i-2.5)*.086
        tube((34.176,y,1.281),(34.375,y,1.281),.064,"Rail")
        part("Dot",34.172,y,1.281,s=.042,tag="FileSignalBar"+str(i),mat="Apricot")
    for sign in (-1.,1.):
        tube((34.175,.061*sign,1.49),(34.175,.061*sign,1.58),.013,"Apricot")
        for j in range(6):
            part("Cabinet",32.91+j*1.13,sign*5.33,.002,180. if sign>0 else 0.,solid=True)
    part("IndexCartons",36.32,2.21,.002,-18.,1.06,solid=True)
    part("IndexCartons",36.32,2.21,.961,-28.,.88)
    part("IndexDesk",31.98,-3.62,.002,-19.,solid=True)
    part("BookOpen",31.86,-3.61,1.34,12.,1.57,bank=-16.)
    part("IndexFrame",40.,0.,0.,90.,1.25)
    part("IndexDoor",40.04,-.011,.005,90.,1.25,"FileLeaf",True)
    slab("SmokePaint",42.7,0.,-.11,5.4,2.11,.22)
    slab("SmokePaint",42.7,0.,2.91,5.4,2.11,.22)
    for side in (-1,1):slab("SmokePaint",42.7,side*1.05,1.4,5.4,.15,2.8)
    slab("SmokePaint",45.4,0.,1.4,.16,2.11,2.8)
    part("CageLight",39.766,.018,2.884,90.,.57)
    tube((39.78,.0,3.31),(39.78,.0,5.45),.033,"Oxide")
    for y in (-.82,.82):
        tube((40.32,y,.032),(45.33,y,.032),.063,"Rail")
        tube((39.764,y,.0),(39.764,y,3.42),.055,"Rail")
        tube((39.764,y,3.42),(39.76,0.,3.42),.055,"Rail")
    for x in (40.43,42.21,44.18):
        tube((x,-.96,2.62),(x,.96,2.62),.071,"Oxide")
    batten(33.62,0.,3.08,lm=1419,temp=5280,shadow=True)
    glow(32.91,-.58,2.08,306,301,5820,shadow=True,size=29)
    glow(37.59,-3.25,3.44,594,694,5270)
    batten(34.54,-6.33,4.47,lm=1030,temp=5120)
    batten(35.38,6.31,4.54,lm=986,temp=4890)
    glow(39.26,.1,2.97,638,552,2990,shadow=True)
    glow(43.,.03,2.23,67,389,5360)
    motorway_materials([p[k] for k in sorted({k for k,_,mat in groups if not mat})])
    for (k,solid,mat),batch in groups.items():
        if u.DAMapAuthor.plant(world,p[k],mat,batch,solid)!=len(batch):raise RuntimeError(k)
    bounce=spawn(u.SkyLight,0,0,1110.).get_component_by_class(u.SkyLightComponent)
    bounce.set_mobility(u.ComponentMobility.MOVABLE)
    bounce.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    bounce.set_cubemap(hdr)
    bounce.set_intensity(.202)
    u.log(f"Archive: {bins} groups of cartons, {sum(len(v) for v in groups.values())} fixed instances")
