import java.io.*;
import java.nio.file.*;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.IntStream;

/** A small path tracer for the office rooms. Scenes come from render.py: java Render.java scene.txt out.ppm */
public class Render {
    static final int PAINT = 0, EMIT = 1, FLOOR = 2, PLASTER = 3, WOOD = 4, FABRIC = 5, LEAF = 6, SCREEN = 7, METAL = 8;
    static final int TW = 960, TH = 472;
    static double[][] B, S, C, L, M;
    static byte[][] TEX;
    static final double[] GAMMA = new double[256];

    static final class Rng {
        long s;
        Rng(long seed) { s = seed * 0x9E3779B97F4A7C15L + 0x632BE59BD9B4E019L; next(); next(); }
        double next() {
            s ^= s << 13; s ^= s >>> 7; s ^= s << 17;
            return (s >>> 11) * 0x1.0p-53;
        }
    }

    static final class Hit { double t, nx, ny, nz, tex; int mat; double[] box; final int[] stack = new int[64]; }

    static double fract(double v) { return v - Math.floor(v); }
    static double hash(double x, double y) { return fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453); }
    static double noise(double x, double y) {
        double ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
        fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        double a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
        return (a + (b - a) * fx) * (1 - fy) + (c + (d - c) * fx) * fy;
    }
    static double fbm(double x, double y) {
        double a = .5, s = 0;
        for (int i = 0; i < 4; i++) { s += a * noise(x, y); x *= 2.07; y *= 2.07; a *= .5; }
        return s;
    }

    // bounding volume hierarchy over all boxes (type 0), spheres (1) and cylinders (2)
    static int[] PT, PI, ORDER;
    static double[][] BOUNDS;
    static final ArrayList<double[]> NODES = new ArrayList<>(); // min xyz, max xyz, left or first, count (0 = inner), right
    static double[][] N;

    static void build() {
        int n = B.length + S.length + C.length;
        PT = new int[n]; PI = new int[n]; BOUNDS = new double[n][];
        int k = 0;
        for (int i = 0; i < B.length; i++, k++) { PT[k] = 0; PI[k] = i; double[] b = B[i]; BOUNDS[k] = new double[]{b[0], b[1], b[2], b[4], b[5], b[6]}; }
        for (int i = 0; i < S.length; i++, k++) { PT[k] = 1; PI[k] = i; double[] q = S[i]; BOUNDS[k] = new double[]{q[0] - q[3], q[1] - q[3], q[2] - q[3], q[0] + q[3], q[1] + q[3], q[2] + q[3]}; }
        for (int i = 0; i < C.length; i++, k++) { PT[k] = 2; PI[k] = i; double[] c = C[i]; BOUNDS[k] = new double[]{c[0] - c[3], c[1], c[2] - c[3], c[0] + c[3], c[4], c[2] + c[3]}; }
        ORDER = IntStream.range(0, n).toArray();
        node(0, n);
        N = NODES.toArray(new double[0][]);
    }

    static double area(double[] b) { double x = b[3] - b[0], y = b[4] - b[1], z = b[5] - b[2]; return x * y + y * z + z * x; }
    static void grow(double[] box, double[] b) { for (int i = 0; i < 3; i++) { box[i] = Math.min(box[i], b[i]); box[i + 3] = Math.max(box[i + 3], b[i + 3]); } }
    static double[] empty() { return new double[]{1e30, 1e30, 1e30, -1e30, -1e30, -1e30}; }

    /** Splits where the surface area heuristic says rays will do the least work. */
    static int node(int from, int to) {
        double[] box = empty();
        for (int i = from; i < to; i++) grow(box, BOUNDS[ORDER[i]]);
        int id = NODES.size();
        double[] me = {box[0], box[1], box[2], box[3], box[4], box[5], from, to - from, 0};
        NODES.add(me);
        int count = to - from;
        if (count <= 2) return id;
        double best = count * area(box);
        int bestAxis = -1, bestAt = -1;
        for (int axis = 0; axis < 3; axis++) {
            sort(from, to, axis);
            double[] right = new double[count];
            double[] acc = empty();
            for (int i = count - 1; i > 0; i--) { grow(acc, BOUNDS[ORDER[from + i]]); right[i] = area(acc); }
            acc = empty();
            for (int i = 1; i < count; i++) {
                grow(acc, BOUNDS[ORDER[from + i - 1]]);
                double cost = area(box) * .5 + area(acc) * i + right[i] * (count - i);
                if (cost < best) { best = cost; bestAxis = axis; bestAt = i; }
            }
        }
        if (bestAxis < 0) return id;
        sort(from, to, bestAxis);
        int left = node(from, from + bestAt), rightId = node(from + bestAt, to);
        me[6] = left; me[7] = 0; me[8] = rightId;
        return id;
    }

    static void sort(int from, int to, int axis) {
        Integer[] part = new Integer[to - from];
        for (int i = from; i < to; i++) part[i - from] = ORDER[i];
        Arrays.sort(part, Comparator.comparingDouble(i -> BOUNDS[i][axis] + BOUNDS[i][axis + 3]));
        for (int i = from; i < to; i++) ORDER[i] = part[i - from];
    }

    /** Nearest hit along the ray; for shadows it returns as soon as anything blocks the way. */
    static boolean trace(double ox, double oy, double oz, double dx, double dy, double dz, double limit, boolean shadow, Hit h) {
        h.t = limit; h.mat = -1; h.tex = -1; h.box = null;
        double ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
        int[] stack = h.stack;
        int top = 0;
        stack[top++] = 0;
        while (top > 0) {
            double[] nd = N[stack[--top]];
            double ax = (nd[0] - ox) * ix, bx = (nd[3] - ox) * ix, ay = (nd[1] - oy) * iy, by = (nd[4] - oy) * iy, az = (nd[2] - oz) * iz, bz = (nd[5] - oz) * iz;
            double tn = Math.max(Math.max(Math.min(ax, bx), Math.min(ay, by)), Math.min(az, bz));
            double tf = Math.min(Math.min(Math.max(ax, bx), Math.max(ay, by)), Math.max(az, bz));
            if (tn > tf || tf < .001 || tn > h.t) continue;
            int count = (int) nd[7];
            if (count == 0) { stack[top++] = (int) nd[6]; stack[top++] = (int) nd[8]; continue; }
            for (int k = (int) nd[6], end = k + count; k < end; k++) {
                int p = ORDER[k], i = PI[p];
                boolean found = PT[p] == 0 ? box(B[i], ox, oy, oz, dx, dy, dz, ix, iy, iz, h) : PT[p] == 1 ? sphere(S[i], ox, oy, oz, dx, dy, dz, h) : cylinder(C[i], ox, oy, oz, dx, dy, dz, iy, h);
                if (found && shadow) return true;
            }
        }
        return h.mat >= 0;
    }

    static boolean box(double[] b, double ox, double oy, double oz, double dx, double dy, double dz, double ix, double iy, double iz, Hit h) {
        double ax = (b[0] - ox) * ix, bx = (b[4] - ox) * ix, ay = (b[1] - oy) * iy, by = (b[5] - oy) * iy, az = (b[2] - oz) * iz, bz = (b[6] - oz) * iz;
        double nx = ax < bx ? ax : bx, fx = ax < bx ? bx : ax, ny = ay < by ? ay : by, fy = ay < by ? by : ay, nz = az < bz ? az : bz, fz = az < bz ? bz : az;
        double tn = nx > ny ? (nx > nz ? nx : nz) : (ny > nz ? ny : nz), tf = fx < fy ? (fx < fz ? fx : fz) : (fy < fz ? fy : fz);
        if (!(tn < tf && tn > .001 && tn < h.t)) return false;
        h.t = tn; h.mat = (int) b[3]; h.tex = b[7]; h.box = b;
        h.nx = h.ny = h.nz = 0;
        if (tn == nx) h.nx = -Math.signum(dx); else if (tn == ny) h.ny = -Math.signum(dy); else h.nz = -Math.signum(dz);
        return true;
    }

    static boolean sphere(double[] s, double ox, double oy, double oz, double dx, double dy, double dz, Hit h) {
        double cx = ox - s[0], cy = oy - s[1], cz = oz - s[2], b = cx * dx + cy * dy + cz * dz, c = cx * cx + cy * cy + cz * cz - s[3] * s[3], d = b * b - c;
        if (d <= 0) return false;
        double t = -b - Math.sqrt(d);
        if (!(t > .001 && t < h.t)) return false;
        h.t = t; h.mat = (int) s[4]; h.tex = -1; h.box = null;
        h.nx = (cx + dx * t) / s[3]; h.ny = (cy + dy * t) / s[3]; h.nz = (cz + dz * t) / s[3];
        return true;
    }

    static boolean cylinder(double[] c, double ox, double oy, double oz, double dx, double dy, double dz, double iy, Hit h) { // x, y0, z, r, y1, mat
        boolean found = false;
        double px = ox - c[0], pz = oz - c[2], A = dx * dx + dz * dz, b = px * dx + pz * dz, cc = px * px + pz * pz - c[3] * c[3], d = b * b - A * cc;
        if (d > 0) {
            double t = (-b - Math.sqrt(d)) / A, y = oy + dy * t;
            if (t > .001 && t < h.t && y > c[1] && y < c[4]) {
                h.t = t; h.mat = (int) c[5]; h.tex = -1; h.box = null;
                h.nx = (px + dx * t) / c[3]; h.ny = 0; h.nz = (pz + dz * t) / c[3];
                found = true;
            }
        }
        double t = (c[4] - oy) * iy;
        if (t > .001 && t < h.t) {
            double qx = px + dx * t, qz = pz + dz * t;
            if (qx * qx + qz * qz < c[3] * c[3]) {
                h.t = t; h.mat = (int) c[5]; h.tex = -1; h.box = null; h.nx = 0; h.ny = 1; h.nz = 0;
                found = true;
            }
        }
        return found;
    }

    static void radiance(double ox, double oy, double oz, double dx, double dy, double dz, Rng r, Hit h, Hit sh, double[] out) {
        out[3] = out[4] = out[5] = 1; out[6] = out[7] = out[8] = 0; out[9] = 30; // surface colour, normal, depth
        double cr = 0, cg = 0, cb = 0, tr = 1, tg = 1, tb = 1;
        boolean sharp = true;
        for (int bounce = 0; bounce < 4; bounce++) {
            if (!trace(ox, oy, oz, dx, dy, dz, 1e9, false, h)) break;
            double px = ox + dx * h.t, py = oy + dy * h.t, pz = oz + dz * h.t, nx = h.nx, ny = h.ny, nz = h.nz;
            double[] m = M[h.mat];
            double ar = m[0], ag = m[1], ab = m[2], gloss = m[4], rough = m[5];
            int kind = (int) m[3];
            if (kind == EMIT) {
                if (sharp || m[7] > .5) { cr += tr * ar * m[6]; cg += tg * ag * m[6]; cb += tb * ab * m[6]; }
                break;
            }
            double k = 1;
            if (kind == FLOOR) {
                double pw = .19, id = Math.floor(px / pw), off = hash(id, 3) * 3, seg = Math.floor((pz + off) / 1.9);
                k = (.72 + .5 * hash(id, seg)) * (.72 + .56 * fbm(px * 55 + hash(seg, id) * 40, pz * 3.2));
                double gx = Math.abs(fract(px / pw) - .5) * pw, gz = Math.abs(fract((pz + off) / 1.9) - .5) * 1.9;
                if (gx > pw * .5 - .004 || gz > .945) k *= .35;
            } else if (kind == PLASTER) k = .93 + .14 * fbm((px + pz) * 7, py * 7);
            else if (kind == WOOD) k = .65 + .75 * fbm((px + py) * 4, pz * 38);
            else if (kind == FABRIC) k = .78 + .44 * noise((px + pz) * 160, (py + pz) * 160) * noise(px * 90 + py * 50, pz * 90 + py * 50);
            else if (kind == LEAF) k = .55 + .9 * hash(Math.floor(px * 38) + Math.floor(py * 38), Math.floor(pz * 38) + Math.floor(py * 38));
            ar *= k; ag *= k; ab *= k;
            if (bounce == 0) {
                out[6] = nx; out[7] = ny; out[8] = nz; out[9] = -dz * h.t;
                if (kind != SCREEN && kind != METAL) { out[3] = ar; out[4] = ag; out[5] = ab; }
            }
            if (kind == SCREEN && h.tex >= 0) {
                double u = -1, v = 0;
                double[] b = h.box;
                if (nz > .5) { u = (px - b[0]) / (b[4] - b[0]); v = (b[5] - py) / (b[5] - b[1]); }
                if (nx < -.5) { u = (pz - b[2]) / (b[6] - b[2]); v = (b[5] - py) / (b[5] - b[1]); }
                if (u >= 0) {
                    byte[] t = TEX[(int) h.tex];
                    double fx = Math.min(Math.max(u * TW - .5, 0), TW - 1.001), fy = Math.min(Math.max(v * TH - .5, 0), TH - 1.001);
                    int x0 = (int) fx, y0 = (int) fy;
                    double wx = fx - x0, wy = fy - y0;
                    double[] c = new double[3];
                    for (int i = 0; i < 3; i++) {
                        double a = GAMMA[t[(y0 * TW + x0) * 3 + i] & 255], bb = GAMMA[t[(y0 * TW + x0 + 1) * 3 + i] & 255];
                        double cc = GAMMA[t[((y0 + 1) * TW + x0) * 3 + i] & 255], d = GAMMA[t[((y0 + 1) * TW + x0 + 1) * 3 + i] & 255];
                        c[i] = (a + (bb - a) * wx) * (1 - wy) + (cc + (d - cc) * wx) * wy;
                    }
                    cr += tr * c[0] * m[6]; cg += tg * c[1] * m[6]; cb += tb * c[2] * m[6];
                    if (r.next() > .03) break;
                    double dn = dx * nx + dy * ny + dz * nz;
                    dx -= 2 * dn * nx; dy -= 2 * dn * ny; dz -= 2 * dn * nz;
                    ox = px + nx * .002; oy = py + ny * .002; oz = pz + nz * .002;
                    sharp = true;
                    continue;
                }
                ar = ag = ab = .015;
            }
            double facing = Math.max(-(dx * nx + dy * ny + dz * nz), 0), fr = 1 - facing;
            if (r.next() < gloss * (.35 + .65 * fr * fr * fr)) {
                double dn = dx * nx + dy * ny + dz * nz;
                double z = r.next() * 2 - 1, a = r.next() * 2 * Math.PI, q = Math.sqrt(1 - z * z);
                dx = dx - 2 * dn * nx + q * Math.cos(a) * rough; dy = dy - 2 * dn * ny + q * Math.sin(a) * rough; dz = dz - 2 * dn * nz + z * rough;
                double len = Math.sqrt(dx * dx + dy * dy + dz * dz);
                dx /= len; dy /= len; dz /= len;
                if (dx * nx + dy * ny + dz * nz < 0) break;
                if (kind == METAL) { tr *= Math.min(1, ar * 2); tg *= Math.min(1, ag * 2); tb *= Math.min(1, ab * 2); }
                ox = px + nx * .002; oy = py + ny * .002; oz = pz + nz * .002;
                sharp = true;
                continue;
            }
            tr *= ar; tg *= ag; tb *= ab;
            double sx = px + nx * .002, sy = py + ny * .002, sz = pz + nz * .002;
            // light the point directly from two of the lamps
            for (int n = 0; n < 2; n++) {
                double[] l = L[Math.min((int) (r.next() * L.length), L.length - 1)];
                double a = r.next(), b = r.next();
                double qx = l[0] + l[4] * a + l[8] * b - px, qy = l[1] + l[5] * a + l[9] * b - py, qz = l[2] + l[6] * a + l[10] * b - pz;
                double r2 = qx * qx + qy * qy + qz * qz, d = Math.sqrt(r2), lx = qx / d, ly = qy / d, lz = qz / d;
                double c0 = nx * lx + ny * ly + nz * lz;
                if (c0 <= 0) continue;
                double ux = l[5] * l[10] - l[6] * l[9], uy = l[6] * l[8] - l[4] * l[10], uz = l[4] * l[9] - l[5] * l[8];
                double area = Math.sqrt(ux * ux + uy * uy + uz * uz), c1 = Math.abs(ux * lx + uy * ly + uz * lz) / area;
                if (trace(sx, sy, sz, lx, ly, lz, d - .03, true, sh)) continue;
                double g = c0 * c1 * area * L.length / (Math.PI * Math.max(r2, .12)) * .5;
                cr += Math.min(tr * l[12] * g, 6); cg += Math.min(tg * l[13] * g, 6); cb += Math.min(tb * l[14] * g, 6);
            }
            // bounce in a cosine-weighted direction
            double a = r.next() * 2 * Math.PI, z = r.next(), q = Math.sqrt(z), w = Math.sqrt(1 - z);
            double ux, uy, uz;
            if (Math.abs(nx) > .5) { ux = nz; uy = 0; uz = -nx; } else { ux = 0; uy = -nz; uz = ny; }
            double len = Math.sqrt(ux * ux + uy * uy + uz * uz);
            ux /= len; uy /= len; uz /= len;
            double vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
            dx = ux * q * Math.cos(a) + vx * q * Math.sin(a) + nx * w;
            dy = uy * q * Math.cos(a) + vy * q * Math.sin(a) + ny * w;
            dz = uz * q * Math.cos(a) + vz * q * Math.sin(a) + nz * w;
            ox = sx; oy = sy; oz = sz;
            sharp = false;
        }
        out[0] = Math.min(cr, 14); out[1] = Math.min(cg, 14); out[2] = Math.min(cb, 14);
    }

    static double aces(double x) { return Math.min(Math.max((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0), 1); }

    public static void main(String[] args) throws IOException {
        for (int i = 0; i < 256; i++) GAMMA[i] = Math.pow(i / 255.0, 2.2);
        Scanner in = new Scanner(Path.of(args[0]), "UTF-8").useLocale(Locale.ROOT);
        int W = in.nextInt(), H = in.nextInt(), spp = in.nextInt();
        double[] cam = {in.nextDouble(), in.nextDouble(), in.nextDouble()}, view = {in.nextDouble(), in.nextDouble(), in.nextDouble()};
        double exposure = in.nextDouble();
        B = table(in); S = table(in); C = table(in); L = table(in); M = table(in);
        TEX = new byte[in.nextInt()][];
        in.nextLine();
        for (int i = 0; i < TEX.length; i++) TEX[i] = Files.readAllBytes(Path.of(in.nextLine().trim()));

        build();
        int P = W * H;
        float[] img = new float[P * 3], alb = new float[P * 3], nor = new float[P * 3], dep = new float[P], var = new float[P];
        AtomicInteger done = new AtomicInteger();
        IntStream.range(0, H).parallel().forEach(y -> {
            Hit h = new Hit(), sh = new Hit();
            double[] c = new double[10];
            for (int x = 0; x < W; x++) {
                Rng r = new Rng((long) y * W + x + 1);
                double[] sum = new double[10];
                double l1 = 0, l2 = 0;
                for (int s = 0; s < spp; s++) {
                    double u = (x + r.next()) / W * 2 - 1, v = 1 - (y + r.next()) / H * 2;
                    double dx = u * view[0], dy = v * view[1] + view[2], dz = -1, len = Math.sqrt(dx * dx + dy * dy + 1);
                    radiance(cam[0], cam[1], cam[2], dx / len, dy / len, dz / len, r, h, sh, c);
                    for (int k = 0; k < 10; k++) sum[k] += c[k];
                    double l = (c[0] + c[1] + c[2]) / (c[3] + c[4] + c[5] + .03);
                    l1 += l; l2 += l * l;
                }
                int p = y * W + x;
                for (int k = 0; k < 3; k++) {
                    alb[p * 3 + k] = (float) (sum[3 + k] / spp);
                    img[p * 3 + k] = (float) (sum[k] / spp / (alb[p * 3 + k] + .01)); // lighting only
                    nor[p * 3 + k] = (float) (sum[6 + k] / spp);
                }
                dep[p] = (float) (sum[9] / spp);
                var[p] = (float) (Math.max(0, l2 / spp - (l1 / spp) * (l1 / spp)) / spp);
            }
            int d = done.incrementAndGet();
            if (d % (H / 4) == 0) System.out.println("  " + (100 * d / H) + "%");
        });

        // edge-avoiding wavelet filter on the lighting; surface detail is multiplied back afterwards
        float[] cur = img;
        float[] curVar = var;
        double[] kernel = {3 / 8.0, 1 / 4.0, 1 / 16.0};
        for (int pass = 0; pass < 5; pass++) {
            final float[] src = cur, srcVar = curVar, dst = new float[P * 3], dstVar = new float[P];
            final int step = 1 << pass;
            IntStream.range(0, H).parallel().forEach(y -> {
                for (int x = 0; x < W; x++) {
                    int p = y * W + x;
                    double blurred = 0, bw = 0;
                    for (int j = -1; j <= 1; j++) for (int k = -1; k <= 1; k++) {
                        int q = Math.min(Math.max(y + j, 0), H - 1) * W + Math.min(Math.max(x + k, 0), W - 1);
                        double w = (j == 0 ? 2 : 1) * (k == 0 ? 2 : 1);
                        blurred += srcVar[q] * w; bw += w;
                    }
                    double lp = (src[p * 3] + src[p * 3 + 1] + src[p * 3 + 2]), sigma = 4.0 * Math.sqrt(blurred / bw) * 3 + 1e-3;
                    double sr = 0, sg = 0, sb = 0, sv = 0, sw = 0;
                    for (int j = -2; j <= 2; j++) for (int k = -2; k <= 2; k++) {
                        int qy = y + j * step, qx = x + k * step;
                        if (qy < 0 || qy >= H || qx < 0 || qx >= W) continue;
                        int q = qy * W + qx;
                        double nd = nor[p * 3] * nor[q * 3] + nor[p * 3 + 1] * nor[q * 3 + 1] + nor[p * 3 + 2] * nor[q * 3 + 2];
                        double wn = Math.pow(Math.max(0, nd), 48);
                        if (j == 0 && k == 0) wn = 1;
                        double wz = Math.abs(dep[p] - dep[q]) / (.012 * dep[p] * step * Math.max(1, Math.hypot(j, k)) + 1e-3);
                        double lq = (src[q * 3] + src[q * 3 + 1] + src[q * 3 + 2]);
                        double w = kernel[Math.abs(j)] * kernel[Math.abs(k)] * wn * Math.exp(-wz - Math.abs(lp - lq) / sigma);
                        sr += src[q * 3] * w; sg += src[q * 3 + 1] * w; sb += src[q * 3 + 2] * w; sv += srcVar[q] * w * w; sw += w;
                    }
                    dst[p * 3] = (float) (sr / sw); dst[p * 3 + 1] = (float) (sg / sw); dst[p * 3 + 2] = (float) (sb / sw); dstVar[p] = (float) (sv / (sw * sw));
                }
            });
            cur = dst; curVar = dstVar;
        }
        final float[] light = cur;
        byte[] out = new byte[P * 3];
        IntStream.range(0, H).parallel().forEach(y -> {
            for (int x = 0; x < W; x++) {
                int p = y * W + x;
                double ux = (x + .5) / W - .5, uy = (y + .5) / H - .5, vig = 1 - .28 * Math.pow(Math.sqrt(ux * ux + uy * uy) * 1.25, 2.2);
                for (int n = 0; n < 3; n++) {
                    double v = light[p * 3 + n] * (alb[p * 3 + n] + .01);
                    out[p * 3 + n] = (byte) Math.round(Math.min(Math.max(Math.pow(aces(v * exposure), 1 / 2.2) * vig, 0), 1) * 255);
                }
            }
        });
        try (OutputStream o = new BufferedOutputStream(Files.newOutputStream(Path.of(args[1])))) {
            o.write(("P6\n" + W + " " + H + "\n255\n").getBytes());
            o.write(out);
        }
        // depth picture for the page: white is near, black is far
        byte[] near = new byte[P];
        for (int p = 0; p < P; p++) near[p] = (byte) Math.round(Math.min(Math.max((1 / Math.max(dep[p], .1) - 1 / 12.5) / (1 / 3.0 - 1 / 12.5), 0), 1) * 255);
        try (OutputStream o = new BufferedOutputStream(Files.newOutputStream(Path.of(args[2])))) {
            o.write(("P5\n" + W + " " + H + "\n255\n").getBytes());
            o.write(near);
        }
    }

    static double[][] table(Scanner in) {
        int rows = in.nextInt(), cols = in.nextInt();
        double[][] t = new double[rows][cols];
        for (double[] row : t) for (int i = 0; i < cols; i++) row[i] = in.nextDouble();
        return t;
    }
}
