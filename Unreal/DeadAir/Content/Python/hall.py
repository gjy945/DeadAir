"""Level 0 — the night exchange. Horizontal plan in 2.4 m bays. +X east, +Y south."""
from collections import deque
from pathlib import Path
import re

CELL, HEIGHT = 240, 336
PLAN = (
    "#######################",
    "#.....#.........#..=.G#",
    "#.##..#.###.##..#..####",
    "#..#......#..#........#",
    "#..###..#.#..####..##.#",
    "#.......#.#.........#.#",
    "###.##..#.####..##..#.#",
    "#....#..#.......#...#.#",
    "#.##.#..#####.###.#...#",
    "#..#....#.....#...###.#",
    "#..####.#.###.#.#.....#",
    "#.......#...#...#.###.#",
    "##..#.###.#.#####..#..#",
    "#...#.....#........#..#",
    "#######################",
)
START = (2,13)
# Fixed to a real wall. The mounting normal faces into the room.
DEVICES = {
    "Call": (4,11,0,-1,"Phone",124),
    "Breaker": (10,9,0,-1,"RelayBox",69),
    "Recorder": (11,11,1,0,"Tape",80),
    "West": (1,3,-1,0,"Phone",115),
    "East": (19,5,1,0,"Phone",115),
    "Seam": (19,1,-1,0,"Paper",0),
    "Gate": (21,1,1,0,"RelayBox",74),
}
# key, bay, local cm, azimuth
DRESSING = [
    ("Suitcase",3,13,-22,94,174),
    ("Waste",6,11,0,83,0),("Box",6,11,87,22,11),
    ("Cabinet",7,9,78,0,90),("Trolley",4,5,-13,-50,5),
    ("Box",3,5,21,-81,15),("Box",3,5,73,-76,-4),
    ("Desk",2,1,-6,-67,0),("TV",2,1,33,-77,-12),
    ("Lamp",2,1,-64,-70,21),("Cabinet",5,2,78,3,90),
    ("Bench",9,3,68,3,90),("Cabinet",11,12,78,0,90),
    ("Desk",11,11,67,0,90),("Lamp",11,11,81,54,72),
    ("Box",11,11,11,-82,4),("Box",9,11,-76,-68,34),
    ("Trolley",12,7,1,44,3),("Bench",13,10,80,1,91),
    ("Desk",16,5,4,-66,0),("TV",16,5,57,-60,9),
    ("Waste",18,3,-2,-72,4),("Cabinet",21,7,74,-12,90),
    ("Box",21,8,63,62,31),("Suitcase",17,11,11,-84,10),
    ("Cabinet",8,13,-3,78,180),("Bench",15,13,11,81,180),
    ("Sconce",20,1,0,-100,0),
]
# A single light identifies the western phone, a pair identifies the eastern one.
LAMPS = [(1,3),(19,5),(18,5),(2,13),(4,11),(7,11),(6,9),(2,7),(3,5),
         (4,1),(7,3),(9,5),(11,3),(13,1),(15,3),(14,5),(12,7),(10,9),
         (11,11),(9,13),(5,13),(13,10),(15,11),(17,9),(17,7),(21,7),
         (21,9),(19,10),(21,13),(16,13),(21,3),(18,1),(20,1)]
BANK = {(10,9),(11,11)}
SIDES = [(1,0),(-1,0),(0,1),(0,-1)]


def playable_plan():
    """The cooked shell is expanded on load. Use its final edges for surface wear."""
    header = Path(__file__).resolve().parents[2] / "Source/DeadAir/ExchangeBays.h"
    text = re.sub(r"//.*", "", header.read_text(encoding="utf-8"))
    declaration = re.search(r"\bRecesses\s*\[\s*\]\s*=\s*\{(.*?)\}\s*;", text, re.S)
    if declaration is None:
        raise ValueError(f"Missing hall openings in {header}")
    entries = re.findall(r"\{\s*(\d+)\s*,\s*(\d+)\s*\}", declaration[1])
    if not entries or len(entries) != declaration[1].count("{"):
        raise ValueError(f"Invalid hall openings in {header}")
    rows = [list(row) for row in PLAN]
    for sx, sy in entries:
        x, y = int(sx), int(sy)
        if not (0 < y < len(rows)-1 and 0 < x < len(rows[y])-1 and rows[y][x] == "#"):
            raise ValueError(f"Invalid or duplicate hall opening {(x,y)}")
        rows[y][x] = "."
    return tuple("".join(row) for row in rows)


def walkable(x, y, opened=True):
    return PLAN[y][x] != "#" and (opened or PLAN[y][x] != "=")


def visit(opened):
    distances = {START: 0}
    q = deque([START])
    while q:
        x, y = q.popleft()
        for dx, dy in SIDES:
            target = x+dx, y+dy
            if target not in distances and walkable(*target, opened):
                distances[target] = distances[x,y] + 1
                q.append(target)
    return distances


def check():
    assert all(len(row)==len(PLAN[0]) for row in PLAN)
    closed, opened = visit(False), visit(True)
    floor = {(x,y) for y,row in enumerate(PLAN) for x,c in enumerate(row) if c!='#'}
    assert set(opened)==floor, floor-set(opened)
    assert set(opened)-set(closed)=={(19,1),(20,1),(21,1)}
    for key,(x,y,dx,dy,model,z) in DEVICES.items():
        if key=="Seam":
            assert (x+dx,y+dy) in closed
        else:
            assert PLAN[y+dy][x+dx]=="#", key
            assert (x,y) in (opened if key=="Gate" else closed),key
    for name,x,y,*rest in DRESSING:
        assert (x,y) in floor,(name,x,y)
    assert set(LAMPS)<=floor,set(LAMPS)-floor
    assert len(set(LAMPS))==len(LAMPS)
    return len(floor)

if __name__ == "__main__":
    print(check(), "connected floor bays")
