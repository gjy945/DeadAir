"""Survey circuit, Level 46. Positions here are metres above the surveyed floor."""
import random
from math import sin,cos,pi,hypot
import unreal as u
import surfaces
import basin

def moving(tag):
    return bool(tag and tag.startswith(("ErgBolt","ErgBottle","ErgPeg","ErgLine","ErgFloat",
        "ErgColumn","ErgWeight","ErgFlag","ErgWind","ErgDust","ErgLevel","ErgStar","ErgSky","ErgSpray")))

def assemble(spawn,body,p,bulbs,light,water,dawn,sky,sand,dust,world):
    rand=random.Random(46231)
    pick,roll=rand.choice,rand.uniform
    sphere=u.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Sphere")
    plane=u.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Plane")
    groups={}
    def at(x,y,dz):
        return (100*x,100*y,100*(basin.height(x,y)+dz))
    def prop(key,x,y,z=0.,yaw=0.,s=1.,tag=None,solid=False):
        scale=s if isinstance(s,tuple) else (s,)*3
        pos=at(x,y,z)
        if tag:
            a=body(p[key],pos,yaw,scale,tag)
            if not solid:a.set_actor_enable_collision(False)
            return a
        t=u.Transform()
        t.translation=u.Vector(*pos)
        t.rotation=u.Rotator(yaw=yaw,pitch=0,roll=0).quaternion()
        t.scale3d=u.Vector(*scale)
        groups.setdefault((key,solid),[]).append(t)
    def lens(pos,size,k,tag=None):
        a=body(sphere,pos,0,size,tag,bulbs[k])
        a.static_mesh_component.set_cast_shadow(False)
        a.set_actor_enable_collision(False)
    def flat(pos,scale,mat,tag=None,yaw=0,pitch=0):
        a=body(plane,pos,yaw,scale,tag,mat,pitch)
        a.static_mesh_component.set_cast_shadow(False)
        a.set_actor_enable_collision(False)
        return a
    def light_bowl(i,x,y,w=1.):
        prop("StoveBowl",x,y,-.04,i*131,w,solid=True)
        lens(at(x,y,w*.966),(.54*w,.54*w,.061*w),"Apricot")
        # Keep the source above the rim so the bowl only shadows its foot.
        a=light(*at(x,y,w*1.53),"ErgLamp"+str(i),680,990,2310)
        c=a.get_component_by_class(u.PointLightComponent)
        c.set_editor_property("volumetric_scattering_intensity",.61)
        c.set_editor_property("source_radius",18.*w)
    spawn(u.PlayerStart,0,0,171,-6,-4)
    body(p["Erg"],(0,0,0),0,(1,1,1),"ErgGround",sand)
    # Wind scours one side of the basin. Broken arches mark changes of grade.
    for x,y,yaw,scale in [(-15,-30,24,1.4),(-19,26,165,1.),(25,51,30,1.1),
                        (69,67,-29,1.66),(119,54,7,.94),(151,46,-20,1.16),
                        (94,-66,-73,1.65),(31,-69,163,1.07),(145,-63,146,1.12)]:
        prop("Mesa",x,y,-14*scale,yaw,scale,solid=True)
    for i in range(29):
        angle=2*pi*i/29.
        x=80+roll(130,253)*cos(angle)
        y=roll(105,216)*sin(angle)
        yaw,scale=roll(-179,179),roll(.83,1.47)
        if x>150 and abs(y)<52:continue
        # The bottom of each distant outcrop has to sit below the lowest
        # surrounding dune, not at the height of a summit under its pivot.
        prop("Butte",x,y,8.-basin.height(x,y),yaw,scale)
    for x,y,yaw,scale in [(17,-33,38,.85),(53,29,-9,1.14),(90,-37,-53,1.21),
                          (124,38,74,.78),(139,-40,9,.97)]:
        prop("DuneArch",x,y,-.86*scale,yaw,scale,solid=True)
    for x,y in [(5,-23),(10,-26),(36,14),(54,31),(65,34),(71,-39),(74,-34),
                (100,-21),(95,-23),(115,43),(129,28),(131,21),(150,8),(153,-29)]:
        prop("Hoodoo",x,y,-1.,roll(-180,180),roll(.69,1.31),solid=True)
    # Keep the winding ridge and low wadi continuous. The open centre gives
    # sight lines across the valley, without distant props streaming into view.
    for i in range(82):
        x,y=roll(-10,157),pick((-1,1))*roll(36,61)-4
        if hypot(x-48,y+41)<13 or (x>137 and abs(y+9)<16):continue
        scale=roll(.26,1.24)
        prop("DuneRock",x,y,-scale*.87,roll(-180,180),scale,solid=True)
    for i in range(240):
        x,y=roll(-9,153),roll(-54,48)
        if any(hypot(x-a,y-b)<r for a,b,z,r in basin.CAMPS):continue
        for j in range(rand.randrange(3,12)):
            a,b=x+roll(-2,2),y+roll(-2,2)
            prop("CreekStone",a,b,-.031,roll(0,360),roll(.11,.53))
        if i%3==0:prop(pick(("Thorns","Brush","Withered")),x,y,-.18,roll(0,360),roll(.21,.59))
        if i%5==0:prop("DryTuft",x,y,-.12,roll(0,360),roll(.34,.83))
    # What was left of the air bridge is half buried behind the campsite.
    flecks=random.Random(1509)
    for cx,cy in [(3.1,-1.8),(5.9,2.6),(44,-35),(73.,-3.),(77,-11.),(92.6,24.9),(113,25),(132,-13)]:
        for j in range(23):
            x,y=cx+flecks.gauss(0,1.62),cy+flecks.gauss(0,1.08)
            prop("CreekStone",x,y,-.026,flecks.uniform(0,360),flecks.uniform(.11,.42))
    prop("Jetway",-10.7,-1,-3.29,91,.66,solid=True)
    prop("FieldTruck",6.8,-5.2,-.055,26,.76,solid=True)
    prop("Flysheet",5.86,3.9,-.025,15,1.51,solid=True)
    prop("Flysheet",8.93,5.27,-.063,126,1.17,solid=True)
    prop("CampMast",11.4,7.9,-.41,47,.82,solid=True)
    prop("Kilim",4.72,.052,.021,-4,1.26)
    prop("Rucksack",4.94,1.04,0,102,1.2)
    prop("Bedroll",4.73,-1.05,.005,49,1.3)
    prop("WreckedCrate",3.3,-1.97,-.021,17,1.26,solid=True)
    prop("WaterCan",2.61,-1.75,0,25,.94)
    prop("FieldStove",3.47,-1.22,0,-39,1.4)
    prop("Potsherd",1.77,-3.76,-.082,121,.73)
    prop("Cord",5.69,-1.88,.002,-12,.75)
    prop("WaterCan",6.47,-2.65,.01,112,1.09)
    prop("Box",6.09,-2.47,.015,-41,1.13)
    prop("WaterCan",6.72,-2.53,0,94,.93)
    prop("Thorns",8.78,-.45,-.12,-29,.49)
    prop("Acacia",9.6,-10.,-.29,35,1.14,solid=True)
    prop("WreckedCrate",8.4,2.89,-.045,62,1.13,solid=True)
    prop("Brush",1.22,4.3,-.12,19,.44)
    prop("Gunny",9.,-2.87,-.055,29,1.06,solid=True)
    prop("FirePit",2.2,2.13,.013,116,1.38)
    prop("Drum",4.24,0,-.12,2,(1.42,1.42,1.),solid=True)
    prop("Bottle",3.93,-.26,.853,17,1.54,"ErgBottle",True)
    prop("SurveySheet",4.17,.082,.855,-11,1.33,"ErgChart",True)
    prop("Inspection",4.24,.385,.861,39,1.18,"Torch",True)
    light_bowl(0,6.4,-1.67,.95)
    # The compass and the well can be visited in either order.
    prop("BrokenBase",31.1,-17.77,-.083,17,.79,solid=True)
    prop("Drum",30,-16,-.075,27,(1.69,1.69,.91),solid=True)
    prop("Compass",29.54,-15.88,.812,53,2.92,"ErgBearing",True)
    prop("SurveyRoll",30.17,-15.73,.814,-61,1.67)
    prop("OilLamp",30.21,-16.54,.814,-17,1.61)
    prop("ColonnadeEnd",31.06,-19.44,-.34,-18,1.27,solid=True)
    prop("Shaft",29.83,-20.77,-.37,53,1.15,solid=True)
    prop("Potsherd",27.64,-15.13,-.065,114,.83)
    light_bowl(1,32.,-14.,.72)
    flat((4800,-4100,-114),(15.,10.6,1.),water)
    for x,y,s in [(40.5,-40,.93),(43.7,-44,1.23),(55.66,-39.25,.89),(53.4,-45,.7),(62,-29,.75),(37.1,-47.12,.83)]:
        prop("Acacia",x,y,-.32,roll(0,360),s,solid=True)
    for i in range(172):
        angle=roll(0,2*pi)
        r=roll(5.15,7.9)
        x,y=48+1.25*r*cos(angle),-41+.813*r*sin(angle)
        if y>-37.4 and x<49:continue
        prop(pick(("Rush","Rush","CreekStone","Agave")),x,y,-.06,roll(0,360),roll(.39,.98))
    prop("SpringWell",41.92,-35.37,-.12,-24,1.17,solid=True)
    prop("WaterCan",42.83,-34.5,-.01,-29,1.13,"ErgRefill",True)
    prop("JarRack",43.91,-36.53,0,-8,.95,solid=True)
    prop("SpillJug",47.92,-35.5,-.06,47,.83)
    prop("Potsherd",47.65,-35.03,-.04,44,.67)
    prop("Drum",45.46,-35,-.19,13,(1.56,1.46,.94),solid=True)
    prop("Pump",45.055,-34.89,.727,7,1.65,"ErgDraw",True)
    prop("WaterJug",45.68,-35.02,.695,-6,.81,"ErgPour",True)
    prop("SpringJar",46.38,-34.89,-.013,27,1.19,"ErgDrain",True)
    # Wet menisci on two independent measuring vessels and a balance weight.
    for i,(x,y,z,r) in enumerate(((45.68,-35.02,1.125,.118),(46.38,-34.89,.36,.132))):
        flat(at(x,y,z),(r,r,1.),water,"ErgLevel"+str(i))
    prop("SurveyRoll",45.25,-35.99,-.036,67,1.44,"ErgWeight",True)
    light_bowl(2,44.02,-32.96,.78)
    # Outlying refuges form an alternative to the exposed crest.
    for i,(x,y,angle) in enumerate(((66,-26,48),(54,5,19),(113,-4,-31))):
        prop("Flysheet",x,y+1.82,-.045,angle,1.47,solid=True)
        prop("Kilim",x,y,.02,angle,1.23)
        prop("WaterCan",x-.68,y-.22,.04,angle+26,1.08,"ErgCache"+str(i),True)
        prop("Rucksack",x+.82,y+.38,.034,angle,1.23)
        prop("Acacia",x-2.5,y+3,-.35,angle,.82,solid=True)
        light_bowl(3+i,x+1.74,y-.86,.68)
    # The only complete drums are on a common datum. Their heights and the
    # lengths of their cast shadows change with the day's survey.
    prop("Ruins",80.6,-13.4,-.43,2,.93,solid=True)
    prop("Ruins",77.5,3.43,-.37,187,.84,solid=True)
    prop("Shaft",72.44,-11.29,-.28,-4,.83,solid=True)
    prop("Shaft",83.,-.89,-.175,143,.74,solid=True)
    prop("Potsherd",74.01,-2.96,-.031,-55,1.1)
    for i in range(3):
        y=-9.5+3.5*i
        prop("Drum",77.4,y,0,i*119,(1.86,1.86,.54),solid=True)
        prop("Drum",77.4,y,.53,i*41,(.81,.81,2.+i),"ErgColumn"+str(i),True)
        prop("Platter",76.76,y,.525,35+i*11,1.68,"ErgChannel"+str(i),True)
    light_bowl(6,74.84,-6.04,.82)
    prop("BrokenBase",93.,24.8,-.321,53,1.22,solid=True)
    prop("SpringWell",95.76,22.83,-.2,19,.84,solid=True)
    prop("Drum",92.73,22.8,-.535,18,.94,"ErgFloat",True)
    prop("Cord",92.73,22.8,.378,-43,1.5,"ErgLine",True)
    prop("JarRack",94.13,26.4,-.12,75,1.,solid=True)
    light_bowl(7,91.,24.,.89)
    prop("CampMast",118.04,27.67,-.28,37,.98,solid=True)
    prop("Gunny",115.28,24.85,-.09,5,.97,solid=True)
    prop("Drum",113.93,23.78,-.29,17,1.04,solid=True)
    prop("Cord",113.82,23.75,.72,97,1.38,"ErgPeg",True)
    prop("SurveyRoll",114.78,23.41,.08,28,1.67,"ErgWind")
    prop("Bedroll",116.,24.,-.23,-16,2.2,"ErgFlag")
    prop("Withered",117.4,20.8,-.39,-13,.69)
    light_bowl(8,112.57,25.62,.79)
    prop("Tripod",133.9,-11.2,0,26,1.,solid=False)
    prop("DesertScope",133.9,-11.2,1.32,91,1.74,"ErgScope",True)
    prop("Kilim",132.76,-11.34,.016,91,1.13)
    prop("Rucksack",132.5,-12.4,.02,47,1.44)
    prop("SurveySheet",132.5,-10.93,.04,178,1.7,"ErgLog",True)
    prop("Shaft",133.04,-14.67,-.21,-139,.65,solid=True)
    light_bowl(9,131.34,-9.03,.71)
    # Isolated cairns above the escarpment. One, two and three distinct lights.
    for i,y in enumerate((-33.,-10.,15.)):
        x=192.+i*4
        h=(39.4,44.4,52.6)[i]
        # The beacon sits on a short weathered cap. Give each cap a
        # broad, asymmetric mass of rock all the way down to the valley
        # floor. Stretching a single pillar through 40 m reads as a mast.
        crown=(9.1,10.6,7.9)[i]
        prop("Hoodoo",x,y,h-crown-basin.height(x,y),i*33,(1.07,1.17,crown/10.9))
        floor=(-3.,-5.,-4.)[i]
        top=h-crown+5.2
        prop("Mesa",x+1.6,y+(-2.,-4.2,2.)[i],floor-basin.height(x+1.6,y+(-2.,-4.2,2.)[i]),
             (14,-28,73)[i],((.66,.79,.72)[i],(.7,.73,.88)[i],(top-floor)/21.2))
        for j in range(i+1):
            lens((100*x-241,100*y+(j-i*.5)*136,h*100+74),(.64,.64,.71),"Opal","ErgStar"+str(i) if j==0 else None)
    # The saddle on the right remains in view even under the arch.
    prop("Mesa",191,-22,-7.-basin.height(191,-22),117,(.84,1.14,1.27))
    # The sandstone lintel hides the lifting stone. Sight lines continue to
    # the snowdrifts beyond, while the rim closes either side of the pass.
    prop("DuneArch",159.4,-9,-2.,90,.88,solid=True)
    prop("DuneRock",159.2,-9,-.56,90,(1.65,.44,2.38),"ErgBolt",True)
    for side in (-1,1):
        prop("Hoodoo",157.64,-9+side*6.91,-1.6,42*side,1.29,solid=True)
    prop("Drum",155.02,-10.78,-.103,11,1.,solid=True)
    prop("Cord",155.02,-10.78,.871,3,1.47,"ErgCatch",True)
    # Broken scree flanks the path. The floor is continuous scanned snow,
    # so a walker never sees the cut underside of a free-standing bank.
    for side in (-1,1):
        # Cluster scree at the toe of the rock, never on the cliff face.
        # A boulder's snow cap only covers its upper third.
        for x,d,s in ((160.9,2.32,.44),(163.7,2.36,.68),(168.,2.43,.8),(176.4,3.92,1.23)):
            x+=roll(-.71,.6)
            for j in range(3):
                a=x+roll(-.67,.57)
                y=-9+side*(d+roll(-.44,.13))
                size=s*(1. if j==0 else roll(.19,.49))
                prop("Moraine",a,y,-.265*size,roll(0,360),(size,size,size*roll(.81,1.48)))
        for x,offset,size in ((161.6,5.5,.77),(167.7,6.2,.83),(179.5,9.4,1.17)):
            x+=roll(-1.32,1.32)
            y=-9+side*(offset+roll(-.45,.71))
            prop("Hoodoo",x,y,basin.height(x,-9)-basin.height(x,y)-1.56,roll(-170,170),
                 (size*1.12,size*1.27,size*roll(.84,1.41)))
        # Fractured embedded blocks follow the edge of the arch. Their
        # visible tips are outside the capsule corridor on the centreline.
        for x,d,s,z,yaw in ((158.8,3.65,.68,.8,6),(162.1,4.44,.87,1.03,14),
                            (165.4,4.88,.91,.6,-11),(172.1,6.7,1.12,1.5,2)):
            y=-9+side*d
            prop("DuneRock",x,y,basin.height(x,-9)-basin.height(x,y)-.87,side*yaw,(s,s,z))
        for x,yaw in ((172.8,17),(182.1,-28)):
            y=-9+side*(5.22+(x-172.)*.17)
            prop("Snowbank",x,y,basin.height(x,-9)-basin.height(x,y)-.85,side*yaw,(1.53,1.24,.94))
    spray=body(sphere,(0,0,-611),0,(.2,)*3,"ErgSpray",water)
    spray.set_actor_enable_collision(False)
    spray.static_mesh_component.set_cast_shadow(False)
    # The source ridge spans four kilometres. Keep its full footprint
    # outside the basin and anchor the foot below the far dunes.
    prop("FrostRidge",414,-38,-17,91,(.155,.155,.26))
    for i in range(16):
        x,y=roll(10,148),roll(-39,39)
        flat(at(x,y,1.17),(roll(3.3,6.4),roll(16,35),1.),dust,"ErgDust"+str(i),roll(-16,16),84)
    surfaces.motorway_materials([p[key] for key in sorted({k for k,_ in groups})])
    for (name,solid),batch in groups.items():
        if u.DAMapAuthor.plant(world,p[name],None,batch,solid)!=len(batch):
            raise RuntimeError("Incomplete basin "+name)
    sky_actor=spawn(u.SkyLight,0,0,960)
    sky_actor.set_editor_property("tags",[u.Name("ErgDiffuse")])
    bounce=sky_actor.get_component_by_class(u.SkyLightComponent)
    bounce.set_mobility(u.ComponentMobility.MOVABLE)
    bounce.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
    bounce.set_cubemap(dawn)
    bounce.set_intensity(.73)
    dome=body(sphere,(8000,0,0),0,(3100.,)*3,"ErgSky",sky)
    dome.set_actor_enable_collision(False)
    dome.static_mesh_component.set_cast_shadow(False)
    sun=spawn(u.DirectionalLight,0,0,4200,-64,-27)
    sun.set_editor_property("tags",[u.Name("ErgSun")])
    beam=sun.get_component_by_class(u.DirectionalLightComponent)
    beam.set_mobility(u.ComponentMobility.MOVABLE)
    beam.set_intensity(62.)
    beam.set_light_color(u.LinearColor(1.,.69,.4,1))
    beam.set_editor_property("volumetric_scattering_intensity",1.43)
    beam.set_editor_property("light_source_angle",1.12)
    beam.set_editor_property("contact_shadow_length",.084)
