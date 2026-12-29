"""Survey, Level 93. Metres throughout. The crest hides the mountain's foot."""
from math import sin,cos,hypot,exp,floor

def blend(t,a,b):
    d=min(1.,max(0.,(t-a)/(b-a)))
    return d*d*(3.-2.*d)

# Centre of the traverse and successive benches, in climbing order.
PROFILE=((-23.,-8.,-6.),(-2.,0.,0.),(9.,0.,0.),(26.,-9.,5.4),(39.,-9.,8.8),
         (54.,8.,16.2),(76.,8.,16.2),(89.,-4.,20.3),(97.,-4.,20.3),
         (115.,2.,26.7),(125.,13.,29.6),(134.,13.,29.6),(149.,-8.,34.4),
         (168.,-8.,34.4),(183.,7.,39.9),(199.,15.,45.),(205.,15.,45.),
         (218.,0.,49.1),(225.,0.,49.1),(258.,0.,-29.))
def station(x):
    for (a,y,z),(b,v,w) in zip(PROFILE,PROFILE[1:]):
        if x<=b:
            f=blend(x,a,b)
            return y+(v-y)*f,z+(w-z)*f
    return 0.,-29.

def plank(x):
    return 16.2-1.04*(1.-min(1.,abs(x-65.)/7.68)**2)

def height(x,y):
    mid,base=station(x)
    dist=abs(y-mid)
    # Broad moraine above the tree line. Reserve three small plateaux for
    # loose equipment. The receiver is directional on the whole slope.
    near=blend(x,-6.,-2.)*(1.-blend(x,8.,12.))
    near=max(near,blend(x,48.,53.)*(1.-blend(x,76.,85.)),
             blend(x,85.,89.)*(1.-blend(x,96.,101.)),
             blend(x,119.,124.)*(1.-blend(x,134.,140.)),
             blend(x,145.,149.)*(1.-blend(x,168.,174.)),
             blend(x,193.,199.)*(1.-blend(x,205.,211.)),blend(x,214.,218.))
    roll=.33*sin(x*.33+y*.17)+.24*sin(y*.4-.17*x)+.068*cos(y*.92+.43*x)
    bed=base+roll*(1.-near)
    # The traverse bends across a shelf. Upwind cliffs catch the last
    # light, and the lee side falls away to a distant bank of cloud.
    edge=dist-(23.+3.6*sin(.109*x)+2.87*cos(.19*x+.37*y))
    hard=blend(edge,0.,12.)
    far=blend(edge,4.,67.)
    ridge=17.+4.4*cos(.16*y+.28*x)+2.6*sin(.46*y-.078*x)
    ridge+=1.37*sin(x*.91+y*.81)+.62*sin(1.73*x-.8*y)
    left=y<mid
    bed+=hard*(ridge if left else -.73*ridge)
    bed+=far*(22.*sin(.053*x+.031*y)+14.*cos(.069*y-.017*x)-28.)
    # A real fissure across the mountain: both edges meet the scanned
    # timber deck and curl away from it outside the two post pairs.
    delta=y-8.
    k=blend(abs(delta),1.37,15.)
    gap=abs(x-65.+k*(2.3*sin(.27*y)+.46*cos(.91*y)))
    drop=1.-blend(gap,4.63,7.68+k*1.42)
    bed-=drop*(23.6+2.23*sin(.31*y)+1.2*cos(.91*x))
    # The glacier has two parallel lanes. Fixed shoulders and a middle
    # spine use the same datum as the moving blocks on either side.
    slot=min(abs(y+3.8),abs(y+12.2))
    ice=blend(x,146.1,151.)*(1.-blend(x,165.,169.9))
    bed+=ice*blend(slot,1.92,3.53)*(7.2+1.14*cos(.62*x+.23*y))
    # A rock apron at the top runs under the first timbers of Level 63.
    if x>221.:
        lip=blend(x,222.4,238.)
        bed-=lip*(29.+2.*sin(.25*y))
    return bed

def packed(x,y,z):
    mid,_=station(x)
    scour=sin(.71*x+.34*y)+.58*cos(.29*x-.73*y)+.15*sin(y*1.9+.7*x)
    # Packed snow close to the used traverse. No continuous trail through
    # the three avalanche-beacon sites that would give the right one away.
    path=abs(y-mid-.6*sin(.41*x)-1.4*sin(.13*x))
    trail=(1.-blend(path,.24,1.7))*(1.-blend(x,9.,19.)+blend(x,47.,54.))
    blue=blend(x,133.,150.)*(1.-blend(x,166.,178.))
    return blend(scour,-.91,.94),trail,blue,1.

def axes():
    def axis(lo,hi):
        rim=[i*.72 for i in range(1,31)]+[21.6+3.6*i for i in range(1,95)]
        return [lo-t for t in reversed(rim)]+[i*.32 for i in range(round(lo/.32),round(hi/.32)+1)]+[hi+t for t in rim]
    # Sample both bridge landings exactly, including the last timber.
    xs=axis(-16.,249.6)
    xs=sorted([x for x in xs if min(abs(x-57.32),abs(x-72.68))>.13]+[57.32,72.68])
    return xs,axis(-50.24,48.)

def staged_path():
    return ((2.,0.),(7.,0.),(23.,-14.),(40.,-19.),(37.,1.),(47.,1.),(54.,8.),(57.32,8.),
            (72.68,8.),(76.,8.),(89.,-5.),(87.,-15.),(87.,-9.),(94.,-4.),(114.,2.),
            (125.,8.),(128.,11.),(137.,11.),(147.,-5.),(150.,-3.8),(166.,-3.8),(171.,-7.),
            (184.,7.),(200.,14.),(203.,13.),(218.,0.),(222.,0.))
