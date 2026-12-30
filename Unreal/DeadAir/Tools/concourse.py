"""Source models and photographed tiling for the vaulted baths."""
import json

PARTS={k:'tiled-pool-room-'+n for k,n in {
    'BathSlab':'ceiling','BathPier':'pillar','BathWell':'pool-cell','BathRim':'pool-edge',
    'BathRiser':'pool-steps','BathAperture':'skylight-ceiling',
    'BathVault':'vaulted-ceiling','BathWall':'wall','BathChannel':'water-channel'}.items()}
PARTS.update(BathFloat='inflatable-beach-ball',BathGrille='locker-room-drain-floor',BathBench='locker-room-bench')
SETS={'CeramicBay':('rounded_square_tiled_wall',2.),'PorcelainBed':('square_tiles',2.4),'WainscotTile':('long_white_tiles',1.27)}

def transfer(mesh,manifest,public,folder,digest):
    scans=json.loads((folder/'sources.json').read_text())
    for key,label in PARTS.items():
        record=scans[label+'.glb']
        assert record['license']=='CC0-1.0' and record['source']=='https://tevy.dev/models/'+label
        # The pool kit ships with flat water at a fixed level. Retain the
        # ceramic shell so the runtime waterline also controls walkability.
        body={"BathWell":"pool_mesh","BathRiser":"steps_mesh","BathChannel":"channel_mesh"}.get(key)
        mesh(key,label,"Bath","natatorium",members=[body] if body else None)
    hd=public/'tex/hd'
    originals={r['source']:r for r in json.loads((hd/'natatorium.json').read_text())}
    for key,(stem,width) in SETS.items():
        url='https://polyhaven.com/a/'+stem
        raw=originals[url]['maps']
        channels={'color':stem+'.jpg','normalgl':stem+'-n.jpg','arm':stem+'-arm.jpg'}
        height=stem+'-height.jpg'
        for name in (*channels.values(),height):
            assert raw[name]['sha256']==digest(hd/name),name
        # Use the long white glaze already imported for the wall dadoes.
        if key=='WainscotTile':
            assert manifest['surfaces'][key]['maps']==channels
            continue
        manifest['surfaces'][key]=dict(source=url,directory='hd',maps=channels,metres=width,
            hashes={f:raw[f]['sha256'] for f in channels.values()},tint=[.87,.94,1.],
            heightSource=height,heightHash=raw[height]['sha256'])


def baths(out):
    """Single-indexed connected patches. Split where the free surfaces separate."""
    import numpy as np
    from pothole import write_mesh
    def patch(name,x0,x1,y0,y1,z,accept):
        # A ten-centimetre grid samples the shortest 2.61 m wave 26 times.
        i,j=np.mgrid[round(x0*10):round(x1*10)+1,round(y0*10):round(y1*10)+1]
        a=i*.1
        b=j*.1
        c=np.full(a.shape,z)
        xy=np.stack((a,b,c),axis=-1).reshape(-1,3)
        ids=np.arange(a.size).reshape(a.shape)
        cells=np.stack((ids[:-1,:-1],ids[:-1,1:],ids[1:,1:],ids[1:,:-1]),axis=-1).reshape(-1,4)
        centres=xy[cells].mean(axis=1)
        use=accept(centres[:,0],centres[:,1])
        indexes,local=np.unique(cells[use],return_inverse=True)
        quads=local.reshape(-1,4)
        assert np.isfinite(xy[indexes]).all() and len(indexes)==quads.max()+1
        return write_mesh(out,name,xy[indexes],quads)
    return {
        'IntakeWater':patch('IntakeWater',-7.5,19.5,-10.5,10.5,.43,
                            lambda x,y:((x> -1.5)&(x<16.5))|(np.abs(y)<1.5)),
        'LiftWater':patch('LiftWater',25.5,40.5,-7.5,6.,.43,
                          lambda x,y:(y<1.5)|(y>3.)),
        'SpillWater':patch('SpillWater',40.5,61.5,-7.5,7.5,3.12,
                           lambda x,y:np.ones(x.shape,dtype=bool))}
