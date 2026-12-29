"""The lower photic cavern and its canopy. Keep Chapter 8 plants and beech shared."""
import json

TREES={'SilverPoplar':'aspen','KneeCypress':'bald-cypress','SnagTree':'spooky-tree'}
RUINS={'WaterCourt':'jungle-temple-altar','RainDrum':'jungle-temple-ruin-column-broken',
       'RainPass':'jungle-temple-ruin-doorway','RainFoot':'jungle-temple-ruin-steps',
       'RainWing':'jungle-temple-ruin-wall-broken','ScoopPail':'old-oak-bucket'}
WET={'GiantBark':'metasequoia_bark','ClutchRoots':'roots','WetDuff':'mud_forest'}


def transfer(mesh,manifest,folder,digest):
    for k,v in {**TREES,**RUINS}.items():
        mesh(k,v,"garden","arboretum")
    records=json.loads((folder/"sources.json").read_text())
    def check(name):
        rec=records[name]
        assert rec["license"]=="CC0-1.0" and rec["sha256"]==digest(folder/name),name
        return rec["sha256"]
    for tag,name in WET.items():
        maps={"color":name+"-color.jpg","arm":name+"-arm.jpg","normalgl":name+"-normal.jpg"}
        rec=records[maps["color"]]
        manifest["surfaces"][tag]=dict(source=rec["source"],maps=maps,metres=rec["width_m"],
            hashes={v:check(v) for v in maps.values()},tint=[.89,.87,.82],scan="Garden",
            heightSource=name+"-height.jpg",heightHash=check(name+"-height.jpg"))

# Dimensions in metres, in the same axes as the player. Incidental relief
# comes from the height plates of the corresponding material, not a normal bake.
def landforms(out,folder):
    import numpy as np
    from PIL import Image
    from pothole import write_mesh
    rng=np.random.default_rng(230027)
    def plate(name):
        with Image.open(folder/(name+"-height.jpg")) as f:
            tile=np.asarray(f.convert("L"),np.float32)/255.
        tile-=tile.mean()
        def sample(x,y):
            return tile[(2048*y).astype(int)%2048,(2048*x).astype(int)%2048]
        return sample
    wood,root,soil=map(plate,WET.values())
    parts={}
    def field(key,x,y,z,flip=False,wrap=False):
        p=np.stack(np.broadcast_arrays(x,y,z),axis=-1)
        v=p.reshape(-1,3)
        ij=np.arange(len(v)).reshape(p.shape[:2])
        if wrap:ij=np.concatenate([ij,ij[:,:1]],axis=1)
        f=np.stack((ij[:-1,:-1],ij[:-1,1:],ij[1:,1:],ij[1:,:-1]),axis=-1).reshape(-1,4)
        parts.setdefault(key,[]).append((v,f[:,::-1] if flip else f))
    def ramp(v):
        f=np.clip(v,0.,1.)
        return f*f*(3-2*f)
    def arc(n):return np.arange(n).reshape(1,-1)*(np.pi*2/n)
    x,y=np.mgrid[-19:94:529j,-49:49:461j]
    inlet=np.hypot((x-39.5)/13.7,y/10.1)
    rise=ramp(np.maximum(abs(y)-29.,np.maximum(-5.-x,x-68.))/13.)
    ledge=ramp((x-5.)/8.3)*ramp((21.-x)/6.)*ramp((7.5-abs(y))/4.)
    tide=1.61*ramp((1.19-inlet)*1.78)
    rough=.106*soil(x/2.35,y/2.35)+.063*np.sin(y*1.53+x*.57)+.04*np.cos(y*.46-x*.54)
    floor=.94*ledge-tide+rise*(5.48+2.5*np.sin(.34*x+.22*y))+rough*(1.-.87*ledge)
    field("WetBed",x,y,floor)
    x,y=np.mgrid[52.94:92:267j,-38:38:421j]
    relief=.088*root(x/1.67,y/1.67)+.035*np.sin(.8*x+1.6*y)
    field("CrownBank",x,y,19.+relief+2.9*ramp(np.maximum(x-78.,abs(y)-29.)/8.8))
    # The fascia and its underside close the overhanging bank. The control
    # line of each sky basket enters it above rather than through the cliff.
    z,y=np.mgrid[-3:19:122j,-38:38:368j]
    s=ramp((18.88-z)/5.7)
    field("Scarp",52.96+s*(1.74+2.75*np.sin(y*.31+z*.33)+1.53*wood(.18*y,.18*z)),y,z,False)
    # Walkable buttress roots. Wide tops and irregular cambium on the flanks.
    for side in (-1,1):
        a=np.linspace(7.,58.,287)[:,None]
        t=arc(76)
        u=np.clip((a-9.)/42.,0.,1.)
        base=.03+19.*u
        centre=side*(25.4+1.48*np.sin(.136*(a-10.)))
        radius=3.65+.46*np.cos(.33*a)+.42*np.sin(3*t+a*.14)
        c=np.cos(t)
        folds=.18*wood(a/1.94,2.2*t)+.17*np.sin(11*t+.63*a)+.058*np.sin(21*t-.39*a)
        y=centre+np.sin(t)*(radius+folds)
        z=base+.04*np.sin(a*1.1)+2.47*(c-1)+folds*(1.07-.98*np.maximum(c,0))
        field("ArchRoots",a,y,z,False,True)
    # Carved heartwood sluice, with a truly concave cross-section and no
    # change of scene. The player can always take the longer root path back.
    x,y=np.mgrid[27.5:55.9:237j,-2.25:2.25:61j]
    z=.05+19.*ramp((x-27.5)/25.4)
    field("Spillway",x,y,z+.19*y*y+.11*wood(x/1.94,y/1.94))
    # Enclosing bole with a raised skylight. The canopy lights enter through
    # the hollow crown, not an emissive plane.
    t=arc(377)
    z=np.linspace(-9.,61.,221)[:,None]
    rad=1.+.055*np.sin(t*13+z*.16)+.018*np.sin(t*39-z*.27)+.09*wood(t*7,z*.053)
    field("Heartwood",36.+66.*np.cos(t)*rad,52.8*np.sin(t)*rad,z,False,True)
    q=np.linspace(0.,1.,154)[:,None]
    r=11.8+67.*q+1.5*np.sin(11*t+q*3.)+3.19*wood(t*4.4,q*3.15)
    field("VaultLeaf",36.+r*np.cos(t),-4.+.84*r*np.sin(t),56.-13.*q+4.*np.sin(t*7.+q*3.),True,True)
    # Root-straps and the deep grooves of the load-bearing trees. Their
    # open ends are buried in the deck or in the roof.
    for cx,cy,size,base in ((-5.,5.,5.,-3.),(3.,-14.,3.5,-4.),(17.,12.,4.,-3.),
                            (30.,-15.,5.2,-4.),(38.,16.7,3.7,-4.),(47.,-34.,7.,-5.),
                            (59.,-6.8,2.4,-3.),(66.,26.,3.44,-3.),(77.,-11.,4.,-3.),
                            (84.,7.,3.8,-4.),(84.,-26.,6.,-3.),(8.,38.,6.,-5.)):
        z=np.linspace(base,63.,179)[:,None];t=arc(103)
        angle=rng.uniform(0,6.28)
        flare=np.exp(-abs(z-(19. if cx>54. else 0.))*.43)
        ridges=.16*np.cos(t*6+z*.17+angle)+.061*np.sin(13*t-.23*z)+.028*np.cos(36*t+.1*z)
        radius=size*(1.02-z*.005+ridges+.52*flare*(1.+np.cos(5*t+angle))*.5)+.38*wood(t*2.5,z*.25)
        field("Pillars",cx+radius*np.cos(t)+.68*np.sin(z*.22+angle),
              cy+radius*np.sin(t)+.55*np.sin(z*.17-angle),z,True,True)
    # Irregular overhead arches interlace different trunks.
    for i in range(24):
        u=np.linspace(0.,1.,128)[:,None]
        t=arc(38)
        x0=rng.uniform(-10.,79.)
        drift=rng.uniform(-24.,24.)
        peak=rng.uniform(38.,53.)
        w=rng.uniform(.36,1.92)
        r=w*(1.+.14*np.sin(t*7+u*14)+.24*np.sin(4.*u+3.1*i)+.21*wood(t*1.16,u*15.))
        field("Boughs",x0+drift*u+3.4*np.sin(4.1*u+i)+r*np.cos(t),-54.+110.*u,
              peak+5.6*np.sin(7.*u-.38*i)+r*np.sin(t),False,True)
    records={}
    for name,pieces in parts.items():
        v,f=[],[]
        n=0
        for pts,quads in pieces:
            v.append(pts)
            f.append(quads+n)
            n+=len(pts)
        records[name]=write_mesh(out,name,np.concatenate(v),np.concatenate(f))
    return records
