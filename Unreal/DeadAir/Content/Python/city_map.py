"""Level 11. A split-level interchange in perpetual late afternoon."""
import unreal as u
from math import sin,cos,radians,atan2,degrees,hypot
from random import Random

# Separate moving tags preserve exact rest transforms when scenery is batched.
def moving(tag):
    return tag and tag.startswith(("CityCar","CityExitGate","CityAdoor","CityRide","CityCover","CityGauge","CityVent","CityHandle","CityWater"))


def daylight(s,sky):
    # Only the sky goes on the dome. The city rooftop HDR supplies the
    # reflection, so its photographed buildings never intersect the skyline.
    m,n=s.graph("M_TransitSky")
    m.set_editor_property("two_sided",True)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    direction=s.wire(n("CameraVectorWS",-1190,0),n("Multiply",-962,0,const_b=-1.),"A")
    sample=s.wire(direction,n("TextureSample",-680,0,texture=sky,
        sampler_type=u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR),"UVs")
    s.output(s.wire(sample,n("Multiply",-250,0,const_b=8.2),"A","RGB"),s.P.MP_EMISSIVE_COLOR)
    return s.save(m)


def finishes(s,dirt):
    out={}
    for key,rgb,finish in (
            ("Ochre",(.91,.51,.052),.65),("Ivory",(.81,.77,.65),.53),
            ("Ink",(.022,.042,.044),.67),("Red",(.52,.045,.021),.54),
            ("Petrol",(.033,.265,.26),.51),("Body",(.135,.25,.245),.34),
            ("Seat",(.088,.17,.18),.67),("Floor",(.145,.151,.132),.73),
            ("Handle",(.76,.37,.044),.37),("Alloy",(.083,.097,.091),.45)):
        m,n=s.graph("M_Transit"+key)
        # World-scale road grime on line paint. Vehicle paint uses object
        # space coordinates so the finish travels with the moving shell.
        pos=n("WorldPosition",-2000,0)
        if key in ("Body","Seat","Floor","Handle","Alloy"):
            pos=s.wire(pos,n("Subtract",-1750,0),"A")
            s.wire(n("ActorPositionWS",-2040,220),pos,"B")
        uv=s.wire(pos,n("ComponentMask",-1520,0,r=True,g=True,b=False,a=False))
        z=s.wire(pos,n("ComponentMask",-1520,235,r=False,g=False,b=True,a=False))
        shift=s.wire(z,n("Multiply",-1285,195),"A")
        s.wire(n("Constant2Vector",-1537,435,r=.69,g=.87),shift,"B")
        plane=s.wire(uv,n("Add",-1060,-50),"A")
        s.wire(shift,plane,"B")
        uv=s.wire(plane,n("Multiply",-850,-50,const_b=.0043 if key!="Seat" else .029),"A")
        dust=s.wire(uv,n("TextureSample",-653,-64,texture=dirt,sampler_type=u.MaterialSamplerType.SAMPLERTYPE_COLOR),"UVs")
        wear=s.wire(dust,n("LinearInterpolate",-381,-138,const_a=.52,const_b=1.36),"Alpha","R")
        rgbnode=n("Constant3Vector",-343,-391,constant=u.LinearColor(*rgb,1))
        color=s.wire(wear,n("Multiply",-88,-219),"A")
        s.output(s.wire(rgbnode,color,"B"),s.P.MP_BASE_COLOR)
        rough=s.wire(dust,n("LinearInterpolate",-267,196,const_a=finish+.12,const_b=finish-.14),"Alpha","G")
        s.output(rough,s.P.MP_ROUGHNESS)
        if key=="Alloy":s.output(n("Constant",-174,449,r=.58),s.P.MP_METALLIC)
        s.E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
        out[key]=s.save(m)
    return out


def load_city(library,meshes,load,manifest,transfer,s,dirt,windows):
    kit={k:load(transfer/v["file"],"/Game/Imported/City/"+k,u.StaticMesh) for k,v in manifest.items()}
    paint=finishes(s,dirt)
    for k,model in kit.items():
        if not k.startswith("Shuttle") and k not in ("KeepLeft","Viaduct","MaplePlane","Mast","DropWell"):
            if meshes.get_simple_collision_count(model)==0:
                if meshes.add_simple_collisions(model,u.ScriptCollisionShapeType.BOX)<0:raise ValueError("Missing collision "+k)
        for i,slot in enumerate(model.get_editor_property("static_materials")):
            mat=slot.get_editor_property("material_interface")
            name=str(slot.get_editor_property("material_slot_name")).lower()
            if k.startswith("Shuttle") and "tyre" not in k.lower():
                if name=="glass":model.set_material(i,windows)
                elif name in ("seat","driver_seat"):model.set_material(i,paint["Seat"])
                elif name=="floor":model.set_material(i,paint["Floor"])
                elif name in ("paint_body","skirt","skirt_body"):model.set_material(i,paint["Body"])
                elif name in ("door_frame","trim_matte","trim_matte_body"):model.set_material(i,paint["Alloy"])
                elif name in ("pole","accent_body"):model.set_material(i,paint["Handle"])
            else:s.grade_source(mat,k)
        library.save_loaded_asset(model,False)
    s.motorway_materials([kit[k] for k in ("SlabBlock","MixedBlock","ShopBlock","NarrowBlock","MaplePlane",
                                                 "IronRail","Viaduct","BlackPost","Cones")])
    return kit,paint


def assemble(spawn,body,box,p,cube,paint,bulbs,day,skymat,light,manifest,world):
    sphere=u.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Sphere")
    groups={}
    def scales(s):return s if isinstance(s,tuple) else (s,)*3
    def piece(k,x,y,z=0,yaw=0,size=1.,tag=None,prop=False):
        a=body(p[k],(x,y,z),yaw,scales(size),tag)
        if prop:a.set_actor_enable_collision(False)
        return a
    def repeat(k,x,y,z=0,yaw=0,size=1.,solid=False):
        t=u.Transform()
        t.translation=u.Vector(x,y,z)
        t.rotation=u.Rotator(yaw=yaw,roll=0,pitch=0).quaternion()
        t.scale3d=u.Vector(*scales(size))
        groups.setdefault((k,solid),[]).append(t)
    def strip(k,pos,size,yaw=0,pitch=0,tag=None):
        a=body(cube,pos,yaw,tuple(v/100 for v in size),tag,paint[k],pitch)
        a.set_actor_enable_collision(False)
        return a
    def glow(k,pos,size,tag=None,round=False,yaw=0):
        a=body(sphere if round else cube,pos,yaw,tuple(v/100 for v in size),tag,bulbs[k])
        a.set_actor_enable_collision(False)
        a.static_mesh_component.set_cast_shadow(False)
        return a
    def fill(x,y,z,watts,r,kelvin=4540,tag="TransitFill"):
        a=light(x,y,z,tag,watts,r,kelvin)
        c=a.get_component_by_class(u.PointLightComponent)
        c.set_editor_property("cast_shadows",False)
        c.set_editor_property("specular_scale",.23)
        c.set_editor_property("volumetric_scattering_intensity",.21)
    def hit(pos,size,tag):
        a=box("Rail",pos,size,tag)
        a.set_actor_hidden_in_game(True)
        return a
    def rail(x,y,z=0,side=0):
        repeat("IronRail",x,y,z-4,side,1.,True)
    # The route shield is repeated at the press and on the stop flag. These
    # silhouettes remain distinguishable when viewed without colour.
    def mark(x,y,z,kind,size=1.,yaw=0,tag=None):
        edges=(((0,9,-9,-7),(-9,-7,9,-7),(9,-7,0,9)),
               ((0,10,-9,0),(-9,0,0,-10),(0,-10,9,0),(9,0,0,10)),
               ((-10,0,10,0),(0,-10,0,10)))[kind]
        for j,(a,b,c,d) in enumerate(edges):
            delta=(a+c)*size/2
            strip(("Red","Petrol","Ink")[kind],(x+cos(radians(yaw))*delta,y+sin(radians(yaw))*delta,z+(b+d)*size/2),
                  (size*(hypot(c-a,d-b)+1.),1.1,2.9*size),yaw,degrees(atan2(d-b,c-a)),tag+str(j) if tag else None)
    def bus(x,y,first):
        # Only the working leaves and their collision follow the door track.
        # The upper deck, seats and well edges never borrow a full-shell hull.
        prefix="CityA" if first else "CityRide"
        for k in ("Shell","FrontA","FrontB","Centre","Rear"):
            key="Shuttle"+k
            ox,oy,oz=manifest["city"][key]["anchor"]
            tag=prefix+("Shell" if k=="Shell" else "door"+k)
            a=piece(key,x+ox,y+oy,oz,0,1.,tag,True)
            if k=="Shell":
                for wheel in ("FL","FR","RL","RR"):
                    name="ShuttleTyre"+wheel
                    dx,dy,dz=manifest["city"][name]["anchor"]
                    u.DAMapAuthor.fit_wheel(a,p[name],u.Vector(dx-ox,dy-oy,dz-oz))
            else:
                w=manifest["city"][key]["meters"][1]*100
                hit((x+120,y+oy,138),(10,w-1,222),prefix+"doorStop"+k)
        hit((x,y,20),(248,1098,32),prefix+"Deck")
        hit((x,y,274),(249,1098,49),prefix+"Roof")
        hit((x-117,y,140),(15,1098,224),prefix+"Wall0")
        for i,(lo,hi) in enumerate(((-550,-439),(-344,-24),(105,424),(524,550))):
            hit((x+119,y+(lo+hi)/2,142),(13,hi-lo,228),prefix+"Wall"+str(1+i))
        for j,dy in enumerate((-543,543)):
            hit((x,y+dy,146),(247,15,237),prefix+"End"+str(j))
        for j,(dx,dy,w,h) in enumerate(((-83,-89,64,883),(85,-186,60,291),(85,194,60,154),(-69,455,89,160))):
            hit((x+dx,y+dy,81),(w,h,99),prefix+"Seat"+str(j))
        # A real textured switch projects into the standing bay at the centre.
        box("Rail",(x+70,y+102,136),(5,6,204),prefix+"Pole")
        box("Shutter",(x+67,y+98,165),(19,9,31),prefix+"Bell")
        strip("Ochre",(x+67,y+92.9,165),(17,1,27),tag=prefix+"Back")
        glow("Red",(x+67,y+91,166),(11,4,11),prefix+"Button",True)
        fill(x,y+11,218,185,309,4320,prefix+"Light")
        for i,dy in enumerate((-305,346)):
            glow("Milk",(x,y+dy,248),(10,219,2),prefix+"Strip"+str(i))
        if first:
            # A physical reference above the bell remains legible after
            # taking the slip. It faces the aisle, away from the glass.
            strip("Alloy",(x+67,y+99,193),(33,3,18),-46)
            strip("Ivory",(x+65.5,y+97.5,193),(31,1,16),-46)
            for j in range(3):
                strip("Ink",(x+59.6+j*4.9,y+102-j*5.1,193),(3.4,1.,10),-46,tag="CityCut"+str(j))
            piece("Fare",x+61,y+92,151,73,1.4,"CitySlip",True)
        else:
            strip("Ochre",(x+91,y,225),(1.3,943,1.3),tag="CityRideCord")
            for i,offset in enumerate((-468,-224,92,298,468)):
                strip("Alloy",(x+91,y+offset,236),(3,3,25),tag="CityRideClip"+str(i))
            glow("Apricot",(x+67,y+93,177),(14,1.1,2),"CityRideLit")
    # Keep both raised refuge tips and their beacons. Sink the source's
    # 4 mm asphalt decal underneath the continuous scanned road surface.
    box("Asphalt",(0,0,-20),(1600,9280,40))
    piece("KeepLeft",0,-820,-.95,prop=True)
    hit((0,-820,6.6),(180,840,15),"CityKerb")
    for s in (-1,1):
        hit((0,-820+s*443,69),(41,24,140),"CityRefuge"+str(int(s>0)))
        for a,b in ((-4640,-1370),(-270,1200),(1700,4640)):
            strip("Ochre",(13*s,(a+b)*.5,.46),(8,b-a,.5))
        for x in range(74,750,89):
            strip("Ivory",(x*s,-820,.49),(44,386,.58))
        strip("Ivory",(s*404,-820-302*s,.49),(751,23,.58))
        for y in range(-4450,4580,365):
            if abs(y+820)<415 or abs(y-1450)<310:continue
            strip("Ivory",(391*s,y,.62),(10,154,.65))
        for y in (-3350,-2460,310,2180,3380):
            piece("Grate",s*751,y,-34.77,0,1.,prop=True)
        lane=2530 if s<0 else 2160
        for first,last in ((800,lane-193),(lane+193,3230)):
            box("Sidewalk",(s*(first+last)/2,-30,-21),(last-first,6700,64))
        for x in (814,lane-207,lane+207):
            box("BayFloor",(s*x,-30,4),(27,6699,14.3))
        for y in range(-3020,3000,126):
            strip("Ochre",(s*968,y,11.33),(26,123,.36))
        box("Asphalt",(s*lane,-30,-20),(386,6700,40))
        # At either bus stop bridge the low kerb with a 17 cm tread.
        for dy in (-391,40,474):
            box("Rail",(s*lane+157,(-2000 if s<0 else -390)+dy,6),(69,137,23))
            if s>0:box("Rail",(s*lane+157,8680+dy,6),(69,139,23))
        strip("Ochre",(s*815,-30,11.55),(10,6660,.7))
        for yp in (-3271,3190):
            lane_exit=yp>0 and s>0
            if lane_exit:
                for a,b in ((800,1920),(2400,3230)):
                    box("Poured",((a+b)/2,yp,84),(b-a,92,166))
            else:box("Poured",(s*2015,yp,84),(2430,92,166))
            for xx in range(1000,3070,389):
                if not lane_exit or abs(xx-2160)>380:piece("Shrub",s*xx,yp,158,xx,.95,prop=True)
        # A low retaining wall and individual railings let light into the
        # passenger bays and keep the ground floor of the city in view.
        box("Masonry",(s*3194,0,46),(55,6720,117))
        box("BayFloor",(s*3194,0,106),(71,6722,8))
        for y in range(-3150,3200,204):
            rail(s*3194,y,110,90)
        for y in (-2740,-1400,45,1880,2850):
            piece("Shrub",s*3307,y,55,y,1.4,prop=True)
        box("Sidewalk",(4180*s,0,-34),(2000,6695,64)).set_actor_enable_collision(False)
        for y in range(-2980,3110,204):
            if -1200<y<-464 or 1150<y<1810:continue
            rail(823*s,y,11,90)
        for y in (-2963,585,2537):
            piece("Streetlight",s*1015,y,11,-90*s,.99,prop=True)
            repeat("BlackPost",s*1015,y,11,0,(1.,1.,2.46),True)
            if (y==585)==(s<0):fill(943*s,y,443,2046,741,3400)
        # Only the planted centre bears collision. Avoid a trunk-width
        # clearance penalty under every branch or canopy.
        for j,y in enumerate((-2804,534,2086)):
            x=(1190 if j!=1 else 1420)*s
            piece("TallPot",x,y,11,90,.84)
            repeat("MaplePlane",x,y,95,31+43*j,(.48,.46,.52+.043*j))
            piece("Shrub",x-13,y+29,99,24,.55,prop=True)
        for i in range(3):
            repeat("Cones",s*(734-i*31),s*(3010+i*146),1,27*i,.94,True)
        # Road traffic enters and leaves through the shadow of a grade
        # separation. The distant hidden road is never a player spawn.
        box("Poured",(0,5840*s,360),(1860,2910,115))
        for xx in (-827,827):
            box("Poured",(xx,5398*s,104),(57,4100,527))
        box("Asphalt",(0,6100*s,-31),(1612,2920,62))
        box("Shutter",(0,s*6230,147),(1660,33,359))
        for j in range(4):
            glow("OldTube",(0,s*(4610+652*j),299),(268,14,5))
        # Second crossing on the far side of the newsstand.
        for x in range(95,750,88):
            strip("Ivory",(x*s,1450,.83),(43,409,.66))
        piece("Crossing",s*929,1134,11,90 if s>0 else -90,1.,prop=True)
        for j in range(2):
            glow("Blue" if j else "Red",(s*914,1134,253+60*(1-j)),(6,19,19),
                 "CitySignal"+str(int(s>0)*2+j),True)
        face=0 if s<0 else 180
        piece("Mast",s*646,-1253 if s<0 else -380,11,face,1.,prop=True)
        hit((s*886,-1266 if s<0 else -367,218),(26,32,448),"CityMast"+str(int(s>0)))
        for j in range(3):
            glow(("Red","Apricot","Blue")[j],(s*(449+42*j),-1244 if s<0 else -389,531),
                 (29,6,29),"CityTraffic"+str(int(s>0)*3+j),True)
    for i,x in enumerate((-556,-222,222,556)):
        car=piece("Sedan",x,0,1,180 if i<2 else 0,1.,"CityCar"+str(i),True)
        for hub in manifest["garage"]["Sedan"]["hubs"]:
            u.DAMapAuthor.fit_wheel(car,p["RimLeft" if hub[0]>0 else "RimRight"],u.Vector(*hub))
    bus(-2530,-2000,True)
    bus(2160,-390,False)
    spawn(u.PlayerStart,-2531,-1962,130,20,-8)
    # The kiosk is recessed north of the marked crossing. A short walk
    # from either open bus door puts the timetable in the same sightline.
    piece("PressKiosk",-1850,-1427,11,180)
    piece("Vend",-2101,-1440,11,180)
    piece("CurbBin",-2294,-1516,11,11)
    piece("StopFlag",-2230,-1853,-18,90)
    piece("Bench",-1754,-2114,11,-10)
    piece("Suitcase",-1611,-2107,11,24)
    piece("BikeRack",-1309,-1728,11,87)
    piece("Cab",-1632,-2640,11,-81)
    piece("Lamp",-1767,-1481,104,10,.67,prop=True)
    piece("BakeryBike",-2403,-1103,11,107)
    piece("MobileKitchen",-2687,-503,11,36)
    piece("PostVan",-2768,729,11,-16)
    piece("Bench",-1690,1197,11,29)
    piece("Bicycle",-1857,1287,11,-37)
    piece("TallPot",-1601,2075,11,11)
    piece("Ginkgo",-1601,2075,116,11,1.4,prop=True)
    piece("ReflectionPost",-1116,1568,11,-94)
    piece("YardHose",-2922,417,11,71,.85,prop=True)
    piece("Pallet",-2933,1055,11,-12,1.,prop=True)
    piece("Manhole",-1920,-539,11.3,26,.98,prop=True)
    piece("Ginkgo",-3010,-3104,11,33,1.2,prop=True)
    # Laminated reroute notice. Count the punches on the left, trace the
    # matching coloured track through the crossover and use the right key.
    box("Rail",(-1850,-1529,159),(192,12,135),"CityMap")
    strip("Ivory",(-1850,-1535.5,159),(183,1.1,126))
    strip("Petrol",(-1850,-1536.4,216),(183,1.,6))
    for dx in (-87,87):
        for z in (101,217):
            a=body(sphere,(-1850+dx,-1537.1,z),0,(.033,.013,.033),mat=paint["Alloy"])
            a.set_actor_enable_collision(False)
    for i in range(3):
        z=190-i*37
        for d in range(i+1):
            strip("Ink",(-1766-8*d,-1537.5,z),(4.5,1.1,13))
        box("Shutter",(-1919,-1540,z),(33,10,33),"CityPunch"+str(i))
        strip("Ivory",(-1919,-1545.4,z),(29,1,29))
        mark(-1919,-1546.4,z,i)
        for layout in range(3):
            dest=(i+layout)%3
            end=190-37*dest
            # Facing +Y, screen right is -X. The rise is measured towards +X.
            strip(("Red","Petrol","Ink")[dest],(-1845,-1537.5-i*1.2,(z+end)*.5),
                  (hypot(97,end-z),1.1,3.1),0,degrees(atan2(z-end,97)),"CityPath"+str(layout)+str(i))
    fill(-1840,-1632,211,324,254,3820)
    piece("Inspection",-2026,-1537,97,32,.92,"Torch")
    box("Rail",(-2024,-1523,93),(77,62,6))
    box("Rail",(-2027,-1507,48),(22,26,88))
    # East-side boarding island. No parked car or ticket reader crosses
    # the swept lane, including the rear mirror's protruding bracket.
    piece("Shelter",2857,-360,11,90,1.19,prop=True)
    piece("Bench",2836,-301,11,90)
    piece("Bicycle",2983,-185,11,6)
    piece("StopFlag",2468,-628,-18,90)
    piece("CurbBin",2844,-658,11,87)
    piece("Vend",2970,92,11,85)
    piece("Suitcase",2779,-408,11,-14)
    box("Rail",(2495,-481,78),(33,29,147))
    box("Shutter",(2495,-481,151),(44,39,52),"CityReader")
    glow("Blue",(2495,-481,178),(33,21,1.3),"CityValid")
    for j in range(3):
        strip("Ivory",(2495,-501,151),(37,1,33),tag="CityLabel"+str(j))
        mark(2495,-502,151,j,1.22,0,"CityCode"+str(j))
    for x,y in ((2541,526),(2760,739),(2517,1271),(2790,2065)):
        piece("QueueRail",x,y,11,86 if x<2700 else -32)
    piece("Cab",1511,2340,11,3)
    piece("PostVan",2687,-2570,11,174)
    piece("Bicycle",2560,-2197,11,76)
    piece("MobileKitchen",2930,1440,11,90)
    piece("BakeryBike",1392,-2127,11,-117)
    piece("Bicycle",1396,-2474,11,122)
    piece("TallPot",1655,-1200,11,4,.83)
    repeat("MaplePlane",1655,-1200,90,41,(.55,.59,.58))
    piece("CurbBin",1460,-1294,11,51)
    piece("Manhole",1159,-1728,11.28,23,1.,prop=True)
    piece("Ginkgo",3055,2644,11,30,.93,prop=True)
    piece("Planter",3084,2606,11,90)
    piece("Manhole",1304,-820,11.24,0,.9,prop=True)
    # The depot gate rises when the passenger pulls the cord. Beyond it
    # the view opens out, passes three water towers, and dives under the flyover.
    box("Shutter",(2160,3190,184),(483,24,366),"CityExitGate")
    box("Poured",(2160,3190,397),(543,82,52))
    for x in (1906,2414):
        box("Poured",(x,3190,190),(52,111,394))
        glow("Apricot",(x,3140,331),(19,14,26),round=True)
    box("Asphalt",(2160,6620,-26),(500,6780,52))
    for x,w in ((1340,1178),(4410,4050)):
        box("Asphalt",(x,5250,-48),(w,3860,60)).set_actor_enable_collision(False)
    for y in (3450,4872,5660,6970):
        piece("Shrub",2860,y,-18,y,1.58,prop=True)
        piece("TallPot",3924,y,-18,-20,1.27,prop=True)
        repeat("MaplePlane",3924,y,96,y,(.56,.55,.59))
    for y in range(3490,7170,204):
        rail(2763,y,-16,90)
    for x in (1910,2410):
        box("Poured",(x,5225,58),(31,3900,116))
        for i in range(15):
            strip("Ochre",(x,3330+i*270,116.5),(25,92,1.1))
    for i,y in enumerate((2050,4240,6430)):
        # A thin substrate beneath the water tank carries the illuminated
        # semaphore. Its lantern can be seen low through the side windows.
        x=3240 if i==0 else 3411
        base=105 if i==0 else 23
        box("Poured",(x,y,base/2),(511,564,base))
        piece("RoofTank",x,y,base,0,.96,prop=True)
        box("Rail",(x-245,y,236),(15,171,158))
        strip("Ink",(x-254,y,236),(3,165,150))
        glow("Apricot",(x-259,y,236),(8,114,114),"CityTower"+str(i),True)
        for j in (-1,1):
            strip("Ivory",(x-260,y+68*j,236),(2,5,133))
        fill(x-301,y,239,3200,577,2490,"CityHalo"+str(i))
    for y in (3780,5042,6160,7040):
        repeat("MaplePlane",945,y,0,31+y,(.57,.68,.75))
        piece("Streetlight",1054,y,0,90,.92,prop=True)
    for y in (3510,5800,10800):
        piece("PostVan",5085,y,-15,173,1.,prop=True)
        piece("Ginkgo",4491,y+341,-10,87,1.24,prop=True)
    # The terminal opens onto a sloping maintenance alley. Its storm pipe
    # is visible from the stop. All three changes in grade are walkable.
    box("Asphalt",(2160,9920,-21),(2040,441,42))
    box("Sidewalk",(1640,8518,-42),(543,2696,111))
    box("Sidewalk",(2830,8450,-41),(866,2520,104))
    box("Poured",(1635,7192,126),(578,34,303))
    box("Poured",(2844,7192,126),(869,39,303))
    box("Poured",(1398,8530,95),(51,2782,306))
    box("Poured",(2320,9822,157),(1950,42,316))
    for y,span in ((7848,1316),(9380,656)):
        box("Masonry",(3211,y,84),(91,span,155))
        box("BayFloor",(3211,y,163),(97,span,6))
        piece("Shrub",3201,y,152,26,1.53,prop=True)
    piece("Shelter",3037,8274,11,90,1.,prop=True)
    piece("Bench",2998,8194,11,90)
    piece("StopFlag",2600,8312,-19,90)
    piece("BikeRack",1681,8980,13,179)
    piece("ReflectionPost",2640,9609,11,159)
    piece("TallPot",2870,7477,11,0)
    piece("Ginkgo",2870,7477,121,25,.94,prop=True)
    piece("Sawhorse",2720,9381,11,-23)
    piece("CurbBin",3003,8377,11,85)
    piece("Hose",2864,9260,11,117,.93,prop=True)
    piece("Grate",3077,8755,-23.6,-3,1.,prop=True)
    piece("PostVan",1734,7736,13,11)
    for j in range(8):
        strip("Ivory",(2420,7640+j*222,11.84),(12,154,.7))
    run=1250
    angle=-degrees(atan2(218,run))
    box("BayFloor",(3263+run/2,8780,-108.8),(hypot(run,218),547,22),pitch=angle)
    for s in (-1,1):
        box("Masonry",(3890,8780+287*s,-73),(1255,30,543))
        strip("Ochre",(3890,8780+255*s,-97),(1268,12,1),0,angle)
        for x in (3390,3810,4260):
            z=11-218*(x-3263)/1250
            box("Rail",(x,8780+250*s,z+53),(7,10,110))
            glow("Milk",(x,8780+251*s,z+112),(19,12,9))
        box("Rail",(3890,8780+250*s,6),(1267,9,8),pitch=angle)
        piece("PipeTray",4116,8780+249*s,126,0,.92,prop=True)
    # Open aperture above a real scanned seven-metre ladder shaft. The
    # guard around the mouth keeps a standing player off the moving disc.
    wx,wy=5450,8800
    for cx,cy,w,h in ((4960,8800,904,1500),(5938,8800,900,1500),
                      (5450,8406,77,712),(5450,9194,77,712)):
        box("BayFloor",(cx,cy,-224),(w,h,34))
    piece("DropWell",wx-117.5,wy,-890,0,1.,prop=True)
    piece("WellCover",wx,wy,-211,0,1.14,"CityCover")
    # The down-climb can be selected through the opening only after the
    # lid clears it. The ladder is a constituent of the source mesh.
    hit((wx,wy,-234),(73,73,18),"CityLadder")
    for y in (8044,9552):
        box("Masonry",(5450,y,-36),(1898,34,468))
        piece("Conduit",5785,y+(25 if y<8800 else -25),-192,0,1.2,prop=True)
    box("Masonry",(6384,8800,-43),(34,1564,448))
    box("Poured",(5450,8800,191),(1920,1564,47))
    for y in (8270,9290):
        box("Poured",(4527,y,-22),(34,470,414))
    piece("Manifold",6020,9476,-202,90,1.41,prop=True)
    piece("Vessel",6248,9060,-207,68,1.11)
    piece("Radiator",4900,9512,-185,180,1.54,prop=True)
    piece("Hose",4958,9301,-206,58,1.37,prop=True)
    piece("ToolCart",5881,9339,-207,107,1.09)
    piece("Pallet",6022,9200,-207,-15,.9,prop=True)
    for x in (4810,5240,5670,6100):
        piece("PipeTray",x,9279,110,0,1.,prop=True)
        piece("PipeTray",x,8329,109,0,1.,prop=True)
    for x in (5040,5510,6010):
        box("Rail",(x,8800,147),(12,1460,17))
    for dx in (-1,1):
        strip("Ochre",(wx+dx*110,wy,-206.52),(6,210,.5))
        strip("Ochre",(wx,wy+dx*105,-206.52),(218,6,.5))
    fill(5412,9136,73,2557,504,3530)
    piece("Generator",5928,8396,-207,-9,1.44)
    piece("Wheelchair",4761,8274,-207,40,.97)
    piece("Grate",4814,8725,-241.5,8,1.,prop=True)
    piece("Barrel",6190,8211,-207,33,.97)
    for i,(x,y) in enumerate(((4970,8230),(5600,9100),(6100,8527))):
        glow("OldTube",(x,y,155),(99,17,6))
        fill(x,y,129,1640,733,3800 if i!=1 else 5350)
    glow("Milk",(wx-15,wy,-480),(34,35,9))
    fill(wx,wy,-380,463,396,5700)
    piece("Junction",5399,9464,-120,0,1.32)
    box("Shutter",(5360,9455,-42),(278,36,206))
    piece("Bleed",5261,9428,-97,90,1.86,"CityVent")
    box("Rail",(5448,9427,-68),(49,22,74),"CityPump")
    glow("Red",(5448,9414,-64),(24,11,24),round=True)
    glow("Blue",(5448,9416,-41),(27,2,5),"CityPowered")
    strip("Ivory",(5356,9435,-42),(76,1,148))
    strip("Ink",(5356,9434,-42),(19,1,140))
    for j in range(11):
        strip("Ink",(5334,9434,21-j*12),(20 if j%5==0 else 12,1,1.55))
    strip("Petrol",(5381,9432,-85),(21,2,15),tag="CityGaugeBand")
    glow("Apricot",(5356,9430,-20),(29,4,6),"CityGaugeHand")
    piece("Grate",5428,9295,-242,0,1.,prop=True)
    for y in (8654,8930):
        repeat("Cones",5545,y,-207,30,.83,True)
    # A layered skyline and a second, unreachable street beyond the elevated
    # carriageway. Use instancing for repeated dressing, not distance cutoffs.
    box("Asphalt",(1000,2000,-990),(61500,51400,28)).set_actor_enable_collision(False)
    for x in (-6080,-3080,-80,2920,5920,8920):
        repeat("Viaduct",x,7301,-49,0,1.)
        repeat("Viaduct",x,-4890,-49,0,1.)
    for y in (-2960,-1050,444,2832,4516,6260,8940):
        name="ShopBlock" if y in (-2960,4516,8940) else "NarrowBlock" if y in (444,6260) else "MixedBlock"
        repeat(name,-4478,y,-52,90,(1.03,1.15,1.1))
    for x,y,k,a,h in ((4530,-2400,"ShopBlock",270,1.),(4170,-624,"MixedBlock",-90,1.04),
                        (4261,682,"NarrowBlock",-90,.91),(5512,2330,"MixedBlock",-90,1.2),
                        (7110,4920,"ShopBlock",0,1.),(7304,8810,"SlabBlock",90,1.)):
        repeat(k,x,y,-9,a,(1.,1.,h))
    rng=Random(1101)
    for s in (-1,1):
        for j in range(10):
            y=(j-4)*3420
            repeat("SlabBlock",s*(9700+rng.randrange(1020)),y,-41,90,(.78,1.14,rng.uniform(.65,1.67)))
        for i in range(12):
            x=(i-5)*2605
            repeat(rng.choice(("NarrowBlock","MixedBlock","ShopBlock")),x,s*12500,-72,180 if s<0 else 0,
                   (1.7,1.58,rng.uniform(1.2,2.23)))
    for (name,solid),batch in groups.items():
        if u.DAMapAuthor.plant(world,p[name],None,batch,solid)!=len(batch):
            raise RuntimeError("Incomplete street instance group "+name)
    u.log("City planted %d meshes in %d groups"%(sum(map(len,groups.values())),len(groups)))
    sky=spawn(u.SkyLight,0,0,440)
    skybox=sky.get_component_by_class(u.SkyLightComponent)
    skybox.set_mobility(u.ComponentMobility.MOVABLE)
    skybox.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    skybox.set_cubemap(day)
    skybox.set_intensity(.77)
    dome=body(sphere,(2600,3200,0),0,(2260.,)*3,mat=skymat)
    dome.set_actor_enable_collision(False)
    dome.static_mesh_component.set_cast_shadow(False)
    sun=spawn(u.DirectionalLight,0,0,4100,68,-42)
    ray=sun.get_component_by_class(u.DirectionalLightComponent)
    ray.set_mobility(u.ComponentMobility.MOVABLE)
    ray.set_intensity(69.)
    ray.set_light_color(u.LinearColor(1.,.74,.47,1))
    ray.set_editor_property("light_source_angle",1.13)
    ray.set_editor_property("contact_shadow_length",.091)
