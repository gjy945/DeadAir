"""Level 0 route choices in the expanded shell. UE tests cover furniture and sweeps."""
from collections import deque
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "Content/Python"))
import hall


def distance(plan, start, target, blocked=None):
    queue = deque([(start, 0)])
    seen = {start, blocked}
    while queue:
        (x, y), length = queue.popleft()
        if (x, y) == target:
            return length
        for dx, dy in hall.SIDES:
            cell = x + dx, y + dy
            if cell not in seen and plan[cell[1]][cell[0]] not in "#=":
                queue.append((cell, length + 1))
                seen.add(cell)
    return None


plan = hall.playable_plan()
assert hall.check() == 177
assert sum(len(s) - s.count("#") for s in plan) == 209
for name, (x, y, dx, dy, *_) in hall.DEVICES.items():
    if name == "Seam":
        assert plan[y][x] == "="
    else:
        assert plan[y + dy][x + dx] == "#", name
    reachable = distance(plan, hall.START, (x, y)) is not None
    assert reachable == (name not in ("Seam", "Gate")), name

call = hall.DEVICES["Call"][:2]
breaker = hall.DEVICES["Breaker"][:2]
deck = hall.DEVICES["Recorder"][:2]
pair = hall.DEVICES["East"][:2]
seam = (18, 1)
assert distance(plan, call, breaker) <= 8
assert distance(plan, call, breaker, (8, 10)) <= 12
assert distance(plan, breaker, deck) == 3
assert distance(plan, breaker, deck, (10, 11)) == 3
assert distance(plan, pair, seam, (18, 5)) == 5
assert distance(plan, pair, seam, (19, 4)) == 5
print("Hall: alternate approaches to the breaker, recorder and east phone, all mounts and lift intact.")
