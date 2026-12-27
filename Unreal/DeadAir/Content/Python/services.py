"""Building services at measured height. Keep paths, tracks and sight lines clear."""
import unreal as u


def exchange(box,body,parts):
    # Plaster covers the old raceway at the rear of the wall phones.
    # Finish it on the housing rather than leaving a free-floating cable.
    for x,y,z in ((960,2522,174),(2400,2042,181)):
        box("Trim",(x,y,(336+z)/2),(3.3,2.5,336-z))
        for clip in (z+22,309):
            box("Rail",(x,y+1.3,clip),(6,1.2,1.2))
    for x,y,yaw in ((1033,2524,0),(713,3236,180),(1718,2756,180),(470,604,0),
                    (2276,721,90),(3860,1084,0)):
        body(parts["Vent"],(x,y,264),yaw,(.67,.51,.66))
    # Slim rebates around the two physical tubes inside the steel housing.
    # The ducts stop at the partitions, above the player's head.
    for x,y,length in ((960,2522,240),(2400,2042,240),(2640,2042,240)):
        box("Trim",(x,y+1,331),(length,5,9))


def loading_bay(box,body,parts,spawn):
    def piece(name,x,y,z,yaw=0,scale=1):
        return body(parts[name],(x,y,z),yaw,(scale,)*3)
    # The hoist runs along Y=2100. Drainage and the maintenance chase
    # run beside it, with no changes to the slope or the underside clearance.
    for x in (500,700,900,1100,1300,1500,1700,1900,2100,2300,2500,2700,2900,3100):
        piece("Drain",x,1800,-35.45)
    for x,y,yaw in ((1050,1461,180),(2350,1559,0),(4000,1460,180),(4920,1559,0),
                    (1050,2751,180),(2350,2849,0)):
        piece("Conduit",x,y,64,yaw,.75)
        piece("Loom",x,y,276,yaw,.76)
    for x,y,yaw in ((688,36,0),(1580,34,0),(3733,34,0),(2007,3560,180),(3992,3560,180)):
        piece("Steam",x,y,144,yaw,1.45)
    # Drums, worn pallets and their hose reel share the side of the pump room.
    for x,y,yaw in ((863,2877,4),(1950,3290,3),(3498,1230,-3),(347,3020,-9)):
        piece("Pallet",x,y,0,yaw)
    piece("Hose",896,2878,15,7)
    piece("Hose",3444,1228,15,-3,.74)
    for x in (1320,2540,3790):
        piece("Fan",x,3567,406,180,1.32)
    # A cold loading-dock transom is the second source in a power cut.
    # Its on-axis baffles physically interrupt the shaft of light.
    for x in (1920,3450):
        box("Rail",(x,3578,471),(392,14,185))
        box("Fluorescent",(x,3568,471),(372,5,165))
        for k in range(7):
            box("Rail",(x+60*k-180,3558,471),(5,17,168))
        for z in (427,490,546):
            box("Rail",(x,3552,z),(385,29,4),pitch=0)
        key=spawn(u.SpotLight,x+31,3561,526)
        key.set_actor_rotation(u.Rotator(roll=0,pitch=-21,yaw=-109),False)
        beam=key.get_component_by_class(u.SpotLightComponent)
        beam.set_mobility(u.ComponentMobility.MOVABLE)
        beam.set_editor_property("intensity_units",u.LightUnits.LUMENS)
        beam.set_intensity(4900 if x==1920 else 7900)
        for key,val in dict(attenuation_radius=2080.,inner_cone_angle=14.,outer_cone_angle=39.,
                            temperature=9200.,use_temperature=True,source_radius=15.,
                            volumetric_scattering_intensity=1.42,cast_volumetric_shadow=True).items():
            beam.set_editor_property(key,val)
