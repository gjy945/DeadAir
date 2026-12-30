"""Level 34. Surveyed brick modules, an interceptor, two culverts and a steam return."""
import unreal as u
from collections import defaultdict
from math import cos, sin, radians
from random import Random


def moving(tag):
    return bool(tag and tag.startswith(("DrainWater","DrainFloat","DrainGrille","DrainLever","DrainJam",
              "DrainHandle","DrainRaft","DrainJet")))


def load_parts(load,manifest,transfer,library,meshes,s,mats):
    kit={}
    for key,record in manifest.items():
        model=kit[key]=load(transfer/record["file"],"/Game/Imported/Culvert/"+key,u.StaticMesh)
        if key.endswith("Vault") or key in ("Firebox","Collapse","Shale"):
            u.DAMapAuthor.use_surface_collision(model)
        elif meshes.get_simple_collision_count(model)==0:
            if meshes.add_simple_collisions(model,u.ScriptCollisionShapeType.BOX)<0:
                raise RuntimeError("No collision for "+key)
        used=set()
        for i,slot in enumerate(model.get_editor_property("static_materials")):
            label=str(slot.get_editor_property("material_slot_name"))
            if label in ("WetArc","DrainStone","BlackSilt"):
                model.set_material(i,mats[label])
                used.add(label)
            else:s.grade_source(slot.get_editor_property("material_interface"),key)
        if key.endswith("Vault") and not {"WetArc","DrainStone","BlackSilt"}<=used:
            raise RuntimeError("Check metric masonry UVs and beds on "+key+str(used))
        library.save_loaded_asset(model,False)
    return kit


def pelage(s,mesh):
    # The supplied mammal only has a colour atlas. Let the scanned cloth
    # normal break up the grazing highlight, without painting over the fur.
    m,n=s.graph("M_Whisker")
    s.E.set_material_usage(m,u.MaterialUsage.MATUSAGE_SKELETAL_MESH)
    kinds=u.MaterialSamplerType
    fur=s.L.load_asset("/Game/Imported/Creatures/Whisker/Whisker/Textures/Image_0")
    micro=s.L.load_asset(s.FOLDER+"/Canvas/denim_fabric_05-n")
    coat=n("TextureSample",-938,-340,texture=fur,sampler_type=kinds.SAMPLERTYPE_COLOR)
    s.output(s.wire(coat,n("Multiply",-336,-280,const_b=.235),"A","RGB"),s.P.MP_BASE_COLOR)
    uv=n("TextureCoordinate",-1420,255,u_tiling=6.8,v_tiling=7.3)
    noise=s.wire(uv,n("TextureSample",-903,149,texture=micro,sampler_type=kinds.SAMPLERTYPE_NORMAL),"UVs")
    normal=s.wire(n("Constant3Vector",-921,572,constant=u.LinearColor(0,0,1,1)),
                  n("LinearInterpolate",-451,274,const_alpha=.24),"A")
    s.wire(noise,normal,"B","RGB")
    s.output(s.wire(normal,n("Normalize",-224,360)),s.P.MP_NORMAL)
    s.output(s.wire(coat,n("LinearInterpolate",-372,24,const_a=.41,const_b=.86),"Alpha","R"),s.P.MP_ROUGHNESS)
    s.output(n("Constant",-329,671,r=.105),s.P.MP_SPECULAR)
    slots=mesh.get_editor_property("materials")
    slots[0].set_editor_property("material_interface",s.save(m))
    mesh.set_editor_property("materials",slots)
    s.L.save_loaded_asset(mesh,False)


def condensate(s,leak=False):
    # Fractured edges, soft depth intersection and two speeds of photographed
    # dirt as density on the rising vapour. Does not touch the camera grade.
    m,n=s.graph("M_OilMist" if leak else "M_Blowdown")
    if not leak:s.E.set_material_usage(m,u.MaterialUsage.MATUSAGE_INSTANCED_STATIC_MESHES)
    m.set_editor_property("blend_mode",u.BlendMode.BLEND_TRANSLUCENT)
    m.set_editor_property("shading_model",u.MaterialShadingModel.MSM_UNLIT)
    m.set_editor_property("two_sided",True)
    dirt=s.L.load_asset("/Engine/MapTemplates/TilingNoise05")
    dirt_type=u.MaterialSamplerType.SAMPLERTYPE_COLOR if dirt.get_editor_property("srgb") else u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR
    uv=n("TextureCoordinate",-1920,-120)
    centre=s.wire(uv,n("Subtract",-1690,-120,const_b=.5),"A")
    shape=s.wire(centre,n("DotProduct",-1450,-120),"A")
    s.wire(centre,shape,"B")
    rim=s.wire(shape,n("Multiply",-1190,-120,const_b=-4.1),"A")
    taper=s.wire(s.wire(rim,n("Add",-960,-120,const_b=1.),"A"),n("Saturate",-720,-120))
    veil=s.wire(taper,n("Multiply",-480,-120),"A")
    s.wire(n("DepthFade",-830,-365,fade_distance_default=52. if leak else 24.,opacity_default=.28 if leak else .62),veil,"B")
    for i in (0,1):
        coord=n("TextureCoordinate",-1790,150+380*i,u_tiling=.52+i*.4 if leak else 1.47+i*1.52,v_tiling=.39+i*.4 if leak else 1.03+i*1.21)
        flow=s.wire(coord,n("Panner",-1480,180+380*i,speed_x=.06-i*.09 if leak else .46-i*.28,speed_y=.12+i*.08 if leak else .36+i*.24))
        field=s.wire(flow,n("TextureSample",-1160,160+380*i,texture=dirt,sampler_type=dirt_type),"UVs")
        fog=s.wire(field,n("LinearInterpolate",-693,160+i*370,const_a=.09 if leak else -.27,const_b=1.27 if leak else 1.85),"Alpha","G")
        veil=s.wire(veil,n("Multiply",-270+i*185,80+i*260),"A")
        s.wire(s.wire(fog,n("Saturate",-443,220+i*435)),veil,"B")
    s.output(s.wire(veil,n("Saturate",92,112)),s.P.MP_OPACITY)
    s.output(n("Constant3Vector",-70,-302,constant=u.LinearColor(.83,.775,.685,1)),s.P.MP_EMISSIVE_COLOR)
    return s.save(m)


def paths():
    # Each edge must have a matching cut in both modules. Coordinates in
    # multiples of a four-metre section; positive Y points downstream.
    graph=defaultdict(set)
    for line in (((0,-1),(0,2)),((-3,2),(3,2)),((-3,2),(-3,6),(3,6),(3,2)),
                 ((0,6),(0,10)),((-5,10),(6,10)),((-5,10),(-5,14),(-2,14),(-2,10)),
                 ((6,10),(6,18),(1,18)),((6,14),(1,14),(1,21))):
        for (x,y),(u1,v1) in zip(line,line[1:]):
            dx,dy=(u1>x)-(u1<x),(v1>y)-(v1<y)
            assert abs(dx)+abs(dy)==1
            while (x,y)!=(u1,v1):
                graph[x,y].add((dx,dy))
                x,y=x+dx,y+dy
                graph[x,y].add((-dx,-dy))
    graph[1,21].add((0,1)) # open hot well, a full-height pump gallery
    return graph


def assemble(spawn,body,box,p,cube,mats,paint,bulbs,liquid,spill,light,steam):
    rng=Random(34011)
    graph=paths()
    def place(key,x,y,z=0,yaw=0,sc=1.,tag=None,prop=False,pitch=0):
        a=body(p[key],(x,y,z),yaw,sc if isinstance(sc,tuple) else (sc,)*3,tag,pitch=pitch)
        if prop:a.set_actor_enable_collision(False)
        return a
    def flat(mat,x,y,z,w,d,h=1.,tag=None,yaw=0):
        a=body(cube,(x,y,z),yaw,(w*.01,d*.01,h*.01),tag,mat)
        a.set_actor_enable_collision(False)
        a.static_mesh_component.set_cast_shadow(False)
        return a
    def spill_light(x,y,z,lm,reach,k,shade=False,tag="DrainBounce"):
        a=light(x,y,z,tag,lm,reach,k)
        c=a.get_component_by_class(u.PointLightComponent)
        c.set_editor_property("cast_shadows",shade)
        c.set_editor_property("source_radius",16.)
        c.set_editor_property("volumetric_scattering_intensity",1.35 if shade else .25)
        return a
    def jet(x,y,z,w,h,tag=None,yaw=0):
        a=body(plane,(x,y,z),yaw,(w*.01,h*.01,1.),tag,steam)
        a.set_actor_rotation(u.Rotator(roll=90,yaw=yaw,pitch=0),False)
        a.set_actor_enable_collision(False)
        a.static_mesh_component.set_cast_shadow(False)
    def gate(x,y,tag):
        # The collision belongs to the grille itself, including its bottom rail.
        # The reused portcullis keeps the castle origin 3.635 m away
        # from its plane. Centre the ironwork, not the actor's pivot.
        pivot=p["Grille"].get_bounds().origin.y
        place("Grille",x,y-.56*pivot,-23,0,(.921,.56,.385),tag)
    plane=u.EditorAssetLibrary.load_asset("/Engine/BasicShapes/Plane")
    ports=[(1,0),(0,1),(-1,0),(0,-1)]
    shafts={(0,0),(-2,2),(2,6),(0,9),(-5,12),(-2,13),(5,10),(3,14),(6,17),(1,20)}
    pinches={(-3,4),(3,4),(0,8),(-5,11),(6,12),(1,16)}
    spouts={(3,3),(-3,5),(-1,6),(2,10),(-3,14),(6,15),(4,18),(1,19)}
    for (gx,gy),links in graph.items():
        x,y=gx*400,gy*400
        openings={ports.index(d) for d in links}
        if len(links)==1:
            key="EndVault"
            yaw=90*((next(iter(openings))-1)%4)
        elif len(links)==3:
            key="BranchVault"
            yaw=90*((next(iter(set(range(4))-openings))+2)%4)
        elif (0 in openings and 2 in openings) or (1 in openings and 3 in openings):
            key="OpenVault" if (gx,gy) in shafts else "SquatVault" if (gx,gy) in pinches else "SpoutVault" if (gx,gy) in spouts else "BarrelVault"
            yaw=90 if 0 in openings else 0
            if key=="SpoutVault" and (gx+gy)%2:yaw+=180
        else:
            key="TurnVault"
            yaw=90*next(q for q in range(4) if {q,(q+1)%4}==openings)
        a=radians(yaw)
        offset=-2.5 if key=="OpenVault" else 0.
        place(key,x+offset*cos(a),y+offset*sin(a),-90,yaw)
        # Silt has filled all but 12 cm of the footway. Real collision at the
        # muddy bed allows crossing between the two ledges without a jump.
        box("BlackSilt",(x,y,-29),(399.99,399.99,34))
        # Each reach rises as a single volume. Its ends remain submerged even
        # at high water, with no floating lip or overlapping translucent faces.
        moving_water=(abs(gx)==3 and 3<=gy<=5) or (gy==10 and 1<=gx<=4) or (gx==-5 and 11<=gy<=13)
        if not moving_water:flat(liquid,x,y,-6.5,400,400)
        if key=="OpenVault":
            sx=x+120*cos(a)
            sy=y+120*sin(a)
            flat(bulbs["Opal"],sx,sy,603,85,85,1)
            if gy:place("Grate",sx,sy,550,90,(1.35,1.39,.95),prop=True)
            growth=Random(5340+gx+gy*31)
            for i in range(3):
                across,along=growth.uniform(140,151),growth.uniform(-47,47)+47*(i-1)
                place("MossDrape",x+across*cos(a)-along*sin(a),y+across*sin(a)+along*cos(a),
                      198+growth.uniform(-9,12),yaw+90,(growth.uniform(.46,.85),.81,growth.uniform(.43,.79)),prop=True)
            place("Rubble",sx-88*sin(a),sy+88*cos(a),-4,yaw+34,(.58,.44,.32),prop=True)
            spill_light(sx,sy,348,1610,688,6630,True)
            spill_light(sx,sy,116,97,518,6420)
        elif key=="SpoutVault":
            jet(x+66*cos(a),y+66*sin(a),46,238,106,yaw=yaw+65)
            spill_light(x,y,102,55,415,4660)
        elif key in ("TurnVault","BranchVault") or (gx+gy)%3==0:
            spill_light(x-36,y+33,86,93,551,5420 if gy<17 else 3450)
        if (gx,gy) in pinches:
            spill_light(x,y,79,17,366,4480)
            if gy==4:
                # The inlet is one module before the first pinch. Fill its
                # near sill with reflected light, leaving the far turn cool.
                spill_light(x-56,y-316,72,49,331,4730)
        if key in ("BarrelVault","EndVault","SpoutVault","SquatVault"):
            for side in (-1,1):
                px,py=x+side*111*cos(a),y+side*111*sin(a)
                if rng.random()<.57:
                    flat(spill,px,py,1.,rng.uniform(68,119),rng.uniform(157,318),.5,yaw=yaw)
                for _ in range(rng.randrange(1,5)):
                    s=rng.uniform(-162,162)
                    v=side*rng.uniform(113,153)
                    place("Shard",x+v*cos(a)-s*sin(a),y+v*sin(a)+s*cos(a),-.9,rng.randrange(360),rng.uniform(.05,.24),prop=True)
                if key!="SquatVault" and rng.random()<.34:
                    place("Loom",x+side*150*cos(a),y+side*150*sin(a),122,yaw+side*90,.94,prop=True)
    flat(liquid,1200,1600,-56,400,1200,100,"DrainWaterE")
    flat(liquid,-1200,1600,-56,400,1200,100,"DrainWaterW")
    flat(liquid,1000,4000,-56,1600,400,100,"DrainWaterCut")
    flat(liquid,-2000,4800,-56,400,1200,100,"DrainWaterLock")
    spawn(u.PlayerStart,98,88,99,102,-5)
    place("Collapse",0,-378,-35,0,.75,prop=True)
    place("Bags",-124,236,1,90,.72)
    place("Inspection",-120,223,86,12,1.2,"Torch")
    spill_light(35,447,130,136,545,5390,True)
    spill_light(103,889,96,121,439,3860)
    spill_light(-859,4220,138,114,561,4320,True)
    spill_light(-40,3711,95,85,525,5760)
    spill_light(915,4057,150,124,693,5080)
    place("Cask",116,491,2,0,.8)
    place("BoatLine",110,490,75,0,.79,"DrainLine")
    # A faded, buoyant test marker moves with the actual branch assignment.
    place("Pallet",0,757,-5,0,.34,"DrainFloat",True)
    flat(paint["Ochre"],0,757,1,9,27,1,"DrainFloatBand")
    place("ReachLadder",0,972,1,0,.93,prop=True)
    place("Hose",-151,539,3,92,.85,prop=True)
    for s in (-1,1):
        place("Shale",s*1280,1045,-22,18,.36,prop=True)
        place("Bags",s*1342,2128,0,90,.53,prop=True)
        place("Steam",s*692,2244,1,0,(.83,.89,.82),prop=True)
        place("Radiator",s*694,2276,33,0,1.1,"DrainKnock"+("L" if s<0 else "R"))
        place("Spanner",s*694,2289,111,0,1.1,prop=True)
        spill_light(s*692,2358,136,99,436,3650)
    place("Pallet",74,2846,3,28,.81,prop=True)
    place("Hose",-112,3578,2,0,1.)
    # The upper by-pass is barred before the counterweight drops. The old
    # lower leg fills visibly from the outlet. Hinges never close on a pawn.
    gate(-800,4472,"DrainGrille")
    place("Shale",-2112,4276,-34,-15,.52,prop=True)
    place("Hoist",-1552,5704,2,180,.68)
    box("Rail",(-1522,5661,101),(20,65,20))
    place("ValveDrum",-1522,5626,101,-90,1.57,"DrainLever")
    # The open end slips through the bottom spoke. Roll the handle onto its
    # broad side so the real mesh, not a second hit target, is easy to pick.
    wrench=place("Spanner",-1516,5620,107,-17,2.48,"DrainJam",pitch=28)
    wrench.set_actor_rotation(u.Rotator(roll=84,yaw=-17,pitch=28),False)
    place("Loom",-1630,5717,149,0,.92,prop=True)
    place("Pallet",-800,5004,-5,90,.91,"DrainRaft",True)
    spill_light(-1556,5503,154,256,531,3420,True)
    place("Bags",-1096,5703,1,0,.79)
    place("Steam",-910,5213,1,90,.81,prop=True)
    # Two iron mouths mark the overflow. They stand above the channel when dry.
    for s in (-1,1):
        place("Steam",807,4000+s*153,2,0,(1.24,.82,.76),prop=True)
    spill_light(483,4019,129,61,612,4380)
    spill_light(1445,3963,92,44,520,6880)
    place("Manifold",2550,4846,114,0,.79,prop=True)
    place("Bags",2187,5706,1,0,.65)
    place("Shale",764,5710,-26,0,.47,prop=True)
    place("Collapse",2532,7399,-16,0,.59,prop=True)
    place("Manifold",1510,7338,39,90,.86,prop=True)
    place("ValveDrum",1448,7317,96,-90,1.38,"DrainHandle")
    spill_light(1498,7116,106,146,508,3230,True)
    # A shared steam main. Each pressure bank has a precursor hiss, a narrow
    # initial jet, then a diffuse plume visible beyond its damaging volume.
    for i,y in enumerate((7500,7860,8220)):
        s=1 if i%2==0 else -1
        place("Steam",400+s*151,y,1,90 if s>0 else -90,(.95,.91,.87),prop=True)
        place("Vent",400+s*133,y,71,90 if s>0 else -90,.7,prop=True)
        for j in range(3):jet(400+s*(82-j*77),y+11*j,91+j*17,269,143+j*42,f"DrainJet{i}_{j}",(j-1)*24)
        spill_light(400-s*77,y,133,81,442,3120,False,f"DrainFume{i}")
    # The masonry terminates at the actual brick opening into the next level.
    box("DrainStone",(400,9140,-20),(1160,1080,40))
    # Keep a real opening above the last rung. A higher service chase catches
    # the warm return light and frames the pipes the player is climbing toward.
    box("WetArc",(400,9030,471),(1160,860,26))
    box("WetArc",(73,9570,471),(506,220,26))
    box("WetArc",(733,9570,471),(494,220,26))
    for x in (316,496):box("WetArc",(x,9560,628),(20,200,288))
    box("WetArc",(406,9450,628),(160,20,288))
    box("WetArc",(406,9670,615),(160,20,314))
    box("DrainStone",(406,9560,777),(200,240,10))
    for x in (321,491):box("Rail",(x,9560,454),(10,214,9))
    box("Rail",(406,9455,454),(160,10,9))
    box("Rail",(406,9655,454),(160,10,9))
    place("Manifold",355,9503,652,90,.81,prop=True)
    spill_light(423,9527,574,435,554,2850,True)
    for side in (-1,1):
        box("WetArc",(400+side*572,9140,229),(20,1080,458))
        box("WetArc",(400+side*383,8605,229),(366,10,458))
        place("Conduit",400+side*528,8784,12,side*90,1.35,prop=True)
        place("Manifold",400+side*526,9194,262,0,1.48,prop=True)
    box("WetArc",(400,8606,394),(401,14,128))
    box("WetArc",(400,9670,229),(1160,20,458))
    place("Firebox",109,9347,0,180,.96)
    place("Vessel",797,9320,0,0,1.18)
    place("Chimney",741,8841,0,180,.89)
    place("Pallet",68,8834,1,17,.99)
    place("Shale",-48,8845,-9,0,.64,prop=True)
    place("Loom",588,9616,244,0,1.52,prop=True)
    place("PipeTray",709,9630,316,0,(1.05,1.18,1.24),prop=True)
    place("Fan",166,9642,205,0,1.43,prop=True)
    place("Hose",645,9552,1,0,.97)
    place("ReachLadder",406,9591,236,90,(1.34,1.49,.92),"DrainExit",pitch=87)
    flat(spill,367,9027,.7,683,655)
    jet(134,9034,174,321,376,yaw=26)
    jet(177,9107,195,282,453,yaw=-22)
    place("Manifold",230,9626,87,90,.92,prop=True)
    place("Junction",759,9633,83,180,.95,prop=True)
    place("ToolCart",562,9364,0,-14,.96)
    place("Toolbox",558,9374,92.5,12,.8,prop=True)
    place("Barrel",858,9042,0,-43,.96)
    place("Radiator",77,8632,15,180,1.1)
    place("Radiator",742,8636,15,180,1.1)
    place("Pallet",35,8840,17,14,.97)
    place("Exhaust",29,8659,221,0,.93,prop=True)
    spill_light(96,9026,174,584,693,2250,True)
    spill_light(529,9484,339,647,820,3380,True)
    spill_light(487,8759,111,196,601,4850)
    u.log(f"Level 34 authored {len(graph)} connected drain modules, {len(pinches)} lowered sections")
