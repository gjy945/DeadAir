"""Level 48 land survey. Metres, +Y toward the sea. One bed for Chaos, sand and surf."""
from math import sin,cos,hypot,exp

def smooth(x,lo,hi):
    k=max(0.,min(1.,(x-lo)/(hi-lo)))
    return k*k*(3.-2.*k)

def height(x,y):
    # Two gently shelving coves. The beach runs on past both headlands.
    drift=(1.-smooth(abs(x),103,180))*(1.1*sin(.12*x)+.64*sin(.33*x-.19*y)+.27*sin(.65*x+.37*y))
    line=y+drift
    z=.19-line*.094+.145*sin(.19*x+.17*y)*sin(.33*y)+.028*sin(.91*x+.74*y)
    z+=.29*sin(.31*x-.09*y)*smooth(-line,6,22)
    z-=smooth(y,15,53)*4.5
    z+=smooth(-y,34,67)*(9.1+3.6*sin(.087*x)+1.4*cos(.42*y))
    z+=smooth(abs(x),103,128)*(12.2+6*sin(.087*x+.08*y))*(1.-smooth(y,1,25))
    if y>34:return max(-24.,z)
    # The two workshop floors, veranda, signal and cradle stand on level pads.
    for a,b,h,r in ((-92,-30,3.15,10.8),(-82,-8,1.04,4.4),(-44,-3,.52,3.5),
                    (68,-27,2.91,9.6),(79,-5,.66,4.),(48,-4,.51,4.)):
        z+=(h-z)*(1.-smooth(hypot(x-a,y-b),r,r+4.3))
    # Dredged slip, kept below the keel even at the bottom of the ebb.
    if 74.<x<84. and y> -3.:
        fairway=(1.-smooth(abs(x-79.),1.42,4.6))*smooth(y,-3.,2.)*(1.-smooth(y,12.,23.))
        z+=min(0.,-1.49-z)*fairway
    if abs(x)<46:
        # A narrow rock cut separates the two sides of the cable bridge.
        # No barrier planes. Walk below it on the tidal flat or climb to the winch.
        ridge=(1.-smooth(abs(x),17.5,45.))*(1.-smooth(y,3.,6.))
        summit=7.6+smooth(abs(y+24),4.,10.)*(2.6+.95*sin(.32*x)+.67*cos(.41*y))
        z+=(summit-z)*ridge
        # Drift sand collects around both ends of the cliff, leaving a
        # shallow ramp out of the tidal flat instead of a vertical seam.
        if abs(x)>27. and y> -10.:
            ledge=smooth(abs(x),27.,38.)*smooth(y,-10.,3.)
            z+=(.18-.073*y+.057*sin(.56*x-.16*y)-z)*ledge
        groove=(1.-smooth(abs(x),6.5,8.5))*(1.-smooth(y,2.,7.))
        z+=(-.3-.043*y+.05*cos(.5*y)-z)*groove
        ledge=(1.-smooth(abs(x),31.,43.))*smooth(y,5.,8.)*(1.-smooth(y,13.,21.))
        z+=(-.19+.074*sin(.49*x)+.058*cos(.73*y+.3*x)-z)*ledge
        # Sandstone lips of the high crossing.
        if 7.5<abs(x)<19.:z+=(7.6-z)*smooth(abs(x),7.5,8.5)*(1.-smooth(abs(y+24.),2.4,4.))
    return max(-24.,z)

def axis(lo,hi,step):
    apron=[step*2*i for i in range(1,21)]+[step*40+4*i for i in range(1,91)]
    return [lo-x for x in reversed(apron)]+[lo+step*i for i in range(round((hi-lo)/step)+1)]+[hi+x for x in apron]

def grid(ocean):
    if ocean:
        def wide(a,b):
            pad=[.85*i for i in range(1,32)]+[26.35+2.*i for i in range(1,61)]
            pad.extend([146.35+6.*i for i in range(1,46)]+[440.,545.,750.,1120.,1740.,2700.,4150.])
            return [a-x for x in reversed(pad)]+[a+.5*i for i in range(round((b-a)*2)+1)]+[b+x for x in pad]
        # Only the seaward side of the sheet extends to the horizon.
        return wide(-120,136),[y for y in wide(-16,88) if y>=-70]
    return axis(-134,134,.5),axis(-70,38,.5)
