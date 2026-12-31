/* ========================================================
   RAPTOR DEV - ZARPAZOS
   Desgarros con bordes irregulares, relieve y astillas.
   Claw.strike(x, y, { size, core })  zarpazo en un punto de la pantalla
   Claw.scene(section)                sección que se abre a zarpazos con el scroll
======================================================== */
(() => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const lerp = (a, b, t) => a + (b - a) * t;

    // Ruido estable: cada borde tiene siempre la misma rotura
    const jag = (seed, i) => {
        const v = Math.sin(seed * 91.7 + i * 47.3) * 43758.5453;
        return (v - Math.floor(v)) * 2 - 1;
    };
    // Entra de golpe, muerde y se afina al salir
    const bite = (t) => (t < 0.18 ? (t / 0.18) ** 0.6 : ((1 - t) / 0.82) ** 0.75);

    // --- ZARPAZO PUNTUAL -----------------------------------------
    let canvas, c, raf = 0;
    const strikes = [], shards = [];
    const resize = () => {
        const k = Math.min(2, window.devicePixelRatio || 1);
        canvas.width = innerWidth * k; canvas.height = innerHeight * k;
        c.setTransform(k, 0, 0, k, 0, 0);
    };
    const setup = () => {
        if (canvas) return;
        canvas = document.createElement('canvas');
        canvas.className = 'claw-fx';
        canvas.setAttribute('aria-hidden', 'true');
        document.body.append(canvas);
        c = canvas.getContext('2d');
        resize();
        window.addEventListener('resize', resize);
    };

    const STEPS = 30;
    function gouge(s, i, grow, heal) {
        const mid = i === 1 ? 1 : 0.8 - i * 0.04, L = s.size * mid, W = s.size * (i === 1 ? 0.062 : 0.05) * heal;
        const cos = Math.cos(s.angle), sin = Math.sin(s.angle);
        const off = (i - 1) * s.size * 0.2, left = [], right = [];
        const n = Math.max(2, Math.round(STEPS * grow));
        for (let j = 0; j <= n; j++) {
            const t = j / STEPS, w = W * bite(Math.min(1, t));
            const a = (t - 0.5) * L, bow = Math.sin(t * Math.PI) * s.size * 0.07 + off;
            const l = bow - w * (1 + jag(i + s.seed, j) * 0.42), r = bow + w * (1 + jag(i + 9 + s.seed, j) * 0.42);
            left.push([s.x + a * cos - l * sin, s.y + a * sin + l * cos]);
            right.push([s.x + a * cos - r * sin, s.y + a * sin + r * cos]);
        }
        return { left, right, W };
    }
    const trace = (pts, first) => pts.forEach(([x, y], i) => (i || !first ? c.lineTo(x, y) : c.moveTo(x, y)));

    function paint(now) {
        raf = 0;
        c.clearRect(0, 0, innerWidth, innerHeight);
        for (let k = strikes.length - 1; k >= 0; k--) {
            const s = strikes[k], age = now - s.t0;
            if (age > 900) { strikes.splice(k, 1); continue; }
            const heal = age < 480 ? 1 : 1 - clamp((age - 480) / 420) ** 2;
            for (let i = 0; i < 3; i++) {
                const grow = 1 - (1 - clamp((age - i * 26) / 150)) ** 3;
                if (grow <= 0) continue;
                const { left, right, W } = gouge(s, i, grow, heal);
                // Labio levantado: el material se abre hacia fuera
                c.beginPath(); trace(left, true); trace([...right].reverse());
                c.closePath();
                c.save();
                c.translate(-W * 0.34, W * 0.3); c.fillStyle = 'rgb(255 255 255 / .85)'; c.fill();
                c.restore();
                c.save();
                c.translate(W * 0.4, W * 0.42); c.fillStyle = 'rgb(4 20 20 / .35)'; c.fill();
                c.restore();
                c.fillStyle = '#04191a'; c.fill();
                // Fondo del surco: color vivo al centro
                c.save(); c.clip();
                c.beginPath();
                trace(left.map(([x, y], j) => [lerp(x, right[j][0], 0.34), lerp(y, right[j][1], 0.34)]), true);
                trace(right.map(([x, y], j) => [lerp(x, left[j][0], 0.12), lerp(y, left[j][1], 0.12)]).reverse());
                c.fillStyle = s.core; c.fill();
                c.restore();
            }
        }
        for (let k = shards.length - 1; k >= 0; k--) {
            const p = shards[k], age = (now - p.t0) / 1000;
            if (age > p.life) { shards.splice(k, 1); continue; }
            if (age < 0) continue;
            c.save();
            c.translate(p.x + p.vx * age, p.y + p.vy * age + 900 * age * age);
            c.rotate(p.r + p.spin * age);
            c.globalAlpha = 1 - (age / p.life) ** 3;
            c.fillStyle = p.color;
            c.beginPath(); c.moveTo(-p.s, -p.s * 0.4); c.lineTo(p.s, -p.s * 0.1); c.lineTo(-p.s * 0.2, p.s * 0.7); c.fill();
            c.restore();
        }
        if (strikes.length || shards.length) raf = requestAnimationFrame(paint);
    }

    function strike(x, y, { size = 220, core = '#ff5a1f', angle = 2.02 } = {}) {
        if (calm) return;
        setup();
        const t0 = performance.now(), seed = (t0 % 97) | 0;
        if (strikes.length > 5) strikes.shift();
        strikes.push({ x, y, size, core, angle, t0, seed });
        const count = Math.min(18, Math.round(size / 14));
        for (let i = 0; i < count; i++) {
            const t = Math.random() - 0.5, lane = (Math.floor(Math.random() * 3) - 1) * size * 0.2, side = Math.random() > 0.5 ? 1 : -1;
            shards.push({
                x: x + Math.cos(angle) * t * size - Math.sin(angle) * lane, y: y + Math.sin(angle) * t * size + Math.cos(angle) * lane,
                vx: side * (60 + Math.random() * 260), vy: -120 - Math.random() * 260, r: Math.random() * 6, spin: side * (4 + Math.random() * 10),
                s: 2.5 + Math.random() * size * 0.022, life: 0.5 + Math.random() * 0.35, t0: t0 + 40 + (t + 0.5) * 90, color: [core, '#04191a', '#ffffff'][i % 3]
            });
        }
        if (!raf) raf = requestAnimationFrame(paint);
    }

    // --- SECCIÓN QUE SE ABRE CON EL SCROLL -----------------------
    const easeOut = (t) => 1 - (1 - t) ** 3;
    const easeInOut = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
    const LEAN = 26; // inclinación, en % del ancho
    const CUTS = [
        { x: 34, delay: 0.05, end: 90, open: [-4, 45] },
        { x: 63, delay: 0, end: 106, open: [42, 89] },
        { x: 92, delay: 0.09, end: 84, open: [86, 134] }
    ];
    const ROWS = 22;

    function scene(section) {
        const lip = section.querySelector('.slash-lip'), open = section.querySelector('.slash-open'), hand = section.querySelector('.slash-hand');
        const h2d = hand.getContext('2d');
        const shape = (progress, extra) => {
            const wide = easeInOut(clamp((progress - 0.5) / 0.42));
            const parts = CUTS.map(({ x, delay, end, open: [from, to] }, n) => {
                const cut = easeOut(clamp((progress - 0.04 - delay) / 0.4));
                const tip = lerp(cut * end, 101, clamp(wide * 3));
                const L = [], R = [];
                for (let j = 0; j <= ROWS; j++) {
                    const t = j / ROWS, y = t * tip, thick = lerp((1.7 + extra) * bite(0.12 + t * 0.88) * Math.min(1, cut * 4), 0, wide), rag = (1 - wide * 0.55);
                    const base = x - LEAN * (y / 100) + Math.sin(t * Math.PI) * 1.4;
                    const l = lerp(base, from - LEAN * (y / 100), wide) - thick - extra * wide * 0.8, r = lerp(base, to - LEAN * (y / 100), wide) + thick + extra * wide * 0.8;
                    L.push(`${(l + jag(n + 1, j) * rag * (thick ? 0.62 : 0.5) * (cut > 0 ? 1 : 0)).toFixed(2)}% ${y.toFixed(1)}%`);
                    R.push(`${(r + jag(n + 5, j) * rag * (thick ? 0.62 : 0.5) * (cut > 0 ? 1 : 0)).toFixed(2)}% ${y.toFixed(1)}%`);
                }
                return cut ? `${L[0]}, ${L.slice(1).join(', ')}, ${R.reverse().join(', ')}, ${L[0]}` : '0 0, 0 0, 0 0';
            });
            return `polygon(${parts.join(', ')})`;
        };
        return ({ h, w }) => {
            const r = section.getBoundingClientRect();
            if (r.bottom < -h || r.top > h * 2) return;
            const p = clamp((h * 0.2 - r.top) / (r.height - h * 0.8));
            open.style.clipPath = shape(p, 0);
            lip.style.clipPath = shape(p, 0.75);
            // Los dedos bajan por delante de cada surco
            const k = Math.min(1.5, window.devicePixelRatio || 1);
            if (hand.width !== Math.round(w * k)) hand.width = Math.round(w * k);
            if (hand.height !== Math.round(h * k)) hand.height = Math.round(h * k);
            h2d.setTransform(1, 0, 0, 1, 0, 0);
            h2d.clearRect(0, 0, hand.width, hand.height);
            if (p <= 0.03 || p > 0.86) return;
            const leave = clamp((p - 0.46) / 0.3) ** 2;
            const size = Math.max(Math.min(w * 0.12, h * 0.2), Math.min(w * 0.2, 90));
            CUTS.forEach(({ x, delay, end }) => {
                const cut = easeOut(clamp((p - 0.04 - delay) / 0.4));
                const y = (cut * end) / 100 + leave * 1.1;
                const px = ((x - LEAN * y) / 100) * w, py = y * h;
                h2d.setTransform(k, 0, 0, k, px * k, py * k);
                h2d.rotate(Math.atan2(h, (-LEAN / 100) * w));
                window.Raptor.finger(h2d, size);
            });
        };
    }

    window.Claw = { strike, scene };
})();
