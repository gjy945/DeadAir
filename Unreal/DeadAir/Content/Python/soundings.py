"""Topography in metres. Shelter slopes away to a wreck, channel and submerged arch."""
from math import exp, sin, cos, hypot, atan2
def knoll(x,y,cx,cy,w,d):
    return exp(-((x-cx)/w)**2-((y-cy)/d)**2)

def height(x,y):
    # Short horizontal transects in place of empty open ocean between depths.
    z=-75.5+1.9*sin(.16*x+.29*y)+1.1*cos(.37*y-.22*x)+.34*sin(.98*x+.19*y)+.09*cos(x*4.2+y*1.8)
    z+=48.*knoll(x,y,43.,9.,18.,25.)
    z+=9.*knoll(x,y,23.,10.,10.,21.)+8.4*knoll(x,y,-15.,-6.,14.,13.)
    r=hypot((x-19.)*.84,(y+12.)*1.16)
    z=max(z,1.24-1.55*max(r-4.8,0.)**1.36+.21*cos(x*2.)+.27*sin(y*1.65))
    if r<7.35:
        # The crown must stay dry under the armchair. Outside it, follow
        # alternating shelves instead of a circular waterline.
        a=atan2(y+12.,x-19.)
        q=r+.36*sin(3.*a+.7)+.23*sin(7.*a)+.13*cos(11.*a)
        shingle=1.25-.61*max(q-3.36,0.)**1.24+.105*sin(3.6*x+y)*cos(y*2.1)
        edge=min(1.,max(0.,(r-5.82)/1.53))
        z=shingle*(1.-edge)+z*edge
        if r<3.15:z=1.25+.064*sin(x+y*2.)
    if x< -8. and x> -34. and abs(y+6.)<6.:
        # Keep the legs of the actual cave scan buried.
        mask=min(1.,(-x-8.)*.33,(x+34.)*.33,(6.-abs(y+6.))*.5)
        z+=(-67.84+.14*sin(x*.62)-z)*mask
    return z

def grid(ocean):
    # Preserve the high-frequency shelf at the island, extend to the horizon.
    def axis(center):
        step=.36 if ocean else .285
        n=round(63/step)
        extra=[n*step+2*i for i in range(1,26)]+[128,162,206,260,335,458,628]
        return [center-x for x in reversed(extra)]+[center+step*i for i in range(-n,n+1)]+[center+x for x in extra]
    return axis(9),axis(0)
