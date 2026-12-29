"""The route of search party 09, from the tree line to the cloud bridge."""
from math import atan2,cos,degrees,hypot,sin
import random
import unreal as u
import north_slope as slope
from surfaces import E,L,motorway_materials

def moving(tag):
    return bool(tag and tag.startswith(("AlpSky","AlpSlide","AlpPlug","AlpIce","AlpDish","AlpKit","AlpCrust",
                                         "AlpCord","AlpCharge","AlpFrame","AlpTally","AlpBuckle","AlpSafe","AlpTune")))

def assemble(spawn,body,p,bulbs,light,sky,morning,mat,ice,world):
    rand=random.Random(93117)
    roll,pick=rand.uniform,rand.choice
    sphere=L.load_asset("/Engine/BasicShapes/Sphere")
    cube=L.load_asset("/Engine/BasicShapes/Cube")
    groups={}
    def at(x,y,z):
        return (x*100,y*100,100*(slope.height(x,y)+z))
    def put(key,x,y,z=0.,yaw=0.,size=1.,tag=None,solid=False,above=None,finish=None):
        scale=size if isinstance(size,tuple) else (size,)*3
        pos=at(x,y,z) if above is None else (x*100,y*100,above*100)
        pitch=bank=0.
        if (key=="WindSlab" or (key=="Moraine" and not tag)) and above is None:
            # A broad horizontal slab floats on the downhill side. Measure
            # both local axes and bed the scan into the actual hillside.
            c,s=cos(yaw*.01745329252),sin(yaw*.01745329252)
            def grade(dx,dy):
                return degrees(atan2(slope.height(x+dx,y+dy)-slope.height(x-dx,y-dy),2.))
            pitch=max(-37.,min(37.,grade(c,s)))
            bank=max(-37.,min(37.,-grade(-s,c)))
        if tag or finish:
            a=body(p[key],pos,yaw,scale,tag,finish)
            if pitch or bank:
                a.set_actor_rotation(u.Rotator(yaw=yaw,pitch=pitch,roll=bank),False)
            if not solid:a.set_actor_enable_collision(False)
            return a
        t=u.Transform()
        t.translation=u.Vector(*pos)
        t.rotation=u.Rotator(yaw=yaw,pitch=pitch,roll=bank).quaternion()
        t.scale3d=u.Vector(*scale)
        groups.setdefault((key,solid),[]).append(t)
    def lamp(index,x,y,z=0.,strength=380.):
        put("StormLight",x,y,z,73*index,1.28)
        a=light(*at(x,y,z+.245),"AlpLamp"+str(index),strength,580,2580)
        c=a.get_component_by_class(u.PointLightComponent)
        c.set_editor_property("source_radius",6.)
        # The actual glass is between the emitter and the ground.
        c.set_cast_shadows(False)
        b=body(sphere,at(x,y,z+.181),0,(.079,.079,.098),None,bulbs["Apricot"])
        b.set_actor_enable_collision(False)
        b.static_mesh_component.set_cast_shadow(False)
    def tread(tag,x,y,z,width,depth,rise,pitch=0.):
        # The slats in the scan contain sub-boot gaps. Follow the sag of
        # the timber with a continuous collision ribbon under the boards.
        a=body(cube,(x*100,y*100,z*100),0,(width,depth,rise),tag,None,pitch)
        a.set_actor_hidden_in_game(True)
        a.static_mesh_component.set_cast_shadow(False)
        return a
    spawn(u.PlayerStart,0,0,103,0,-2)
    body(p["NorthFace"],(0,0,0),0,(1,)*3,"AlpGround",mat)
    # The warm sandstone behind the player is the last of the Level 46 pass.
    for x,y,yaw,size in ((-8,5,-16,1.23),(-11,-8,71,1.34),(-18,15,118,1.02)):
        put("Hoodoo",x,y,-2.,yaw,size,solid=True)
    # Keep the skyline visible at every switchback, well beyond the walkable shelf.
    for i,(x,y,z,w,h) in enumerate(((-358,-340,-145,.19,.48),(181,-480,-108,.2,.55),
             (614,-219,-182,.191,.52),(576,340,-224,.21,.47),(-185,529,-199,.21,.4))):
        put("Alp",x,y,0,43*i-23,(w,w,h),above=z)
    for x,y,yaw in ((40,242,18),(391,141,-57),(-181,-148,49)):
        put("FrostRidge",x,y,0,yaw,(.121,.088,.356),above=-87.)
    # A small stand of spruce below the fracture. Clearings and deadfall
    # follow the lee of the ridge instead of a ring around the camera.
    for xc,yc,count in ((-9,20,29),(-7,-20,26),(22,-32,31),(31,15,36),(54,-19,14),(80,31,8)):
        for i in range(count):
            x=rand.gauss(xc,6.6);y=rand.gauss(yc,6.3)
            if 56.<x<74. or abs(y-slope.station(x)[0])<10. or x>87:continue
            if any(hypot(x-a,y-b)<5.6 for a,b in ((23,-14),(37,1),(40,-19))):continue
            size=roll(.41,1.12)
            put(pick(("Fir","Fir","Snag","SummitPine")),x,y,-size*1.34,roll(0,360),size)
    for i in range(340):
        x=roll(-20.,220.);side=pick((-1,1))
        y=slope.station(x)[0]+side*roll(17.,44.)
        if 55<x<75 or 145<x<170 or (17.<x<49. and y>-24 and y<6):continue
        size=roll(.75,5.2)
        put("Moraine",x,y,-size*.34,roll(-180,180),(size,size*roll(.74,1.26),size*roll(.74,1.93)))
    for x,y,s in ((9,6,1.3),(17,-3,1.14),(29,3,1.22),(36,-12,.84),(45,-5,1.29),
                  (50,9,1.03),(79,-5,1.41),(114,-8,1.25),(122,18,1.24),(136,17,.95),
                  (144,7,1.4),(174,-10,1.27),(186,14,1.15),(193,7,1.34),(214,9,1.17)):
        put("WindSlab",x,y,-s*.39,roll(-95,95),(s*.92,s*.91,s*.83))
        put("Moraine",x-.47,y+.78,-s*.28,roll(-141,170),s*1.11)
    for i,(x,y) in enumerate(((8,-3),(17,-8),(28,-5),(45,-1),(53,6),(76,10),(85,1),
                              (99,-6),(109,-2),(119,11),(138,8),(146,-5),(171,-5),
                              (181,3),(192,14),(207,11),(217,2))):
        put("BentPost" if i in (4,7,8,15) else "Waypost",x,y,roll(-.67,-.14),roll(-153,164),roll(.86,1.04))
    # Radio cache, with the inspection torch on a neighbouring pack.
    put("Flysheet",5.8,3.46,-.06,77,1.57,solid=True)
    put("Bedroll",5.11,1.13,.02,13,1.48)
    put("SkiSet",6.52,2.11,-.17,-28,1.08)
    put("AxlePoles",4.9,1.34,-.08,53,1.07)
    put("GasBottle",5.68,1.14,-.026,31,1.04,solid=True)
    put("SkiSet",8.25,1.54,-.31,-71,1.15)
    put("ClimbPack",4.4,-1.21,-.045,69,1.16,solid=True)
    put("Box",4.46,-.16,-.02,0,(2.07,2.16,1.91),solid=True)
    put("Radio",4.42,-.13,.633,91,1.19,"AlpKit",True)
    put("Inspection",4.02,-.74,.019,32,1.46,"Torch",True)
    lamp(0,4.17,.59)
    # Rescue transceiver survey. No repeated item collection: a single
    # buried buckle and a continuously changing distance signal.
    for i,(x,y) in enumerate(((23.,-14.),(37.,1.),(40.,-19.))):
        put("WindSlab",x,y,-.23,13+53*i,(.77,.63,.92),"AlpCrust"+str(i),True)
        put("Probe",x+.22,y+.46,-.72,13+53*i,.96)
        put("Shovel",x-.4,y-.39,-.22,45+17*i,.91)
    put("SkiSet",52.8,10.49,-.29,114,1.07)
    # A dead trunk and windward spruce interrupt the near horizon.
    for key,x,y,h,yaw in (("Snag",10.5,-6.3,.58,21),("Fir",13.2,-7.7,.72,108),
                          ("Fir",18.7,5.6,.94,-77),("SummitPine",12.5,8.4,.69,14),
                          ("Fir",8.8,9.8,.74,148),("Fir",19.5,-18.4,.92,77),
                          ("Snag",23.2,-21.3,.86,44),("Fir",29.4,.2,.75,-55)):
        put(key,x,y,-.81*h,yaw,h)
    lamp(1,54.25,9.74)
    for i,y in enumerate((6.58,9.42)):
        put("Cord",55.7,y,.01,65+52*i,1.81,"AlpCord"+str(i),True)
        put("Waypost",56.23,y,-.74,19-74*i,.85,"AlpSafe"+str(i))
    put("CrevasseBridge",65.,8.,tag="AlpBridge",above=14.685)
    for i in range(16):
        x=57.32+i*.96
        lo,hi=slope.plank(x),slope.plank(x+.96)
        pitch=degrees(atan2(hi-lo,.96))
        tread("AlpDeck"+str(i),x+.48,8.,(lo+hi)*.5-.088,hypot(.96,hi-lo)+.035,1.49,.174,pitch)
    # The two actual crags shield the down-slope face from moving snow.
    for i,(x,y) in enumerate(((91.,-15.),(94.,6.))):
        put("Moraine",x,y,-.79,11+117*i,(4.02,4.7,5.22),"AlpRock"+str(i),True)
        put("SkiSet",x-3.69,y+1.77,-.21,34*i,1.15)
        lamp(2+i,x-3.36,y-.8)
    put("Tripod",90.,-6.,-.03,25,1.08,solid=True)
    put("Cord",90.,-6.,1.426,-24,1.21,"AlpCharge",True)
    put("RedCrossKit",88.4,-5.4,.012,35,1.16)
    for i in range(7):
        y=-19.+5.7*i
        put("WindSlab",105.+1.19*sin(3.87*i),y,-.64,51+33*i,(2.04,2.62,3.42+.69*cos(i*1.61)),"AlpPlug"+str(i),True)
    for i in range(13):
        y=-23.+3.46*i
        put("WindSlab",129.,y,-.44,33+47*i,(1.68,2.26,roll(2.31,4.01)),"AlpSlide"+str(i))
    # Only this tent is red. Tint a material instance and keep the canvas
    # weave, dirt, seams and roughness from the original artist's scan.
    tent=put("Flysheet",129.,13.,-.085,92,1.87,"AlpTent",True)
    cloth=p["Flysheet"].get_editor_property("static_materials")[0].get_editor_property("material_interface")
    name="/Game/Imported/Surfaces/MI_RescueTent"
    if not L.does_asset_exist(name):
        L.duplicate_asset(cloth.get_path_name().split(".")[0],name)
    red=L.load_asset(name)
    if not isinstance(red,u.MaterialInstanceConstant):raise RuntimeError("Missing shelter material")
    E.set_material_instance_vector_parameter_value(red,"BaseColorFactor",u.LinearColor(.85,.083,.024,1.))
    L.save_loaded_asset(red,False)
    tent.static_mesh_component.set_material(0,red)
    put("ClimbPack",126.42,10.32,-.018,133,1.11,solid=True)
    put("SurveySheet",126.34,9.91,.023,48,2.31,"AlpTag",True)
    put("Bedroll",127.77,9.47,.013,-26,1.28)
    put("WaterCan",128.44,9.23,.01,27,1.)
    lamp(4,126.62,9.27,0.,207.)
    # At the glacier each face advances sideways. The meter-scale noise
    # on the banks and the ice cracks are locked to the moving mesh.
    for lane,centre in enumerate((-12.2,-3.8)):
        for side in (-1,1):
            for j in range(3):
                num=lane*6+(3 if side==1 else 0)+j
                put("Moraine",153.3+j*4.7,centre+side*2.01,-.8,j*180,
                    (4.35,3.4,6.8-.56*j),"AlpIce"+str(num),True,finish=ice)
        put("Probe",149.44,centre,-.66,90,1.01)
    # The operating positions are on open snow, with a direct line of
    # sight to two ridge markers. Align the receiver by signal strength.
    put("CampMast",205.8,22.,-.71,-33,.73)
    put("RescueDish",201.31,15.68,0,0,1.37,"AlpDish",True)
    put("Box",200.05,13.67,-.02,0,(2.25,2.95,2.04),solid=True)
    put("Radio",200.02,13.63,.677,90,1.19,"AlpSend",True)
    put("GasBottle",201.34,14.23,.011,-43,.95)
    lamp(5,200.18,12.59)
    for i,y in enumerate((13.1,14.2)):
        rocker=put("LightSwitch",199.81,y,.699,0,2.53,"AlpTune"+str(i),True)
        rocker.set_actor_rotation(u.Rotator(yaw=0,pitch=0,roll=-90),False)
    # The last footsteps change sound as the snow gives way to Level 63.
    for i in range(6):
        x=223.8+i*4
        put("CloudPier",x,0,above=48.706,tag="AlpPier"+str(i),solid=True)
        for side in (-1,1):
            for j in (-1,1):put("CloudRail",x+j,side*1.29,yaw=0,above=49.09,solid=True)
    put("CloudBridge",263.72,0,above=45.42,solid=True)
    # Each 3.72 m cable ends on a support. The cloud bank sits below
    # the rail and thins towards the uncovered end of the pier.
    for i in range(7):
        x=222.06+i*3.87
        put("Waypost",x,1.286,size=(1.16,1.16,1.38),above=48.98)
        if i==6:break
        put("CloudLamp",x+1.935,1.286,size=(3.87/3.72,1.,1.),above=51.33)
        if i in (0,2,5):
            bulb=light((x+1.935)*100.,113.,5139.,"AlpLantern"+str(i),615.,520.,2290.)
            bulb.get_component_by_class(u.PointLightComponent).set_cast_shadows(False)
    for x,y,z,r,density in ((226.,-13.,42.,3.84,2.7),(241.,17.,44.,4.52,3.8),
                            (254.,-8.,48.,4.21,2.5),(264.,9.,54.,5.6,1.16)):
        veil=spawn(u.LocalFogVolume,x*100,y*100,z*100)
        veil.set_actor_scale3d(u.Vector(r,r,r))
        haze=veil.get_component_by_class(u.LocalFogVolumeComponent)
        haze.set_editor_property("radial_fog_extinction",density)
        haze.set_editor_property("height_fog_extinction",.14)
        haze.set_editor_property("fog_albedo",u.LinearColor(.73,.84,.96,1.))
        haze.set_editor_property("fog_emissive",u.LinearColor(.24,.31,.4,1.))
    motorway_materials([p[key] for key in sorted({k for k,_ in groups})])
    for (key,solid),batch in groups.items():
        if u.DAMapAuthor.plant(world,p[key],None,batch,solid)!=len(batch):
            raise RuntimeError("Missing alpine instances for "+key)
    sky_actor=spawn(u.SkyLight,0,0,1850)
    sky_actor.set_editor_property("tags",[u.Name("AlpDiffuse")])
    bounce=sky_actor.get_component_by_class(u.SkyLightComponent)
    bounce.set_mobility(u.ComponentMobility.MOVABLE)
    bounce.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    bounce.set_cubemap(morning)
    bounce.set_intensity(1.38)
    dome=body(sphere,(10200,0,0),0,(3730.,)*3,"AlpSky",sky)
    dome.set_actor_enable_collision(False)
    dome.static_mesh_component.set_cast_shadow(False)
    sun=spawn(u.DirectionalLight,0,0,7100,119,-29)
    sun.set_editor_property("tags",[u.Name("AlpSun")])
    beam=sun.get_component_by_class(u.DirectionalLightComponent)
    beam.set_mobility(u.ComponentMobility.MOVABLE)
    beam.set_intensity(53.)
    beam.set_light_color(u.LinearColor(1.,.864,.697,1))
    beam.set_editor_property("volumetric_scattering_intensity",1.19)
    beam.set_editor_property("light_source_angle",.82)
    beam.set_editor_property("contact_shadow_length",.069)
