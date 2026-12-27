"""Level 1. All positions are centimetres, Z is the bottom of a prop."""
from math import atan2, degrees, hypot

START=(330, 2120, 96)
# Static emergency lamps. The moving work lamp rides above the cage.
REFUGES=[(710,2480),(1840,870),(2990,3210),(4530,1760),(4990,2060)]
# device, model, position, yaw. Brake is on the upper landing.
STATIONS={
    "Starter":("Generator",(680,2390,0),-35),
    "Diverter":("CabinetSwitch",(1570,1650,92),0),
    "Dispatch":("ToolCart",(1470,2410,0),180),
    "Repair":("Toolbox",(2630,2305,79),180),
    "Catcher":("CabinetSwitch",(3550,735,92),0),
    "Brake":("RelayBox",(4670,2600,240),90),
    "Exit":("CabinetSwitch",(5740,1850,110),90)
}
PROPS=[
    ("Compressor",515,2730,0,-12),("Wheel",485,2810,0,68),
    ("Toolbox",584,2540,0,19),("Barrel",860,3050,0,15),
    ("Barrel",987,3060,0,-14),("Box",960,2930,0,21),
    ("Rack",530,690,0,90),("Rack",530,790,0,90),
    ("Box",610,780,0,6),("Trolley",835,1090,0,-24),
    ("Suitcase",1205,695,0,7),("Waste",760,1490,0,90),
    ("Cabinet",1660,3090,0,180),
    ("Rack",1970,2960,0,90),("Rack",1970,3060,0,90),
    ("Compressor",2210,3250,0,80),("Wheel",2350,3240,0,35),
    ("Desk",2630,2305,0,180),("Lamp",2705,2310,79,190),
    ("Trolley",2780,430,0,8),("Box",2920,384,0,32),
    ("Rack",3010,1250,0,0),("Rack",3110,1250,0,0),
    ("Barrel",3230,1220,0,11),("Barrel",3238,1310,0,-11),
    ("Cabinet",3840,730,0,0),("ToolCart",3800,1060,0,-87),
    ("Rack",4170,1320,0,90),("Box",4070,1350,0,10),
    ("Toolbox",4820,2860,240,-17),("Barrel",4880,2890,0,3),
    ("Cabinet",5410,2360,0,180),("Wheel",5520,2360,0,65),
    ("Barrel",5550,1740,0,5),("Box",5680,1710,0,24)
]
RAMP_RUN=1200
RISE=240
# Start with the ramp's upper face flush to the floor and end at the brake platform.
ANGLE=degrees(atan2(RISE,RAMP_RUN))
LENGTH=hypot(RAMP_RUN,RISE)

def architecture():
    # mat, centre, dimensions, pitch, dynamic tag
    def block(m,p,s,pitch=0,tag=None):
        return m,p,s,pitch,tag
    for x in range(300,5400,600):
        for y in range(300,3600,600):
            yield block("BayFloor",(x,y,-12),(600,600,24))
            yield block("Poured",(x,y,652),(600,600,24))
    yield block("Poured",(0,1800,320),(32,3600,640))
    yield block("Poured",(5200,1000,320),(32,2000,640))
    yield block("Poured",(5200,2950,320),(32,1300,640))
    for y in (0,3600):
        yield block("Masonry",(2600,y,320),(5200,32,640))
    # Open loading throat. The only shutter actually moves.
    yield block("Poured",(5200,2150,500),(32,300,280))
    yield block("Shutter",(5200,2150,180),(18,300,360),0,"BayDoor")
    yield block("BayFloor",(5600,2150,-12),(400,1000,24))
    yield block("Poured",(5500,2150,384),(600,1000,48))
    yield block("Poured",(5800,2150,180),(30,1000,360))
    for y in (1650,2650):
        yield block("Rail",(5500,y,180),(600,30,360))
    # Paired flanges around the gantry web; a second line bends around the outage.
    for x,y,w,d in [(2900,2100,4100,14),(1950,1550,14,1100),
                    (2750,1000,1600,14),(3550,1550,14,1100)]:
        yield block("Rail",(x,y,506),(w,d,32))
        for z in (488,524):
            yield block("Rail",(x,y,z),(w+17,d+17,5))
    for x in (1050,2350,4000,4920):
        yield block("Poured",(x,1800,594),(52,3600,92))
        for y in (590,1510,2800):
            if y==2800 and x>=4000:continue
            yield block("Poured",(x,y,275),(64,64,550))
            yield block("Rail",(x,y,30),(80,80,60))
    for x,y,w,d in [(1520,1565,350,100),(3500,650,315,100),(2510,2920,90,550),
                    (1220,1030,90,550),(3100,1660,620,85),(4500,1240,520,80)]:
        yield block("Masonry",(x,y,185),(w,d,370))
        yield block("Poured",(x,y,376),(w+6,d+6,12))
    for x,y in [(1570,1650),(3550,735)]:
        yield block("Rail",(x,y,46),(26,28,92))
    yield block("Rail",(3902,2780,110),(LENGTH,270,20),ANGLE)
    yield block("Rail",(4720,2780,228),(440,470,24))
    for x in (4530,4900):
        for y in (2575,2985):
            yield block("Rail",(x,y,108),(22,22,216))
    for y in (2649,2911):
        for j in range(6):
            yield block("Rail",(3300+j*240,y,47+j*48),(6,6,94))
        yield block("Rail",(3900,y,215),(LENGTH,7,7),ANGLE)
    for y in (2550,3010):
        for x in (4530,4730,4930):
            yield block("Rail",(x,y,292),(6,6,104))
        yield block("Rail",(4720,y,344),(430,7,7))
    # Hanging work cage travels clear of a standing player's head.
    for z in (320,460):
        yield block("Rail",(850,2100,z),(172,126,10),0,"Load")
    for x in (776,924):
        for y in (2048,2152):
            yield block("Rail",(x,y,390),(7,7,140),0,"Load")
    yield block("Rail",(850,2100,474),(29,32,22),0,"Load")

def check():
    assert len(STATIONS)==7 and len(REFUGES)==len(set(REFUGES))
    assert 0<ANGLE<40 and RISE==STATIONS['Brake'][1][2]
    assert {row[4] for row in architecture()}=={None,'Load','BayDoor'}
    for _,point,_ in STATIONS.values():
        x,y,z=point
        assert 0<x<5800 and 0<y<3600 and z<400
    return len(list(architecture()))
