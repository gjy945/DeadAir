"""Metres. The camera, two houses and the ends of the walk have level footings."""
from math import sin,cos,pi

def ease(x,a,b):
    t=min(1.,max(0.,(x-a)/(b-a)))
    return t*t*(3.-2.*t)

def height(x,y):
    bank=ease(abs(y),16,39)
    hump=ease(x,32,46)*2.4
    foothills=bank*(4.1+2.3*sin(x*.16+y*.063)+1.78*cos(y*.28-x*.07))
    near=(hump+foothills)*(1-ease(x,51,71))
    far=max(ease(abs(y),31,63),ease(x,54,84),ease(-x,5,26))
    return near+far*(3.5+6.*sin(.087*x+.047*y)+3.7*cos(.16*y-.015*x)+2.32*sin(.12*y+.14*x))-ease(x,51,73)*13

def path(x,y):
    p=1.-ease(abs(y-1.32*sin(x*.18)),1.4,2.18)
    plaza=1.-ease(((x-7.5)**2+y*y)**.5,4.9,5.7)
    links=[1.-ease(abs(x-a),.95,1.52) for a in (16.,27.) if -2<=y*(-1 if a==16. else 1)<=9]
    return max(p,plaza,*links)*(1.-ease(x,47,51))*(1.-ease(-x,5,12))
