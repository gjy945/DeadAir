"""Level 109. Emergency observation ward, double circulation and downhill ambulance bay."""
import unreal as u
from math import sin,cos,radians,atan2,degrees,hypot

# Door centre, yaw of the track and clear span. Each pair has an exposed
# edge when open. A second switch on either jamb can be reached while running.
TRACKS=((900,-500,90),(900,500,90),(1450,0,90),(2540,0,90),
        (1470,-800,0),(1470,800,0),(2800,-800,0),(2800,800,0),
        (2100,-1185,90),(2100,1185,90))


def moving(tag):
    return bool(tag and tag.startswith(("WardL_","WardR_","WardDrop","WardPin","WardSpin",
        "WardMove","WardContact","WardCart","WardShutter","WardGate","WardRotary","WardSlide",
        "WardLive","WardFeed","WardStrobe","WardPaper")))


def lenses(s,films):
    out={}
    for key,rgb in {"Opal":(3.4,4.4,4.3),"OldTube":(3.3,2.5,1.8),"Blue":(.04,1.31,1.61),
                    "Red":(3.1,.084,.023),"Apricot":(2.94,1.27,.19),"Milk":(.37,.65,.64),
                    "Black":(.003,.012,.02)}.items():
        m,n=s.graph("M_Ward_"+key)
        # Facing wards use fluorescent tubes. The sluice also instances its dark hub.
        if key in ("OldTube","Red","Opal","Apricot","Milk","Black"):
            s.E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
        edge=n("Fresnel",-676,68,exponent=3.,base_reflect_fraction=.04)
        fade=s.wire(edge,n("LinearInterpolate",-471,-36,const_a=.87,const_b=1.25),"Alpha")
        tint=n("Constant3Vector",-445,175,constant=u.LinearColor(*rgb,1))
        v=s.wire(fade,n("Multiply",-209,-38),"A")
        s.wire(tint,v,"B")
        s.output(v,s.P.MP_EMISSIVE_COLOR)
        s.output(n("Constant",-209,146,r=.36),s.P.MP_ROUGHNESS)
        out[key]=s.save(m)
    for label,image in films.items():
        m,n=s.graph("M_Radiograph_"+label)
        plate=n("TextureSample",-940,0,texture=image,sampler_type=u.MaterialSamplerType.SAMPLERTYPE_COLOR)
        ink=s.wire(plate,n("SquareRoot",-640,24),"","R")
        tone=s.wire(ink,n("LinearInterpolate",-393,24,const_a=.05,const_b=.89),"Alpha")
        light=n("Constant3Vector",-407,213,constant=u.LinearColor(.45,.72,.84,1.))
        rgb=s.wire(tone,n("Multiply",-170,24),"A")
        s.wire(light,rgb,"B")
        s.output(rgb,s.P.MP_EMISSIVE_COLOR)
        s.output(n("Constant",-155,238,r=.57),s.P.MP_ROUGHNESS)
        out[label]=s.save(m)
    return out


def assemble(spawn,body,box,props,light,cube,glass,mats,sky):
    sphere=u.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Sphere")
    def part(k,x,y,z=0,yaw=0,scale=1.,tag=None,decor=False):
        a=body(props[k],(x,y,z),yaw,scale if isinstance(scale,tuple) else (scale,)*3,tag)
        if decor:a.set_actor_enable_collision(False)
        return a
    def trim(k,pos,size,yaw=0,pitch=0,tag=None):
        a=box(k,pos,size,tag,yaw,pitch)
        a.set_actor_enable_collision(False)
        return a
    def lens(k,pos,size,tag=None,yaw=0,pitch=0,ball=False):
        a=body(sphere if ball else cube,pos,yaw,tuple(v/100 for v in size),tag,glass[k],pitch)
        a.set_actor_enable_collision(False)
        a.static_mesh_component.set_cast_shadow(False)
        return a
    def pool(x,y,z,pow,r,kelvin=4800,tag="Neon",color=None,cast=False,fill=False):
        a=light(x,y,z,tag,pow,r,kelvin)
        c=a.get_component_by_class(u.PointLightComponent)
        c.set_editor_property("cast_shadows",cast)
        c.set_editor_property("source_radius",14 if z>200 else 5)
        c.set_editor_property("volumetric_scattering_intensity",.06 if fill else .52)
        if fill:c.set_editor_property("specular_scale",0)
        if color:c.set_light_color(u.LinearColor(*color,1))
        return a
    def fixture(x,y,z=353,yaw=0,watts=875,warm=False,cast=False):
        trim("Rail",(x,y,z),(143,39,7),yaw)
        trim("Shutter",(x,y,z-2.8),(134,35,4),yaw)
        d=radians(yaw)
        for b in (-9,0,9):
            lens("OldTube" if warm else "Opal",(x-sin(d)*b,y+cos(d)*b,z-5.6),(126,5,2.8),yaw=yaw)
        for a in (-63,63):
            trim("Rail",(x+cos(d)*a,y+sin(d)*a,z-4),(3,34,6),yaw)
        if watts:
            tag="Mains" if cast else "Neon"
            pool(x,y,z-17,watts,671,3480 if warm else 5520,tag,cast=cast)
            pool(x,y,z-110,watts*.28,610,3900 if warm else 5390,fill=True)
    def reading(x,y,z,kind,yaw=0,size=1.):
        # A backlit radiograph clipped behind the consultation bench.
        w,h=((95,77) if kind=="Chest" else (47,80))
        d=radians(yaw)
        def point(depth,dz=0):
            return x+depth*sin(d),y-depth*cos(d),z+dz*size
        trim("Rail",point(0),((w+10)*size,8,(h+12)*size),yaw)
        lens("Milk",point(4.15),((w+4)*size,.6,(h+4)*size),yaw=yaw)
        lens(kind,point(4.75),(w*size,.56,h*size),yaw=yaw)
        trim("Shutter",point(6,h/2),((w+2)*size,5,4*size),yaw)
        trim("Rail",point(7,h/2-2),(11*size,3,6*size),yaw)
    def wall(x,y,length,angle=0,base=0,high=360):
        # Painted upper wall, glazed ceramic dado, rubber crash strip and cap.
        # Breaks in the wall coincide with the actual door tracks.
        if length<=0:return
        box("Chalk",(x,y,base+(high+115)/2),(length,18,high-115),yaw=angle)
        box("WainscotTile",(x,y,base+57.5),(length,20,115),yaw=angle)
        for h,w,z,k in ((6,23,12,"Rail"),(83,25,12,"Shutter"),(90,26,2.7,"Rail"),(116,23,3,"Rail"),(high-9,23,6,"Trim")):
            trim(k,(x,y,h+base),(length,w,z),angle)
    def partition(fixed,low,high,holes=(),angle=0):
        for at in (*holes,high+105):
            end=at-105
            mid=(low+end)*.5
            if end>low:wall(fixed if angle else mid,mid if angle else fixed,end-low,angle)
            low=at+105
    def pair(i,x,y,yaw):
        dx,dy=round(cos(radians(yaw))),round(sin(radians(yaw)))
        def pt(a,b,h):return x+dx*a-dy*b,y+dy*a+dx*b,h
        box("Chalk",pt(0,0,301),(211,19,118),yaw=yaw)
        box("Rail",pt(0,0,236),(235,34,14),yaw=yaw)
        trim("Shutter",pt(0,0,246),(417,28,9),yaw)
        for side in (-1,1):
            trim("Rail",pt(side*104,0,115),(6,25,230),yaw)
            tag=("WardL_" if side<0 else "WardR_")+str(i)
            part("MedicalL" if side<0 else "MedicalR",*pt(50*side,0,0),yaw,(1.154,1.,1.105),tag)
            # A real call pad on each face remains accessible when the leaves
            # are recessed. Duplicate tags route both controls to one motor.
            pos=pt(129*side,16*side,126)
            box("Rail",pos,(19,9,32),"WardPad_"+str(i),yaw)
            lens("Blue",pt(129*side,21*side,129),(12,1,2.4),yaw=yaw)
        lens("Milk",pt(0,0,250),(91,31,2.8),yaw=yaw)
    def title(x,y,z,glyph,scale=1.,face=0,tag=None):
        # Two distinct silhouettes, legible without red/green discrimination.
        lines=((0,5,0,-5),(-5,0,5,0)) if glyph==1 else ((0,6,-6,-4),(-6,-4,6,-4),(6,-4,0,6))
        for j,(a,b,c,d) in enumerate(lines):
            cx,cy=(a+c)*.5*scale,(b+d)*.5*scale
            dx,dy=round(cos(radians(face))),round(sin(radians(face)))
            lens("Apricot" if glyph else "Blue",(x+cx*dx,y+cx*dy,z+cy),
                 (scale*hypot(c-a,d-b),.9,1.4*scale),tag+str(j) if tag else None,face,degrees(atan2(d-b,c-a)))

    # Four different imported bed frames surround the desk. On the wall one
    # can watch the lamp and drop simultaneously, without opening a UI.
    box("Linoleum",(1300,0,-13),(4200,1600,26))
    box("Acoustic",(1300,0,370),(4200,1600,20))
    wall(-800,0,1620,90)
    partition(900,-800,800,(-500,500),90)
    for s in (-1,1):
        wall(50,s*800,1700)
        partition(800*s,900,3400,(1470,2800))
        box("Linoleum",(2150,s*1195,-13),(2500,790,26))
        box("Acoustic",(2150,s*1195,370),(2500,790,20))
        wall(2150,1590*s,2500)
        for x in (900,3400):wall(x,1195*s,792,90)
        partition(2100,1195*s-395,1195*s+395,(s*1185,),90)
        wall(1995,310*s,1090)
    for x in (1450,2540):partition(x,-310,310,(0,),90)
    for x in (-383,405):
        part("GridLight",x,-411,352,0,(1.,1.25,1.),decor=True)
        part("GridLight",x,411,352,0,(1.,1.25,1.),decor=True)
    for i,(x,y,yaw) in enumerate(TRACKS):pair(i,x,y,yaw)
    for s in (-1,1):
        for i in range(2):
            b=i+int(s>0)*2
            x=-344 if not i else 444
            k=str(b)
            # Keep the handrail at its real height for visibility. The tall
            # infusion pole is not a solid two-metre-wide invisible wall.
            bed=part("Bed"+str(b+1),x,645*s,0,90,1.12,"WardBed"+k)
            bed.set_actor_enable_collision(False)
            barrier=box("Rail",(x,645*s,39),(119,243,78),"WardMattress"+k)
            barrier.set_actor_hidden_in_game(True)
            part("Drip",x+92,615*s,0,11+90*b,1.08,"WardStand"+k,True)
            part("Telemetry",x-84,746*s,157,180 if s<0 else 0,1.04,decor=True)
            # Bedhead rail with recessed gas and power outlets, and clamp
            # for the monitor arm. All services sit against the cabling run.
            trim("Trim",(x,782*s,155),(243,13,22))
            trim("Rail",(x,775*s,153),(235,3,4))
            trim("Shutter",(x-84,774*s,170),(18,7,36))
            trim("Rail",(x-84,759*s,171),(7,37,8))
            for dx in (39,57,75):
                part("LightSwitch",x+dx,772*s,146,180 if s<0 else 0,1.16,decor=True)
            if b in (0,3):
                reading(x-116,782*s,228,"Hand" if b else "Chest",180 if s<0 else 0,.78)
            else:
                part("DutyClock",x-92,781*s,231,180 if s<0 else 0,1.46,decor=True)
            trim("Rail",(x+92,615*s,155),(4,4,93))
            trim("Chalk",(x+92,615*s,191),(14,12,25))
            lens("Milk",(x+92,615*s,153),(3.8,3.8,54),ball=True)
            lens("Apricot",(x+92,615*s,180),(8,8,11),"WardDrop"+k,ball=True)
            trim("Rail",(x+92,617*s,209),(43,14,13))
            lens("Apricot",(x+92,608*s,210),(37,3,9),"WardFeed"+k)
            pool(x+92,592*s,210,180,284,2930,"WardPulse"+k)
            box("Rail",(x,518*s,76),(58,12,37),"WardClip"+k)
            trim("Chalk",(x,510*s,76),(44,2,28),tag="WardPaper"+k)
            trim("Trim",(x,508*s,88),(21,3,4))
            for h in (70,75,80):trim("Rail",(x,508*s,h),(23,1,1))
            part("DrawerBank",x-156,742*s,0,180 if s<0 else 0,.83)
            if b==1:part("Bakelite",x-153,724*s,83,11,1.,decor=True)
            if b in (0,3):part("Vials",x-150,728*s,83,32*b,.98,decor=True)
            if b==2:part("Flowers",x-155,740*s,83,180,.59,decor=True)
            fixture(x,s*503,353,90,727 if b!=2 else 0,b==1,b==0)
            trim("Rail",(x-16,s*646,306),(471,4,4))
            for dx in (-226,200):trim("Rail",(x+dx,s*646,331),(3,3,52))
        part("Screen",60,609*s,0,90+8*s,1.)
        part("Radiator",680,782*s,0,0,1.12)
        part("Conduit",21,771*s,16,0,1.16,decor=True)
        part("Vent",659,780*s,263,0,1.,decor=True)
        part("Cables",738,757*s,282,0,.96,decor=True)
    part("Admitting",12,0,0,90,.9)
    part("DutyClock",875,0,204,90,2.15,decor=True)
    part("Bakelite",-53,-110,100,85,1.36,"WardDesk")
    part("Printer",-23,129,101,65,.98,decor=True)
    part("Linen",643,-252,0,8,.83)
    part("Surgical",625,-162,0,-14)
    part("Vials",633,-173,96,7,1.2,decor=True)
    part("Swivel",194,71,0,29)
    part("Surgical",-135,-543,0,11)
    part("Vials",-142,-536,96,23,1.3,decor=True)
    part("Linen",-643,-703,0,-78,1.12)
    part("Screen",-534,743,0,5,.82)
    part("Gurney",-667,-471,0,-14)
    part("Wash",-765,247,62,-90,1.11)
    part("Wheelchair",-555,536,0,-117)
    part("Surgical",777,179,0,101)
    part("Inspection",-48,73,101,37,(1,1,1),"Torch")
    for x in (-524,69,657):fixture(x,0,351,90,971 if x!=69 else 641,x==69,x==69)
    pool(-317,601,178,432,574,3880)
    part("Cables",-730,-243,195,90,1.13,decor=True)
    spawn(u.PlayerStart,-549,0,94,-16)

    # The two halves of the service loop have different frozen moments. The
    # labs still have power. On the other side a bay has been partly cleared.
    for s in (-1,1):
        for j,x in enumerate((1134,1770,2312,3070)):
            fixture(x,s*533,351,0,(812,1060,0,644)[j] if s<0 else (628,0,878,1389)[j],j==1 or (s>0 and j==3),j==3)
            trim("Rail",(x,563*s,337),(638,3.7,5))
            if j%2==0:part("Conduit",x,s*773,12,0,1.17,decor=True)
        part("Vent",2316,769*s,243,0,.94,decor=True)
        part("Cables",1863,758*s,274,0,.98,decor=True)
        part("Vent",2003,s*336,240,180,1.2,decor=True)
        part("Sconce",3012,s*774,223,180 if s<0 else 0,1.12,decor=True)
        pool(2920,s*696,225,323,428,2380,color=(1.,.47,.3))
        # A floor strip continues to the vehicle ramp, never through a room.
        trim("Rail",(2096,s*401,1),(2372,6,.6))
        trim("Rail",(2096,s*412,1),(2372,2,.6))
        for at in range(1510,2490,298):
            lens("Milk",(at,s*326,67),(55,3,3))
        part("Swivel",1628,1439*s,0,178+22*s)
        part("Bakelite",1089,1513*s,100,15*s,1.27,"WardCall"+str(int(s>0)))
        part("DrawerBank",1122,1530*s,0,180 if s<0 else 0)
        part("Vials",1124,1545*s,100,7,1.,decor=True)
        part("StationSink",1658,1536*s,0,180 if s<0 else 0)
        part("Wash",942,1017*s,72,-90)
        part("Locker",2053,1435*s,0,90)
        part("Radiator",3150,1566*s,0,180)
        fixture(1393,1188*s,352,0,931 if s<0 else 750,s<0)
        fixture(2800,1188*s,352,90,611 if s>0 else 338,s>0)
        part("Screen",2523,1067*s,0,92-13*s,.78)
        part("Cables",2190,1500*s,264,90,.87,decor=True)
        part("Sconce",3369,s*1361,223,-90,1.25,decor=True)
        part("Cables",3098,1572*s,221,180 if s<0 else 0,.86,decor=True)
        part("LightSwitch",3377,s*1287,133,-90,1.23,decor=True)
        pool(3140,1357*s,225,533,457,2740,cast=True)
        # The stamped sign is repeated only on the corresponding handset.
        # The two tone and silhouette cues can be read independently.
        side=int(s>0)
        title(2932,s*784,169,side,3.,0)
        part("DrawerBank",3305,1379*s,0,90)
        part("Bakelite",3290,1357*s,100,90,1.56,"WardPhone"+str(side))
        trim("Rail",(3379,1361*s,161),(5,74,72))
        title(3375,1361*s,161,side,3.64,90)
        part("DutyClock",3378,1224*s,207,90,1.8,decor=True)
        part("Vent",2272,s*1568,240,180,1.,decor=True)
        part("Linen",2993,1511*s,0,127,.97)
        part("Optical" if s<0 else "Printer",3313,1413*s,100,-37,.68,decor=True)
        if s<0:reading(3141,-1576,184,"Hand",180,.94)
        else:part("Fan",2980,1560,247,0,.66,decor=True)
    part("Wheelchair",2138,-689,0,117)
    part("Fallen",2519,687,0,95,.81)
    part("Linen",2392,588,0,56,.73,decor=True)
    part("Bench",1127,729,0,0,.86)
    part("Lamp",1168,-694,0,6,.7)
    part("Surgical",1643,-723,0,-12)
    part("Gurney",2783,403,0,0,1.13,"WardCart")
    # West annex: optical lab and the supply room. Both connect to dispatch.
    part("LabIsland",1715,-1096,0,-90,.85)
    part("Optical",1152,-1522,100,-31,.97,decor=True)
    part("Specimens",1021,-1277,0,-90,1.14)
    part("Icebox",1917,-901,0,0,1.)
    part("Surgical",1346,-1317,0,21)
    part("Bed4",1516,1243,0,9)
    part("Drip",1603,1350,0,7)
    part("Fallen",1800,907,0,98,.83)
    part("Linen",997,1330,0,-90,1.1)
    part("Wheelchair",1205,1023,0,-44)
    # East annex: separate footprints and silhouettes, unobstructed centre
    # lane for a lurking entity, two ways out even with a barred corridor.
    part("Icebox",2593,-1516,0,180)
    part("Specimens",2260,-1518,0,180)
    part("DrawerBank",2441,-1516,0,180)
    part("Vials",2441,-1500,101,4,1.6,decor=True)
    part("Surgical",3145,-1011,0,32)
    part("Bed2",2563,1466,0,0)
    part("Screen",2344,1475,0,11,.79)
    part("Writing",3127,883,0,181)
    part("Display",3134,896,75,171,.92,decor=True)
    part("Sconce",929,18,192,90,1.23,decor=True)
    reading(1437,-1574,196,"Chest",180,1.13)
    reading(1549,-1574,196,"Hand",180,1.13)
    part("Cabinet",1921,-1552,0,179,1.13)
    part("Cables",1777,-1574,202,180,.94,decor=True)
    part("Sconce",1132,-1570,227,180,1.3,decor=True)
    part("Linen",1329,-1490,0,71,1.03)
    part("Swivel",1029,-1027,0,46,.99)
    part("Cables",919,-168,197,90,.72,decor=True)
    reading(1720,-328,197,"Hand",180)
    reading(1875,-328,197,"Chest",180)
    part("Surgical",1864,-376,0,9,.91)
    part("Linen",1960,-391,0,-13,.85)
    pool(1085,12,213,516,530,3130)
    part("DutyClock",1213,-773,214,180,1.85,decor=True)
    # X-ray viewer. Registration crosses are printed on the fixed pane.
    # A quarter-turn spindle and a sliding rack move the transparent plate.
    fixture(1923,-109,354,0,522,True)
    part("Writing",1761,-225,0,180)
    part("Swivel",1818,-139,0,-34)
    part("Printer",1813,-231,77,160,1.1,decor=True)
    part("Locker",2372,-251,0,180)
    part("Surgical",1564,214,0,-39)
    part("Optical",1720,-236,81,-170,1.,decor=True)
    part("LabIsland",2338,178,0,12,.87)
    for x in (1788,1940,2093):
        part("DrawerBank",x,247,0,0,1.04)
    box("Rail",(1940,281,187),(289,24,166),"WardViewer")
    trim("Shutter",(1940,268,187),(278,3,158))
    lens("Milk",(1940,265,187),(260,2,145))
    lens("Chest",(1940,263.68,187),(123,.36,100),"WardPin13")
    lens("Hand",(1846,263.61,187),(50,.43,85))
    trim("Rail",(1846,261,231),(55,5,4))
    trim("Shutter",(2034,263,203),(42,2,53))
    for i in range(3):
        lens("Milk",(2034,261,220-i*9),(29,1.1,1.6))
    pool(1938,223,191,262,417,4910,color=(.57,1.,.96),fill=True)
    # The upper fixed plus has a short stem. Two marks of different lengths
    # prevent a half turn from being mistaken for a correct registration.
    for m,(x,z,span) in enumerate(((1900,220,24),(1980,154,16))):
        for v in (0,1):
            lens("Black",(x,263,z),(span if not v else 3,1,span if v else 3))
            lens("Apricot",(x,261,z),(span*.77 if not v else 1.65,1,span*.77 if v else 1.65),
                 "WardPin"+str(m*2+v))
    # Fine graduations are solid parts of the frame. The two thin rails
    # and the exposed sprocket edge move together with both crosses.
    for n in range(15):
        trim("Rail",(1831+n*15.5,261,250),(1.11,1,9 if n%5==2 else 4))
    for j in range(2):
        lens("Black",(1940,262,187+(2*j-1)*56),(119,1,1.15),"WardPin"+str(4+j))
    for j in range(7):
        lens("Black",(1885+j*17.5,262,135),(6,1,3),"WardPin"+str(6+j))
    for i in (0,1):
        title(1940,258,187,i,3.06,0,"WardContact"+str(i))
    for x,tag in ((1823,"WardRotary"),(2057,"WardSlide")):
        part("Bleed",x,252,157,90,1.95,tag)
        lens("Blue",(x,260,124),(17,3,2))
    part("Vent",1569,284,264,0,1.,decor=True)
    # Two thresholds have distinct drives: the dispatch call releases the
    # inner grille; the parked ambulance's radio raises the street shutters.
    for s in (-1,1):
        wall(3400,493*s,620,90)
        trim("Rail",(3390,181*s,157),(37,18,315))
    box("Chalk",(3400,0,331),(369,28,58))
    box("Shutter",(3400,0,154),(19,362,308),"WardGate")
    trim("Rail",(3400,0,10),(31,368,18),tag="WardGateSill")
    lens("Red",(3373,0,316),(4,244,5))
    pool(3276,0,296,350,538,3590,"WardDrive",(.99,.125,.061))
    for s in (-1,1):
        part("Sconce",3367,s*271,196,-90,1.37,decor=True)
        part("Vent",3365,s*534,257,90,1.,decor=True)
    # Continuous 2.64 metre drop, with a level rest at each end.
    box("Poured",(3610,0,-15),(420,828,30))
    slope=-degrees(atan2(264,1200))
    box("BayFloor",(4420,0,-142.24),(hypot(1200,264),828,20),pitch=slope)
    for s in (-1,1):
        box("Chalk",(4300,s*416,20),(1816,26,686))
        for h in (15,102,178):
            trim("WainscotTile" if h==15 else "Rail",(4420,s*393,h-132),(1229,16,51 if h==15 else 8),pitch=slope)
        for x in (3888,4202,4564,4881):
            h=-(x-3820)*.22
            trim("Rail",(x,s*393,h+51),(8,8,105))
            lens("Apricot",(x,s*382,h+107),(18,5,10))
        part("PipeTray",4166,369*s,242,0,.87,decor=True)
    box("Acoustic",(4260,0,370),(1740,824,20))
    fixture(3711,0,350,90,1210)
    fixture(4446,30,347,90,958,True,True)
    part("Gurney",3656,265,0,-86,1.12)
    part("Wheelchair",3832,-307,-2,19,.93)
    part("Cables",4409,364,173,180,1.,decor=True)
    # Open-sided porte-cochère. Offset the two ambulances and leave sightlines
    # to the bus stop, a wet road and the towers beyond the sliding fence.
    box("Asphalt",(6470,0,-279),(2900,2810,30))
    box("Asphalt",(9010,0,-282),(2180,2820,36))
    box("Poured",(6190,0,261),(2180,2800,29))
    for s in (-1,1):
        box("Poured",(5130,s*912,-37),(52,1020,454))
        box("Poured",(6470,s*1409,-175),(2900,32,179))
        box("Poured",(9020,s*1409,-175),(2180,32,179))
        for x in (5210,6172,7235):
            box("Poured",(x,s*1222,-9),(71,71,508))
            trim("WainscotTile",(x,s*1222,-136),(75,75,232))
            trim("Rail",(x,s*1222,-42),(80,80,12))
            part("Bollard",x,s*1128,-264)
        for i in range(5):
            trim("Chalk",(5446+i*427,s*834,-263),(18,1079,1.6))
        # The scan includes a 35.5 cm storm drain pit. Seat its top grate
        # at road level, using the same grade as the ambulance wheels.
        part("Grate",7111,219*s,-263.3-35.5,-7,1.,decor=True)
        part("Shrub",7743,1259*s,-264,-7,1.1,decor=True)
        part("Alder",7944,1717*s,-281,52,.86,decor=True)
        part("Streetlight",7581,s*1014,-264,-19,.86,decor=True)
        pool(7653,s*941,173,2532,989,3320)
    part("Rescue",6411,-509,-264,-90,1.03,decor=True)
    box("Rail",(6411,-509,-122),(739,245,283),"WardVan").set_actor_hidden_in_game(True)
    part("Smashed",6429,747,-264,-63,.94)
    part("Bollard",5831,290,-264)
    part("Bollard",6948,356,-264)
    part("Wheelchair",5419,-726,-264,75)
    part("Surgical",5873,-742,-264,91)
    part("Rubble",5905,444,-264,19,1.78,decor=True)
    part("Rubble",6762,246,-264,17,1.31,decor=True)
    part("Rubble",6856,-693,-264,154,1.33,decor=True)
    part("Cables",5925,1343,-40,0,1.2,decor=True)
    # The radio sits on a separate call post at the rear bumper. The whole
    # vehicle can be used too, even when reached from the other side.
    box("Rail",(5927,-422,-198),(20,22,132))
    part("Radio",5927,-422,-132,90,1.24,"WardRadio")
    for j,side in enumerate((-1,1)):
        tint=(1.,.052,.023) if j else (.04,.21,1.)
        pool(6370+side*179,-483,59,1038,1093,5880,"WardFlash"+str(j),tint)
        lens("Red" if j else "Blue",(6370+side*179,-483,46),(88,21,8),"WardStrobe"+str(j))
    for x,y in ((5493,-341),(5876,894),(7114,-256)):
        fixture(x,y,236,90,2250,x==5876,True)
        pool(x,y,61,739,925,5000,fill=True)
    # Concrete flower boxes and a retaining wall bound the actual walkable
    # edge. The rest of the city remains visible until the distance fog.
    for s in (-1,1):
        box("Poured",(7909,s*810,-120),(52,1192,292))
        trim("Rail",(7909,s*810,33),(61,1192,22))
        part("Planter",8009,865*s,-264,0,1.23)
        part("Streetlight",9060,1141*s,-264,0,.89,decor=True)
        pool(8942,982*s,151,1751,1085,3450)
        part("Sedan",9272,1860*s,-264,90,.95,decor=True)
    box("Shutter",(7909,0,-102),(28,455,324),"WardShutter")
    trim("Rail",(7909,0,65),(82,505,30))
    for y in (-246,246):box("Rail",(7909,y,-85),(53,55,360))
    part("Transit",9491,-46,-264,0,1.)
    part("Shelter",8678,-754,-264,0,1.08,decor=True)
    part("Bench",8691,-834,-264,0,1.08)
    part("Phone",8496,-551,-146,90,1.14,"WardBus")
    box("Rail",(8508,-551,-157),(8,22,214))
    pool(8408,-540,-87,403,509,3580)
    pool(8955,174,-80,1155,874,6390,color=(.46,.72,1.),fill=True)
    pool(9025,-493,-53,721,807,4410)
    part("Bicycle",8810,-631,-264,10,.98)
    part("Hydrant",8852,823,-264,-22,1.22)
    part("Ginkgo",8287,-1541,-276,88,.84,decor=True)
    part("Shrub",8795,1296,-264,12,1.54,decor=True)
    part("Manhole",8865,94,-263.9,33,.96,decor=True)
    part("Grate",8621,-289,-263.3-35.5*1.07,98,1.07,decor=True)
    for y in range(-1190,1210,296):
        trim("Chalk",(9038,y,-263.55),(11,154,.55))
    trim("Chalk",(9237,-724,-263.53),(403,12,.6))
    trim("Chalk",(9237,686,-263.53),(403,12,.6))
    for x in range(8470,9030,85):
        trim("Chalk",(x,387,-263.51),(44,253,.53))
    part("Suitcase",8649,-679,-264,7,.85)
    part("Planter",8700,1170,-264,-28,.93)
    box("Poured",(9996,0,-146),(45,2836,243))
    part("Trauma",3137,-4392,-270,180,.93,decor=True)
    for x,y,yaw,h in ((13966,68,90,1.),(9719,-4800,180,.87),(6663,5332,5,1.3),(13291,4818,9,.98),
                      (3732,8818,-7,1.4),(13970,-8290,24,1.18)):
        part("Tower",x,y,-300,yaw,h,decor=True)
    for i in range(8):
        yy=(i-3.5)*398
        part("Streetlight",10971,yy,-266,-90,1.,decor=True)
        pool(10974,yy,238,1541,898,4870)
    box("Asphalt",(7493,0,-303),(12690,11500,43)).set_actor_enable_collision(False)
    dome=body(sphere,(3700,0,0),0,(1600.,)*3,mat=sky)
    dome.set_actor_enable_collision(False)
    dome.static_mesh_component.set_cast_shadow(False)
    moon=spawn(u.DirectionalLight,0,0,3200)
    moon.set_actor_rotation(u.Rotator(roll=0,pitch=-26,yaw=42),False)
    sun=moon.get_component_by_class(u.DirectionalLightComponent)
    sun.set_mobility(u.ComponentMobility.MOVABLE)
    sun.set_editor_property("light_color",u.Color(149,183,219,255))
    sun.set_intensity(.93)
