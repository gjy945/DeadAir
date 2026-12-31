"""One light well, two inclined roots and the sluice back to the spring."""
from math import atan2,cos,degrees,exp,hypot,sin,pi
import random
import unreal as u
from canopy_light import FORM
from surfaces import L,motorway_materials


# The old tip caught the front right passenger on the ascent. Keep the rock
# solid and seat it farther along the bank, below the steeper part of the cable.
SPRING_SPIRE=(48.5,6.6,-2.64)


def clear_old_cable():
    """Update only the affected stone on previously imported maps."""
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    if not levels.load_level("/Game/Generated/L023"):
        raise RuntimeError("Cannot inspect the garden cable")
    actors=u.get_editor_subsystem(u.EditorActorSubsystem)
    def near(a,b):return max(abs(a.x-b.x),abs(a.y-b.y),abs(a.z-b.z))<.5
    original=u.Vector(4500.,690.,-264.)
    position=u.Vector(*(100.*n for n in SPRING_SPIRE))
    for holder in actors.get_all_level_actors():
        group=holder.get_component_by_class(u.HierarchicalInstancedStaticMeshComponent)
        if not group:continue
        mesh=group.get_editor_property("static_mesh")
        if not mesh or mesh.get_name()!="Spire":continue
        for i in range(group.get_instance_count()):
            pose=group.get_instance_transform(i,world_space=True)
            if near(pose.translation,position):
                u.log("Spring bank clearance verified")
                return
            if not near(pose.translation,original):continue
            group.modify()
            pose.translation=position
            if not group.update_instance_transform(i,pose,world_space=True,mark_render_state_dirty=True,teleport=True):
                raise RuntimeError("Cannot move old garden spire")
            if not levels.save_current_level():raise RuntimeError("Cannot save the spring bank")
            u.log("Spring bank clearance updated")
            return
    raise RuntimeError("Missing spring bank spire")


def moving(tag):
    return bool(tag and tag.startswith("Bud") and tag[3:] not in FORM)


def assemble(spawn,body,p,mats,bulbs,light,skins,chasm,haze,sky,hdr,world):
    loam,bark,root,gold,brook,silver=skins
    stone,_,water,timber=chasm
    rng=random.Random(230074)
    roll,pick=rng.uniform,rng.choice
    groups={}
    p.update(Pin=L.load_asset("/Engine/BasicShapes/Cylinder"),Ball=L.load_asset("/Engine/BasicShapes/Sphere"),
             Board=L.load_asset("/Engine/BasicShapes/Cube"),Wisp=L.load_asset("/Engine/BasicShapes/Plane"))
    def pos(x,y,z):return x*100,y*100,z*100
    def put(k,x,y,z,yaw=0,s=1.,tag=None,solid=False,pitch=0,bank=0,mat=None):
        scale=s if isinstance(s,tuple) else (s,s,s)
        rot=u.Rotator(yaw=yaw,pitch=pitch,roll=bank)
        if tag:
            ob=body(p[k],pos(x,y,z),yaw,scale,tag,mat,pitch)
            if bank:ob.set_actor_rotation(rot,False)
            if not solid:ob.set_actor_enable_collision(False)
            return ob
        t=u.Transform()
        t.translation=u.Vector(*pos(x,y,z))
        t.rotation=rot.quaternion()
        t.scale3d=u.Vector(*scale)
        groups.setdefault((k,solid,mat),[]).append(t)
    def rod(a,b,d=.048,key="Oxide",tag=None):
        x,y,z=a
        dx,dy,dz=b[0]-x,b[1]-y,b[2]-z
        put("Pin",x+.5*dx,y+.5*dy,z+.5*dz,degrees(atan2(dy,dx)),(d,d,hypot(dx,dy,dz)),tag,
            pitch=degrees(atan2(dz,hypot(dx,dy)))-90.,mat=mats[key] if isinstance(key,str) else key)
    def lightwell(x,y,z,lumens=1820,r=900,t=4020,shade=False,tint=None,tag="Photic"):
        obj=light(*pos(x,y,z),tag,lumens,r,t)
        c=obj.get_component_by_class(u.PointLightComponent)
        c.set_cast_shadows(shade)
        c.set_editor_property("source_radius",22.)
        c.set_editor_property("volumetric_scattering_intensity",.37)
        if tint:c.set_light_color(u.LinearColor(*tint,1))
        return obj
    def shaft(a,b,power,reach,angle,t=4620):
        x,y,z=(end-start for start,end in zip(a,b))
        sun=light(*pos(*a),"Mains",power,reach,t)
        sun.set_actor_rotation(u.Rotator(yaw=degrees(atan2(y,x)),pitch=degrees(atan2(z,hypot(x,y)))),False)
        beam=sun.get_component_by_class(u.SpotLightComponent)
        beam.set_editor_property("inner_cone_angle",angle*.31)
        beam.set_editor_property("outer_cone_angle",angle)
        beam.set_editor_property("volumetric_scattering_intensity",.34)
        beam.set_cast_shadows(True)
    def wick(x,y,z,level=248):
        put("SignalLamp",x,y,z,roll(0,180),1.38)
        put("Ball",x,y,z+.173,s=(.101,.101,.16),mat=bulbs["Apricot"])
        lightwell(x,y,z+.28,level,654,2670)
    def fallen(x,y,z,r,n):
        for i in range(n):
            a=roll(-pi,pi);d=roll(.13,r)
            put(pick(("Branches","Rootlet","Nodule","Pebble","Chipstone","Gravel")),x+d*cos(a),y+d*sin(a),
                z-roll(.025,.13),roll(0,355),roll(.14,.77),pitch=roll(-6,5),bank=roll(-7,8))
    p.update(Rootlet=p["Buttress"],Gravel=p["CreekStone"])
    def fronds(x,y,z,r,n):
        for i in range(n):
            a=roll(-pi,pi);d=r*roll(.08,1.)
            k=pick(("GroveFern","Rush","Ivy","ShelfFern","CastIronPlant","GroveFern","Rush"))
            put(k,x+d*cos(a),y+d*sin(a),z-roll(.036,.12),roll(0,354),roll(.41,1.34),pitch=roll(-8,9),bank=roll(-9,8))
    def fruit(x,y,z,n):
        for i in range(n):
            a=roll(-pi,pi);d=roll(.03,.65)
            tx=x+cos(a)*d;ty=y+sin(a)*d
            scale=roll(.46,1.95)
            put("Gills",tx,ty,z-.028,roll(-85,225),scale,bank=roll(-16,17))
            if i%3==0:put("Ball",tx,ty,z+.104*scale,s=(.053,.052,.04),mat=bulbs["Milk"])
    for k in FORM:
        mat=(loam if k in ("WetBed","CrownBank") else root if k=="ArchRoots" else brook if k=="Spillway"
             else stone if k in ("Scarp","VaultLeaf") else bark)
        put(k,0,0,0,tag="Bud"+k,solid=k not in ("VaultLeaf","Boughs"),mat=mat)
    spawn(u.PlayerStart,*pos(.45,.4,1.19),0)
    # The route marker is the same actual stake seen from the other side
    # at the end of the previous chapter. No floating objective signage.
    put("BentPost",-1.6,1.8,-.31,-90,.94)
    put("Board",-1.5,1.8,1.47,s=(.061,.56,.36),mat=mats["Hide"])
    put("BoatLine",-1.21,1.82,.005,0,2.8)
    wick(-1.4,1.27,.02)
    for side in (-1,1):
        for j,x in enumerate((-9.,-6.,-2.,1.,4.9)):
            y=side*(4.9-.69*sin(.44*x)+.15*x)
            put("Boulder",x,y,-1.13,roll(-45,45),roll(.94,1.65),solid=True,mat=stone)
            if j<3:put("Spire",x,y,1.2,roll(0,350),roll(.59,1.),mat=stone)
            put("DrapeVine",x,y*.76,roll(.51,2.5),roll(0,350),roll(.81,1.56))
            fronds(x,y*.8,0.,1.41,5)
            fallen(x,y*.86,0.,2.,12)
    put("Ledge",-5.,0.,4.8,41.,(2.6,2.7,1.68),mat=stone)
    put("NurseLog",3.52,2.61,-.11,36.,1.42,solid=True)
    fruit(2.14,1.96,.03,13)
    put("Box",4.28,-1.24,.008,15.,1.18)
    put("Inspection",4.29,-1.31,.47,27.,1.29,"Torch",True)
    put("ClimbPack",4.67,-1.95,-.08,-65.,1.32)
    put("Bedroll",5.12,-1.72,-.028,54.,1.36)
    wick(3.93,-1.07,.037)
    fronds(6.14,-2.56,0.,1.2,7)
    shaft((12.,-7.,13.),(3.72,.13,0.),6900,2170,28.)
    lightwell(1.9,.44,2.5,981,819,7350,True,(.61,.98,.92))
    # A working suspended collection basket. The two distinct cable curves
    # share their lower cradle. Timber, cleats, blocks and rope all travel.
    for side in (-1,1):
        label="A" if side<0 else "B"
        pin=1.38*side
        put("RainDrum",12.05,pin,.61,roll(-5,5),(.52,.52,.41))
        put("ValveDrum",11.79,pin,1.71,0,1.36,"BudGate"+label,True)
        put("Cord",12.1,pin,1.78,31.,1.12)
        rod((12.02,pin,.78),(12.02,pin,4.19),.144,"Oxide")
        put("Wheel",12.04,pin,3.84,0,.82)
        wick(12.42,pin,1.33,165)
        for j in range(26):
            def pulley(i):
                f=i/26.
                v=min(1.,max(0.,(f-.75)/.21))
                z=1.+18.*f-9.2*f*(1-f) if f<.75 else 12.775+6.225*v*v*(3.-2.*v)+4.746*v*(1-v)**2
                return 14+40*f,side*15.5*f,3.34+z
            rod(pulley(j),pulley(j+1),.063)
        y=15.5*side
        rod((54,y,22.34),(58.41,y,23.89),.063)
        for j in (-1,1):
            rod((54,y+j*1.94,18.76),(54,y+j*1.94,23.17),.18,"HoneyOak")
            put("BoatLine",54,y+j*1.94,21.84,90.,1.)
        rod((54,y-2.3,22.82),(54,y+2.3,22.82),.26,"HoneyOak")
        put("Wheel",54,y,22.23,90.,1.54)
        put("BentPost",10.7,side*3.1,.51,90.,1.36)
        put("ScoopPail",10.86,side*2.22,.68,-32.,1.42,bank=11.)
        fallen(9.36,side*3.4,.34,1.63,13)
    put("Board",14,0,1.055,0,(2.93,2.41,.16),"BudCar",True,mat=timber)
    rod((13.83,1.11,1.34),(13.83,.85,1.94),.096,"Oxide","BudLink")
    rod((13.83,.85,1.94),(13.83,1.11,2.02),.103,"HoneyOak","BudBrace")
    put("Spanner",13.83,.77,1.93,-38.,2.39,"BudHandle",True,pitch=36.)
    put("Wheel",14.,0.,4.04,0.,1.1,"BudAxle")
    put("ScoopPail",14.97,.74,1.16,10.,1.07,"BudLoad")
    for j,(sx,sy) in enumerate(((-1,-1),(-1,1),(1,-1),(1,1))):
        x,y=14+sx*1.27,sy*1.11
        rod((x,y,1.04),(14.,0.,4.1),.055,"Canvas","BudStay"+str(j))
        rod((x,y,1.06),(x,y,2.08),.103,"Oxide","BudBar"+str(j))
    for j in (-1,1):
        rod((12.73,j*1.11,2.02),(15.27,j*1.11,2.02),.079,"HoneyOak","BudRail"+str(j))
        put("Board",14.,j*1.11,1.36,0,(2.61,.096,.33),"BudSkirt"+str(j),mat=timber)
    put("Ball",12.1,0.,2.22,s=(.132,.132,.153),tag="BudFlag",mat=gold)
    lightwell(12.5,.17,4.93,1360,1050,5250,True)
    lightwell(27.,4.,7.8,3300,1850,7850,False,(.47,.82,1.))
    shaft((26.,-9.,31.),(12.,1.,1.),17400,4450,20.)
    # The land route is continuous even when the car is docked above.
    for side in (-1,1):
        for x in (9.,15.,21.,26.,32.,37.,43.,49.,52.):
            y=side*(25.4+1.48*sin(.136*(x-10.)))
            z=.06+19*min(1.,max(0.,(x-9)/42.))
            sy=side*1.97
            wick(x,y+sy,z-.32,182)
            put("Buttress",x,y+sy,z-.49,roll(-40,59),1.3,bank=side*32.)
            put("RunnerVine",x,y+sy*1.54,z-8.75,roll(0,360),roll(.58,.83))
            if x in (9.,26.,43.):
                lightwell(x,y,z+3.32,1740,974,6400,False,(.46,.96,.81))
                fronds(x,y-sy,z-.39,1.23,4)
        for x,y in ((4.7,7.35),(5.7,13.58),(10.1,20.),(11.3,23.8)):
            wick(x,side*y,.01,152)
            fallen(x,side*y,.01,1.12,10)
        lightwell(9.36,side*14.5,4.6,1890,1310,6590,True)

    # The west/east ruins are connected by a single open, traversable crown.
    for side in (-1,1):
        y=15.5*side
        lab="A" if side<0 else "B"
        put("RainPass",59.2,y,18.02,90,1.48,solid=True)
        for j in (-1,1):
            put("RainWing",59.3,y+5.05*j,18.87,90.,1.28,solid=True)
            put("MossDrape",58.23,y+1.94*j,20.4,90.,1.52)
            put("DrapeVine",58.,y+2.42*j,19.87,101.,1.34)
            put("RainDrum",63.1,y+3.51*j,18.92,roll(-35,26),roll(.85,1.41),solid=True)
            put("RainWing",74.77,y+2.92*j,18.8,90.,1.62,solid=True)
            put("RoughFence",53.72,y+4.4*j,18.98,90.,.97)
            fronds(61.,y+3.8*j,19.,1.82,6)
            fallen(64.,y+2.9*j,19.,2.13,12)
        put("RainFoot",75.4,y,18.83,90.,1.7)
        put("RainWing",75.82,y,19.89,90.,(1.81,.94,1.87),solid=True)
        put("Buttress",74.,y,20.12,71.,2.12,pitch=83.)
        put("WaterCourt",65.94,y,18.91,90.,1.17,solid=True)
        put("ValveDrum",65.17,y,19.89,0,1.54,"BudLens"+lab,True)
        rod((66.,y,20.04),(66.,y,20.53),.088)
        rod((66.,y,20.48),(66.,y+side*.48,20.48),.042)
        glass=put("Prism",66.,y+side*.46,20.49,90.,1.08,"BudMirror"+lab)
        mesh=glass.get_component_by_class(u.StaticMeshComponent)
        for i,name in enumerate(mesh.get_material_slot_names()):
            if str(name).lower()=="mirror":mesh.set_material(i,silver)
        # Split logs carry the reflection across a real curved surface.
        # Unequal lengths keep the dam distinct from the ruins behind it.
        for n in range(-5,6):
            size=5.11+.67*sin(n*14.47)+.34*cos(7.13*n)
            put("Pin",72.73+.04*cos(n),y+n*.454,18.8+size*.5,
                37.*n,(.61,.56,size),pitch=1.3*sin(n),mat=bark)
        for n in (-1,1):
            put("RunnerVine",72.3,y+n*1.72,18.84,90*n,(.67,.85,.46))
            put("DrapeVine",72.39,y+n*1.35,20.14,90*n,.87)
        rod((72.28,y-2.54,19.58),(72.28,y+2.56,19.9),.237,"HoneyOak")
        rod((72.31,y-2.58,23.91),(72.31,y+2.58,24.28),.173,"HoneyOak")
        put("NurseLog",72.32,y,20.29,90.,1.39,"BudJam"+lab)
        put("Buttress",73.13,y,19.14,90.,1.46)
        for q in range(6):
            put("Pin",73.04,y+(q-2.5)*.223,20.1,0,(.24,.24,2.05),mat=bark)
        # The resin ring is one visible target. The spot can be steered
        # sideways and vertically; it casts a small, moving pool of light.
        rod((72.21,y,21.85),(72.42,y,21.85),1.18,"HoneyOak","BudSap"+lab)
        put("BoatLine",72.18,y,21.85,0,2.19,"BudCoil"+lab,pitch=90.)
        put("Pin",72.1,y,21.85,0,(.248,.248,.021),"BudSpot"+lab,pitch=90.,mat=gold).get_component_by_class(u.StaticMeshComponent).set_cast_shadow(False)
        lightwell(71.83,y,21.85,405,285,3090,False,None,"BudFocus"+lab)
        wick(64.29,y-1.16*side,19.03,244)
        lightwell(62.,y,22.43,825,1140,6560,True)
        shaft((68.4,y-2.5,34.5),(66.,y,19.6),3760,2140,19.)
        lightwell(70.6,y,22.91,855,775,4590,True)
        # A tape receiver runs a length of cracked field wire to the mouths
        # in the tree. The attraction is there, not on the player's body.
        put("WreckedCrate",56.95,y-side*2.07,18.97,5.,1.26)
        put("Radio",56.96,y-side*2.07,19.71,90.,1.26,"BudTape"+lab,True)
        put("Tape",56.58,y-side*1.86,19.71,0.,1.1,bank=76.)
        wick(57.26,y-side*2.58,19.03,184)
        rod((57.,y-side*2.07,19.73),(58.18,y-side*2.69,22.4),.024)
        rod((58.18,y-side*2.69,22.4),(70.5,0.,23.9),.024)
        for n in range(12):
            put("RainDrum",78.+roll(-.6,.3),side*(2.+2.2*n),18.8,roll(0,90),roll(.75,2.),solid=True)
        for tx,ty in ((56.,21.),(63.4,22.),(68.1,11.),(72.4,24.),(61.,29.),(71.,7.35)):
            fronds(tx,side*ty,19.07,2.34,9)
            fallen(tx,side*ty,19.04,2.37,15)
            put(pick(("SilverPoplar","SnagTree","KneeCypress")),tx,side*ty,18.66,
                roll(-180,180),roll(.65,1.16))
        for x in (60.,63.,67.,72.):
            put("RainWing",x,29.3*side,18.81,0.,1.14,solid=True)
    put("SnagTree",71.27,0.,18.76,-41.,1.97)
    put("RainDrum",71.37,0.,18.43,32.,1.72,solid=True)
    for j in range(5):
        put("SoundBox",70.12,.59*sin(2*j),20.36+j*.66,90.,1.74,bank=roll(-47.,45.))
        put("Buttress",70.5,.18*sin(2*j),19.81+j*.63,90.,1.16,pitch=84.)
    lightwell(68.1,-.14,20.8,1442,875,3140,True)
    lightwell(70.,0.,21.6,747,550,2380,False,(1.,.26,.09),"BudCry")
    lightwell(62.,1.08,24.,3250,1430,6040,True,(.61,.93,.78))
    put("RainDrum",57.4,-1.42,18.89,28.,(.77,.77,.32))
    put("SpringJar",57.4,-1.42,19.77,43.,1.19,"BudCup",True)
    put("SpillJug",57.9,-2.08,19.03,135.,.96)
    put("JarRack",57.98,-2.63,18.97,0,.86)
    wick(57.39,-.67,19.04,261)
    put("BentPost",54.,1.35,18.93,0,1.03)
    put("ScoopPail",54.14,1.32,19.91,49.,1.32,"BudRun",True)
    for j in range(12):
        x=27.66+j*2.3
        f=min(1.,(x-27.5)/25.4)
        z=.05+19.*f*f*(3.-2.*f)
        put("Buttress",x,-1.92,z+.32,-14.,1.12,pitch=32*min(1.,f*6,(1.-f)*7))
        put("RunnerVine",x,2.,z-8.52,28.,.94)
    shaft((44.,2.,37.),(54.,0.,18.8),19400,2450,23.)
    # Water from the freed trough reappears here and in the hollow below.
    for j in range(14):
        put("Ball",57.4,-1.42,21.13,s=(.045,.042,.13),tag="BudRain"+str(j),mat=bulbs["Milk"])
    for j in range(36):
        put("Ball",25.,0.,7.,s=roll(.012,.032),tag="BudBee"+str(j),mat=gold)
    for j in range(3):
        lightwell(11.,4.,2.,62,255,3060,False,(.95,1.,.42),"BudSwarm"+str(j))
    # The lower heart and the warm sink. A line of travertine ribs and
    # rising mist constitute the next chapter's first recognisable features.
    put("Board",39.,0.,-.632,0,(25.,21.21,.097),mat=water)
    put("WaterCourt",24.,-1.56,-.24,91.,1.02,solid=True)
    put("WaterJug",23.86,-1.49,.84,4.,.86,"BudHeart",True)
    put("Buttress",24.12,-1.69,.14,75.,1.22)
    put("DrapeVine",24.41,-1.72,1.05,65.,1.37)
    put("Rucksack",22.71,-2.52,.02,5.,1.18)
    wick(23.,-2.29,.005,263)
    lightwell(24.,-1.4,2.1,1186,737,5170,True,(.56,.99,.79))
    put("Spire",*SPRING_SPIRE,-26.,1.94,solid=True,mat=stone)
    put("Spire",48.,-6.16,-3.8,47.,1.84,solid=True,mat=stone)
    put("Nodule",43.32,1.21,-1.57,-25.,1.33,mat=stone)
    put("ScoopPail",43.28,.94,-.76,0,1.54,"BudWell",True,bank=21.)
    put("BoatLine",43.57,1.24,-.68,17.,1.91)
    for side in (-1,1):
        lab="A" if side<0 else "B"
        put("NurseLog",42.8,side*.77,-.51,side*69.,1.24,"BudKnot"+lab,pitch=9.)
        put("Buttress",43.8,side*1.38,-.92,side*56.,1.06,"BudTangle"+lab,pitch=14.)
    lightwell(43.12,.04,.33,1759,867,6040,False,(.49,.94,.87),"BudSpring")
    for side in (-1,1):
        for i in range(17):
            x=27.+i*1.42;y=side*(7.55+.96*sin(x*.81))
            z=-.79+roll(-.57,.28)
            put(pick(("Nodule","ShoreRock","Chipstone","Buttress")),x,y,z,roll(-39,51),roll(1.,2.74))
            fronds(x,y+side,-.29,1.44,5)
        for n in range(7):
            x=39.+1.55*n;y=side*(4.4-n*.32)
            put("Calcite",x,y,-2.21,roll(-20,60),roll(.57,1.02),mat=stone)
        for q in range(5):
            put("Wisp",roll(38.,45.),roll(1.,3.2)*side,.64,roll(0,180),(4.13,4.68,1.),
                "BudMist"+str(side)+"_"+str(q),pitch=88.,mat=haze)
    shaft((33.,-3.,11.42),(41.,.65,-.6),2650,1850,34.,6940)

    # Layer the understory in colonies, leaving the landings and the
    # projected sightlines above the central gap open.
    def edge(h):
        t=max(0.,min(1.,h))
        return t*t*(3.-2.*t)
    def earth(x,y):
        rise=edge(max(abs(y)-29.,-5.-x,x-68.)/13.)
        return rise*(5.48+2.5*sin(.34*x+.22*y))-.37
    def clear_tree(x,y,tree,size):
        # Roots and cable routes must remain clear up to eye height. A
        # trunk origin outside the lane is insufficient for a 20 m crown.
        radius={"KneeCypress":10.1,"Beech":9.28,"SilverPoplar":4.14,"Alder":5.34,"SnagTree":4.96}[tree]*size
        sign=1 if y>0 else -1
        bridge=25.4+1.48*sin(.136*(x-10.))
        line=15.5*max(0.,min(1.,(x-14.)/40.))
        if x>2. and (abs(abs(y)-bridge)<radius+1.6 or abs(abs(y)-line)<radius+1.65):
            y=sign*max(34.+2.6*sin(x*.81),bridge+radius+1.75)
        return y
    for j in range(73):
        x,y=roll(-10,53),pick((-1,1))*roll(7.,40.)
        if (x<19. and abs(y)<28.) or (x>26. and abs(y)<12.):continue
        if abs(abs(y)-25.4)<4.5 and x<19.:continue
        size=roll(.62,1.28)
        tree=pick(("KneeCypress","Alder","SilverPoplar","Beech","SnagTree"))
        y=clear_tree(x,y,tree,size)
        z=earth(x,y)
        put(tree,x,y,z,roll(-180,180),size)
        put("Buttress",x,y,z+.25,roll(-65.,90.),size*1.55)
        if j%2:fronds(x,y,z+.37,2.6,6)
    for j in range(58):
        x,y=roll(-5,84),roll(-41,41)
        if abs(y)<19. and x<54.:continue
        tree=pick(("Beech","SilverPoplar","Alder","KneeCypress"))
        variation,angle,size=roll(0.,1.),roll(-180,180),roll(.62,1.15)
        if x<54.:
            y=clear_tree(x,y,tree,size)
            z=earth(x,y)
        else:
            # Only the back ridge has soil at the upper landing height.
            # Never plant a raised root ball inside an arch or over the dock.
            if abs(y)<30. or abs(y)>36.:x,y=80.8+variation*7.8,y*.8
            z=18.65+2.9*edge(max(x-78.,abs(y)-29.)/8.8)
        put(tree,x,y,z,angle,size)
    for i in range(157):
        x=roll(-5.,83.)
        y=pick((-1,1))*roll(1.6,41.)
        inset=roll(.05,.44)
        leaf=pick(("RunnerVine","DrapeVine","MossDrape"))
        yaw,scale=roll(0,360),roll(.91,2.12)
        # Follow the radial roof. These three scans have different pivots.
        a=atan2((y+4.)/.84,x-36.)
        radius=max(15.4,hypot(x-36.,(y+4.)/.84))
        x,y=36.+radius*cos(a),-4.+.84*radius*sin(a)
        q=(radius-11.8)/67.
        top=56.-13.*q+4.*sin(a*7.+q*3.)+inset
        height=top-{"RunnerVine":10.29,"DrapeVine":4.26,"MossDrape":0.}[leaf]*scale
        put(leaf,x,y,height,yaw,scale)
    for x,y,z in ((13.,9.,0.),(22.,3.6,0.),(20.,-5.43,0.),(10.,-6.,0.),(27.,-5.52,0.),
                  (57.34,4.31,19.),(55.4,-4.8,19.),(66.8,-9.3,19.),(64.,4.67,19.),(61.3,-10.43,19.)):
        fronds(x,y,z+.04,2.1,10)
        fallen(x,y,z,2.54,15)
        fruit(x,y,z+.021,7)
        put("NurseLog",x,y,z-.17,roll(-61,42),roll(.67,1.24))
    for j in range(27):
        x=roll(14.,50.);side=pick((-1,1))
        y=side*(25.4+1.48*sin(.136*(x-10.))+roll(2.48,3.04))
        z=19.*(x-9.)/42.-roll(.53,.91)
        put("MossDrape",x,y,z,roll(-21,89),roll(1.37,3.2))
    for j in range(14):
        x,y=roll(6.,44.),pick((-1,1))*roll(6.,23.)
        lightwell(x,y,roll(2.,8.),roll(753,2150),1270,7200,False,(.41,.76,.75))
    motorway_materials([p[k] for k in sorted({k for k,_,_ in groups}) if k not in ("Ball","Pin","Board","Wisp")])
    for (k,solid,mat),batch in groups.items():
        if u.DAMapAuthor.plant(world,p[k],mat,batch,solid)!=len(batch):raise RuntimeError(k)
    bounce=spawn(u.SkyLight,0,0,2270.).get_component_by_class(u.SkyLightComponent)
    bounce.set_mobility(u.ComponentMobility.MOVABLE)
    bounce.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    bounce.set_cubemap(hdr)
    bounce.set_intensity(.084)
    dome=body(p["Ball"],(4200,0,0),0,(3330.,)*3,"PhoticSky",sky)
    dome.set_actor_enable_collision(False)
    sun=spawn(u.DirectionalLight,0,0,8400.,134.,-66.)
    sun.set_actor_rotation(u.Rotator(pitch=-66.,yaw=134.),False)
    c=sun.get_component_by_class(u.DirectionalLightComponent)
    c.set_mobility(u.ComponentMobility.MOVABLE)
    c.set_intensity(4.2)
    c.set_editor_property("light_source_angle",4.45)
    c.set_editor_property("volumetric_scattering_intensity",.45)
    c.set_light_color(u.LinearColor(1.,.84,.59,1.))
    c.set_cast_shadows(True)
    u.log(f"Photic: {sum(len(v) for v in groups.values())} fixed details, one spring and two cable runs")


def finish_dock():
    """Fit the scanned boards and two stationary cable guides to new and cached levels."""
    levels=u.get_editor_subsystem(u.LevelEditorSubsystem)
    actors=u.get_editor_subsystem(u.EditorActorSubsystem).get_all_level_actors()
    parts={str(t):a for a in actors for t in a.get_editor_property("tags")}
    deck=parts["BudCar"]
    wood=L.load_asset("/Game/Imported/Surfaces/M_BasketWood")
    panels=[parts[name].get_component_by_class(u.StaticMeshComponent) for name in ("BudCar","BudSkirt-1","BudSkirt1")]
    if not wood or not all(panels):raise RuntimeError("Missing lift boards")
    if "LowerCableSaddles" in parts:
        if any(panel.get_material(0)!=wood for panel in panels):raise RuntimeError("Stale lift boards")
        u.log("Lift boards and cable saddles verified")
        return
    for panel in panels:
        panel.modify()
        panel.set_material(0,wood)
    # Build the two split bearing blocks as a single instanced group. The
    # standing stays and shafts attach to the lower bank, never to a rider.
    world=u.get_editor_subsystem(u.UnrealEditorSubsystem).get_editor_world()
    metal=parts["BudLink"].get_component_by_class(u.StaticMeshComponent).get_material(0)
    def batch(key,mat):
        return [L.load_asset("/Engine/BasicShapes/"+key),mat,[]]
    posts=batch("Cube",wood)
    bearings=batch("Cylinder",metal)
    plates=batch("Cube",metal)
    def add(group,x,y,z,scale,pitch=0.,yaw=0.):
        t=u.Transform()
        t.translation=u.Vector(x*100.,y*100.,z*100.)
        t.rotation=u.Rotator(pitch=pitch,yaw=yaw).quaternion()
        t.scale3d=u.Vector(*scale)
        group[2].append(t)
    for side in (-1,1):
        y=side*1.38
        add(posts,12.04,y,2.30,(.157,.162,3.084))
        add(posts,12.755,y,2.196,(3.41,.117,.126),-64.)
        add(posts,12.05,y+side*.695,2.172,(3.40,.125,.129),-65.,side*90.)
        add(plates,12.05,y+side*1.28,.92,(.177,.176,.197))
        add(plates,13.33,y,.98,(.179,.163,.169))
        add(posts,12.24,y,1.31,(1.06,.22,.16))
        add(plates,12.035,y,3.45,(.36,.34,.178))
        for rise in (1.25,2.33,3.19):
            add(plates,12.04,y,rise,(.217,.245,.075))
        add(bearings,12.04,y,4.086,(.108,.108,.57),90.)
        for sign in (-1,1):
            add(plates,12.04+sign*.15,y,3.82,(.044,.17,.69))
            add(bearings,12.04+sign*.196,y,4.086,(.193,.193,.068),90.)
            add(bearings,12.04+sign*.248,y,4.086,(.114,.114,.084),90.)
            for z in (3.51,3.72):
                add(bearings,12.04+sign*.179,y,z,(.051,.051,.087),90.)
    add(posts,12.04,0.,3.29,(.131,3.16,.153))
    for side in (-1,1):
        add(posts,12.04,.99*side,2.98,(1.04,.102,.113),-41.,90.*side)
        add(bearings,11.912,side*1.38,3.29,(.093,.093,.155),90.)
    for mesh,material,bodies in (posts,bearings,plates):
        if u.DAMapAuthor.plant(world,mesh,material,bodies,False)!=len(bodies):
            raise RuntimeError("Incomplete lower rig")
    for actor in actors:
        at=actor.get_actor_location()
        if abs(at.x-3300.)<1. and abs(at.y+300.)<1. and abs(at.z-1142.)<1.:
            light=actor.get_component_by_class(u.SpotLightComponent)
            if light:
                light.modify()
                light.set_intensity(2650.)
                light.set_editor_property("source_radius",38.)
    deck.modify()
    deck.set_editor_property("tags",list(deck.get_editor_property("tags"))+[u.Name("LowerCableSaddles")])
    if not levels.save_current_level():raise RuntimeError("Cannot save lift fittings")
    u.log("Lift boards and cable saddles updated")
