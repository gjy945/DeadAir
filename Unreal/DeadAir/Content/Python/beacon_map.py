"""Level 97. Heel of a stranded ship, a sailors' burial ground and two earth lines."""
from math import atan2,cos,degrees,hypot,radians,sin
import random
import unreal as u
from skerry import height as h
from surfaces import L,motorway_materials

def moving(tag):
    return bool(tag and tag.startswith("Cape") and tag not in ("CapeGround","CapeTower","CapeShip"))

def assemble(spawn,body,box,p,mats,bulbs,light,looks,hdr,world):
    sky,water,dry,boards=looks
    rng=random.Random(970617)
    roll,pick=rng.uniform,rng.choice
    groups={}
    sphere=L.load_asset("/Engine/BasicShapes/Sphere")
    p.update(Pin=L.load_asset("/Engine/BasicShapes/Cylinder"))
    def pos(x,y,z):return 100*x,100*y,100*z
    def put(k,x,y,z=0,yaw=0,s=1.,tag=None,solid=False,pitch=0,bank=0,mat=None):
        scale=s if isinstance(s,tuple) else (s,s,s)
        if tag:
            ob=body(p[k],pos(x,y,z),yaw,scale,tag,mat,pitch)
            if bank:ob.set_actor_rotation(u.Rotator(roll=bank,pitch=pitch,yaw=yaw),False)
            if not solid:ob.set_actor_enable_collision(False)
            return ob
        t=u.Transform()
        t.translation=u.Vector(*pos(x,y,z))
        t.rotation=u.Rotator(yaw=yaw,pitch=pitch,roll=bank).quaternion()
        t.scale3d=u.Vector(*scale)
        groups.setdefault((k,solid,mat),[]).append(t)
    def plant(k,x,y,offset=0,*args,**kw):return put(k,x,y,h(x,y)+offset,*args,**kw)
    def rod(a,b,width,key="Oxide",tag=None):
        x,y,z=a
        dx,dy,dz=b[0]-x,b[1]-y,b[2]-z
        put("Pin",x+.5*dx,y+.5*dy,z+.5*dz,degrees(atan2(dy,dx)),
            (width,width,hypot(dx,dy,dz)),tag,pitch=degrees(atan2(dz,hypot(dx,dy)))-90.,mat=mats[key])
    def glow(x,y,z,s,key,tag=None):
        obj=body(sphere,pos(x,y,z),0,(s,)*3,tag,bulbs[key])
        obj.set_actor_enable_collision(False)
        obj.static_mesh_component.set_cast_shadow(False)
    def lamp(x,y,z,tag,lm=270,temp=2320):
        put("SignalLamp",x,y,z,roll(0,180),1.39)
        glow(x,y,z+.19,.108,"Apricot",tag+"Bulb")
        bulb=light(*pos(x,y,z+.23),tag,lm,535,temp)
        bulb.get_component_by_class(u.PointLightComponent).set_cast_shadows(False)
    def line(points,width,key):
        for (x,y),(a,b) in zip(points,points[1:]):
            count=int(hypot(x-a,y-b)/.77)+1
            prev=(x,y,h(x,y)+width*.44)
            for i in range(1,count+1):
                u0=x+(a-x)*i/count
                v0=y+(b-y)*i/count
                point=u0,v0,h(u0,v0)+width*.44
                rod(prev,point,width,key)
                prev=point
    # Keep the top faces and ropes of the original galleon. A short wooden
    # gangway clears the starboard gunwale without an invisible boarding volume.
    spawn(u.PlayerStart,*pos(-79.12,-.56,4.19),-64,-9)
    put("BlackIsle",0,0,0,tag="CapeGround",solid=True,mat=dry)
    sheet=put("Atlantic",0,0,0,tag="CapeWater",mat=water)
    sheet.static_mesh_component.set_cast_shadow(False)
    sheet.static_mesh_component.set_editor_property("bounds_scale",2.2)
    hull=put("CapeHull",-79.65,0,-4.4,tag="CapeShip",solid=True)
    surfaces=boards.copy()
    for i,slot in enumerate(p["CapeHull"].get_editor_property("static_materials")):
        name=str(slot.get_editor_property("imported_material_slot_name")).lower()
        for marker in list(surfaces):
            if marker in name:hull.static_mesh_component.set_material(i,surfaces.pop(marker))
    if surfaces:raise RuntimeError("Missing ship timber "+str(surfaces))
    # The last two gunports follow the taper of the hull. Centre the axle
    # on the cambered floor and leave room for the gangway above the muzzles.
    for y,half,z,turn in ((-7.92,4.02,3.19,0),(-5.52,4.02,3.111,0),(-3.12,4.03,3.04,0),
                         (-.72,4.04,3.028,0),(1.68,4.02,3.06,0),(4.08,3.82,3.1,6),(6.48,3.35,3.173,13)):
        for side in (-1,1):
            put("DeckGun",-79.65+side*half,y,z,side*(-90.+turn),.892,solid=True)
    put("WhiteTower",5.83,-.02,6.08,tag="CapeTower",solid=True)
    put("Skiff",-86.07,1.6,-.29,12.)
    put("SaltCask",-78.35,-3.64,3.06,19.,1.1,solid=True)
    put("SaltCask",-79.18,-3.64,3.08,-8.,1.,solid=True)
    put("Radio",-78.35,-3.64,4.05,-12,1.03,"CapeRadio",True)
    put("Inspection",-79.16,-3.64,4.05,6.,1.0,"Torch",True)
    lamp(-79.98,-3.53,3.1,"CapeDeck",372)
    lamp(-76.55,-3.94,3.13,"CapeRail",342,3060)
    put("BoatLine",-80.5,-3.17,3.12,26,1.25)
    put("Sack",-81.52,.36,3.09,46,.88)
    put("Rucksack",-81.22,-.35,3.08,-76,1.39,"CapeDive",True)
    put("Hose",-81.48,-.86,3.11,7,1.1)
    for i in range(3):put("SaltCask",-81.87+i*.78,-6.12,3.17,41*i,roll(.9,1.08),solid=True)
    for i in range(11):
        a=roll(-3.,3.)
        put("Box",-78.88+roll(-1.6,1.6),4.6+roll(-.8,.8),3.15,80+degrees(a),roll(.65,1.35))
    def bridge(x0,z0,x1,z1):
        angle=degrees(atan2(z1-z0,x1-x0))
        size=hypot(x1-x0,z1-z0)
        box("WakeOak",pos((x0+x1)*.5,.14,(z0+z1)*.5-.085),pos(size+.01,1.88,.17),None,0,angle)
        for side in (-1,1):
            y=.14+.86*side
            rod((x0,y,z0+.66),(x1,y,z1+.66),.048,"SaltOak")
            n=int(size/2)+1
            for j in range(n):
                x=x0+(x1-x0)*j/n
                z=z0+(z1-z0)*j/n
                rod((x,y,z-.19),(x,y,z+.82),.108,"QuayOak")
    bridge(-78.59,3.1,-75.49,4.8)
    bridge(-75.49,4.8,-73.76,4.8)
    bridge(-73.76,4.8,-62.5,1.45)
    put("SaltCask",-63.,1.51,1.45,38.,solid=True)
    lamp(-63.,1.51,2.35,"CapeLand",455)
    # Broken seawalls, with different shadow lengths at each elevation.
    def wall(x,y,yaw,length,rise):
        z=h(x,y)
        # A rubble-filled core closes the gaps in the loose rock scan.
        # Vary each course along the local tangent, including broken coping.
        box("Dike",pos(x,y,z+rise*.371-.31),pos(length-.47,.52,rise*.748+.16),None,yaw)
        a=radians(yaw)
        for i in range(rise):
            shift=.09*sin(i+.63*y)
            put("Cairn",x+shift*cos(a),y+shift*sin(a),z-.25+.712*i,yaw+180*(i%2)+1.46*sin(i),
                (length/3.3-.021*i,1.28+.058*i,1.17),solid=True)
        for i in range(5):
            r=roll(-.43,.43)*length
            plant("IsletBoulder",x+r*cos(a)-.47*sin(a),y+r*sin(a)+.47*cos(a),-.07,yaw+i*17,roll(.45,1.34))
        for j in range(2):
            r=roll(-.26,.26)*length
            put("IsletBoulder",x+r*cos(a),y+r*sin(a),z+rise*.718-.26,yaw+j*24,(1.32,.97,.86))
        for i in (-1,1):
            a=radians(yaw)
            u0,v0=x+i*length*.36*cos(a),y+i*length*.36*sin(a)
            plant("StoneFall",u0,v0,-.15,yaw+i*29,.51)
            if rise>=3:
                put("SeaMoss",u0-.39*sin(a),v0+.39*cos(a),z+.12,yaw,(1.44,.67,(rise*.76-.12)/3.))
    for location in ((-55,1.9,80,6.1,4),(-49.,-9.,102,5.3,3),(-33.,-6.,86,8.5,4),
            (-41,8.9,16,6.1,3),(-31,19.,45,6.2,5),(-21.,29.,38,7.,4),
            (-10,36,-22,5.,5),(4,29.,-4,5.8,3),(17.6,23.,-44,7.1,4),
            (26,9.,-47,4.5,3),(31,-12.,57,5.5,4),(14.,-19.,38,5.1,4),
            (-6.,-25.,-23.,7.,3),(-23.,-28.,-25.,6.8,5),(-36.,-21.,43.,5.,4),
            (-49.,-24.,-53.,6.,3),(-52,20.,78,6.,4),(43.,28.,-13.,9.,2)):
        wall(*location)
    # Seventeen markers. Only the three with storm lanterns answer the wireless.
    for j,(k,y) in enumerate((("StoneCross",-12.),("SplitSlab",-6.),("GableGrave",0.))):
        plant(k,-40.,y,-.028,92.+j*4,1.48,"CapeGrave"+str(j),True,bank=3.-j*3.)
        plant("Ledger",-41.53,y,-.14,90.,1.08)
        lamp(-40.53,y-.44,4.98,"CapePulse"+str(j),320.)
        plant("Flowers",-40.9,y+.18,.19,j*56,.56)
    for i,(x,y) in enumerate(((-46.,-15.),(-41.,-17.),(-37.,-15.),(-34.,-14.),(-35.8,-9.2),
        (-46.,-8.7),(-44.,-3.6),(-47.,1.47),(-42.,4.7),(-39.,5.8),(-35.,3.4),
        (-36.,.62),(-28.8,-10.1),(-28.3,-.33))):
        plant(pick(("RoundGrave","StoneCross","SplitSlab","GableGrave","Ledger")),
            x,y,-.067,roll(66.,104.),roll(.86,1.41),solid=True,bank=roll(-16.,13.),pitch=roll(-6.,7.))
        plant("Flowers",x-.32,y+.07,-.03,54*i,roll(.38,.89))
    # A line of votive lamps lights the stone from the visitor's side.
    for i,(x,y) in enumerate(((-43.4,-8.5),(-42.7,-2.7),(-36.7,5.3),(-49.4,-7.4),(-29.8,19.8),(-54.38,-.18))):
        lamp(x,y,h(x,y)+.04,"CapeVotive"+str(i),342 if i!=2 else 478,2510)
    plant("Bones",-35.,-6.3,.29,71.,1.,bank=84.)
    plant("FarmWell",-16.3,41.75,-.09,23.,1.,solid=True)
    plant("SaltCask",-15.,40.,0,-10.,1.06,solid=True)
    plant("Radio",-15.,40.,.95,-22,1.22,"CapeRecord",True)
    lamp(-15.82,40.,4.58,"CapeWell",487)
    plant("Box",-15.68,40.74,.0,33,1.14)
    plant("BoatLine",-15.52,39.14,.0,15.,1.27)
    plant("Bakelite",-15.66,40.76,.39,20.,1.12)
    # Two independent earth lines are playable alternatives. Follow either one
    # to the bypass, which sits outside the inaccessible keeper's house.
    for j,(x,y,t) in enumerate(((32.,16.,29.),(29.,-22.,-14.))):
        # The long curved chain places the mesh origin in open water. Seat
        # the actual flukes under the coil, with a target on both visible parts.
        a=radians(t)
        dx,dy=1.204*cos(a)+1.29*sin(a),1.204*sin(a)-1.29*cos(a)
        put("Anchor",x+dx,y+dy,h(x,y)-.062,t,.81,"CapeIron"+str(j),True)
        plant("BoatLine",x,y,.275,t,1.61,"CapeEarth"+str(j),True)
        plant("Radio",x,y,.354,t,1.21,"CapeDecoy"+str(j))
        plant("SaltCask",x+1.08,y-2.,0,61.,.88,solid=True)
        lamp(x+1.08,y-2.,h(x+1.08,y-2.)+.79,"CapeShunt"+str(j),401.)
    line([(32,16),(30.1,11.8),(28.,6.),(23.,4.6),(20.35,-3.)],.097,"Oxide")
    line([(29,-22),(25.5,-19.),(24.,-13.),(22.,-10.),(20.35,-3.)],.097,"Oxide")
    plant("RelayBox",20.,-3.,0,-88.,1.48,"CapeBreak",True)
    plant("Junction",20.,-4.3,.0,-86.,.84)
    lamp(20.,-3.,8.66,"CapeFuse",422,3190)
    plant("Toolbox",20.46,-4.46,.0,19.,1.33)
    # The air hose returns to the very same side of the wreck as the diving bag.
    line([(-28.,-34.),(-29.2,-30.),(-32.47,-27.),(-40.,-22.),(-44.,-18.),
          (-52.,-12.),(-56.,-4.),(-63.,-3.)],.137,"SaltOak")
    plant("Compressor",-28.,-34.,0,0,1.21,"CapePump",True)
    plant("Hose",-28.29,-35.24,0,28,1.1)
    plant("Manifold",-29.2,-34.,0,0.,.98,solid=True)
    for j,y in enumerate((-35.35,-32.65)):
        plant("Wheel",-29.55,y,.87,90.,.67,"CapeValve"+str(j),True)
        plant("Pin",-29.23,y,.57,0.,(.12,.12,.94),mat=mats["Oxide"])
        lamp(-29.22,y,5.13,"CapeAir"+str(j),150)
    plant("Toolbox",-27.,-32.76,0,16.,1.38)
    plant("StoneFall",-30.,-37.9,-.36,56.,1.08)
    lamp(-27.71,-34.,5.44,"CapeOil",410)
    plant("Dory",-43.,-39.,-.37,121.,1.19,bank=23.)
    plant("DeckGun",-8.,-15.,-.04,105.,1.5,solid=True)
    plant("Sack",-8.,-13.,-.02,77,1.4)
    plant("Rucksack",-8.71,-12.68,0,-61.,1.2)
    for i in range(18):
        a=radians(20.*i)
        r=roll(49.,65.)
        x,y=r*cos(a),r*sin(a)
        if x< -51. and abs(y)<8.:continue
        plant("GreyCrag",x,y,-.65,roll(-180.,180.),(roll(.43,1.1),roll(.5,1.1),roll(.52,1.26)),solid=True)
    for i in range(910):
        a=roll(-3.14,3.14)
        r=roll(62.,76.)
        x,y=r*cos(a),r*sin(a)
        if x<-62. and abs(y)<6.:continue
        k=pick(("IsletBoulder","ShoreRock","Pebble","BeachRock"))
        plant(k,x,y,-.12,degrees(a)+roll(-39.,39.),roll(.29,1.24),bank=roll(-22.,16.))
    for i in range(1580):
        r=roll(11.,65.)
        a=roll(-3.14,3.14)
        x,y=r*cos(a),r*sin(a)
        if x< -55. and abs(y)<3:continue
        if i%13==0:
            plant("Reeds",x,y,-.2,roll(-180.,180.),roll(.17,.32))
        elif i%5==1:
            plant("GroveFern",x,y,-.073,roll(-180.,180.),roll(.21,.58))
        else:
            plant("Pall",x,y,-.038,roll(-180.,180.),roll(.76,1.85))
    for i in range(388):
        a=roll(-3.14,3.14)
        r=roll(10.,64.)
        x,y=r*cos(a),r*sin(a)
        plant(pick(("Pebble","IsletBoulder")),x,y,-.089,roll(-180,180),roll(.25,.69))
    # Seed clusters along the stonework and on the uphill edge of paths.
    # Use real blades and seed heads, avoiding a flat cutout horizon.
    for i in range(1420):
        a=roll(-3.14,3.14)
        radius=roll(11.,64.)
        cx,cy=radius*cos(a),radius*sin(a)
        if i<504:cx,cy=roll(-57.,-27.),roll(-17.,13.)
        if abs(cy)<2 and cx<-55:continue
        if abs(cy+2.+.15*(cx+55))<.95 and cx< -36:continue
        for j in range(rng.randrange(7,17)):
            x,y=cx+rng.gauss(0,.72),cy+rng.gauss(0,.59)
            if h(x,y)<.63:continue
            k=pick(("BentGrass","MeadowCut","SeaOats","Hairgrass","Hairgrass"))
            w=roll(1.26,2.38)
            plant(k,x,y,-.054,roll(-180.,180.),(w,w,roll(.79,1.68)),bank=roll(-14.,14.))
    for i in range(36):
        r=roll(20.,58.)
        a=roll(-3.14,3.14)
        x,y=r*cos(a),r*sin(a)
        plant("Shrub",x,y,-.22,degrees(a),roll(.13,.38))
    motorway_materials([p[k] for k in sorted({k for k,_,_ in groups}) if k!="Pin"])
    for (k,solid,mat),batch in groups.items():
        if u.DAMapAuthor.plant(world,p[k],mat,batch,solid)!=len(batch):
            raise RuntimeError("Incomplete island cluster "+k)
    # A triplet of overlapping lenses lets the fan rake from the surf to the
    # high graves. At acquisition only the middle projector follows the target.
    glow(0.,0.,32.4,1.33,"Opal","CapeLens")
    light(0.,0.,3240.,"CapeLantern",12400.,1530.,4670).get_component_by_class(u.PointLightComponent).set_cast_shadows(False)
    for i,angle in enumerate((-24.,-36.,-48.)):
        projector=spawn(u.SpotLight,-417,0,3240.,180,angle)
        projector.set_editor_property("tags",[u.Name("CapeRay"+str(i))])
        cone=projector.get_component_by_class(u.SpotLightComponent)
        cone.set_mobility(u.ComponentMobility.MOVABLE)
        cone.set_editor_property("intensity_units",u.LightUnits.LUMENS)
        cone.set_intensity(4360.)
        cone.set_outer_cone_angle(9.1)
        cone.set_inner_cone_angle(5.72)
        cone.set_editor_property("attenuation_radius",11300.)
        cone.set_editor_property("volumetric_scattering_intensity",.143)
        cone.set_editor_property("cast_volumetric_shadow",True)
    dome=body(sphere,(0,0,0),0,(8700.,)*3,"CapeDome",sky)
    dome.set_actor_enable_collision(False)
    dome.static_mesh_component.set_cast_shadow(False)
    bounce=spawn(u.SkyLight,0,0,2400).get_component_by_class(u.SkyLightComponent)
    bounce.set_mobility(u.ComponentMobility.MOVABLE)
    bounce.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    bounce.set_cubemap(hdr)
    bounce.set_intensity(1.18)
    moon=spawn(u.DirectionalLight,0,0,7400,158.31,-19.75)
    key=moon.get_component_by_class(u.DirectionalLightComponent)
    key.set_mobility(u.ComponentMobility.MOVABLE)
    key.set_intensity(3.35)
    key.set_light_color(u.LinearColor(.52,.71,.94,1))
    key.set_editor_property("light_source_angle",2.8)
    key.set_editor_property("contact_shadow_length",.047)
    key.set_editor_property("volumetric_scattering_intensity",.42)
    u.log(f"Beacon: seventeen markers, two earth lines, {sum(len(b) for b in groups.values())} instances")
