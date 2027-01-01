"""Street furniture and independently hinged parts of the two low-floor buses."""
from mathutils import Vector


def transfer(mesh,manifest,sources):
    def piece(key,name,*members,**kwargs):
        cert=sources[name+".glb"]
        folder=cert.get("library","City").removeprefix("SourceAssets/")
        mesh(key,name,folder,"city",members or None,**kwargs)
        assert manifest["city"][key]["original"]==cert["sha256"]
    for key,name in (
        ("PressKiosk","newsstand-kiosk"),("StopFlag","bus-stop"),("KeepLeft","four-lane-road-refuge-island"),
        ("Vend","drink-vending-machine-white"),("BlackPost","black-steel-street-bollard"),
        ("CurbBin","street-recycling-bin"),("Cab","yellow-taxi"),("MaplePlane","plane-tree"),
        ("SlabBlock","korean-apartment-tower"),("MixedBlock","mixed-tenant-block"),
        ("NarrowBlock","pencil-building"),("ShopBlock","corner-shop-block"),
        ("Viaduct","elevated-expressway-straight"),("IronRail","pedestrian-guardrail-straight"),
        ("BakeryBike","delivery-scooter"),("BikeRack","bicycle-parking-set"),
        ("Cones","traffic-cone"),("Sawhorse","blue-wooden-sawhorse-barrier"),
        ("MobileKitchen","street-food-stall-cart"),("PostVan","delivery-van"),
        ("RoofTank","roof-water-tower"),("Fare","photo-id-access-card"),
        ("QueueRail","steel-crowd-control-barrier"),("TallPot","concrete-planter")):
        piece(key,name)
    piece("ReflectionPost","traffic-mirror-post","mirror_single")
    piece("Mast","horizontal-traffic-signal","horizontal-traffic-signal")
    piece("Crossing","traffic-light","traffic-light")
    piece("DropWell","brick-sewer-tunnel-ladder-shaft","Mesh_2","sewer_ladder_shaft_water")
    piece("WellCover","brick-sewer-tunnel-ladder-shaft","manhole_cover_mesh")
    # Carry the actual parent transforms through glTF -> Blender -> Interchange.
    # The shared reference frame is at road level midway between the two mirrors.
    groups={"FrontA":"door_front_a_leaf","FrontB":"door_front_b_leaf",
            "Centre":"door_mid_leaf","Rear":"door_rear_leaf"}
    for side in ("FL","FR","RL","RR"):
        groups["Tyre"+side]="wheel_"+side+"_mesh"
    groups["Shell"]=None
    for part,member in groups.items():
        key="Shuttle"+part
        wheel=part.startswith("Tyre")
        centre=[]
        def capture(objects):
            if not member:
                objects[:]=[o for o in objects if o.name not in groups.values()]
            pts=[o.matrix_world @ v.co for o in objects for v in o.data.vertices]
            lo,hi=[Vector(fn(p[i] for p in pts) for i in range(3)) for fn in (min,max)]
            base=(lo+hi)*.5
            if not wheel:base.z=lo.z
            else:assert abs((hi-lo).z-.84)<.002
            centre.extend(round(x*100,3) for x in (base.x,-base.y,base.z))
        piece(key,"non-step-city-bus",*((member,) if member else ()),clean=capture,pivot="centre" if wheel else "base")
        manifest["city"][key]["anchor"]=centre
