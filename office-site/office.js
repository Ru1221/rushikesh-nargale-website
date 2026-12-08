"use strict";
/* RushiTech.AI digital office: a small WebGL scene with no libraries. x = left/right, y = front/back, z = up. */

const AGENTS = [
  ["reception", "Reception", "AI Reception Agent", "Welcome to RushiTech.AI! I greet visitors and book appointments."],
  ["sales", "Sales", "AI Sales Agent", "I follow up every lead and draft proposals."],
  ["marketing", "Marketing", "AI Marketing Agent", "I plan campaigns and bring in new leads."],
  ["content", "Content", "AI Content Agent", "I prepare posts, brochures and email drafts."],
  ["research", "Research", "AI Research Agent", "I study the market and summarise long documents."],
  ["estimation", "Estimation", "AI Estimation Agent", "I help fill the BOQ and prepare quotations."],
  ["tender", "Tender", "AI Tender Agent", "I find suitable tenders and track closing dates."],
  ["accounts", "Accounts", "AI Accounts Agent", "I match entries and prepare invoice and GST data."],
  ["projects", "Projects", "AI Project Agent", "I plan tasks and track delivery."],
  ["software", "Software", "AI Software Agent", "I connect your tools and watch for errors."],
  ["support", "Support", "AI Support Agent", "I answer common questions and log support tickets."],
  ["hr", "HR", "AI HR Agent", "I screen applications and plan interviews."],
  ["admin", "Admin", "AI Admin Agent", "I handle office requests and keep records."],
  ["meeting", "Meetings", "AI Meeting Agent", "I schedule meetings and note action points."],
  ["legal", "Legal", "AI Legal Agent", "I read contracts and flag points a person should check."],
  ["data", "AI Data Core", "AI Data Core", "The shared memory that every agent reads and updates."],
  ["manager", "Manager", "Rutuja Nargale, Manager", "Looks after accounts work and daily operations.", "manager.jpg"],
  ["director", "Director", "Rushikesh Nargale, Director", "Reviews the work of the agents and gives the final approval.", "director.jpg"],
];
const SEATS = {};

const canvas = document.getElementById("scene");
const overlay = document.getElementById("wires");
const gl = canvas.getContext("webgl", { antialias: true, alpha: true });
if (!gl) {
  document.body.insertAdjacentHTML("beforeend", '<p class="msg">Your browser cannot show 3D here. <a href="https://rushitech-ai.onrender.com/" style="color:#7df9ff">Open our website</a></p>');
  throw new Error("WebGL is not available");
}

/* ---------- geometry ---------- */
const rgb = (hex, a = 1) => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255, a];
const C = {
  floor: rgb("#d3c3a8"), floor2: rgb("#cbb89b"), wood: rgb("#9a6239"), woodfloor: rgb("#9d744f"), oak: rgb("#d2a877"), white: rgb("#f2f1ee"),
  wall: rgb("#e6e2da"), dark: rgb("#20242c"), metal: rgb("#3a3f49"), steel: rgb("#c3c8d0"), navy: rgb("#10203f"), rug: rgb("#1b2a4a"),
  blue: rgb("#0b5cff"), shell: rgb("#f4f7fb"), joint: rgb("#2257d8"), visor: rgb("#0a1426"), leaf: rgb("#2f8048"), leaf2: rgb("#3f9a58"),
  pot: rgb("#b0643c"), leather: rgb("#6a3f2a"), glass: rgb("#bfe6ff", 0.13), glow: rgb("#ffe6bd"), eye: rgb("#7df9ff"), neon: rgb("#38a0ff"),
};
const solid = [], glass = [], lights = [];

function tri(target, a, b, c, na, nb, nc, colour) {
  for (const [p, n] of [[a, na], [b, nb], [c, nc]]) target.push(p[0], p[1], p[2], n[0], n[1], n[2], colour[0], colour[1], colour[2], colour[3]);
}
function quad(target, a, b, c, d, n, colour) {
  tri(target, a, b, c, n, n, n, colour);
  tri(target, a, c, d, n, n, n, colour);
}
function box(x0, y0, z0, x1, y1, z1, colour, target = solid) {
  quad(target, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], colour);
  quad(target, [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [0, 0, -1], colour);
  quad(target, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], colour);
  quad(target, [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [0, 1, 0], colour);
  quad(target, [x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [-1, 0, 0], colour);
  quad(target, [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0], colour);
}
function cylinder(x, y, z0, z1, r, colour, sides = 12, target = solid) {
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2, b = ((i + 1) / sides) * Math.PI * 2;
    const na = [Math.cos(a), Math.sin(a), 0], nb = [Math.cos(b), Math.sin(b), 0];
    const p = [x + r * na[0], y + r * na[1]], q = [x + r * nb[0], y + r * nb[1]];
    tri(target, [p[0], p[1], z0], [q[0], q[1], z0], [q[0], q[1], z1], na, nb, nb, colour);
    tri(target, [p[0], p[1], z0], [q[0], q[1], z1], [p[0], p[1], z1], na, nb, na, colour);
    tri(target, [x, y, z1], [p[0], p[1], z1], [q[0], q[1], z1], [0, 0, 1], [0, 0, 1], [0, 0, 1], colour);
  }
}
function ball(x, y, z, rx, ry, rz, colour, target = solid, u = 12, v = 8) {
  const point = (i, j) => {
    const a = (i / u) * Math.PI * 2, b = (j / v) * Math.PI - Math.PI / 2;
    const n = [Math.cos(b) * Math.cos(a), Math.cos(b) * Math.sin(a), Math.sin(b)];
    return [[x + rx * n[0], y + ry * n[1], z + rz * n[2]], n];
  };
  for (let i = 0; i < u; i++) {
    for (let j = 0; j < v; j++) {
      const [a, na] = point(i, j), [b, nb] = point(i + 1, j), [c, nc] = point(i + 1, j + 1), [d, nd] = point(i, j + 1);
      tri(target, a, b, c, na, nb, nc, colour);
      tri(target, a, c, d, na, nc, nd, colour);
    }
  }
}

/* ---------- pictures on flat surfaces ---------- */
const pictures = [];
function picture(source, corners) {
  pictures.push({ source, corners }); // corners: bottom-left, bottom-right, top-right, top-left
}
/** A picture facing -y (towards the entrance) when facing is -1, or +y when 1. */
function standing(source, x, y, z, w, h, facing = -1) {
  const s = -facing;
  picture(source, [[x - (w / 2) * s, y, z - h / 2], [x + (w / 2) * s, y, z - h / 2], [x + (w / 2) * s, y, z + h / 2], [x - (w / 2) * s, y, z + h / 2]]);
}
function words(lines, width, height, background, colours, sizes) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const g = c.getContext("2d");
  g.fillStyle = background;
  g.fillRect(0, 0, width, height);
  g.textAlign = "center";
  g.textBaseline = "middle";
  lines.forEach((line, i) => {
    g.fillStyle = colours[i];
    g.font = `800 ${sizes[i]}px "Segoe UI", sans-serif`;
    g.fillText(line, width / 2, (height * (i + 1)) / (lines.length + 1), width - 24);
  });
  return c;
}

/* ---------- furniture ---------- */
function robot(x, y, f, key) {
  ball(x, y, 0.86, 0.22, 0.17, 0.31, C.shell);
  ball(x, y + 0.15 * f, 0.9, 0.07, 0.04, 0.07, C.eye, lights, 8, 6);
  cylinder(x, y, 1.14, 1.2, 0.06, C.joint, 10);
  ball(x, y, 1.37, 0.2, 0.18, 0.18, C.shell);
  ball(x, y + 0.1 * f, 1.37, 0.15, 0.1, 0.11, C.visor);
  for (const side of [-1, 1]) {
    ball(x + side * 0.06, y + 0.2 * f, 1.38, 0.028, 0.015, 0.028, C.eye, lights, 8, 6);
    ball(x + side * 0.2, y, 1.38, 0.04, 0.06, 0.07, C.joint, solid, 8, 6);
    ball(x + side * 0.25, y + 0.02 * f, 0.98, 0.085, 0.085, 0.09, C.joint, solid, 8, 6);
    ball(x + side * 0.27, y + 0.2 * f, 0.86, 0.055, 0.22, 0.055, C.shell, solid, 8, 6);
    ball(x + side * 0.11, y + 0.16 * f, 0.58, 0.085, 0.23, 0.08, C.shell, solid, 8, 6);
  }
  if (key) SEATS[key] = [x, y, 1.65];
}
function chair(x, y, f) {
  cylinder(x, y, 0.03, 0.07, 0.27, C.metal, 10);
  cylinder(x, y, 0.07, 0.43, 0.035, C.steel, 8);
  box(x - 0.24, y - 0.23, 0.43, x + 0.24, y + 0.23, 0.51, C.dark);
  const back = y - 0.23 * f;
  box(x - 0.22, Math.min(back, back - 0.07 * f), 0.55, x + 0.22, Math.max(back, back - 0.07 * f), 1.12, C.dark);
}
let screenCount = 0;
function desk(x, y, f = 1, width = 1.4, agent = true, key = null) {
  box(x - width / 2, y - 0.36, 0.72, x + width / 2, y + 0.36, 0.76, C.oak);
  for (const side of [-1, 1]) box(x + side * (width / 2) - 0.03, y - 0.32, 0, x + side * (width / 2) + 0.02, y + 0.32, 0.72, C.white);
  const back = y + 0.2 * f;
  box(x - 0.05, back - 0.02, 0.76, x + 0.05, back + 0.02, 0.92, C.metal);
  box(x - 0.36, back - 0.025, 0.9, x + 0.36, back + 0.025, 1.34, C.dark);
  standing(`screen${screenCount++ % 4}.jpg`, x, back - 0.028 * f, 1.12, 0.68, 0.38, -f);
  box(x - 0.22, y - 0.14 * f - 0.08, 0.76, x + 0.22, y - 0.14 * f + 0.08, 0.78, C.metal);
  chair(x, y - 0.68 * f, f);
  if (agent) robot(x, y - 0.66 * f, f, key);
}
function plant(x, y, s = 1) {
  cylinder(x, y, 0, 0.42 * s, 0.2 * s, C.pot, 10);
  const leaves = [[0, 0, 0.9, 0.34], [-0.18, 0.08, 0.72, 0.24], [0.2, -0.06, 0.78, 0.23], [0.04, 0.14, 1.14, 0.22], [-0.08, -0.14, 1.02, 0.2]];
  leaves.forEach(([dx, dy, z, r], i) => ball(x + dx * s, y + dy * s, z * s, r * s, r * s, r * s * 0.9, i % 2 ? C.leaf2 : C.leaf, solid, 8, 6));
}
function glassWall(x0, y0, x1, y1, door) {
  const alongX = Math.abs(y1 - y0) < 1e-6;
  const [start, end] = alongX ? [x0, x1] : [y0, y1];
  for (const [a, b] of door ? [[start, door[0]], [door[1], end]] : [[start, end]]) {
    if (b - a < 0.05) continue;
    const bar = (u0, u1, z0, z1, colour, t, target) =>
      alongX ? box(u0, y0 - t, z0, u1, y0 + t, z1, colour, target) : box(x0 - t, u0, z0, x0 + t, u1, z1, colour, target);
    bar(a, b, 0, 0.1, C.metal, 0.035);
    bar(a, b, 2.44, 2.5, C.metal, 0.035);
    bar(a, b, 0.1, 2.44, C.glass, 0.008, glass);
    const posts = Math.max(1, Math.round((b - a) / 1.2));
    for (let i = 0; i <= posts; i++) {
      const u = a + ((b - a) * i) / posts;
      bar(u - 0.025, u + 0.025, 0, 2.5, C.metal, 0.03);
    }
  }
}
function sofa(x, y, w, f) {
  box(x - w / 2, y - 0.4, 0.1, x + w / 2, y + 0.4, 0.45, C.leather);
  box(x - w / 2, y - 0.4 * f - 0.1, 0.45, x + w / 2, y - 0.4 * f + 0.1, 0.95, C.leather);
  for (const side of [-1, 1]) box(x + side * (w / 2) - 0.1, y - 0.4, 0.45, x + side * (w / 2) + 0.1, y + 0.4, 0.68, C.leather);
}

/* ---------- the office ---------- */
function build() {
  // floor with large tiles, and the plinth
  for (let i = -14; i < 14; i += 2) for (let j = 0; j < 10; j++) {
    const y = -0.4 + j * 1.98;
    box(i, y, -0.3, i + 2, y + 1.98, 0, (i / 2 + j) % 2 ? C.floor : C.floor2);
  }
  box(-14.3, -0.7, -0.62, 14.3, 19.7, -0.3, C.white);
  box(-14, 19.2, 0, 14, 19.4, 0.8, C.wall);
  box(-14, 19.2, 3.1, 14, 19.4, 3.4, C.wall);
  for (let i = 0; i <= 14; i++) box(-14 + i * 2 - 0.06, 19.2, 0.8, -14 + i * 2 + 0.06, 19.4, 3.1, C.metal);
  box(-14, 19.28, 0.8, 14, 19.32, 3.1, C.glass, glass);
  box(-14.15, -0.4, 0, -13.95, 19.4, 1.15, C.wall);
  box(13.95, -0.4, 0, 14.15, 19.4, 1.15, C.wall);

  // brand wall and waiting area
  box(-14, 17.5, 0, -7.2, 17.75, 3.6, C.white);
  box(-14, 17.45, 0, -12.9, 17.5, 3.6, C.wood);
  standing("logo.jpg", -10.1, 17.44, 2.15, 3.6, 2.4);
  box(-13.8, 17.36, 0.1, -7.4, 17.44, 0.16, C.glow, lights);
  plant(-13.2, 16.6, 1.4);
  plant(-7.8, 16.8, 1.4);
  sofa(-10.6, 15.2, 2.4, -1);
  box(-11.3, 13.5, 0.35, -9.9, 14.1, 0.42, C.wood);

  // cabins
  const edges = [-6.8, -2.0, 1.4, 4.8, 8.2];
  for (let i = 0; i < 4; i++) {
    const a = edges[i], b = edges[i + 1], mid = (a + b) / 2;
    glassWall(a, 14.4, b, 14.4, [b - 1.2, b - 0.2]);
    glassWall(a, 14.4, a, 19.2);
    glassWall(b, 14.4, b, 19.2);
    box(a + 0.05, 14.45, 0, b - 0.05, 19.15, 0.015, C.woodfloor);
    box(a + 0.3, 18.95, 0, b - 0.3, 19.15, 2.2, C.wood);
    box(a + 0.4, 18.9, 2.0, b - 0.4, 18.95, 2.06, C.glow, lights);
    desk(mid, 16.4, -1, i === 0 ? 2.2 : 1.7, i > 1, i === 2 ? "legal" : i === 3 ? "marketing" : null);
    chair(mid - 0.5, 15.4, 1);
    plant(a + 0.55, 18.4, 0.9);
    if (i === 0) SEATS.director = [mid, 17.0, 1.7];
    if (i === 1) SEATS.manager = [mid, 17.0, 1.7];
  }

  // lounge and sign
  glassWall(8.2, 14.4, 14, 14.4, [8.6, 10.2]);
  box(8.25, 14.45, 0, 13.95, 19.15, 0.015, C.woodfloor);
  sofa(11.1, 18.2, 2.6, -1);
  cylinder(11.1, 16.8, 0.35, 0.42, 0.55, C.wood, 24);
  plant(13.3, 18.6, 1.3);
  plant(8.9, 18.6, 1.3);
  box(10.2, 14.2, 1.7, 13.7, 14.32, 4.0, C.navy);
  box(10.2, 14.16, 1.7, 13.7, 14.2, 1.76, C.neon, lights);
  box(10.2, 14.16, 3.94, 13.7, 14.2, 4.0, C.neon, lights);
  standing(words(["Build Your", "AI Office"], 512, 320, "#10203f", ["#fff", "#fff"], [84, 84]), 11.95, 14.15, 2.85, 3.3, 2.06);

  // team desks
  const teams = [["sales", "accounts", "hr"], ["support", "projects", "content"], ["research", "estimation", "software"]];
  teams.forEach((row, r) => {
    const y = 11.6 - r * 2.9;
    row.forEach((key, c) => {
      const x = -4.4 + c * 4.4;
      for (const dx of [-0.72, 0.72]) {
        desk(x + dx, y - 0.4, 1);
        desk(x + dx, y + 0.4, -1);
      }
      box(x - 1.45, y - 0.03, 0.76, x + 1.45, y + 0.03, 1.02, C.blue);
      SEATS[key] = [x, y, 1.75];
    });
  });
  for (const x of [-6.6, 6.6]) for (const y of [5.6, 8.6, 11.6]) plant(x, y, 0.85);

  // meeting room
  glassWall(-7.4, 6.4, -7.4, 12.6, [8.0, 9.4]);
  glassWall(-14, 6.4, -7.4, 6.4);
  glassWall(-14, 12.6, -7.4, 12.6);
  box(-13.9, 6.45, 0, -7.45, 12.55, 0.015, C.woodfloor);
  box(-12.7, 8.9, 0.72, -8.9, 10.3, 0.8, C.wood);
  for (const x of [-11.9, -9.7]) cylinder(x, 9.6, 0, 0.72, 0.22, C.metal);
  for (let i = 0; i < 5; i++) {
    chair(-12.3 + i * 0.76, 8.45, 1);
    chair(-12.3 + i * 0.76, 10.75, -1);
  }
  robot(-12.3, 10.72, -1, "meeting");
  robot(-10.78, 8.48, 1);
  robot(-9.26, 10.72, -1);
  box(-13.9, 8.3, 0.8, -13.8, 10.9, 2.4, C.dark);
  plant(-13.3, 7.1, 1.2);
  plant(-13.3, 11.9, 1.2);

  // data room
  glassWall(-7.4, 0.2, -7.4, 5.4, [2.2, 3.8]);
  glassWall(-14, 5.4, -7.4, 5.4);
  box(-13.9, 0, 0, -7.45, 5.35, 0.02, C.navy);
  [1.5, 3.9].forEach((y, r) => {
    for (let i = 0; i < 5; i++) {
      const x = -13.0 + i * 1.15;
      box(x - 0.4, y - 0.35, 0.02, x + 0.4, y + 0.35, 1.9, C.dark);
      for (let k = 0; k < 8; k++) {
        const to = x + ((i + k + r) % 3 ? 0.3 : 0.05);
        for (const face of [-0.362, 0.35]) box(x - 0.3, y + face, 0.25 + k * 0.2, to, y + face + 0.012, 0.29 + k * 0.2, (i + k) % 2 ? C.eye : C.neon, lights);
      }
    }
  });
  SEATS.data = [-10.7, 2.7, 2.1];

  // tender desk
  glassWall(7.4, 8.2, 7.4, 13.2, [9.0, 10.4]);
  glassWall(7.4, 8.2, 14, 8.2);
  glassWall(7.4, 13.2, 14, 13.2);
  box(7.45, 8.25, 0, 13.95, 13.15, 0.015, C.woodfloor);
  desk(9.4, 11.3, 1, 1.4, true, "tender");
  desk(11.4, 11.3, 1);
  for (const x of [8.6, 12.9]) for (let k = 0; k < 4; k++) box(x - 0.6, 12.5, 0.3 + k * 0.45, x + 0.6, 12.95, 0.36 + k * 0.45, C.wood);
  plant(13.3, 8.9, 1.2);

  // admin
  glassWall(7.4, 0.2, 7.4, 6.4, [2.2, 3.8]);
  glassWall(7.4, 6.4, 14, 6.4);
  box(7.45, 0, 0, 13.95, 6.35, 0.015, C.woodfloor);
  [[9.5, 2.2], [11.7, 2.2], [9.5, 4.7], [11.7, 4.7]].forEach(([x, y]) => desk(x, y, 1, 1.4, true, x === 9.5 && y === 4.7 ? "admin" : null));
  box(12.5, 5.7, 0, 13.8, 6.2, 0.9, C.wood);
  plant(13.3, 0.8, 1.3);

  // reception
  box(-4.2, 3.7, 0, 4.2, 3.95, 2.35, C.wood);
  box(-2.9, 3.64, 0.95, 2.9, 3.7, 2.15, C.white);
  standing(words(["RushiTech.AI", "Smarter Workflows. Better Productivity."], 1024, 212, "#f2f1ee", ["#0b5cff", "#0a1a38"], [92, 42]), 0, 3.62, 1.55, 5.8, 1.2);
  box(-4.1, 3.62, 2.26, 4.1, 3.7, 2.32, C.glow, lights);
  box(-1.9, 1.7, 0, 1.9, 2.4, 1.05, C.white);
  box(-2.0, 1.6, 1.05, 2.0, 2.5, 1.12, C.wood);
  box(-1.8, 1.66, 0.12, 1.8, 1.7, 0.18, C.neon, lights);
  standing(words(["R"], 128, 128, "#f2f1ee", ["#0b5cff"], [110]), 0, 1.69, 0.62, 0.7, 0.7);
  chair(0.5, 2.95, -1);
  robot(0.5, 2.92, -1, "reception");
  box(-1.8, -0.25, 0, 1.8, 0.75, 0.025, C.rug);
  picture(words(["Welcome"], 512, 142, "#1b2a4a", ["#fff"], [88]), [[-1.8, -0.25, 0.03], [1.8, -0.25, 0.03], [1.8, 0.75, 0.03], [-1.8, 0.75, 0.03]]);
  for (const side of [-1, 1]) {
    plant(side * 3.4, 2.8, 1.5);
    plant(side * 4.6, 0.8, 1.1);
    glassWall(side * 4.2, 0.2, side * 4.2, 3.7);
    sofa(side * 5.8, 1.9, 1.1, 1);
  }
}

/* ---------- WebGL ---------- */
function program(vs, fs) {
  const p = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  return p;
}
const lit = program(
  `attribute vec3 p; attribute vec3 n; attribute vec4 c; uniform mat4 m; uniform float glow; varying vec4 v;
   void main() {
     float sun = max(dot(n, normalize(vec3(-0.45, -0.6, 0.75))), 0.0);
     float sky = 0.5 + 0.5 * n.z;
     vec3 shade = c.rgb * (0.36 + 0.26 * sky + 0.5 * sun);
     v = vec4(mix(shade, c.rgb * 1.08, glow), c.a);
     gl_Position = m * vec4(p, 1.0);
   }`,
  `precision mediump float; varying vec4 v; void main() { gl_FragColor = vec4(v.rgb * v.a, v.a); }`,
);
const textured = program(
  `attribute vec3 p; attribute vec2 t; uniform mat4 m; varying vec2 v; void main() { v = t; gl_Position = m * vec4(p, 1.0); }`,
  `precision mediump float; varying vec2 v; uniform sampler2D s; void main() { gl_FragColor = texture2D(s, v); }`,
);

function buffer(data) {
  const b = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  return { b, count: data.length };
}

const textures = new Map();
function texture(source) {
  if (textures.has(source)) return textures.get(source);
  const t = gl.createTexture();
  textures.set(source, t);
  const upload = (image) => {
    // square power-of-two copy, so every picture can be filtered smoothly
    const c = document.createElement("canvas");
    c.width = c.height = 512;
    c.getContext("2d").drawImage(image, 0, 0, 512, 512);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    dirty = true;
  };
  gl.bindTexture(gl.TEXTURE_2D, t);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([40, 60, 90, 255]));
  if (typeof source === "string") {
    const img = new Image();
    img.onload = () => upload(img);
    img.src = source;
  } else upload(source);
  return t;
}

/* ---------- camera ---------- */
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function viewProjection(eye, target, aspect, fov) {
  const z = norm(sub(eye, target)), x = norm(cross([0, 0, 1], z)), y = cross(z, x);
  const view = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, eye), -dot(y, eye), -dot(z, eye), 1];
  const f = 1 / Math.tan(fov / 2), near = 0.5, far = 200;
  const proj = [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, (2 * far * near) / (near - far), 0];
  const out = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[c * 4 + r] += proj[k * 4 + r] * view[c * 4 + k];
  return out;
}

const TARGET = [0, 9.2, 0.6];
const HUB = [0, 8.7, 5.2];
const cam = { turn: innerWidth < innerHeight * 0.8 ? 1.35 : 0, tilt: innerWidth < innerHeight * 0.8 ? 1.0 : 0.74, zoom: 1, spin: true };
let dirty = true, matrix = null, size = [1, 1];

build();
const solidBuffer = buffer(solid), glassBuffer = buffer(glass), lightBuffer = buffer(lights);
const flat = pictures.map((p) => {
  const [a, b, c, d] = p.corners;
  return { t: texture(p.source), buf: buffer([...a, 0, 0, ...b, 1, 0, ...c, 1, 1, ...a, 0, 0, ...c, 1, 1, ...d, 0, 1]) };
});

function drawColoured(buf, glow) {
  gl.useProgram(lit);
  gl.uniformMatrix4fv(gl.getUniformLocation(lit, "m"), false, matrix);
  gl.uniform1f(gl.getUniformLocation(lit, "glow"), glow);
  gl.bindBuffer(gl.ARRAY_BUFFER, buf.b);
  [["p", 3, 0], ["n", 3, 12], ["c", 4, 24]].forEach(([name, n, offset]) => {
    const at = gl.getAttribLocation(lit, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, n, gl.FLOAT, false, 40, offset);
  });
  gl.drawArrays(gl.TRIANGLES, 0, buf.count / 10);
}

function render() {
  const ratio = Math.min(window.devicePixelRatio || 1, 1.75);
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = overlay.width = Math.round(w * ratio);
    canvas.height = overlay.height = Math.round(h * ratio);
  }
  size = [w, h];
  const aspect = w / h;
  const distance = 39 * Math.min(1.85, Math.max(1, 1.45 / aspect)) * cam.zoom; // phones: a little closer, pinch for more
  const eye = [TARGET[0] + distance * Math.cos(cam.tilt) * Math.sin(cam.turn), TARGET[1] - distance * Math.cos(cam.tilt) * Math.cos(cam.turn), TARGET[2] + distance * Math.sin(cam.tilt)];
  matrix = viewProjection(eye, TARGET, aspect, 0.62);

  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.enable(gl.DEPTH_TEST);
  gl.disable(gl.BLEND);
  gl.depthMask(true);
  drawColoured(solidBuffer, 0);
  drawColoured(lightBuffer, 1);

  gl.useProgram(textured);
  gl.uniformMatrix4fv(gl.getUniformLocation(textured, "m"), false, matrix);
  const ap = gl.getAttribLocation(textured, "p"), at = gl.getAttribLocation(textured, "t");
  for (const q of flat) {
    gl.bindTexture(gl.TEXTURE_2D, q.t);
    gl.bindBuffer(gl.ARRAY_BUFFER, q.buf.b);
    gl.enableVertexAttribArray(ap);
    gl.vertexAttribPointer(ap, 3, gl.FLOAT, false, 20, 0);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 20, 12);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }
  gl.disableVertexAttribArray(2);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.depthMask(false);
  drawColoured(glassBuffer, 0.4);
  gl.depthMask(true);
}

function project(p) {
  const m = matrix;
  const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12];
  const y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13];
  const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  return [(x / w + 1) * 0.5 * size[0], (1 - y / w) * 0.5 * size[1], w];
}

/* ---------- wires, data and name tags ---------- */
const wire = (a, b) => {
  const lift = 1.5 + 0.12 * Math.hypot(a[0] - b[0], a[1] - b[1]);
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.max(a[2], b[2]) + lift];
  return Array.from({ length: 29 }, (_, i) => {
    const t = i / 28;
    return [0, 1, 2].map((k) => (1 - t) ** 2 * a[k] + 2 * (1 - t) * t * mid[k] + t * t * b[k]);
  });
};
const WIRES = AGENTS.map(([key]) => ({ key, points: wire(SEATS[key], HUB) }));
const ctx = overlay.getContext("2d");
let chosen = null;

function drawWires(time) {
  const k = overlay.width / size[0];
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.clearRect(0, 0, size[0], size[1]);
  WIRES.forEach((w, i) => {
    const line = w.points.map(project);
    const strong = !chosen || chosen === w.key;
    for (const [width, colour] of [[6, `rgba(90,235,255,${strong ? 0.16 : 0.04})`], [1.6, `rgba(90,235,255,${strong ? 0.9 : 0.22})`]]) {
      ctx.lineWidth = width;
      ctx.strokeStyle = colour;
      ctx.beginPath();
      line.forEach(([x, y], j) => (j ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
    if (!strong) return;
    for (let n = 0; n < 2; n++) {
      let t = (time * 0.00022 + n / 2 + i * 0.137) % 1;
      if (i % 2) t = 1 - t; // data goes both ways
      const at = t * (line.length - 1), a = Math.floor(at), f = at - a, b = Math.min(a + 1, line.length - 1);
      const x = line[a][0] + (line[b][0] - line[a][0]) * f, y = line[a][1] + (line[b][1] - line[a][1]) * f;
      ctx.fillStyle = i % 3 ? "#ffffff" : "#ffd28a";
      ctx.shadowColor = i % 3 ? "#5aebff" : "#ffbc50";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  });
  const [hx, hy] = project(HUB);
  const beat = 1 + 0.12 * Math.sin(time * 0.005);
  ctx.fillStyle = "rgba(90,235,255,.25)";
  ctx.beginPath();
  ctx.arc(hx, hy, 26 * beat, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#08182f";
  ctx.strokeStyle = "#5aebff";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(hx, hy, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#fff";
  ctx.font = '800 12px "Segoe UI", sans-serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("AI", hx, hy);
}

const labels = document.getElementById("labels");
const tags = AGENTS.map(([key, short, title, text, photo]) => {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "tag";
  b.dataset.key = key;
  b.setAttribute("aria-label", title);
  b.innerHTML = `${photo ? `<img src="${photo}" alt="">` : ""}<span>${short}</span>`;
  b.onclick = () => choose(key);
  labels.appendChild(b);
  return { key, el: b, photo };
});
function placeTags() {
  for (const t of tags) {
    const [x, y, w] = project(SEATS[t.key]);
    t.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, ${t.photo ? "-60%" : "-100%"})`;
    t.el.style.zIndex = String(1000 - Math.round(w * 10));
  }
}

/* ---------- the little card and the voice ---------- */
const card = document.getElementById("card");
let voiceOn = true;
function say(text) {
  const voice = window.speechSynthesis;
  if (!voice) return;
  voice.cancel();
  if (!voiceOn) return;
  const u = new SpeechSynthesisUtterance(text.replace("RushiTech.AI", "RushiTech dot A I"));
  u.lang = "en-IN";
  voice.speak(u);
}
function choose(key) {
  const [, , title, text] = AGENTS.find((a) => a[0] === key);
  chosen = key;
  card.querySelector("h2").textContent = title;
  card.querySelector("p").textContent = text;
  card.hidden = false;
  tags.forEach((t) => t.el.classList.toggle("on", t.key === key));
  say(`${key === "reception" ? "" : title + ". "}${text}`);
  dirty = true;
}
function shut() {
  chosen = null;
  card.hidden = true;
  tags.forEach((t) => t.el.classList.remove("on"));
  window.speechSynthesis?.cancel();
}
document.getElementById("close").onclick = shut;
addEventListener("keydown", (e) => {
  if (e.key === "Escape") shut();
  if (e.key === "ArrowLeft" || e.key === "ArrowRight") { cam.turn += e.key === "ArrowLeft" ? -0.15 : 0.15; dirty = true; }
});

/* ---------- turning and zooming ---------- */
const spinButton = document.getElementById("spin");
if (matchMedia("(prefers-reduced-motion: reduce)").matches) cam.spin = false;
spinButton.setAttribute("aria-pressed", String(cam.spin));
spinButton.onclick = () => { cam.spin = !cam.spin; spinButton.setAttribute("aria-pressed", String(cam.spin)); };
document.getElementById("sound").onclick = (e) => {
  voiceOn = !voiceOn;
  e.currentTarget.setAttribute("aria-pressed", String(voiceOn));
  if (!voiceOn) window.speechSynthesis?.cancel();
};

const fingers = new Map();
let pinch = 0;
canvas.addEventListener("pointerdown", (e) => {
  canvas.setPointerCapture(e.pointerId);
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  canvas.classList.add("drag");
  pinch = 0;
});
canvas.addEventListener("pointermove", (e) => {
  const last = fingers.get(e.pointerId);
  if (!last) return;
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
  if (fingers.size === 1) {
    cam.turn -= (e.clientX - last[0]) * 0.006;
    cam.tilt = Math.min(1.35, Math.max(0.25, cam.tilt + (e.clientY - last[1]) * 0.004));
  } else if (fingers.size === 2) {
    const [a, b] = [...fingers.values()];
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (pinch) cam.zoom = Math.min(1.5, Math.max(0.35, (cam.zoom * pinch) / d));
    pinch = d;
  }
  dirty = true;
});
const lift = (e) => { fingers.delete(e.pointerId); pinch = 0; if (!fingers.size) canvas.classList.remove("drag"); };
canvas.addEventListener("pointerup", lift);
canvas.addEventListener("pointercancel", lift);
canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  cam.zoom = Math.min(1.5, Math.max(0.35, cam.zoom * Math.exp(e.deltaY * 0.001)));
  dirty = true;
}, { passive: false });
addEventListener("resize", () => (dirty = true));

let before = performance.now();
function frame(now) {
  const passed = Math.min(60, now - before);
  before = now;
  if (cam.spin && !fingers.size && !chosen) { cam.turn += passed * 0.00012; dirty = true; }
  if (dirty) { render(); placeTags(); dirty = false; }
  drawWires(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
