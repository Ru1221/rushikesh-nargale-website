"""Renders the office rooms used on the home page.

    python scripts/office/render.py                # all rooms, final quality
    python scripts/office/render.py ai --draft     # one room, quick preview

Writes public/office/<room>.webp and lib/office-spots.json (where each screen sits in its picture).
Screen pictures come from public/office/screens/. Needs Java 17+ and: pip install pillow.
"""
import json
import math
import pathlib
import random
import subprocess
import sys
import tempfile
import time

from PIL import Image, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "public" / "office"
W, H = 1600, 900
CAM = (0.0, 1.72, 9.6)
TANX = math.tan(math.radians(36))
TANY = TANX * H / W
SHIFT = -0.012

PLASTER, FLOOR, WOOD, FABRIC, LEAF, SCREEN, METAL, EMIT, PAINT = "plaster floor wood fabric leaf screen metal emit paint".split()


def srgb(h):
    h = h.lstrip("#")
    return tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4))


class Scene:
    def __init__(self):
        self.boxes, self.spheres, self.cyls, self.lights, self.mats, self.ids = [], [], [], [], [], {}

    def mat(self, kind, colour, gloss=0.0, rough=0.2, power=1.0, always=False):
        key = (kind, colour, gloss, rough, power, always)
        if key not in self.ids:
            code = {PAINT: 0, EMIT: 1, FLOOR: 2, PLASTER: 3, WOOD: 4, FABRIC: 5, LEAF: 6, SCREEN: 7, METAL: 8}[kind]
            self.ids[key] = len(self.mats) // 2
            self.mats += [[*srgb(colour), code], [gloss, rough, power, 1.0 if always else 0.0]]
            assert len(self.mats) <= 96, "too many materials"
        return self.ids[key]

    def box(self, x0, y0, z0, x1, y1, z1, m, tex=-1):
        self.boxes += [[x0, y0, z0, m], [x1, y1, z1, tex]]

    def sphere(self, x, y, z, r, m):
        self.spheres += [[x, y, z, r], [m, 0, 0, 0]]

    def cyl(self, x, y0, z, r, y1, m):
        self.cyls += [[x, y0, z, r], [y1, m, 0, 0]]

    def light(self, origin, u, v, colour, power):
        c = srgb(colour)
        self.lights += [[*origin, 0], [*u, 0], [*v, 0], [c[0] * power, c[1] * power, c[2] * power, 0]]

    def data(self, exposure):
        assert len(self.boxes) <= 220 and len(self.spheres) <= 600 and len(self.cyls) <= 48 and len(self.lights) <= 24
        return dict(boxes=self.boxes, spheres=self.spheres, cyls=self.cyls, lights=self.lights, mats=self.mats,
                    cam=list(CAM), view=[TANX, TANY, SHIFT], exposure=exposure)


def project(x, y, z, cam=CAM):
    d = cam[2] - z
    u = ((x - cam[0]) / d) / TANX * 0.5 + 0.5
    v = 0.5 - (((y - cam[1]) / d) - SHIFT) / TANY * 0.5
    return round(u * 100, 2), round(v * 100, 2)


def plant(s, x, z, size, pot, rng, base=0.0):
    s.cyl(x, base, z, 0.2 * size, base + 0.42 * size, s.mat(PAINT, pot, 0.15, 0.1))
    s.cyl(x, base + 0.4 * size, z, 0.025 * size, base + 0.85 * size, s.mat(WOOD, "#6b4a2e"))
    greens = [s.mat(LEAF, "#2f6b33", 0.08, 0.35), s.mat(LEAF, "#4c8a3a", 0.08, 0.35)]
    for i in range(70):
        a, h = rng.uniform(0, 6.28), rng.uniform(0.62, 1.5)
        r = rng.uniform(0.0, 0.34) * max(0.25, 1 - abs(h - 1.02) * 1.7) * size
        s.sphere(x + r * math.cos(a), base + h * size, z + r * math.sin(a), rng.uniform(0.028, 0.068) * size, greens[i % 2])


def chair(s, x, z, colour):
    f, m = s.mat(FABRIC, colour), s.mat(METAL, "#3a3a3e", 0.5, 0.15)
    s.box(x - 0.28, 0.46, z - 0.26, x + 0.28, 0.55, z + 0.26, f)
    s.box(x - 0.26, 0.58, z + 0.22, x + 0.26, 1.12, z + 0.3, f)
    s.cyl(x, 0.08, z, 0.035, 0.46, m)
    s.box(x - 0.3, 0.05, z - 0.03, x + 0.3, 0.09, z + 0.03, m)
    s.box(x - 0.03, 0.05, z - 0.3, x + 0.03, 0.09, z + 0.3, m)


def desk(s, x0, x1, z0, z1, top, tex, leg="#222226"):
    w, m = s.mat(WOOD, top, 0.22, 0.12), s.mat(METAL, leg, 0.35, 0.2)
    s.box(x0, 0.74, z0, x1, 0.8, z1, w)
    for x in (x0 + 0.06, x1 - 0.12):
        for z in (z0 + 0.06, z1 - 0.12):
            s.box(x, 0, z, x + 0.06, 0.74, z + 0.06, m)
    dark = s.mat(METAL, "#17171a", 0.3, 0.2)
    scr = s.mat(SCREEN, "#000000", 0, 0, 0.36)
    cx = (x0 + x1) / 2
    for i, dx in enumerate((-0.47, 0.47)):
        mx, mz = cx + dx, z0 + 0.32
        s.box(mx - 0.43, 0.93, mz - 0.035, mx + 0.43, 1.38, mz, dark)
        s.box(mx - 0.405, 0.952, mz, mx + 0.405, 1.358, mz + 0.004, scr, tex[i % len(tex)])
        s.box(mx - 0.025, 0.8, mz - 0.05, mx + 0.025, 0.95, mz - 0.03, dark)
        s.box(mx - 0.14, 0.8, mz - 0.1, mx + 0.14, 0.815, mz + 0.06, dark)
    s.box(cx - 0.3, 0.8, z1 - 0.34, cx + 0.22, 0.82, z1 - 0.16, s.mat(PAINT, "#cfcfd4", 0.1, 0.2))
    s.cyl(cx + 0.55, 0.8, z1 - 0.25, 0.045, 0.91, s.mat(PAINT, "#e9e1d2", 0.2, 0.1))


def near(z):
    return round(min(max((1 / z - 1 / 12.5) / (1 / 3.0 - 1 / 12.5), 0), 1), 3)


def room(name, cfg):
    cfg = {**cfg, "exposure": cfg.get("exposure", 1.0) * 1.18}
    rng = random.Random(name)
    s = Scene()
    wall = s.mat(PLASTER, cfg["wall"])
    accent = s.mat(PLASTER, cfg["accent"])
    floor = s.mat(FLOOR, cfg["floor"], 0.34, 0.07)
    white = s.mat(PLASTER, "#e9e2d6")
    dark = s.mat(METAL, "#1b1a1c", 0.25, 0.25)
    brass = s.mat(METAL, "#c79a4e", 0.75, 0.12)

    # shell
    s.box(-4.4, -0.3, -2.0, 4.4, 0.0, 11.0, floor)
    s.box(-4.4, 3.9, -2.0, 4.4, 4.2, 11.0, white)
    s.box(-4.4, 0, 10.6, 4.4, 3.9, 11.0, wall)
    s.box(4.0, 0, -0.3, 4.4, 3.9, 11.0, wall)
    # back wall, open on the right into the next room
    s.box(-4.4, 0, -0.3, 2.25, 3.9, 0.0, accent)
    s.box(3.65, 0, -0.3, 4.4, 3.9, 0.0, accent)
    s.box(2.25, 2.75, -0.3, 3.65, 3.9, 0.0, accent)
    for x0, x1 in ((2.19, 2.27), (3.63, 3.71)):
        s.box(x0, 0, -0.02, x1, 2.79, 0.04, brass)
    s.box(2.19, 2.75, -0.02, 3.71, 2.83, 0.04, brass)
    s.box(1.4, 0, -2.4, 4.4, 3.9, -2.0, s.mat(PLASTER, cfg["next"]))
    s.box(1.4, 0, -2.0, 1.7, 3.9, -0.3, wall)
    s.light((2.0, 3.85, -1.7), (1.5, 0, 0), (0, 0, 1.1), "#ffc785", 9.0)
    plant(s, 3.35, -1.2, 1.15, "#d8c7a8", rng)

    # left wall with a tall window
    s.box(-4.4, 0, -0.3, -4.0, 0.55, 11.0, wall)
    s.box(-4.4, 3.35, -0.3, -4.0, 3.9, 11.0, wall)
    s.box(-4.4, 0.55, -0.3, -4.0, 3.35, 1.4, wall)
    s.box(-4.4, 0.55, 7.2, -4.0, 3.35, 11.0, wall)
    for z in (1.4, 2.85, 4.3, 5.75, 7.15):
        s.box(-4.16, 0.55, z, -4.04, 3.35, z + 0.05, dark)
    s.box(-4.16, 1.95, 1.4, -4.04, 1.99, 7.2, dark)
    s.box(-4.9, -0.2, 0.9, -4.8, 4.2, 7.7, s.mat(EMIT, cfg["sky"], power=cfg.get("sky_power", 1.05)))
    blind = s.mat(PAINT, "#d8cfc0", 0.05, 0.3)
    for i in range(8):
        y = 2.45 + i * 0.115
        s.box(-4.12, y, 1.4, -4.07, y + 0.045, 7.2, blind)
    s.light((-4.45, 0.6, 1.5), (0, 0, 5.6), (0, 2.7, 0), cfg["sky"], cfg.get("day", 3.2))

    # ceiling light slots
    lamp = s.mat(EMIT, "#ffe3bd", power=5.0)
    for x in (-1.7, 1.5):
        s.box(x - 0.08, 3.875, 1.0, x + 0.08, 3.9, 6.8, lamp)
        s.light((x - 0.08, 3.86, 1.0), (0.16, 0, 0), (0, 0, 5.8), "#ffdcae", 10.0)
    s.light((-1.2, 3.85, 7.6), (2.4, 0, 0), (0, 0, 0.8), "#ffe8cc", 3.0)
    # wooden slats on the back wall edge
    slat = s.mat(WOOD, cfg["slat"], 0.12, 0.2)
    for i in range(5):
        x = 1.38 + i * 0.15
        s.box(x, 0, 0.0, x + 0.06, 3.9, 0.07, slat)

    # rug and skirting
    s.box(-1.9, 0.0, 2.2, 1.7, 0.012, 6.2, s.mat(FABRIC, cfg["rug"]))
    s.box(-4.0, 0, 0.0, 2.19, 0.09, 0.025, dark)

    # the wall screens: one per service
    spots = []
    scr = s.mat(SCREEN, "#000000", 0, 0, 0.43)
    layout = [("z", -0.55, 2.22, 3.0), ("z", -3.02, 2.68, 1.55), ("z", -3.02, 1.66, 1.55), ("x", 1.3, 2.55, 1.7), ("x", 3.25, 2.55, 1.55)]
    count = len(cfg["screens"])
    if count == 2:
        layout = [("z", -0.55, 2.22, 3.0), ("z", -3.02, 2.2, 1.65)]
    if count == 3:
        layout = [("z", -0.55, 2.22, 3.0), ("z", -3.02, 2.2, 1.65), ("x", 1.9, 2.25, 1.9)]
    for i, (slug, _) in enumerate(cfg["screens"]):
        axis, c, y, wd = layout[i]
        ht = wd * 472 / 960
        if axis == "z":
            s.box(c - wd / 2 - 0.045, y - ht / 2 - 0.045, 0.0, c + wd / 2 + 0.045, y + ht / 2 + 0.045, 0.06, dark)
            s.box(c - wd / 2, y - ht / 2, 0.06, c + wd / 2, y + ht / 2, 0.066, scr, i)
            u, v = project(c, y, 0.066)
        else:
            s.box(3.94, y - ht / 2 - 0.045, c - wd / 2 - 0.045, 4.0, y + ht / 2 + 0.045, c + wd / 2 + 0.045, dark)
            s.box(3.934, y - ht / 2, c - wd / 2, 3.94, y + ht / 2, c + wd / 2, scr, i)
            u, v = project(3.93, y, c)
        z = CAM[2] - (0.066 if axis == "z" else c)
        spots.append({"slug": slug, "x": u, "y": v, "d": near(z), "clip": cfg["screens"][i][1]})

    tex = list(range(count))
    cfg["props"](s, rng, tex, cfg)
    du, dv = project(2.95, 1.35, 0.0)
    return s.data(cfg.get("exposure", 1.0)), spots, {"x": du, "y": dv}


# ---------- furniture for each room ----------
def work_corner(s, rng, tex, cfg):
    desk(s, -3.35, -1.15, 3.5, 4.55, cfg["desk"], tex)
    chair(s, -2.1, 5.05, cfg["seat"])
    plant(s, -3.55, 5.9, 0.9, "#e5d8c0", rng)


def lounge(s, x, z, colour):
    f = s.mat(FABRIC, colour)
    s.box(x, 0.12, z, x + 1.05, 0.46, z + 2.0, f)
    s.box(x + 0.78, 0.46, z, x + 1.05, 0.98, z + 2.0, f)
    s.box(x, 0.46, z, x + 0.78, 0.66, z + 0.22, f)
    s.box(x, 0.46, z + 1.78, x + 0.78, 0.66, z + 2.0, f)
    s.box(x + 0.55, 0.47, z + 0.34, x + 0.78, 0.86, z + 0.86, s.mat(FABRIC, "#d9a25a"))


def pendant(s, x, z, y=3.25):
    s.box(x - 0.006, y, z - 0.006, x + 0.006, 3.9, z + 0.006, s.mat(METAL, "#222222", 0.3, 0.2))
    s.sphere(x, y - 0.06, z, 0.15, s.mat(EMIT, "#ffd9a6", power=3.4, always=True))


def props_lobby(s, rng, tex, cfg):
    stone = s.mat(PAINT, "#d8cdbb", 0.28, 0.08)
    s.box(-2.15, 0, 2.5, 0.85, 0.98, 3.2, s.mat(WOOD, "#7a4f2c", 0.2, 0.15))
    s.box(-2.25, 0.98, 2.42, 0.95, 1.06, 3.28, stone)
    s.box(-2.1, 0.12, 3.2, 0.8, 0.15, 3.215, s.mat(EMIT, "#ffc27a", power=4.0, always=True))
    plant(s, -3.45, 1.15, 1.5, "#e5d8c0", rng)
    plant(s, 1.35, 2.7, 0.9, "#2b2b2e", rng)
    lounge(s, 2.75, 3.0, "#3c4a56")
    for x in (-1.5, -0.65, 0.2):
        pendant(s, x, 2.85, 3.15)
    s.cyl(2.1, 0, 4.9, 0.34, 0.42, s.mat(WOOD, "#8a5a32", 0.25, 0.1))


def props_ai(s, rng, tex, cfg):
    work_corner(s, rng, tex, cfg)
    lounge(s, 2.75, 3.2, "#2f5d68")
    pendant(s, -2.25, 3.9)
    s.cyl(2.1, 0, 4.5, 0.32, 0.4, s.mat(PAINT, "#e8e0d0", 0.35, 0.08))
    s.sphere(2.1, 0.55, 4.5, 0.14, s.mat(METAL, "#b9c6d8", 0.85, 0.03))


def props_estimation(s, rng, tex, cfg):
    work_corner(s, rng, tex, cfg)
    wood = s.mat(WOOD, "#a9763f", 0.15, 0.2)
    s.box(0.75, 0.86, 3.3, 2.85, 0.92, 4.7, wood)
    for x in (0.85, 2.67):
        for z in (3.4, 4.52):
            s.box(x, 0, z, x + 0.08, 0.86, z + 0.08, wood)
    s.box(0.95, 0.92, 3.5, 2.2, 0.925, 4.45, s.mat(PAINT, "#2d5f9e", 0.05, 0.3))
    for i in range(4):
        s.box(1.0 + i * 0.3, 0.925, 3.65 + i * 0.12, 1.02 + i * 0.3, 0.928, 4.3, s.mat(PAINT, "#e8eef6"))
    for x, z in ((2.45, 3.6), (2.62, 3.95)):
        s.cyl(x, 0.92, z, 0.06, 1.25, s.mat(PAINT, "#e8dfc9"))
    s.sphere(2.4, 1.02, 4.4, 0.11, s.mat(PAINT, "#e8b01e", 0.35, 0.06))
    pendant(s, 1.8, 4.0, 2.55)


def props_accounts(s, rng, tex, cfg):
    work_corner(s, rng, tex, cfg)
    body, brass = s.mat(PAINT, "#3d5247", 0.18, 0.15), s.mat(METAL, "#c79a4e", 0.75, 0.12)
    for i in range(3):
        z = 4.0 + i * 0.66
        s.box(3.35, 0, z, 4.0, 1.12, z + 0.62, body)
        for y in (0.28, 0.62, 0.96):
            s.box(3.33, y, z + 0.22, 3.35, y + 0.03, z + 0.4, brass)
    plant(s, 3.65, 4.35, 0.36, "#e5d8c0", rng, base=1.12)
    for i, c in enumerate(("#a8432f", "#d9b65a", "#2f5d86", "#e6ded0", "#6a7d45")):
        s.box(3.5, 1.12, 5.05 + i * 0.11, 3.9, 1.46 + (i % 3) * 0.04, 5.13 + i * 0.11, s.mat(PAINT, c))
    pendant(s, -2.25, 3.9)


def props_people(s, rng, tex, cfg):
    wood, metal = s.mat(WOOD, "#8a5a32", 0.28, 0.1), s.mat(METAL, "#2a2a2e", 0.4, 0.2)
    s.cyl(-0.3, 0.72, 3.9, 1.05, 0.78, wood)
    s.cyl(-0.3, 0, 3.9, 0.09, 0.72, metal)
    s.cyl(-0.3, 0, 3.9, 0.45, 0.04, metal)
    for x, z in ((-1.75, 3.9), (1.15, 3.9), (-0.3, 5.25)):
        chair(s, x, z, cfg["seat"])
    for x, z in ((-0.65, 3.7), (0.15, 4.05)):
        s.box(x, 0.78, z, x + 0.34, 0.8, z + 0.24, s.mat(PAINT, "#d5d6da", 0.2, 0.15))
    s.cyl(-0.2, 0.78, 3.5, 0.05, 0.92, s.mat(PAINT, "#e9e1d2", 0.2, 0.1))
    plant(s, -3.6, 5.7, 1.0, "#c9643f", rng)
    plant(s, 3.35, 4.6, 1.1, "#e5d8c0", rng)
    pendant(s, -0.3, 3.9, 2.9)


def props_software(s, rng, tex, cfg):
    work_corner(s, rng, tex, cfg)
    case = s.mat(METAL, "#141418", 0.4, 0.15)
    leds = [s.mat(EMIT, c, power=5.0, always=True) for c in ("#35e0ff", "#6dff8e", "#ffb347")]
    s.box(3.2, 0, 4.1, 4.0, 1.5, 5.2, case)
    for r in range(6):
        y = 0.22 + r * 0.22
        s.box(3.19, y, 4.18, 3.2, y + 0.006, 5.12, s.mat(METAL, "#55565e", 0.5, 0.2))
        for k in range(3):
            z = 4.25 + k * 0.1 + rng.uniform(0, 0.4)
            s.box(3.18, y + 0.07, z, 3.19, y + 0.095, z + 0.025, leds[(r + k) % 3])
    pendant(s, -2.25, 3.9)
    s.cyl(2.0, 0, 4.7, 0.26, 0.46, s.mat(FABRIC, "#b9573c"))


ROOMS = {
    "lobby": dict(wall="#cdbfa8", accent="#2b231d", next="#d9b48a", floor="#8a5a34", slat="#9a6a3c", rug="#7b3f2c", sky="#cfe3ff", desk="#8a5a32", seat="#2f3338", props=props_lobby, exposure=1.05,
                  screens=[("about", "lobby")]),
    "ai": dict(wall="#c9bdac", accent="#16333c", next="#c9784f", floor="#7d5130", slat="#8c5d36", rug="#20414a", sky="#bcd8ff", desk="#a8743f", seat="#25282d", props=props_ai,
               screens=[("ai-chatbots", "01"), ("ai-voice-agents", "02"), ("ai-agents", "03"), ("document-ai", "04"), ("ai-automation", "17")]),
    "estimation": dict(wall="#d3c4aa", accent="#4a3216", next="#6f8f86", floor="#94683c", slat="#6e4a2a", rug="#8a6a2c", sky="#ffe6bf", desk="#8a5a32", seat="#3a3128", props=props_estimation, day=2.8,
                       screens=[("ai-estimation", "05"), ("ai-tender-agent", "06")]),
    "accounts": dict(wall="#c8c0af", accent="#1f3327", next="#d6a05e", floor="#5e3b24", slat="#855731", rug="#2e4636", sky="#d4e6ff", desk="#6e4426", seat="#243229", props=props_accounts, exposure=1.08,
                     screens=[("accounts-automation", "07"), ("tally-integration", "09"), ("zoho-automation", "10"), ("accounting-tally-services", "08"), ("mis-reports", "14")]),
    "hrsales": dict(wall="#d9c9b6", accent="#5a2a1d", next="#5d7f9a", floor="#9a6b42", slat="#a06f43", rug="#c9b79a", sky="#ffeacc", desk="#8a5a32", seat="#9c4a33", props=props_people,
                    screens=[("hr-automation", "11"), ("sales-automation", "12"), ("appointment-automation", "13")]),
    "software": dict(wall="#b9b6b3", accent="#1d2140", next="#c98c5a", floor="#6a4630", slat="#5b4332", rug="#2a2f55", sky="#aecbff", desk="#8f6a48", seat="#1f2233", props=props_software, day=2.6, exposure=1.08,
                     screens=[("business-automation", "16"), ("custom-software", "19"), ("software-integration", "18"), ("workflow-automation", "15"), ("website-development", "21")]),
}


# ---------- a close desk view: the picture behind each service's screen recording ----------
CARD_CAM = (0.0, 1.43, 9.6)


def card(name, cfg):
    rng = random.Random("card" + name)
    s = Scene()
    wall, accent = s.mat(PLASTER, cfg["wall"]), s.mat(PLASTER, cfg["accent"])
    dark, brass = s.mat(METAL, "#141316", 0.3, 0.2), s.mat(METAL, "#c79a4e", 0.75, 0.12)
    s.box(-4.0, -0.3, 3.0, 4.0, 0.0, 11.0, s.mat(FLOOR, cfg["floor"], 0.3, 0.08))
    s.box(-4.0, 3.4, 3.0, 4.0, 3.7, 11.0, s.mat(PLASTER, "#e9e2d6"))
    s.box(-4.0, 0, 5.2, 4.0, 3.4, 5.5, accent)
    s.box(-4.0, 0, 10.6, 4.0, 3.4, 11.0, wall)
    s.box(2.9, 0, 5.5, 3.2, 3.4, 11.0, wall)
    s.box(-3.4, -0.1, 5.5, -3.2, 3.5, 11.0, s.mat(EMIT, cfg["sky"], power=1.1))
    for z in (6.0, 6.9, 7.8):
        s.box(-3.18, 0, z, -3.12, 3.4, z + 0.07, dark)
    s.light((-3.1, 0.7, 5.8), (0, 0, 3.6), (0, 2.2, 0), cfg["sky"], 3.0)
    s.light((-1.2, 3.38, 7.0), (2.4, 0, 0), (0, 0, 1.4), "#ffdcae", 7.0)
    s.light((0.9, 3.38, 5.55), (1.4, 0, 0), (0, 0, 0.35), "#ffc785", 12.0)
    slat = s.mat(WOOD, cfg["slat"], 0.12, 0.2)
    for i in range(7):
        x = 1.35 + i * 0.16
        s.box(x, 0, 5.5, x + 0.06, 3.4, 5.58, slat)
    s.box(-2.5, 1.95, 5.5, -1.35, 2.0, 5.8, s.mat(WOOD, cfg["desk"], 0.2, 0.15))
    for i, c in enumerate(("#a8432f", "#d9b65a", "#2f5d86", "#e6ded0", "#6a7d45", "#8a4b6a")):
        s.box(-2.4 + i * 0.1, 2.0, 5.55, -2.33 + i * 0.1, 2.26 + (i % 3) * 0.05, 5.74, s.mat(PAINT, c))
    plant(s, -1.55, 5.65, 0.3, "#e5d8c0", rng, base=2.0)

    wood = s.mat(WOOD, cfg["desk"], 0.3, 0.09)
    s.box(-2.05, 0.74, 6.85, 2.05, 0.8, 8.35, wood)
    for x in (-1.98, 1.92):
        s.box(x, 0, 6.95, x + 0.06, 0.74, 8.2, dark)
    width, z, cy = 1.72, 7.62, 1.45
    height = width * 472 / 960
    s.box(-width / 2 - 0.03, cy - height / 2 - 0.045, z - 0.05, width / 2 + 0.03, cy + height / 2 + 0.03, z, dark)
    s.box(-width / 2, cy - height / 2, z, width / 2, cy + height / 2, z + 0.004, s.mat(SCREEN, "#000000", 0, 0, 0.43), 0)
    s.box(-0.06, 0.8, z - 0.09, 0.06, cy - height / 2, z - 0.05, s.mat(METAL, "#8f9096", 0.5, 0.15))
    s.box(-0.28, 0.8, z - 0.2, 0.28, 0.818, z + 0.08, s.mat(METAL, "#8f9096", 0.5, 0.15))
    keys = s.mat(PAINT, "#d9d9de", 0.12, 0.2)
    s.box(-0.45, 0.8, 7.74, 0.3, 0.815, 7.98, s.mat(METAL, "#9a9ba1", 0.4, 0.2))
    for r in range(3):
        for k in range(12):
            s.box(-0.43 + k * 0.06, 0.815, 7.76 + r * 0.07, -0.38 + k * 0.06, 0.825, 7.81 + r * 0.07, keys)
    s.sphere(0.52, 0.812, 7.88, 0.05, keys)
    s.cyl(0.92, 0.8, 7.95, 0.065, 0.95, s.mat(PAINT, cfg["rug"], 0.3, 0.07))
    plant(s, -1.22, 7.45, 0.42, "#e5d8c0", rng, base=0.8)
    s.cyl(1.36, 0.8, 7.35, 0.11, 0.825, brass)
    s.cyl(1.36, 0.82, 7.35, 0.012, 1.35, brass)
    s.sphere(1.36, 1.42, 7.35, 0.095, s.mat(EMIT, "#ffd9a6", power=3.0, always=True))

    left, top = project(-width / 2, cy + height / 2, z + 0.004, CARD_CAM)
    right, bottom = project(width / 2, cy - height / 2, z + 0.004, CARD_CAM)
    data = s.data(cfg.get("exposure", 1.0) * 1.15)
    data["cam"] = list(CARD_CAM)
    return data, {"x": left, "y": top, "w": round(right - left, 2), "h": round(bottom - top, 2)}


CARDS = ["ai", "estimation", "accounts", "hrsales", "software"]


def table(rows, cols):
    return f"{len(rows)} {cols}\n" + "".join(" ".join(f"{v:.6g}" for v in r) + "\n" for r in rows)


def scene_text(d, w, h, spp, textures):
    pair = lambda items: [items[i] + items[i + 1] for i in range(0, len(items), 2)]
    boxes = pair(d["boxes"])                                  # x0 y0 z0 mat x1 y1 z1 tex
    spheres = [r[:4] + [r[4]] for r in pair(d["spheres"])]    # x y z r mat
    cyls = [r[:4] + r[4:6] for r in pair(d["cyls"])]          # x y0 z r y1 mat
    lights = [sum(d["lights"][i:i + 4], []) for i in range(0, len(d["lights"]), 4)]
    mats = pair(d["mats"])                                    # r g b kind gloss rough power always
    head = f"{w} {h} {spp}\n" + " ".join(map(str, d["cam"] + d["view"] + [d["exposure"]])) + "\n"
    body = table(boxes, 8) + table(spheres, 5) + table(cyls, 6) + table(lights, 16) + table(mats, 8)
    return head + body + f"{len(textures)}\n" + "".join(f"{t}\n" for t in textures)


def main():
    draft = "--draft" in sys.argv
    names = [a for a in sys.argv[1:] if not a.startswith("--")] or list(ROOMS) + [f"card-{c}" for c in CARDS]
    w, h, spp = (800, 448, 32) if draft else (1920, 1072, 64)
    spots_file = ROOT / "lib" / "office-spots.json"
    spots = json.loads(spots_file.read_text()) if spots_file.exists() else {}
    OUT.mkdir(parents=True, exist_ok=True)
    for name in names:
        if name.startswith("card-"):
            cfg = ROOMS[name[5:]]
            cfg = {**cfg, "screens": cfg["screens"][:1]}
            data, rect = card(name[5:], cfg)
            entry = {"rect": rect}
            size = (800, 448, 24) if draft else (1280, 716, 64)
        else:
            cfg = ROOMS[name]
            data, sp, door = room(name, cfg)
            entry = {"spots": sp, "door": door}
            size = (w, h, spp)
        started = time.time()
        with tempfile.TemporaryDirectory() as tmp:
            tmp = pathlib.Path(tmp)
            textures = []
            for _, pic in cfg["screens"]:
                raw = tmp / f"{pic}.rgb"
                raw.write_bytes(Image.open(OUT / "screens" / f"{pic}.webp").convert("RGB").resize((960, 472)).tobytes())
                textures.append(raw)
            (tmp / "scene.txt").write_text(scene_text(data, *size, textures), encoding="utf-8")
            subprocess.run(["java", "-XX:+UseParallelGC", str(ROOT / "scripts" / "office" / "Render.java"), str(tmp / "scene.txt"), str(tmp / "out.ppm"), str(tmp / "depth.pgm")], check=True)
            im = Image.open(tmp / "out.ppm").convert("RGB")
            # a little wider than the real edges, so nearby things do not tear when the view moves
            depth = Image.open(tmp / "depth.pgm").resize((800, 448), Image.LANCZOS).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(2))
        target = OUT / (f"draft-{name}.webp" if draft else f"{name}.webp")
        im.save(target, "WEBP", quality=86, method=6)
        depth.save(OUT / f"{target.stem}-depth.webp", "WEBP", quality=90, method=6)
        spots = json.loads(spots_file.read_text()) if spots_file.exists() else {}
        spots[name] = entry
        spots_file.write_text(json.dumps(spots, indent=1) + "\n")
        print(f"{name}: {time.time() - started:.0f}s -> {target.name} ({target.stat().st_size // 1024} KB)", flush=True)
    spots_file.write_text(json.dumps(spots, indent=1) + "\n")


if __name__ == "__main__":
    main()
