#!/usr/bin/env python3
"""Shortest paths on a board, by fast marching: a wave spreads from the mains copper over a 0.05 mm grid.

The game traces corners instead, so the two share no method. Writes reference.json. Needs only Python.
"""
import heapq
import json
import math
import multiprocessing
import pathlib
import random

W, H, STEP = 34, 24, 0.05
NX, NY = round(W / STEP) + 1, round(H / STEP) + 1


def rect(x, y, w, h):
    return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]


def track(a, b, width=1.0):
    long = math.dist(a, b)
    nx, ny = (b[1] - a[1]) / long * width / 2, -(b[0] - a[0]) / long * width / 2
    return [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]]


def in_shape(x, y, shape):
    signs = [(q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]) for p, q in zip(shape, shape[1:] + shape[:1])]
    return all(s >= -1e-9 for s in signs) or all(s <= 1e-9 for s in signs)


def in_slot(x, y, slot):
    r = slot["width"] / 2
    half = slot["length"] / 2 - r
    dy = max(0, abs(y - slot["y"]) - half)
    return math.hypot(x - slot["x"], dy) < r - 1e-9


def cells(shapes):
    out = set()
    for s in shapes:
        xs, ys = [p[0] for p in s], [p[1] for p in s]
        for i in range(max(0, math.floor(min(xs) / STEP)), min(NX, math.ceil(max(xs) / STEP) + 1)):
            for j in range(max(0, math.floor(min(ys) / STEP)), min(NY, math.ceil(max(ys) / STEP) + 1)):
                if in_shape(i * STEP, j * STEP, s):
                    out.add(j * NX + i)
    return out


def exact(x, y, shapes):
    """Distance to the copper itself, to start the wave without the error of the first few cells."""
    best = math.inf
    for s in shapes:
        for p, q in zip(s, s[1:] + s[:1]):
            dx, dy = q[0] - p[0], q[1] - p[1]
            t = max(0, min(1, ((x - p[0]) * dx + (y - p[1]) * dy) / (dx * dx + dy * dy)))
            best = min(best, math.hypot(x - p[0] - t * dx, y - p[1] - t * dy))
    return best


def march(source, targets, slot):
    """First arrival at each target. The slot is a hole that the wave has to go round."""
    wall = set()
    if slot:
        wall = {j * NX + i for i in range(NX) for j in range(NY) if in_slot(i * STEP, j * STEP, slot)}
    inside = cells(source)
    time = {c: 0.0 for c in inside}
    heap = []
    for c in inside:
        i, j = c % NX, c // NX
        # The wave leaves from the edge of the copper; the many cells inside it add nothing.
        if all(b * NX + a in inside for a, b in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1))):
            continue
        for di in range(-12, 13):
            for dj in range(-12, 13):
                a, b = i + di, j + dj
                n = b * NX + a
                if 0 <= a < NX and 0 <= b < NY and n not in wall and n not in time and not slot_between(a, b, i, j, wall):
                    time[n] = exact(a * STEP, b * STEP, source)
                    heap.append((time[n], n))
    heapq.heapify(heap)
    goals = [cells(t) for t in targets]
    arrived = [math.inf] * len(targets)
    done = set(inside)
    while heap and math.inf in arrived:
        t, c = heapq.heappop(heap)
        if c in done:
            continue
        done.add(c)
        for k, g in enumerate(goals):
            if arrived[k] == math.inf and c in g:
                arrived[k] = t
        i, j = c % NX, c // NX
        for a, b in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)):
            n = b * NX + a
            if not (0 <= a < NX and 0 <= b < NY) or n in wall or n in done:
                continue
            across = min(time.get(b * NX + a - 1, math.inf) if a else math.inf, time.get(b * NX + a + 1, math.inf) if a < NX - 1 else math.inf)
            along = min(time.get((b - 1) * NX + a, math.inf) if b else math.inf, time.get((b + 1) * NX + a, math.inf) if b < NY - 1 else math.inf)
            lo, hi = min(across, along), max(across, along)
            new = lo + STEP if hi - lo >= STEP else (lo + hi + math.sqrt(2 * STEP**2 - (hi - lo) ** 2)) / 2
            if new < time.get(n, math.inf):
                time[n] = new
                heapq.heappush(heap, (new, n))
    return arrived


def slot_between(a, b, i, j, wall):
    return bool(wall) and any(round(j + (b - j) * k / 16) * NX + round(i + (a - i) * k / 16) in wall for k in range(1, 16))


def measure(case, slot):
    direct, *to_loose = march(case["hot"], [case["safe"]] + [[m] for m in case["loose"]], slot)
    best = direct
    for m, first in zip(case["loose"], to_loose):
        second = march([m], [case["safe"]], slot)[0]
        best = min(best, sum(0 if leg < 1 - 1e-6 else leg for leg in (first, second)))
    return best


def make(rng, n):
    """Boards like those of the game: a mains side with a bump, a 48 V part, sometimes a screw, a track and a slot."""
    r = lambda lo, hi: round(rng.uniform(lo, hi) * 2) / 2
    edge = r(6, 10)
    bump = r(3, 14)
    x, y = r(edge + 8, 28), r(4, 20)
    case = {
        "hot": [rect(1, 1, edge - 1, 22), rect(edge, bump, r(2, 5), r(3, 7))],
        "safe": [rect(x, y - 2.5, 3, 5)],
        "loose": [],
    }
    if n % 4 == 1:
        case["safe"].append(track([30, r(2, 5)], [x + 1.5, y]))
    if n % 4 == 2:
        case["loose"].append(rect(r(edge + 5, x - 3), r(3, 18), 2, 3))
    if n % 2 == 0 or n % 4 == 3:
        middle = (max(p[0] for p in case["hot"][1]) + x) / 2
        case["slot"] = {"x": round(middle, 1), "y": r(8, 16), "width": rng.choice([0.6, 1, 1.4, 2, 3]), "length": rng.choice([10, 12, 14, 16])}
    return case


def solve(case):
    slot = case.get("slot")
    case["air"] = round(measure(case, None), 3)
    case["surface"] = round(measure(case, slot), 3) if slot and slot["width"] >= 1 else case["air"]
    return case


def main():
    rng = random.Random(12)
    out = []
    boards = [make(rng, n) for n in range(28)]
    with multiprocessing.Pool() as pool:
        for n, case in enumerate(pool.imap(solve, boards)):
            out.append(case)
            print(n, case["air"], case["surface"], case.get("slot"), flush=True)
    pathlib.Path(__file__).with_name("reference.json").write_text(json.dumps(out, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
