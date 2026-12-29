"""Island soundings in metres. Flatten only the occupied pads, retain a surf shelf."""
from math import atan2, sin, cos, hypot
from strand import smooth

def height(x,y):
    r=hypot(x,y)
    a=atan2(y,x)
    radius=70.2+2.5*sin(5*a)+1.55*sin(9*a)+1.35*cos(17*a)
    depth=radius-r
    z=min(2.6,depth*.209)+4.6*(1.-smooth(r,14.,62.))
    z+=smooth(depth,1,14)*(.53*sin(x*.226+.6*sin(y*.14))+.42*cos(y*.225+x*.065)+
                           .165*sin(x*.46-y*.36)+.058*cos(x*1.34+y*.38))
    if r>92:return max(-28.,z)
    z+= (7.2-z)*(1.-smooth(hypot(x-4.,y*1.42),14.8,23.))
    for a,b,p,s in ((-63,-2.,1.45,4.2),(-40,-6,4.75,9.4),(-15,40,4.55,5.),
                    (32,16,5.38,6.1),(29,-22,5.15,5.),(20,-3,7.0,3.),
                    (-28,-34,4.,6.)):
        z+=(p-z)*(1.-smooth(hypot(x-a,y-b),s,s+6.4))
    # A steep drop into deep water beneath the ship, away from the boardwalk.
    z+=min(0.,-6.3-z)*smooth(-x,68.,74.)*(1.-smooth(abs(y),19.,28.))
    return z

def grid(ocean):
    step=.5 if ocean else .35
    pad=[step*2*i for i in range(1,19)]+[36*step+4.*i for i in range(1,14)]
    if ocean:pad.extend((89.,129.,172.,285.,440.,810.,1230.,2110.,4100.))
    n=round(86./step)
    line=[n*step+x for x in pad]
    axis=[-x for x in reversed(line)]+[i*step for i in range(-n,n+1)]+line
    return axis,axis
