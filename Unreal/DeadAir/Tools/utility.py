"""Split the licensed process equipment at real component boundaries."""
import json


def transfer(mesh,manifest,project,digest):
    directory=project/"Scans/Utility"
    sources=json.loads((directory/"sources.json").read_text(encoding="utf8"))
    for key,name,tint in (("Limewash","chalkwall",[.68,.65,.59]),("Oxide","flaking",[.53,.48,.42])):
        maps={"color":name+".jpg","normalgl":name+"-n.jpg","arm":name+"-arm.jpg"}
        for item in maps.values():
            data=sources[item]
            assert data["license"]=="CC0-1.0" and digest(directory/item)==data["sha256"]
        manifest["surfaces"][key]=dict(maps=maps,scan="Utility",tint=tint,source=sources[maps["color"]]["source"],
                                     hashes={k:sources[k]["sha256"] for k in maps.values()})
    for name,parts in (("refinery-unit",{
          "TubeBank":("heat_exchangers",),"FeedPumps":("pumps",),"ProcessRack":("pipe_rack","rack_pipes"),
          "Ducts":("rack_pipes",),"Cooler":("air_coolers",),"Separator":("column_b","column_b_platforms")}),
          ("gas-tanks",{"Headers":("pipework",),"Receiver":("sphere_L","legs_L","stair_L","top_L")}),
          ("cash-cart",{"CabinetCart":("cash_cart_mesh","cart_lid_mesh")})):
        for label,selection in parts.items():mesh(label,name,"Utility","utility",selection)
    for label,file in (("LoadingTruck","forklift"),("Breather","steam-stack"),
                       ("Gantry","scaffolding-boarded-lift"),("Bracing","scaffolding-ground-bay")):
        mesh(label,file,"Utility","utility")
