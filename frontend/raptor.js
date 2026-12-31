/* ========================================================
   RAPTOR DEV - VELOCIRAPTOR ARTICULADO (CANVAS)
   Esqueleto: cola, columna, cuello, cráneo, mandíbula, brazos
   y patas con cinemática inversa. Encima: piel, plumas y luz.
   La zancada depende de la distancia recorrida, no del reloj:
   así los pies no patinan, ni al correr ni al hacer scroll.
   Uso:  const r = Raptor.mount(canvas);  r.run(distancia);  r.stand();
======================================================== */
(() => {
    const VIEW_WIDTH = 720, VIEW_HEIGHT = 366, OX = 40, OY = 66;
    const HIP = { x: 292, y: 140 };
    const GROUND = 292;
    const THIGH = 78, SHIN = 86, META = 60;
    const DUTY = 0.36;             // fracción de la zancada con el pie en el suelo
    const REACH = 92, PUSH = -108; // apoyo y despegue, respecto a la cadera
    const STRIDE = (REACH - PUSH) / DUTY; // distancia que avanza un ciclo completo

    const rad = Math.PI / 180;
    const lerp = (a, b, t) => a + (b - a) * t;

    // Interpolación suave (Catmull-Rom) entre fotogramas clave [t, valor]
    function curve(keys, t) {
        let i = 0;
        while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
        const p = (n) => keys[Math.max(0, Math.min(keys.length - 1, n))][1];
        const u = (t - keys[i][0]) / (keys[i + 1][0] - keys[i][0]);
        const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
        return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
    }

    const LIFT_META = [[0, -40], [0.3, -88], [0.62, -48], [0.85, 18], [1, 42]];
    const LIFT_TOES = [[0, 48], [0.3, 104], [0.62, 62], [0.85, 4], [1, -6]];
    const LIFT_ANKLE_Y = [[0, 0], [0.3, -26], [0.6, -44], [0.85, -20], [1, 0]];

    // Tobillo a partir del punto de apoyo y del ángulo del metatarso
    const ankleFrom = (tx, ty, a) => [tx - META * Math.sin(a * rad), ty - META * Math.cos(a * rad)];

    // En el despegue el pie pivota sobre la punta de los dedos
    const heel = (toes) => Math.sin(toes * rad) * 40;

    function runLeg(phase) {
        const p = ((phase % 1) + 1) % 1;
        if (p < DUTY) {
            const s = p / DUTY;
            const a = lerp(42, -40, s * s * (3 - 2 * s) * 0.5 + s * 0.5);
            const toes = s < 0.62 ? 0 : ((s - 0.62) / 0.38) ** 1.6 * 48;
            const [ax, ay] = ankleFrom(HIP.x + lerp(REACH, PUSH, s), GROUND - heel(toes), a);
            return { ax, ay, meta: a, toes };
        }
        const s = (p - DUTY) / (1 - DUTY);
        const from = ankleFrom(HIP.x + PUSH, GROUND - heel(48), -40);
        const to = ankleFrom(HIP.x + REACH, GROUND, 42);
        const ease = s * s * (3 - 2 * s);
        return {
            ax: lerp(from[0], to[0], lerp(s, ease, 0.6)),
            ay: lerp(from[1], to[1], s) + curve(LIFT_ANKLE_Y, s),
            meta: curve(LIFT_META, s),
            toes: curve(LIFT_TOES, s)
        };
    }

    function standLeg(offset, a) {
        const [ax, ay] = ankleFrom(HIP.x + offset, GROUND, a);
        return { ax, ay, meta: a, toes: 0 };
    }

    const mixLeg = (a, b, t) => ({
        ax: lerp(a.ax, b.ax, t), ay: lerp(a.ay, b.ay, t),
        meta: lerp(a.meta, b.meta, t), toes: lerp(a.toes, b.toes, t)
    });

    // Cinemática inversa: dada la cadera y el tobillo, dónde va la rodilla
    function solveLeg(leg, hipY) {
        const dx = leg.ax - HIP.x, dy = leg.ay - hipY;
        const d = Math.min(Math.hypot(dx, dy), THIGH + SHIN - 1);
        const base = Math.atan2(-dx, dy);
        const bend = Math.acos((THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d));
        const thigh = base - bend;
        const kx = HIP.x - Math.sin(thigh) * THIGH, ky = hipY + Math.cos(thigh) * THIGH;
        const shin = Math.atan2(-(leg.ax - kx), leg.ay - ky);
        const m = leg.meta * rad;
        return [
            [HIP.x, hipY, thigh / rad],
            [kx, ky, shin / rad],
            [leg.ax, leg.ay, -leg.meta],
            [leg.ax + Math.sin(m) * META, leg.ay + Math.cos(m) * META, leg.toes]
        ];
    }

    // --- COLOR ---------------------------------------------------
    const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const mix = (a, b, t) => a.map((v, i) => Math.round(lerp(v, b[i], t)));
    const css = (c) => `rgb(${c[0]} ${c[1]} ${c[2]})`;
    const ramp = (stops, t) => {
        let i = 0;
        while (i < stops.length - 2 && t > stops[i + 1][0]) i++;
        const [a, ca] = stops[i], [b, cb] = stops[i + 1];
        return mix(ca, cb, Math.max(0, Math.min(1, (t - a) / (b - a))));
    };
    // De lomo (0) a vientre (1)
    const COAT = [[0, hex('#06302f')], [0.16, hex('#0a5a50')], [0.42, hex('#10a37c')], [0.68, hex('#7fd43a')], [1, hex('#f4f6c4')]];
    // Extremidades: cilindro con la luz al frente
    const LIMB = [[0, hex('#0a5a50')], [0.3, hex('#14a57c')], [0.55, hex('#58c24a')], [0.82, hex('#128265')], [1, hex('#073f3b')]];
    const SKIN = [[0, hex('#0b4a45')], [0.35, hex('#1c8f72')], [0.7, hex('#d9a441')], [1, hex('#8a5a20')]];
    const EMBER = '#ff5a1f', INK = '#04191a';
    const NIGHT = hex('#062524');
    const shade = (stops, k) => stops.map(([t, c]) => [t, mix(c, NIGHT, k)]);
    const FAR = 0.5;
    const COATS = { near: COAT, far: shade(COAT, FAR) }, SKINS = { near: SKIN, far: shade(SKIN, FAR) }, LIMBS = { near: LIMB, far: shade(LIMB, FAR) };

    // --- GEOMETRÍA -----------------------------------------------
    // Cinta: línea central suave con grosor propio a cada lado
    function ribbon(nodes, per = 7) {
        const out = [], n = nodes.length;
        const at = (i, k) => nodes[Math.max(0, Math.min(n - 1, i))][k];
        for (let i = 0; i < n - 1; i++) {
            for (let j = 0; j < per + (i === n - 2 ? 1 : 0); j++) {
                const u = j / per, v = [0, 1, 2, 3].map((k) => {
                    const a = at(i - 1, k), b = at(i, k), c = at(i + 1, k), d = at(i + 2, k);
                    return 0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u * u * u);
                });
                out.push({ x: v[0], y: v[1], t: Math.max(0.5, v[2]), b: Math.max(0.5, v[3]) });
            }
        }
        out.forEach((p, i) => {
            const a = out[Math.max(0, i - 1)], b = out[Math.min(out.length - 1, i + 1)];
            const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
            p.tx = (b.x - a.x) / l; p.ty = (b.y - a.y) / l; // tangente hacia la cabeza
        });
        return out;
    }
    // v: -1 lomo, 1 vientre
    const on = (p, v) => { const r = v < 0 ? p.t * v : p.b * v; return [p.x - p.ty * r, p.y + p.tx * r]; };

    function outline(c, pts) {
        c.beginPath();
        pts.forEach((p) => c.lineTo(...on(p, -1)));
        for (let i = pts.length - 1; i >= 0; i--) c.lineTo(...on(pts[i], 1));
        c.closePath();
    }
    // Piel: franjas a lo largo, del lomo al vientre. Da volumen sin importar la pose.
    function skin(c, pts, stops, bands = 12) {
        outline(c, pts);
        c.fillStyle = css(ramp(stops, 0.3));
        c.fill();
        for (let k = 0; k < bands; k++) {
            const v0 = -1 + (2 * k) / bands, v1 = Math.min(1, v0 + 2.6 / bands);
            c.beginPath();
            pts.forEach((p) => c.lineTo(...on(p, v0)));
            for (let i = pts.length - 1; i >= 0; i--) c.lineTo(...on(pts[i], v1));
            c.fillStyle = css(ramp(stops, (k + 0.5) / bands));
            c.fill();
        }
    }

    // Extremidad: cinta con los extremos redondeados
    function limb(c, pts, stops, bands) {
        [pts[0], pts[pts.length - 1]].forEach((p) => {
            const a = on(p, -1), b = on(p, 1), g = c.createLinearGradient(...a, ...b);
            for (let i = 0; i <= 4; i++) g.addColorStop(i / 4, css(ramp(stops, i / 4)));
            c.fillStyle = g;
            c.beginPath(); c.arc((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (p.t + p.b) / 2, 0, 7); c.fill();
        });
        skin(c, pts, stops, bands);
    }

    // --- PLUMAS --------------------------------------------------
    // Posiciones fijas (semilla constante): el plumaje no parpadea
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const plumage = (count, from, to, len) => Array.from({ length: count }, () => {
        const v = rnd() * 2 - 1;
        return { s: lerp(from, to, rnd()), v, len: len * (0.7 + rnd() * 0.6), tone: Math.floor(((v + 1) / 2) * 5.99) * 2 + (rnd() > 0.5 ? 1 : 0), lift: rnd() };
    });
    const BODY_FEATHERS = plumage(560, 0.06, 0.985, 13);
    const THIGH_FEATHERS = plumage(110, 0.05, 0.95, 13);
    const ARM_FEATHERS = plumage(46, 0, 0.9, 12);
    const FINGER_FEATHERS = plumage(90, 0, 0.5, 20);
    const FRINGE = Array.from({ length: 120 }, (_, i) => ({ s: 0.05 + (i / 120) * 0.93, v: i % 2 ? -1 : 1, len: 9 + rnd() * 7 }));
    const tones = (stops) => Array.from({ length: 12 }, (_, i) => {
        const base = ramp(stops, (Math.floor(i / 2) + 0.5) / 6);
        return css(i % 2 ? mix(base, [255, 255, 220], 0.24) : mix(base, NIGHT, 0.34));
    });
    const TONES = { near: tones(COATS.near), far: tones(COATS.far) };
    const LIMB_TONES = { near: tones(LIMBS.near), far: tones(LIMBS.far) };

    function feathers(c, pts, list, palette, step, width = 1.9) {
        c.lineCap = 'round';
        c.lineWidth = width;
        for (let tone = 0; tone < 12; tone++) {
            c.beginPath();
            for (let i = 0; i < list.length; i += step) {
                const f = list[i];
                if (f.tone !== tone) continue;
                const p = pts[Math.round(f.s * (pts.length - 1))];
                const [x, y] = on(p, f.v * 0.94);
                const len = f.len * Math.min(1, 0.35 + p.t / 34), down = 0.16 + f.v * 0.14;
                c.moveTo(x, y);
                c.lineTo(x - (p.tx + p.ty * down) * len, y - (p.ty - p.tx * down) * len);
            }
            c.strokeStyle = palette[tone];
            c.stroke();
        }
    }

    // Pluma larga: cola, brazos y cresta
    function quill(c, x, y, angle, len, width, color, tip) {
        const dx = Math.cos(angle), dy = Math.sin(angle), nx = -dy, ny = dx;
        c.beginPath();
        c.moveTo(x, y);
        c.quadraticCurveTo(x + dx * len * 0.5 + nx * width, y + dy * len * 0.5 + ny * width, x + dx * len, y + dy * len);
        c.quadraticCurveTo(x + dx * len * 0.55 - nx * width, y + dy * len * 0.55 - ny * width, x, y);
        if (tip) {
            const g = c.createLinearGradient(x, y, x + dx * len, y + dy * len);
            g.addColorStop(0.42, color); g.addColorStop(0.68, tip);
            c.fillStyle = g;
        } else c.fillStyle = color;
        c.fill();
    }

    // Garra de queratina: curva, afilada y con brillo en el dorso
    function talon(c, x, y, angle, len, width, bend, far) {
        c.save();
        c.translate(x, y);
        c.rotate(angle);
        c.beginPath();
        c.moveTo(-width * 0.25, -width * 0.55);
        c.bezierCurveTo(len * 0.35, -width * 0.8, len * 0.8, bend * 0.35 - width * 0.2, len, bend);
        c.bezierCurveTo(len * 0.62, bend * 0.55 + width * 0.12, len * 0.3, width * 0.4, -width * 0.25, width * 0.55);
        c.closePath();
        c.fillStyle = far ? '#0a1c1c' : '#171210';
        c.fill();
        c.beginPath();
        c.moveTo(width * 0.1, -width * 0.3);
        c.bezierCurveTo(len * 0.35, -width * 0.5, len * 0.7, bend * 0.3 - width * 0.1, len * 0.9, bend * 0.78);
        c.strokeStyle = far ? '#35514a' : '#f0dfbd';
        c.lineWidth = Math.max(0.8, width * 0.16);
        c.lineCap = 'round';
        c.stroke();
        c.restore();
    }

    // Dedo gigante con su garra. La punta queda en el origen, apuntando a +x
    function finger(c, size) {
        const k = size / 60;
        c.save();
        c.scale(k, k);
        const pts = ribbon([[-290, -52, 20, 22], [-225, -52, 18, 20], [-178, -46, 21, 21], [-138, -42, 15, 16], [-104, -36, 17, 17], [-82, -31, 14, 15]], 9);
        c.fillStyle = 'rgb(4 20 20 / .3)';
        c.save(); c.translate(-6, -16); outline(c, pts); c.fill(); c.restore();
        limb(c, pts, LIMB, 16);
        feathers(c, pts, FINGER_FEATHERS, LIMB_TONES.near, 1, 2.4);
        c.beginPath();
        for (let i = 20; i < pts.length - 2; i += 2) { c.moveTo(...on(pts[i], -0.95)); c.quadraticCurveTo(...on(pts[i + 1], -0.2), ...on(pts[i], 0.7)); }
        c.strokeStyle = 'rgb(4 25 26 / .45)'; c.lineWidth = 1.8; c.stroke();
        // Uña de hueso: ancha en la base, en gancho hasta la punta
        const g0 = c.createLinearGradient(-88, -50, 0, 0);
        g0.addColorStop(0, '#6b4a22'); g0.addColorStop(0.16, '#e9cf96'); g0.addColorStop(0.5, '#fff8e2'); g0.addColorStop(0.8, '#d9b36a'); g0.addColorStop(1, '#3a2410');
        c.fillStyle = g0;
        c.beginPath();
        c.moveTo(-86, -48); c.bezierCurveTo(-52, -54, -14, -36, 0, 0); c.bezierCurveTo(-22, -20, -50, -20, -80, -14); c.quadraticCurveTo(-90, -30, -86, -48); c.fill();
        c.beginPath();
        c.moveTo(-76, -20); c.bezierCurveTo(-50, -26, -22, -22, -2, -2); c.bezierCurveTo(-22, -20, -50, -20, -80, -14);
        c.fillStyle = 'rgb(58 36 16 / .5)'; c.fill();
        c.beginPath();
        c.moveTo(-74, -43); c.bezierCurveTo(-48, -46, -24, -34, -10, -14);
        c.strokeStyle = '#ffffff'; c.lineWidth = 3; c.lineCap = 'round'; c.stroke();
        c.restore();
        // El dedo se desvanece hacia arriba, como un barrido
        c.globalCompositeOperation = 'destination-out';
        const g = c.createLinearGradient(-280 * k, 0, -150 * k, 0);
        g.addColorStop(0, '#000'); g.addColorStop(1, 'transparent');
        c.fillStyle = g;
        c.fillRect(-340 * k, -110 * k, 200 * k, 180 * k);
        c.globalCompositeOperation = 'source-over';
    }

    // --- PATAS ---------------------------------------------------
    function drawLeg(c, joints, side, detail) {
        const [[hx, hy], [kx, ky], [ax, ay], [tx, ty, toes]] = joints;
        const far = side === 'far', S = SKINS[side], C = LIMBS[side];
        // Pie: dedo trasero, dos dedos de apoyo y la garra en hoz, que nunca toca el suelo
        const meta = ribbon([[ax, ay, 8, 7.5], [lerp(ax, tx, 0.5), lerp(ay, ty, 0.5), 5.8, 6], [tx, ty - 3, 8, 7]], 6);
        c.save();
        c.translate(tx, ty);
        c.rotate(toes * rad);
        talon(c, -5, -2, Math.PI - 0.5, 13, 5, -5, far);
        const toe = (len, drop, lift) => {
            const pts = ribbon([[-6, -3 + lift, 6, 5], [len * 0.4, -3.5 + lift, 5.6, 4.4], [len * 0.72, -1.5 + lift + drop, 4.8, 4], [len, -0.5 + lift + drop, 4.2, 3.2]], 4);
            limb(c, pts, S, 6);
            talon(c, len + 1, -1 + lift + drop, 0.12, 15, 6.4, 5, far);
        };
        toe(25, 0, -3);
        toe(33, 0.5, 0);
        const sickle = ribbon([[-1, -5, 5.5, 5], [8, -15, 4.8, 4.6], [16, -19, 5, 4.6]], 4);
        limb(c, sickle, S, 6);
        talon(c, 17, -20, -0.42, 28, 9, 20, far);
        c.restore();
        limb(c, meta, S, 8);
        // Escudos: las placas del metatarso
        if (detail) {
            c.beginPath();
            for (let i = 2; i < meta.length - 1; i += 1) { c.moveTo(...on(meta[i], -0.9)); c.lineTo(...on(meta[i], 0.15)); }
            c.strokeStyle = far ? 'rgb(4 25 26 / .35)' : 'rgb(4 25 26 / .5)';
            c.lineWidth = 1.1;
            c.stroke();
        }
        // Pantorrilla y muslo: músculo que se marca sobre la rodilla
        const m = (t, off) => { const dx = ax - kx, dy = ay - ky, l = Math.hypot(dx, dy); return [lerp(kx, ax, t) + (dy / l) * off, lerp(ky, ay, t) - (dx / l) * off]; };
        const shin = ribbon([[kx, ky, 13, 14], [...m(0.24, -2), 14, 17], [...m(0.55, 0), 9.5, 10.5], [...m(0.82, 0), 7, 7.4], [ax, ay, 8, 7.6]], 6);
        limb(c, shin, C, 10);
        if (detail) feathers(c, shin, THIGH_FEATHERS, LIMB_TONES[side], 2, 1.6);
        const thigh = ribbon([[hx - 4, hy - 26, 20, 26], [lerp(hx, kx, 0.2), lerp(hy, ky, 0.2), 33, 35], [lerp(hx, kx, 0.55), lerp(hy, ky, 0.55), 28, 27], [lerp(hx, kx, 0.85), lerp(hy, ky, 0.85), 17, 17], [kx, ky + 2, 12, 13]], 6);
        if (!far) { // sombra del muslo sobre el cuerpo
            c.save();
            c.translate(-5, 5);
            outline(c, thigh);
            c.fillStyle = 'rgb(4 25 26 / .28)';
            c.fill();
            c.restore();
        }
        limb(c, thigh, C, 12);
        feathers(c, thigh, THIGH_FEATHERS, LIMB_TONES[side], detail ? 1 : 2);
    }

    // --- BRAZOS --------------------------------------------------
    function drawArm(c, sx, sy, reach, swing, side) {
        const far = side === 'far';
        const a1 = lerp(2.15, 0.35, reach) + swing * 0.12, a2 = lerp(0.42, -0.28, reach) + swing * 0.2, a3 = lerp(0.95, 0.35, reach) + swing * 0.2;
        const ex = sx + Math.cos(a1) * 36, ey = sy + Math.sin(a1) * 36;
        const wx = ex + Math.cos(a2) * 46, wy = ey + Math.sin(a2) * 46;
        const hx = wx + Math.cos(a3) * 15, hy = wy + Math.sin(a3) * 15;
        // Plumas del antebrazo, de la muñeca al codo
        for (let i = 0; i < 9; i++) {
            const t = i / 8;
            quill(c, lerp(ex, wx, t), lerp(ey, wy, t), lerp(2.7, 2.05, t) + (a2 - 0.42) * 0.8, lerp(30, 46, Math.sin(t * 2.4)), 5.4,
                css(ramp(COATS[side], 0.1 + (i % 2) * 0.16)), far ? '#7a3418' : EMBER);
        }
        const upper = ribbon([[sx, sy - 4, 17, 17], [lerp(sx, ex, 0.5), lerp(sy, ey, 0.5), 12.5, 13], [ex, ey, 8, 8]], 7);
        limb(c, upper, LIMBS[side], 8);
        feathers(c, upper, ARM_FEATHERS, LIMB_TONES[side], 1, 1.7);
        limb(c, ribbon([[ex, ey, 8, 8], [lerp(ex, wx, 0.4), lerp(ey, wy, 0.4), 7.4, 7.4], [wx, wy, 5.4, 5.4], [hx, hy, 5, 5]], 5), LIMBS[side], 8);
        [[-0.5, 13, 0], [0.05, 17, 1], [0.6, 14, 2]].forEach(([d, l]) => {
            const a = a3 + d, fx = hx + Math.cos(a) * l, fy = hy + Math.sin(a) * l;
            limb(c, ribbon([[hx, hy, 3.6, 3.6], [lerp(hx, fx, 0.6), lerp(hy, fy, 0.6), 3, 3], [fx, fy, 2.8, 2.8]], 3), SKINS[side], 5);
            talon(c, fx, fy, a, 15, 5, 8, far);
        });
    }

    // --- CABEZA --------------------------------------------------
    const P = (d) => new Path2D(d);
    const SKULL = P('M-24 -9C-20 -28 0 -37 20 -36C31 -36 38 -39 47 -35C58 -30 66 -23 82 -22C98 -22 113 -23 124 -17C132 -12 134 -4 129 4C122 6 114 2 106 4C94 8 84 4 72 7C60 11 48 9 38 12C24 18 6 25 -14 22C-26 16 -28 4 -24 -9Z');
    const JAW = P('M10 2C24 0 34 4 46 5C70 6 98 1 122 -1C127 4 124 11 114 13C94 16 76 17 60 22C42 28 22 28 8 20C0 14 2 5 10 2Z');
    const CHEEK = P('M-10 -4C6 -14 26 -8 34 4C24 14 6 20 -10 18Z');
    const teeth = (n, x0, x1, y, dir, size) => {
        const p = new Path2D();
        for (let i = 0; i < n; i++) {
            const x = lerp(x0, x1, i / (n - 1)), s = size * (0.7 + 0.3 * Math.sin(i * 2.1)), yy = y(x);
            p.moveTo(x - 2.4, yy);
            p.quadraticCurveTo(x - 1, yy + dir * s * 0.7, x - 2.6, yy + dir * s);
            p.quadraticCurveTo(x + 2, yy + dir * s * 0.6, x + 2.4, yy);
        }
        return p;
    };
    const UPPER = teeth(15, 52, 125, (x) => (x > 104 ? 2 : 5), 1, 9);
    const LOWER = teeth(13, 56, 119, () => 4, -1, 7);

    function drawHead(c, x, y, angle, jaw, blink, detail, look) {
        c.save();
        c.translate(x, y);
        c.rotate(angle);
        // Cresta
        for (let i = 0; i < 9; i++) quill(c, lerp(22, -20, i / 8), lerp(-33, -8, (i / 8) ** 1.4), Math.PI + 0.62 - i * 0.09 + jaw * 0.35, lerp(17, 34, Math.sin((i / 8) * 2.6)), 4.6, i % 2 ? EMBER : '#ffae1a', i % 2 ? '#b8300a' : EMBER);
        // Mandíbula: gira en la bisagra, detrás del ojo
        c.save();
        c.translate(12, 8);
        c.rotate(jaw * 0.56);
        c.translate(-12, -8);
        if (jaw > 0.04) {
            c.fillStyle = '#7d1226';
            c.fill(P('M20 4L118 0C100 10 60 14 30 16Z'));
            c.fillStyle = '#f0596a';
            c.fill(P('M34 8C60 -1 84 0 104 1C94 9 60 14 36 14Z'));
        }
        c.fillStyle = '#fff6dc';
        if (detail) c.fill(LOWER);
        let g = c.createLinearGradient(0, 0, 0, 26);
        g.addColorStop(0, '#5fbf4a'); g.addColorStop(0.5, '#c9e37a'); g.addColorStop(1, '#6f8f3a');
        c.fillStyle = g;
        c.fill(JAW);
        c.restore();
        if (jaw > 0.04) { c.fillStyle = '#4d0b1b'; c.fill(P('M14 6L122 2L108 8C80 10 50 14 26 20Z')); }
        c.fillStyle = '#fffaea';
        if (detail) c.fill(UPPER);
        g = c.createLinearGradient(0, -38, 0, 20);
        g.addColorStop(0, '#06403c'); g.addColorStop(0.3, '#0f9272'); g.addColorStop(0.62, '#59c04a'); g.addColorStop(1, '#d3ea86');
        c.fillStyle = g;
        c.fill(SKULL);
        c.save();
        c.clip(SKULL);
        // Antifaz oscuro, mejilla y escamas
        c.fillStyle = 'rgb(4 25 26 / .8)';
        c.fill(P('M-30 -16C-4 -24 14 -20 30 -23C44 -27 56 -22 72 -14C58 -11 48 -10 38 -8C20 -4 -8 -4 -30 6Z'));
        c.fillStyle = 'rgb(255 90 31 / .9)';
        c.fill(P('M44 -7C60 -12 78 -13 96 -12C80 -7 62 -3 48 0Z'));
        c.fillStyle = 'rgb(255 255 235 / .13)';
        c.fill(CHEEK);
        if (detail) {
            c.beginPath();
            for (let i = 0; i < 70; i++) {
                const px = 46 + ((i * 37) % 84), py = -20 + ((i * 53) % 24);
                c.moveTo(px + 1.5, py); c.arc(px, py, 1.5, 0, 4);
            }
            c.strokeStyle = 'rgb(4 25 26 / .28)';
            c.lineWidth = 0.7;
            c.stroke();
        }
        c.strokeStyle = 'rgb(220 255 190 / .55)';
        c.lineWidth = 3;
        c.stroke(P('M-6 -32C10 -38 32 -36 46 -34C58 -29 66 -21 82 -20C100 -20 114 -21 124 -15'));
        c.restore();
        // Fosa nasal y comisura
        c.fillStyle = INK;
        c.beginPath(); c.ellipse(119, -10, 4.6, 2, -0.35, 0, 7); c.fill();
        c.strokeStyle = 'rgb(4 25 26 / .75)';
        c.lineWidth = 1.6;
        c.stroke(P('M129 4C122 6 114 2 106 4C94 8 84 4 72 7C60 11 48 9 38 12C32 14 26 14 20 13'));
        // Ojo: iris con luz, pupila vertical y arco superciliar
        c.save();
        c.beginPath(); c.ellipse(35, -17, 8.6, 7.6 * (1 - blink * 0.92), -0.08, 0, 7);
        c.fillStyle = INK; c.fill(); c.clip();
        g = c.createRadialGradient(35, -17, 1, 35, -17, 8);
        g.addColorStop(0, '#fff27a'); g.addColorStop(0.55, '#ffb01a'); g.addColorStop(1, '#e2420a');
        c.fillStyle = g;
        c.beginPath(); c.arc(35, -17, 7, 0, 7); c.fill();
        c.fillStyle = INK;
        c.beginPath(); c.ellipse(35.6 + look, -17, 1.8, 5.6, 0, 0, 7); c.fill();
        c.fillStyle = '#fff';
        c.beginPath(); c.arc(38, -20, 1.6, 0, 7); c.fill();
        c.restore();
        c.fillStyle = '#04302d';
        c.fill(P('M20 -26C32 -31 44 -29 52 -20C42 -24 32 -24 22 -21Z'));
        c.restore();
    }

    // --- POSE Y DIBUJO -------------------------------------------
    // Cadena: cada tramo hereda el giro del anterior
    function chain(start, nodes, turn) {
        const out = [];
        let [x, y] = start, angle = 0;
        nodes.forEach(([dx, dy, t, b], i) => {
            angle += turn(i);
            const cs = Math.cos(angle), sn = Math.sin(angle);
            x += dx * cs - dy * sn; y += dx * sn + dy * cs;
            out.push([x, y, t, b]);
        });
        return [out, angle];
    }

    function draw(c, s, scale) {
        const { d, gait, look, jaw, reach, time } = s;
        const detail = scale > 0.42;
        const phase = d / STRIDE, w = phase * Math.PI * 4 + 0.6;
        const beat = Math.sin(w), breath = Math.sin(time * 1.7);
        const crouch = s.crouch * 14;
        const bob = beat * 6 * gait + (1 - gait) * breath * 1.6 + crouch;
        const near = solveLeg(mixLeg(standLeg(30, 24), runLeg(phase), gait), HIP.y + bob);
        const far = solveLeg(mixLeg(standLeg(-26, 16), runLeg(phase + 0.5), gait), HIP.y + bob);
        const lean = (lerp(-9, 2, gait) + beat * 0.9 * gait + s.crouch * 5) * rad;
        const hx = HIP.x, hy = HIP.y + bob;
        const B = (x, y) => [hx + x * Math.cos(lean) - y * Math.sin(lean), hy + x * Math.sin(lean) + y * Math.cos(lean)];

        // Cola: látigo suave, con retraso de la base a la punta
        const wag = (i) => ((1 - gait) * Math.sin(time * 1.1 - i * 0.55) * 1.5 + gait * Math.sin(w - 0.9 - i * 0.7) * 2.3 + lerp(2.2, 0.2, gait) - s.crouch * 1.6) * rad;
        const [tail] = chain(B(-14, -16), [[-34, -8, 24, 24], [-44, -11, 14.5, 14], [-52, -10, 9.5, 9], [-56, -9, 6.5, 6], [-58, -8, 4, 3.6], [-50, -8, 1.6, 1.4]], (i) => lean / 6 + wag(i));
        // Cuello en S: sube al detenerse, se estira al correr y al atacar
        const rise = lerp(-0.05, 0.13, gait) + reach * 0.34 + look * 0.16;
        const [neck, neckTurn] = chain(B(108, -22), [[30, -22, 27, 30], [19, -27, 19, 21], [13, -27, 16, 17], [15, -20, 15.5, 17]], (i) => (i === 0 ? lean * 0.6 + rise * 0.5 : rise * 0.42) + (gait * beat * -0.012));
        const spine = ribbon([...tail.reverse(), [...B(-14, -16), 32, 31], [...B(26, -20), 37, 38], [...B(70, -24), 38, 44], [...B(108, -22), 35, 42], ...neck], 7);
        const headAt = neck[neck.length - 1];
        const headTurn = lerp(0.1, 0.02, gait) + look * 0.34 - jaw * 0.12 + neckTurn * 0.15 - gait * beat * 0.02;

        // Sombra en el suelo
        c.fillStyle = 'rgb(4 25 26 / .2)';
        c.beginPath(); c.ellipse(hx + 26, GROUND + 3, 150 - bob, 6.5, 0, 0, 7); c.fill();

        drawLeg(c, far, 'far', detail);
        drawArm(c, ...B(112, 12), reach * 0.8, -beat * gait, 'far');

        // Abanico de la cola
        const n = spine.length - 1;
        for (let i = 0; i < 15; i++) {
            const p = spine[Math.round(1 + i * 1.55)], back = Math.atan2(-p.ty, -p.tx), open = lerp(0.3, 0.62, i / 14), l = lerp(26, 40, Math.sin((i / 14) * 2.6));
            const color = css(ramp(COAT, i % 2 ? 0.05 : 0.3));
            quill(c, p.x, p.y, back + open, l, 4.6, color, i % 3 ? null : EMBER);
            quill(c, p.x, p.y, back - open, l, 4.6, color, i % 3 ? null : EMBER);
        }
        // Flecos: rompen el contorno para que no parezca plástico
        for (const v of [-1, 1]) {
            c.beginPath();
            FRINGE.forEach((f) => {
                if (f.v !== v) return;
                const p = spine[Math.round(f.s * n)], [x, y] = on(p, v * 0.9), k = v * 0.42;
                c.moveTo(x, y);
                c.lineTo(x - (p.tx + p.ty * k) * f.len, y - (p.ty - p.tx * k) * f.len);
            });
            c.strokeStyle = css(ramp(COAT, v < 0 ? 0.04 : 0.86));
            c.lineWidth = 2.6; c.lineCap = 'round';
            c.stroke();
        }
        skin(c, spine, COAT, 14);
        // Franjas del lomo
        c.beginPath();
        for (let i = 9; i < n - 4; i += 4) {
            const a = spine[i], b = spine[i + 2], m = spine[Math.max(0, i - 1)];
            c.moveTo(...on(a, -1)); c.lineTo(...on(b, -1));
            c.quadraticCurveTo(...on(a, -0.4), ...on(m, 0.18 + 0.2 * Math.sin(i)));
            c.quadraticCurveTo(...on(m, -0.4), ...on(a, -1));
        }
        c.fillStyle = 'rgb(4 25 26 / .62)';
        c.fill();
        feathers(c, spine, BODY_FEATHERS, TONES.near, detail ? 1 : 2);
        // Luz de contorno en el lomo
        c.beginPath();
        spine.forEach((p, i) => i > 16 && c.lineTo(...on(p, -0.93)));
        c.strokeStyle = 'rgb(205 255 170 / .42)';
        c.lineWidth = 2.2;
        c.stroke();

        drawHead(c, headAt[0], headAt[1], headTurn, jaw, s.blink, detail, look * -1.4);
        if (s.carry) {
            c.save();
            c.translate(headAt[0] + Math.cos(headTurn) * 104, headAt[1] + Math.sin(headTurn) * 104 + 8);
            c.rotate(headTurn * 0.4 + beat * 0.05 * gait);
            c.fillStyle = '#c98a4b'; c.fillRect(-25, 2, 52, 42);
            c.fillStyle = '#a86c33'; c.fillRect(-25, 2, 52, 9);
            c.fillStyle = '#a8ff1a'; c.fillRect(-5, 2, 12, 42);
            c.strokeStyle = INK; c.lineWidth = 2.4; c.beginPath(); c.moveTo(-14, 2); c.quadraticCurveTo(1, -13, 16, 2); c.stroke();
            c.restore();
        }
        // Collar de plumas: funde el cráneo con el cuello
        for (let i = 0; i < 10; i++) {
            const p = spine[n - 1 - (i % 3) * 2], v = -0.9 + (i / 9) * 1.8, [x, y] = on(p, v * 0.92);
            quill(c, x + 5, y, Math.atan2(-p.ty, -p.tx) - v * 0.2, 25, 4.6, css(ramp(COAT, (v + 1) / 2 * 0.9 + 0.04)));
        }
        drawLeg(c, near, 'near', detail);
        for (let i = 0; i < 9; i++) {
            const [x, y] = B(-38 + i * 8.5, -42 + Math.abs(i - 4) * 1.6);
            quill(c, x + 10, y, lean + Math.PI - 0.62 - i * 0.05, 30, 5, css(ramp(COAT, 0.08 + (i % 3) * 0.07)));
        }
        drawArm(c, ...B(100, 14), reach, beat * gait, 'near');
        return { head: [headAt[0] + 40, headAt[1] - 10] };
    }

    // --- INSTANCIAS ----------------------------------------------
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const all = new Set();
    let raf = 0;
    const tick = (now) => {
        raf = 0;
        all.forEach((r) => r.live && r.visible && r.step(now));
        wake();
    };
    const wake = () => { if (!raf && [...all].some((r) => r.live && r.visible)) raf = requestAnimationFrame(tick); };

    function mount(el, { live = false } = {}) {
        const c = el.getContext('2d');
        const s = { d: 0, gait: 0, look: 0, jaw: 0, reach: 0, crouch: 0, blink: 0, time: 0, carry: false };
        const goal = { look: 0, jaw: 0, reach: 0, crouch: 0 };
        let width = 0, last = 0, nextBlink = 2.4, queued = false;
        const fit = () => {
            const w = el.clientWidth;
            if (!w) return false;
            const px = Math.round(w * Math.min(2, window.devicePixelRatio || 1));
            if (px !== width) { width = px; el.width = px; el.height = Math.round((px * VIEW_HEIGHT) / VIEW_WIDTH); }
            return true;
        };
        const render = () => {
            queued = false;
            if (!fit()) return;
            const k = width / VIEW_WIDTH;
            c.setTransform(1, 0, 0, 1, 0, 0);
            c.clearRect(0, 0, el.width, el.height);
            c.setTransform(k, 0, 0, k, OX * k, OY * k);
            c.lineJoin = 'round';
            r.anchors = draw(c, s, el.clientWidth / VIEW_WIDTH);
        };
        const request = () => { if (!queued) { queued = true; requestAnimationFrame(render); } };
        const r = {
            el, state: s, goal, visible: true, live: live && !reduced.matches, anchors: null,
            set(d, gait = 1) { s.d = d; s.gait = gait; if (!r.live) request(); },
            run(d) { r.set(d, 1); },
            stand() { r.set(0, 0); },
            // Ruge y lanza el zarpazo
            attack() {
                if (reduced.matches) return;
                Object.assign(goal, { jaw: 1, reach: 1, crouch: 0.6 });
                clearTimeout(r.t);
                r.t = setTimeout(() => Object.assign(goal, { jaw: 0, reach: 0, crouch: 0 }), 520);
            },
            step(now) {
                const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
                last = now;
                s.time += dt;
                for (const k in goal) s[k] += (goal[k] - s[k]) * (1 - Math.exp(-dt * (k === 'look' ? 7 : 16)));
                nextBlink -= dt;
                s.blink = nextBlink < 0 ? Math.sin(Math.min(1, -nextBlink / 0.16) * Math.PI) : 0;
                if (nextBlink < -0.16) nextBlink = 2 + (Math.abs(Math.sin(s.time * 9)) * 3);
                render();
            }
        };
        all.add(r);
        if ('IntersectionObserver' in window) {
            new IntersectionObserver(([e]) => { r.visible = e.isIntersecting; wake(); }).observe(el);
        }
        new ResizeObserver(() => { width = 0; render(); }).observe(el);
        render();
        wake();
        return r;
    }

    window.Raptor = { mount, finger, STRIDE, VIEW_WIDTH, VIEW_HEIGHT, OX, OY, reduced };
})();
