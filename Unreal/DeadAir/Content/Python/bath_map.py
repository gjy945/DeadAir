"""Level 37. A sunken natatorium in three connected tiers."""
from math import atan2,cos,degrees,hypot,pi,sin
import unreal as u
from surfaces import L,motorway_materials
from bath_layout import shell


def moving(tag):
    return bool(tag and tag.startswith("Wash") and tag not in ("WashSky","WashIntake"))


def assemble(spawn,body,p,mats,bulbs,light,looks,hdr,world):
    p.update(Pin=L.load_asset("/Engine/BasicShapes/Cylinder"),Ball=L.load_asset("/Engine/BasicShapes/Sphere"),
             Board=L.load_asset("/Engine/BasicShapes/Cube"),Veil=L.load_asset("/Engine/BasicShapes/Plane"))
    groups={}
    def pos(x,y,z):return x*100.,y*100.,z*100.
    def part(k,x,y,z,yaw=0,s=1.,tag=None,solid=False,pitch=0,bank=0,mat=None):
        scale=s if isinstance(s,tuple) else (s,s,s)
        if isinstance(mat,str):mat=looks[mat] if mat in looks else mats[mat]
        rot=u.Rotator(yaw=yaw,pitch=pitch,roll=bank)
        if tag:
            a=body(p[k],pos(x,y,z),yaw,scale,tag,mat,pitch)
            if bank:a.set_actor_rotation(rot,False)
            if not solid:a.set_actor_enable_collision(False)
            if k.endswith("Water"):
                a.static_mesh_component.set_cast_shadow(False)
                a.static_mesh_component.set_editor_property("bounds_scale",1.07)
            return a
        t=u.Transform()
        t.translation=u.Vector(*pos(x,y,z))
        t.rotation=rot.quaternion()
        t.scale3d=u.Vector(*scale)
        groups.setdefault((k,solid,mat),[]).append(t)
    def rail(a,b,width=.048,mat="SilverRail"):
        x,y,z=a
        dx,dy,dz=b[0]-x,b[1]-y,b[2]-z
        part("Pin",x+dx*.5,y+dy*.5,z+dz*.5,degrees(atan2(dy,dx)),
             (width,width,hypot(dx,dy,dz)),pitch=degrees(atan2(dz,hypot(dx,dy)))-90.,mat=mat)
    def glow(x,y,z,lm,r=750,temp=5840,shade=False,tag="Scatter",tint=None):
        a=light(*pos(x,y,z),tag,lm,r,temp)
        c=a.get_component_by_class(u.PointLightComponent)
        c.set_cast_shadows(shade)
        c.set_editor_property("volumetric_scattering_intensity",.23)
        c.set_editor_property("source_radius",21.)
        if tint:c.set_light_color(u.LinearColor(*tint,1.))
    def aperture(x,y,z,lm):
        a=light(*pos(x,y,z+.68),"Mains",lm,1390,5920)
        a.set_actor_rotation(u.Rotator(pitch=-73.,yaw=21.),False)
        c=a.get_component_by_class(u.SpotLightComponent)
        c.set_editor_property("source_radius",46.)
        c.set_editor_property("inner_cone_angle",13.)
        c.set_editor_property("outer_cone_angle",31.)
        c.set_editor_property("volumetric_scattering_intensity",.83)
        c.set_cast_shadows(True)

    openings=shell(part)
    spawn(u.PlayerStart,*pos(-5.89,.04,1.21),0.)
    for key,tag in (("IntakeWater","WashIntake"),("LiftWater","WashLift"),("SpillWater","WashSpill")):
        part(key,0.,0.,0.,tag=tag,mat="Water")
    # One enamel mug below the arch echoes the table out on the plain.
    part("TinMug",-3.04,-.76,.02,53.,1.42,bank=31.)
    part("BathBench",-4.3,1.08,.007,0.,1.37,solid=True)
    part("Inspection",-4.25,1.01,.626,-27.,1.32,"Torch",True)
    part("BathFloat",1.46,.25,.37,17.,1.42,"WashFloat",True)
    part("Veil",10.327,0.,2.35,90.,(8.4,2.8,1.),bank=90.,mat="Mural")
    # Glaze and grout run across the frame. The two openings keep the
    # player's eye level on the water, without arrows on the lintels.
    for sign in (-1.,1.):
        rail((10.302,-4.23,2.35+sign*1.415),(10.302,4.23,2.35+sign*1.415),.051)
        rail((10.302,sign*4.21,.913),(10.302,sign*4.21,3.79),.051)
        for x in (2.5,9.42,14.88):
            part("BathGrille",x,sign*7.69,.002,90.,.94)
        part("BathRim",4.52,10.19*sign,-.054,0.,(2.,1.,1.),solid=True)
        rail((4.95,10.01*sign,.19),(4.95,10.01*sign,1.63),.056)
        rail((4.95,10.01*sign,1.63),(4.95,10.48*sign,1.63),.054)
        part("Grate",13.67,sign*6.,-.685,90.,2.)
        glow(12.61,sign*6.,2.57,132,501,5020,True,"WashArchA" if sign<0 else "WashArchB")
    part("Hose",1.42,-4.13,.11,11.,1.14)
    part("BathBench",-.85,-7.49,.002,85.,1.42,solid=True)
    part("Bottle",-.89,-7.24,.647,-121.,1.16)
    # A single reversible sluice fills one basin from the one beyond it.
    rail((25.16,.84,2.66),(25.16,.84,3.995),.134,"Oxide")
    rail((25.16,.84,3.67),(24.77,.84,3.67),.112,"Oxide")
    rail((25.294,.84,4.13),(25.946,.84,4.13),.134,"Oxide")
    rail((26.08,.84,4.01),(26.08,.84,3.56),.134,"Oxide")
    # The pipe bends back into the middle pool. Join the two elbows with
    # flange rings, raised bolts and a dark throat at the outflow.
    for x,side in ((25.30,-1.),(25.94,1.)):
        last=None
        for j in range(12):
            a=j*pi/22.
            centre=(x+.14*side*cos(a),.84,3.99+.14*sin(a))
            if last:
                delta=tuple(.16*(b-a) for a,b in zip(last,centre))
                rail(tuple(a-d for a,d in zip(last,delta)),tuple(a+d for a,d in zip(centre,delta)),.134,"Oxide")
            last=centre
    for x,z,bore in ((25.16,2.71,.27),(25.16,3.19,.21),(25.16,3.965,.177),
                     (26.08,3.62,.19),(26.08,3.95,.17)):
        rail((x,.84,z-.031),(x,.84,z+.032),bore,"Oxide")
        rail((x,.84,z-.003),(x,.84,z+.006),bore+.006)
        for j in range(6):
            px=x+cos(j*pi/3.)*bore*.415
            py=.84+sin(j*pi/3.)*bore*.415
            rail((px,py,z-.039),(px,py,z+.044),.018)
    rail((24.82,.84,3.67),(24.95,.84,3.67),.19)
    rail((24.97,.84,3.67),(25.11,.84,3.67),.171,"Oxide")
    rail((24.694,.84,3.67),(24.745,.84,3.67),.071)
    part("Pin",26.08,.84,3.556,s=(.102,.102,.013),mat=bulbs["Black"])
    part("ValveDrum",24.76,.84,3.67,0.,1.28,"WashDial",True)
    for y in (-1.04,-.41):
        rail((25.861,y,-.71),(25.861,y,3.91),.046)
        rail((25.861,y,3.91),(25.16,y,3.91),.046)
        rail((25.16,y,3.91),(25.16,y,2.67),.046)
    for i in range(13):
        part("Pin",25.869,-.725,-.36+i*.28,s=(.038,.038,.63),tag="WashRung"+str(i),
             solid=True,bank=90.,mat="SilverRail")
    for y in (-6.24,-2.76):
        for x in (25.33,40.68):
            rail((x,y,2.69),(x,y,3.41),.092,"Oxide")
            rail((x,y,3.41),(x,y,3.49),.127)
        rail((25.33,y,3.28),(40.68,y,3.28),.027,"Oxide")
    part("Pallet",26.56,-4.5,.43,0.,(1.32,1.6,1.64),"WashRaft",True)
    # The float can settle below reach. A painter on the fixed mooring
    # gives a useful sightline from the wheel even before the pool fills.
    part("Hose",25.04,-5.82,2.701,90.,1.14,"WashWinch",True)
    for x in (30.92,35.08):
        rail((x,3.17,.35),(x,3.17,1.69),.036)
        rail((x,3.17,1.69),(x,3.,1.69),.036)
    part("BathGrille",33.12,4.58,-.671,90.,1.13)
    glow(32.53,4.58,.156,62,347,4820,True)
    # A loose card from a ledger rides the sluice to a brass return slot.
    # Through the arch the new floor is already dry, lined with archive boxes.
    for side in (-1.,1.):
        for x in (47.55,50.55,53.55,56.55):
            part("BathRim",x,side*2.54,2.782,0.,(1.,.81,1.16),solid=True)
        for x in (46.28,52.08,57.73):
            part("BathGrille",x,side*1.01,2.704,90.,.83)
        rail((58.26,.91*side,2.65),(58.26,.91*side,3.68),.1,"Oxide")
        part("Grate",58.17,.91*side,3.35,90.,1.24,bank=90.)
        suffix="A" if side<0 else "B"
        part("Ball",58.14,.91*side,3.75,0.,.158,"WashEye"+suffix,mat=bulbs["Apricot"])
        glow(57.99,.91*side,3.72,148,332,2890,False,"WashFlag"+suffix)
    part("BathGrille",52.08,.0,2.715,90.,.93)
    rail((52.08,-.51,3.34),(52.08,.51,3.34),.103,"Oxide")
    for side in (-1.,1.):rail((52.08,side*.51,2.69),(52.08,side*.51,3.34),.058,"Oxide")
    part("BathBench",45.16,0.,2.711,90.,(1.63,1.76,1.93),solid=True)
    part("BookOpen",45.12,.36,3.584,-72.,1.2)
    part("Grate",45.02,-.21,3.537,90.,.62,"WashJet",True)
    part("Ticket",46.27,.0,3.16,75.,(4.9,4.9,4.9),"WashSlip",False,bank=90.)
    for k in range(8):
        part("Pin",61.42,(k-3.5)*.262,3.94,0.,(.044,.044,2.57),"WashBar"+str(k),True,mat="Oxide")
    part("Pin",61.42,0.,3.49,0.,(.071,.071,2.04),"WashCross",True,bank=90.,mat="SilverRail")
    for x,z in ((63.,2.82),(66.,2.82)):
        part("BathPaver",x,0.,z-.022,solid=True,mat="PorcelainBed")
        part("BathSlab",x,0.,6.63,mat="CeramicBay")
        for side in (-1.,1.):
            part("BathWall",x,side*1.5,2.7,solid=True,mat="WainscotTile")
            part("Books",x,side*1.15,2.82,0. if side>0 else 180.,1.12,solid=True)
            for shelf,h in enumerate((.107,.392,.672,.961,1.276,1.664)):
                for cell in range(4):
                    order=int(x*2+side*7+cell*13+shelf*19)
                    if order%8 in (0,1,2):continue
                    dx=cell*.344-.506
                    y=side*(1.105+.029*(order%4))
                    if order%7 in (0,2):
                        part("LiBooks",x+dx,y,2.821+h*1.12,order%23-11,1.19)
                    else:
                        part("Box",x+dx,y,2.821+h*1.12,order%13-6,(.77,.83,.72))
    part("BathWall",67.5,0.,2.7,90.,solid=True,mat="WainscotTile")
    part("Box",65.07,-.73,2.82,15.,1.36)
    part("LiBooks",65.17,-.72,3.29,11.,1.43)
    part("Locker",67.01,.19,2.82,90.,1.24,solid=True)
    part("Radio",63.22,.615,2.82,75.,1.03,"WashRadio",True)
    glow(64.02,-.11,5.58,923,710,3140,True)
    glow(62.78,-.14,4.04,86,359,3440,True)
    # Off-axis pools of daylight. A cooler surface response in the side
    # galleries helps the player read the two water depths together.
    for x,y,z in openings:
        aperture(x,y,z,8640. if x<17. else 6260.)
    for x,y,z,lm,r in ((-3.,0.,2.73,575,613),(4.3,1.74,4.76,1895,1106),(8.02,-2.02,3.42,1090,824),
                       (14.4,.84,3.57,685,1046),(19.34,0.,4.61,158,753),(24.,1.,5.61,881,760),
                       (30.,-4.34,4.49,1278,1033),(37.9,.27,5.44,1102,1088),(41.2,4.42,4.94,829,820),
                       (46.77,-1.45,5.23,1070,976),(54.14,1.33,5.92,1389,939),(59.94,-.8,5.07,474,726)):
        glow(x,y,z,lm,r)
    part("Ball",30.,0.,0.,s=680.,tag="WashSky",mat="Sky")
    # Glass in the second skylight slot also uses the instancing permutation.
    fixed={k for k,_,mat in groups if not mat or k=="BathAperture"}
    motorway_materials([p[k] for k in sorted(fixed)])
    for (k,solid,mat),batch in groups.items():
        if u.DAMapAuthor.plant(world,p[k],mat,batch,solid)!=len(batch):raise RuntimeError(k)
    bounce=spawn(u.SkyLight,0,0,1480.).get_component_by_class(u.SkyLightComponent)
    bounce.set_mobility(u.ComponentMobility.MOVABLE)
    bounce.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    bounce.set_cubemap(hdr)
    bounce.set_intensity(.135)
    sun=spawn(u.DirectionalLight,0,0,5800.,24.,-66.).get_component_by_class(u.DirectionalLightComponent)
    sun.set_mobility(u.ComponentMobility.MOVABLE)
    sun.set_light_color(u.LinearColor(1.,.926,.805,1.))
    sun.set_intensity(18.97)
    sun.set_editor_property("light_source_angle",1.14)
    sun.set_cast_shadows(True)
    u.log(f"Bath: {len(openings)} roof lights and {sum(len(v) for v in groups.values())} fixed instances")
