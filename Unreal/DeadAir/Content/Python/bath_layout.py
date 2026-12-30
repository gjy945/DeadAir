"""Meters in the same basis as DABath. The two currents join at the same half landing."""
def shell(part):
    apertures=[]
    def bed(x,y,z,dx=3.,dy=3.):
        part("BathPaver",x,y,z-.022,s=(dx/3.,dy/3.,1.),solid=True,mat="PorcelainBed")
    def roof(x,y,z,light=False,vault=False):
        kind="BathAperture" if light else "BathVault" if vault else "BathSlab"
        part(kind,x,y,z,90. if vault else 0.,mat="CeramicBay")
        if light:apertures.append((x,y,z))
    def wall(x,y,z,h=4.05,across=False,opening=False,span=3.):
        part("PoolArch" if opening else "BathWall",x,y,z,90. if across else 0.,
             (span/3.,1.,h/4.05),solid=True,mat="CeramicBay")
    def post(x,y,z,h):
        part("BathPier",x,y,z,s=(1.,1.,h/4.05),solid=True,mat="WainscotTile")
    def steps(x,y,z,length,count,sign):
        # Each section has a landing and THREE .20 m treads. Handrails
        # extend well above .62 m and don't contribute to the rise.
        for i in range(count):
            part("BathRiser",x+(i+.5)*length*sign/count,y,z+i*.675-.0225,-90.*sign,
                 (1.,length/count/3.,1.125),solid=True,mat="PorcelainBed")
    # White arch glimpsed through the steam in the last spring.
    for x in (-6.,-3.):
        bed(x,0.,0.)
        for sign in (-1,1):wall(x,1.5*sign,0.)
        roof(x,0.,4.05,vault=True)
    wall(-7.5,0.,0.,5.75,across=True)
    for y in range(-9,10,3):
        wall(-1.5,y,0.,across=True,opening=y==0)
        wall(-1.5,y,4.05,across=True)
        if y:wall(16.5,y,0.,8.1,across=True)
        wall(10.5,y,0.,across=True,opening=abs(y)==6)
        wall(10.5,y,4.05,across=True)
        for x in range(0,16,3):
            bed(x,y,0.)
            roof(x,y,8.1,(x,y) in ((0,3),(6,-6),(12,0),(15,6)),abs(y)==9)
    for side in (-1.,1.):
        for x in range(0,16,3):wall(x,side*10.5,0.,8.1)
        for x in (-1.5,16.5):
            wall(x,9.*side,8.1,1.72,True)
        for x,y in ((1.5,4.5),(7.5,1.5),(7.5,7.5),(13.5,1.5)):
            post(x,side*y,0.,8.1)
        for x in (18.,21.):wall(x,1.5*side,0.,8.1)
    steps(16.5,0.,0.,6.,4,1)
    for x in (18.,21.):roof(x,0.,8.1,light=x==21.)
    # Raised threshold. The return lane descends into a flooded siphon.
    # The floating pallet on the other side stays in the high chamber.
    for y in range(-6,7,3):
        bed(24.,y,2.7)
        roof(24.,y,8.1,light=y==3)
        if y:wall(22.5,y,2.7,5.4,True)
    for side in (-1.,1.):wall(24.,side*7.5,2.7,5.4)
    steps(31.5,4.5,-.675,6.,5,-1)
    steps(34.5,4.5,-.675,6.,5,1)
    bed(33.,4.5,-.675)
    part("BathSlab",33.,4.5,.645,solid=True,mat="WainscotTile")
    for x in range(27,40,3):
        for y in (3.,6.):wall(x,y,-.675,8.775)
        for y in (-6.,-3.,0.):
            bed(x,y,-.675)
            roof(x,y,8.1,(x,y) in ((27,-6),(33,-3),(39,0)))
        wall(x,-7.5,-.675,8.775)
        wall(x,1.5,-.675,8.775)
        roof(x,4.5,8.1,light=x in (27,39))
    for x in (25.5,40.5):
        wall(x,-3.,-.675,3.375,True,span=9.)
        wall(x,2.25,2.7,5.4,True,span=1.5)
        wall(x,6.75,2.7,5.4,True,span=1.5)
    for y in (-6.,-3.,0.,3.,6.):
        for x in range(42,61,3):
            bed(x,y,2.7)
            roof(x,y,8.1,(x,y) in ((42,-3),(51,3),(60,-3)),y==0)
        wall(61.5,y,2.7,5.4,True,y==0)
    for x in (40.5,61.5):
        wall(x,0.,8.1,1.72,True)
    for side in (-1.,1.):
        for x in range(42,61,3):wall(x,7.5*side,2.7,5.4)
        for x in (46.5,52.5,58.5):post(x,side*3.,2.7,5.4)
    return apertures
