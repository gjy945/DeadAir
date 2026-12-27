"""Transfer the licensed idle take and animate its own four weight-bearing limbs."""
from math import pi, cos, sin, sqrt
from mathutils import Vector, Quaternion


def stride(rest, phase, running):
    # The imported Grimhound has asymmetric wrists, feet and poles. Keep the
    # wrist-to-toe transform of each leg. Do not mirror one side over the other.
    pose=[]
    angle=phase*2*pi
    drop=.053 if running else .016
    heave=Vector((.023*sin(angle),0,-drop+.027*cos(2*angle)))
    bend=Quaternion((1,0,0),.12 if running else .028)
    centre=rest[5][0]
    for i,(point,_) in enumerate(rest):
        if i<2:
            pose.append((point.copy(),Quaternion()))
            continue
        weight=.78 if i>=45 else 1.
        delayed=angle-(.82 if 6<=i<=16 else 0.)
        turn=Quaternion((0,0,1),weight*.061*sin(delayed))
        pitch=Quaternion((1,0,0),.053*cos(2*delayed))
        rot=turn @ pitch @ bend
        pos=centre+heave+rot @ (point-centre)
        pose.append((pos,rot))

    # Diagonal walk, then a staggered front and rear pair at speed.
    for root, end, walk, bound in ((17,28,0.,.02),(31,42,.5,.18),
                                    (46,51,.5,.55),(55,60,0.,.71)):
        front=root<45
        t=(phase+(bound if running else walk))%1.
        contact=.34 if running else .53
        length=(1.75 if front else 1.54) if running else (.98 if front else .89)
        if t<=contact:
            travel=(t-.5*contact)*length
            lift=0.
        else:
            u=(t-contact)/(1.-contact)
            travel=contact*length*(.5-u*u*(3.-2.*u))
            lift=(.198 if running else .098)*sin(pi*u)**2
        a,b,c=(rest[root+i][0] for i in range(3))
        hip=pose[root][0]
        target=c+Vector((0,travel,lift))
        axis=(target-hip).normalized()
        pole=b-(a+c)*.5
        pole=(pole-axis*pole.dot(axis)).normalized()
        upper,lower=(b-a).length,(c-b).length
        span=min((target-hip).length,upper+lower-.001)
        project=(upper*upper-lower*lower+span*span)/(2*span)
        elbow=hip+axis*project+pole*sqrt(max(0.,upper*upper-project*project))
        foot=hip+axis*span
        pose[root]=(hip,(b-a).rotation_difference(elbow-hip))
        pose[root+1]=(elbow,(c-b).rotation_difference(foot-elbow))
        for i in range(root+2,end):
            pose[i]=(rest[i][0]+foot-c,Quaternion())
        for i in range(end,end+3):
            q=pose[root][1]
            pose[i]=(hip+q @ (rest[i][0]-a),q)
    return pose
