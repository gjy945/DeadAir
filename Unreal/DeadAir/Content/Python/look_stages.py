"""Lighting review sets. Not progression levels or part of the shipping map list."""
from math import sin,cos
import unreal as u
from film import BATH, CAVE, NIGHT

LOOKS={"ReviewBath":BATH,"ReviewCave":CAVE,"ReviewNight":NIGHT}


def assemble(code,spawn,body,box,parts,cube,water,rock):
    def prop(name,x,y,z,yaw=0,size=1,pitch=0):
        scale=(size,)*3 if isinstance(size,(int,float)) else size
        surface=rock if name in ("Boulder","Granite","Shard") else None
        return body(parts[name],(x,y,z),yaw,scale,mat=surface,pitch=pitch)

    def beam(x,y,z,pitch,yaw,lumens,kelvin,extent,angle):
        a=spawn(u.SpotLight,x,y,z)
        a.set_actor_rotation(u.Rotator(roll=0,pitch=pitch,yaw=yaw),False)
        c=a.get_component_by_class(u.SpotLightComponent)
        c.set_mobility(u.ComponentMobility.MOVABLE)
        c.set_editor_property("intensity_units",u.LightUnits.LUMENS)
        c.set_intensity(lumens)
        for key,val in dict(attenuation_radius=extent,inner_cone_angle=angle*.43,outer_cone_angle=angle,
                            use_temperature=True,temperature=kelvin,source_radius=12.,cast_volumetric_shadow=True,
                            volumetric_scattering_intensity=1.16,contact_shadow_length=.047).items():
            c.set_editor_property(key,val)

    if code=="ReviewBath":
        # The water plane is at z=0. Platforms, piers and steps all cross this
        # datum, so the same world-space tide mark follows each intersection.
        box("Tile",(1550,0,-156),(3600,2400,18))
        box("Tile",(105,0,9),(700,2200,68))
        for y in (-988,988):
            box("Tile",(1640,y,18),(2500,366,90))
            box("Poured",(1440,y*1.15,282),(3650,38,816))
        for index in (-2,-1,0,1,2):
            prop("Drain",392,index*200,7.65,90)
        for j in range(6):
            box("Tile",(477+j*45,15,15-j*13),(45,396,28))
        for x in (760,1620,2480):
            for y in (-900,-450,0,450,900):
                prop("PoolArch",x,y,-44,90,(1.5,1.55,1.49))
            for y in (-1125,-675,-225,225,675,1125):
                box("Tile",(x,y,-23),(92,82,133))
                box("Tile",(x,y,257),(61,62,615))
            box("Poured",(x,0,610),(122,2280,109))
        box("Poured",(3070,0,295),(48,2310,826))
        for x in (320,1180,2040,2900):
            box("Poured",(x,160,624),(770,2230,45))
            box("Fluorescent",(x,-832,590),(619,190,12))
            beam(x,-780,550,-32,91,17600,7050,2070,40)
        # Shape the key with the actual mullions under the narrow clerestory.
        for x in (320,1180,2040,2900):
            for off in (-290,-152,0,152,290):
                box("Poured",(x+off,-744,505),(13,354,24))
        beam(0,680,425,-31,-40,4700,4600,1450,42)
        surface=body(cube,(1730,0,-2),0,(26.2,16.2,.04),mat=water)
        surface.set_actor_enable_collision(False)
        spawn(u.PlayerStart,234,-97,139,6)
    elif code=="ReviewCave":
        box("Shingle",(1740,0,-65),(4800,2050,127))
        # Physical bedrock comes from the measured height field. Only clusters
        # that sit on the banks and the distant bend interrupt the silhouette.
        body(parts["RockCut"],(0,0,0),0,(1,1,1),mat=rock)
        for x,y,z,yaw,sz in [(318,206,-49,35,.93),(474,162,-35,-17,.87),(720,-334,-61,82,1.27),
                             (1020,-315,-82,59,1.21),(1186,163,-73,-37,1.31),(1780,132,-52,108,1.14),
                             (1940,-237,-54,14,1.17),(2330,151,-48,-70,1.25),(2930,-5,-56,-23,1.92)]:
            prop("Boulder",x,y,z,yaw,sz)
            prop("Granite",x-110,y*.77,-24,-yaw,.81*sz)
            for i in range(4):
                prop("Shard",x-93+43*cos(i*x),y*.55+58*sin(i*y),-6,i*x,.52+.28*cos(i+x))
        for x,y,z,yaw,sz in [(613,-290,396,62,.24),(930,208,401,-38,.29),
                             (1715,-232,398,19,.28),(1940,-238,361,57,.23)]:
            prop("Spire",x,y,z,yaw,sz,177)
        prop("Calcite",1650,163,-41,39,.65)
        prop("Calcite",2045,-113,-42,201,.81)
        # Light reflected from the water at the upper fissure falls across
        # the bank. Stay well below the flashlight's intensity at the bend.
        beam(-87,-76,249,-37,14,118,7230,807,69)
        beam(2280,-114,253,-16,146,2310,10700,1360,41)
        beam(1310,176,226,-18,-152,490,10300,852,35)
        spawn(u.PlayerStart,0,0,97,1)
    else:
        # A blind residential bend, a bus stop and a van parked over a drain.
        # Keep a dark band between the nearest pools of light.
        box("Asphalt",(3940,0,-12),(11300,758,24))
        for side in (1,-1):
            box("Verge",(3940,side*1575,-6),(11300,2390,18))
            for j in range(56):
                box("Poured",(j*180-640,side*389,3+.28*sin(j)),(179.4,21,14))
            for j in range(13):
                x=720*j-602+292*cos(j*1.32+side)
                y=side*(1730+468*sin(j*4+side))
                tree=("Beech","Ginkgo","Alder","Alder","Ginkgo")[(j+2*side)%5]
                prop(tree,x,y,-17,j*57,.55+.17*cos(j*3+side))
                for k in range(3):
                    prop("Grass",x+118*k+150,side*(470+89*sin(j*13+k)),-9,27*j+19*k,
                         (1.35+.4*cos(j),1.25,.62+.33*sin(j*2+k)))
                if j%3!=1:
                    prop("Shrub",x+230,side*(862+282*sin(j)),-16,51*j,.43+.21*sin(j*.8))
        for x,y,angle,scale in ((2810,-2940,7,.91),(4930,2430,-8,.79),(7830,-2150,2,.89),(10310,413,-74,.93)):
            prop("Apartments",x,y,0,angle,scale)
        for x,yaw,output,temp in ((830,0,4990,2710),(2710,-2,2300,3190),(4550,3,0,2600),
                                    (6670,0,5850,2340),(8495,-3,2180,3320)):
            prop("Streetlight",x,-498,0,yaw,.84)
            if output:
                beam(x,-365,706,-65,91+yaw,output,temp,1550,53)
            prop("Pole",x+490,912,0,17,.78)
        for j in range(16):
            if j not in (6,7):prop("Fence",j*205+248,397,2,0)
        box("Poured",(1200,-569,3),(980,338,14))
        prop("Shelter",1290,-554,10,-6)
        prop("Bicycle",965,-479,10,75)
        prop("Manhole",584,151,-.47,19)
        for x in (784,2010,4890,6440):
            prop("Grate",x,349,-34,1)
        for x,y,sz in ((452,-357,.43),(764,365,.63),(1232,305,.37),(2690,335,.54)):
            prop("Branches",x,y,.8,x,sz)
        prop("Van",2390,241,1,84)
        # Use an actual low-light panorama for specular and sky fill. It is not
        # a flat backdrop. The atmosphere and all visible geometry are live.
        sky=spawn(u.SkyLight,0,0,370).get_component_by_class(u.SkyLightComponent)
        sky.set_mobility(u.ComponentMobility.MOVABLE)
        sky.set_editor_property("source_type",u.SkyLightSourceType.SLS_SPECIFIED_CUBEMAP)
        sky.set_cubemap(parts["Sky"])
        sky.set_light_color(u.LinearColor(.55,.71,.87,1))
        sky.set_intensity(.33)
        light=spawn(u.DirectionalLight,0,0,1700)
        light.set_actor_rotation(u.Rotator(roll=0,pitch=-16,yaw=150),False)
        sun=light.get_component_by_class(u.DirectionalLightComponent)
        sun.set_mobility(u.ComponentMobility.MOVABLE)
        sun.set_editor_property("light_color",u.Color(147,181,222,255))
        sun.set_editor_property("atmosphere_sun_light",True)
        sun.set_intensity(1.1)
        spawn(u.SkyAtmosphere,0,0,0)
        spawn(u.PlayerStart,0,96,97,-6)
