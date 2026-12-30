"""Wetted limestone, a low feeder and the exposed shelf beyond the skylight."""
import json

PARTS={'ColumnJoint':'basalt-columns','ChalkSet':'limestone-boulder-set',
       'BathStair':'dungeon-stone-stairs','BathPaver':'tiled-pool-room-floor',
       'ColdCoffee':'cappuccino-cup-and-saucer','TinMug':'white-enamel-mug'}
ROCK={'Sinter':('calcite','marble_cliff_03'),'ScreePool':('flint','river_small_rocks')}


def transfer(mesh,manifest,public,folder,digest):
    # PoolArch and the steel flask have already been imported by earlier chapters.
    for key,name in PARTS.items():mesh(key,name,'springs','thermal')
    archive=public/'springs'
    def inspect(path):
        rec=json.loads((path.parent/'sources.json').read_text())[path.name]
        assert rec['license']=='CC0-1.0' and rec['sha256']==digest(path),path
        return rec
    for name,(stem,key) in ROCK.items():
        maps={'color':stem+'.jpg','arm':stem+'-arm.jpg','normalgl':stem+'-n.jpg'}
        height=key+'-height.jpg'
        rec=inspect(folder/height)
        hashes={}
        for item in maps.values():
            baked=inspect(archive/item)
            assert rec['source']==baked['source']
            hashes[item]=baked['sha256']
        manifest['surfaces'][name]=dict(source=rec['source'],directory='../springs',
            metres=rec['width_m'],maps=maps,hashes=hashes,tint=[.89,.93,.91],
            heightSource=height,heightHash=rec['sha256'])


# Samples cluster around the two throats and floor. The walk, the skylight,
# and the plain outside are the two sides of one continuous limestone shell.
def air(folder):
    import numpy as np
    from PIL import Image
    def plate(key):
        with Image.open(folder/(key+"-height.jpg")) as im:
            a=np.asarray(im.convert("L"),np.float32)/255.
        a-=a.mean()
        def at(x,y):
            return a[(2048*y).astype(np.int32)%2048,(2048*x).astype(np.int32)%2048]
        return at
    calcite,river=map(plate,('marble_cliff_03','river_small_rocks'))
    def grid(*parts):
        return np.concatenate([np.linspace(a,b,n,endpoint=False,dtype=np.float32) for a,b,n in parts])
    X=grid((-8,-3,14),(-3,24,310),(24,66,196),(66,85,45))
    Y=grid((-35,-5,89),(-5,6,134),(6,35,87))
    Z=grid((-2,7,106),(7,24,86))
    field=np.full((len(X),len(Y),len(Z)),-8.,np.float32)
    def ease(t):
        t=np.clip(t,0.,1.)
        return t*t*(3.-2.*t)
    def patch(a,b,c,d,e,f,kind):
        sl=tuple(slice(np.searchsorted(arr,i),np.searchsorted(arr,j))
                 for arr,i,j in zip((X,Y,Z),(a,c,e),(b,d,f)))
        for start in range(sl[0].start,sl[0].stop,14):
            cut=(slice(start,min(start+14,sl[0].stop)),sl[1],sl[2])
            x,y,z=(arr[s].reshape(tuple(-1 if j==i else 1 for j in range(3)))
                   for i,(arr,s) in enumerate(zip((X,Y,Z),cut)))
            out=field[cut]
            # The surface is positive on the traversable side.
            chip=.16*calcite((x+.64*y)/5.748,z/5.748)+.044*np.sin(.8*x+3.5*z+.64*y)
            sand=.067*river(x/2.9,y/2.9)+.026*np.sin(x*2.17+y*.8)
            if kind=="bath":
                # 5.36 by 4.42 m at water level, close to 18.58 square metres.
                rim=2.21-np.hypot(x*.825,y)
                shape=rim-.09*(z-1.38)**2+.11*np.sin(3.5*y+2.*x+.28*z)+chip
                floor=sand+.22*ease((-x-.64)/1.11)
                cap=4.31+.16*np.sin(x+1.2*y)-.13*x*x-.07*y*y
                # A high slot over the rounded lip of the east fall lets the
                # player mantle into the feeder without crossing the rock.
                slot=np.minimum(1.25-np.abs(y-.67),np.minimum(x-.14,2.59-x))
                deep=np.minimum(slot,np.minimum(z-sand,5.86-z))
                room=np.minimum(shape,np.minimum(z-floor,cap-z))
                # A pocket above the stairs is too shallow to stand in.
                niche=np.minimum(np.minimum(1.17-abs(x+.78),.89-abs(y+2.07)),
                                 np.minimum(z-1.86,2.86-z))
                free=np.maximum(np.maximum(deep,room),niche+chip*.34)
            elif kind=="channel":
                axis=.67+1.24*np.sin((x-6.2)*.39)*ease((x-5.)/2.)*(1.-ease((x-18.)/5.))
                floor=3.26+1.92*ease((x-4.)/18.)+sand
                throat=ease((x-5.4)/1.3)*(1.-ease((x-11.9)/1.5))
                clearance=2.62-1.28*throat+.24*np.sin(.95*x)*(1.-throat)
                portal=1.29+.53*np.sin(.45*x+.11)+1.26*ease((x-16.)/7.)
                sides=portal-abs(y-axis)-.19*(z-floor-.83)**2
                free=np.minimum(np.minimum(x-1.68,25.7-x),np.minimum(sides+chip,
                      np.minimum(z-floor,floor+clearance-.09*(y-axis)**2+.57*chip-z)))
            elif kind=="vault":
                # Warm water covers the flat floor. A sinuous mineral ridge,
                # visible in the light from above, climbs out of the water.
                t= np.clip((x-22.)/29.,0.,1.)
                axis=.67+2.33*ease(t)-4.63*np.sin(2.*np.pi*t)*np.sin(np.pi*t)
                edge=ease((1.97-abs(y-axis))/.98)*(1.-ease((x-51.)/3.))
                shelf=2.37*ease((x-23.)/22.)*edge
                floor=5.18+shelf+sand+.037*np.sin(y*1.84+x*.65)
                radius=np.hypot((x-46.)/25.93,(y-1.8)/23.07)
                wall=(1.-radius)*20.2+.73*np.sin(1.23*x+y+.12*z)+1.34*chip
                ceiling=15.88-5.28*radius**2+.66*np.sin(x*.65+y*.22)
                free=np.minimum(wall,np.minimum(z-floor,ceiling+chip*2.-z))
            elif kind=="skylight":
                radius=np.hypot(x-50.7,y-3.)
                free=np.minimum(6.26+.18*np.sin(.82*z)+chip-radius,np.minimum(z-9.,20.2-z))
            else:
                outside=19.03+sand+.048*calcite(x/5.748,y/5.748)
                free=np.minimum(z-outside,22.73-z)
                free=np.minimum(free,np.minimum(np.minimum(x+6.,81.-x),32.-abs(y)))
            np.maximum(out,free,out=out)
    patch(-4,4,-4.5,4,-1,6.9,"bath")
    patch(1,27,-6,7,2,10,"channel")
    patch(17,76,-27,31,3,18.3,"vault")
    patch(43,59,-6,12,8,22,"skylight")
    patch(-7,84,-33,33,18,23.9,"surface")
    return (X,Y,Z),field


def formations(out,folder):
    from pothole import net,write_mesh
    import numpy as np
    axes,data=air(folder)
    grid,quads=net(data,origin=(0.,0.,0.),spacing=1.)
    v=np.stack([np.interp(column,np.arange(len(axis)),axis)
                for column,axis in zip(grid.T,axes)],axis=1)
    # Remove only the temporary enclosure above the open plain. Stretch
    # its far rim beyond the playable ground so there is no visible cut.
    mid=v[quads].mean(1)
    keep=(mid[:,2]<21.7)&(mid[:,0]>-5.6)&(mid[:,0]<80.56)&(abs(mid[:,1])<31.6)
    quads=quads[keep]
    ids,indices=np.unique(quads.ravel(),return_inverse=True)
    v=v[ids]
    q=indices.reshape(-1,4)
    outside=v[:,2]>18.65
    for c,at,half in [(0,42.,33.),(1,0.,26.)]:
        d=v[:,c]-at
        v[outside,c]+=(np.sign(d)*np.maximum(abs(d)-half,0.)**3*6.)[outside]
    assert np.isfinite(v).all() and q.max()==len(v)-1
    return {'Thermocline':write_mesh(out,'Thermocline',v,q)}


def flow(out):
    import numpy as np
    from pothole import write_mesh
    def smooth(t):
        t=np.clip(t,0.,1.)
        return t*t*(3.-2.*t)
    def patch(name,x,y,z):
        v=np.stack(np.broadcast_arrays(x,y,z),axis=-1)
        q=np.arange(v.shape[0]*v.shape[1]).reshape(v.shape[:2])
        faces=np.stack((q[:-1,:-1],q[:-1,1:],q[1:,1:],q[1:,:-1]),axis=-1).reshape(-1,4)
        return write_mesh(out,name,v.reshape(-1,3),faces)
    x,t=np.mgrid[2.21:23.8:281j,-1.:1.:61j]
    centre=.67+1.24*np.sin((x-6.2)*.39)*smooth((x-5.)/2.)*(1.-smooth((x-18.)/5.))
    width=1.62+.54*np.sin(.45*x+.11)+1.41*smooth((x-16.)/7.)
    y=centre+width*t
    z=3.45+1.92*smooth((x-4.)/18.)+.34*smooth((x-19.5)/4.1)
    z+=.008*np.sin(8.3*x+1.84*t)+.009*np.sin(6.68*x+3.17*t)
    sheet=patch('Rivulet',x,y,z)
    v,u=np.mgrid[0.:1.:95j,-1.:1.:89j]
    x=2.23-.34*smooth(v*2.9)-.19*v**2+.04*np.sin(u*19.+4.*v)
    y=.67+.73*u*(.96-.21*v+.12*np.cos(4.*v))+.029*np.sin(15.*u+1.42*v)
    z=3.45-3.43*v**1.64+.063*v*np.sin(47.*u+5.*v)
    face=patch('SecondFall',x,y,z)
    first=patch('FirstFall',-.77+.68*(y-.67),-1.97+.86*(2.23-x),.055+z*.607)
    return dict(Rivulet=sheet,SecondFall=face,FirstFall=first)
