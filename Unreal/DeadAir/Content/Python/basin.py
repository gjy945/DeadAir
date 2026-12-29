"""Level 46 land survey. Coordinates and elevations here are in metres.
The terrain exported by Blender and the on-site prop survey share this datum.
"""
from math import sin,cos,hypot,exp

# centre X, Y, datum and radius of the undisturbed floor.
CAMPS=((4.,0.,.7,8.),(30.,-16.,4.6,5.6),(46.,-36.,-.9,10.),
       (77.,-6.,3.2,9.),(93.,23.,1.2,6.),(114.,24.,5.3,6.),
       (133.,-11.,7.3,7.),(156.,-9.,4.8,8.),(66.,-26.,1.8,4.),
       (54.,5.,2.4,4.),(113.,-4.,3.6,4.))
POOL=(48.,-41.)
def smooth(x,lo,hi):
    t=max(0.,min(1.,(x-lo)/(hi-lo)))
    return t*t*(3.-2.*t)
def lake(x,y):
    return hypot((x-POOL[0])*.8,(y-POOL[1])*1.23)+.26*sin(x*1.33)+.36*cos(.94*y)
def height(x,y):
    w=y+.22*x+2.1*sin(x*.062)
    bed=1.15+.021*x+1.74*sin(.107*x+.048*y)+1.03*cos(.14*w-.068*x)
    bed+=.49*sin(.248*w-.155*x)+.135*sin(.51*w+.11*x)
    # A lee slope between camp and court, with a sheltered lower channel.
    bed+=3.3*exp(-((x-55+.29*y)/10.)**2-((y+13)/16.)**2)
    bed+=3.2*exp(-((x-118-.36*y)/13.)**2-((y-6)/9.)**2)
    # Weight all nearby shelves at once. Applying the pads sequentially
    # creates a discontinuity where their falloffs meet on a walking route.
    elevation,weight=bed,1.
    for a,b,z,r in CAMPS:
        if abs(x-a)>r+31 or abs(y-b)>r+31:continue
        gap=hypot(x-a,y-b)-r
        if gap<=0:
            elevation,weight=z,1.
            break
        if gap>=31:continue
        influence=(1.-gap/31.)**2*(16./gap)**1.28
        elevation+=z*influence
        weight+=influence
    bed=elevation/weight
    if abs(x-48)<12 and abs(y+41)<9:
        bed-=1.32*(1.-smooth(lake(x,y),2.55,6.6))
    # The only break through the escarpment is a natural cleft, filled by
    # the counterweighted slab. Far ridges remain visible behind the rim.
    slot=smooth(x,140,153)*(1.-smooth(abs(y+9),2.4,5.7))
    bed=bed*(1.-slot)+slot*(4.8+smooth(x,163,183)*1.9)
    edge=max(abs(y+4)-53+2.8*sin(x*.13),-x-12+2*sin(y*.23),
             x-155-22*slot+(1.-slot)*sin(y*.145)*2)
    wall=smooth(edge,0.,8.3)
    ledge=13.4+1.4*sin(.18*x+.31*y)+1.6*sin(.09*y+.23*x)
    bed+=wall*ledge
    far=smooth(edge,8.3,53)
    floor=bed+far*(12*sin(.025*x+.038*y)+7*cos(.074*y-.018*x)+14*sin(.038*x-.026*y))
    # Beyond the playable cleft, the gorge widens into a hanging valley.
    # Keep the centre below eye level to expose the actual alpine ridgeline.
    if x>164:
        run=x-164.
        breadth=min(47.,2.25+.32*run)
        throat=abs(y+9+.048*run+.012*run*sin(.13*run))
        clear=smooth(run,0.,10.)*(1.-smooth(throat,breadth*.66,breadth+min(15.,.32*run)))
        path=4.8+.18*sin(run*.29)+.23*sin(.8*y+.17*run)+.45*smooth(run,0.,22.)
        path+=smooth(run,12.,60.)*(1.2*sin(.082*run+.16*y)+.6*cos(.28*y)-2.3)
        floor+=(path-floor)*clear
    return floor

def weights(x,y,z):
    # Sand, pebbles, red lee deposits and the dark wet margin at the spring.
    ripple=.29*sin(.84*x+.34*y)+.46*sin(.2*x+sin(y*.31))+.26*cos(.61*y)
    grit=smooth(ripple+.35*cos(x*.36-.27*y),.36,1.4)
    red=smooth(.62*sin(y*.127+.7*cos(x*.12))+.36*cos(.18*x)-.25*ripple,-.35,1.)
    wet=1.-smooth(lake(x,y),4.9,6.45)
    return grit,red,wet,1.
