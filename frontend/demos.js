/* ========================================================
   RAPTOR DEV - DEMOSTRACIONES
   Todos los datos de este archivo son ficticios.
   1. Velocidad de carga   2. Catálogo   3. Panel interno
======================================================== */

document.addEventListener('DOMContentLoaded', () => {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const money = (n) => `$${n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+,)/g, '.')}`;
    const el = (tag, props = {}, ...children) => {
        const node = Object.assign(document.createElement(tag), props);
        node.append(...children);
        return node;
    };

    // Raptor de demostración: se mueve por su franja y la zancada sigue la distancia
    const actor = (canvas, box = canvas) => {
        const raptor = window.Raptor && canvas ? window.Raptor.mount(canvas, { live: true }) : null;
        const a = { raptor, x: 0, raf: 0 };
        a.put = (x, back = false) => {
            if (raptor) {
                raptor.state.d += Math.abs(x - a.x) * (window.Raptor.VIEW_WIDTH / canvas.clientWidth);
                raptor.goal.gait = Math.abs(x - a.x) > 0.4 ? 1 : raptor.goal.gait;
            }
            a.x = x;
            box.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)${back ? ' scaleX(-1)' : ''}`;
        };
        a.rest = () => { if (raptor) raptor.goal.gait = 0; };
        a.dash = (to, duration, done, back = to < a.x) => {
            cancelAnimationFrame(a.raf);
            if (calm || !raptor) { a.put(to, false); if (raptor) raptor.set(0, 0); if (done) done(); return; }
            const from = a.x, t0 = performance.now();
            const step = (now) => {
                const t = Math.min(1, (now - t0) / duration);
                a.put(from + (to - from) * (1 - (1 - t) ** 2.4), back);
                if (t > 0.72) a.rest();
                if (t < 1) a.raf = requestAnimationFrame(step);
                else { a.rest(); if (done) done(); }
            };
            a.raf = requestAnimationFrame(step);
        };
        return a;
    };
    const clawAt = (node, size) => {
        if (!window.Claw) return;
        const r = node.getBoundingClientRect();
        window.Claw.strike(r.left + r.width / 2, r.top + r.height / 2, { size });
    };

    // 1. VELOCIDAD ---------------------------------------------------
    // Tiempo = kilobytes acumulados / 1000 KB por segundo
    document.querySelectorAll('[data-demo="velocidad"]').forEach((demo) => {
        const range = demo.querySelector('input');
        const out = demo.querySelector('output');
        const phones = [...demo.querySelectorAll('.phone')].map((phone) => {
            const parts = [...phone.querySelectorAll('[data-kb]')].map((n) => ({ n, at: Number(n.dataset.kb) / 1000 }));
            return { parts, total: Math.max(...parts.map((p) => p.at)), text: phone.querySelector('[data-status]') };
        });
        const lanes = [...demo.querySelectorAll('.lane')].map((lane) => {
            const box = lane.querySelector('.runner-box');
            return { lane, box, run: actor(lane.querySelector('canvas'), box) };
        });
        const button = demo.querySelector('.btn');
        const sec = (s) => `${s.toFixed(2).replace('.', ',')} s`;
        const render = () => {
            const t = Number(range.value);
            out.textContent = sec(t);
            range.setAttribute('aria-valuetext', sec(t));
            phones.forEach(({ parts, total, text }) => {
                parts.forEach(({ n, at }) => n.classList.toggle('on', t >= at));
                const msg = t >= total ? `Completa a los ${sec(total)}` : `Cargado el ${Math.round((t / total) * 100)} %`;
                if (text.textContent !== msg) text.textContent = msg;
            });
            lanes.forEach(({ lane, box, run }, i) => {
                const p = Math.min(1, t / phones[i].total);
                run.put(p * (lane.clientWidth - box.offsetWidth - 14));
                if (p === 1 || p === 0) run.rest();
            });
        };
        // La carrera: cámara lenta al principio, para ver llegar al ligero
        let raf = 0;
        const stopRace = () => { cancelAnimationFrame(raf); raf = 0; button.textContent = 'Soltar a los raptors'; lanes.forEach(({ run }) => run.rest()); };
        const race = () => {
            if (raf) { stopRace(); return; }
            if (calm) { range.value = phones[0].total; render(); return; }
            let t = 0, last = performance.now(), won = false;
            button.textContent = 'Detener la carrera';
            const step = (now) => {
                t += ((now - last) / 1000) * (t < 0.4 ? 0.22 : 1);
                last = now;
                range.value = t;
                render();
                if (!won && t >= phones[1].total) {
                    won = true;
                    if (lanes[1].run.raptor) lanes[1].run.raptor.attack();
                    clawAt(demo.querySelectorAll('.screen')[1], 190);
                }
                if (t >= phones[0].total) { stopRace(); return; }
                raf = requestAnimationFrame(step);
            };
            raf = requestAnimationFrame(step);
        };
        button.addEventListener('click', race);
        window.addEventListener('resize', () => { render(); lanes.forEach(({ run }) => run.rest()); });
        range.addEventListener('input', () => { if (raf) stopRace(); render(); clearTimeout(range.t); range.t = setTimeout(() => lanes.forEach(({ run }) => run.rest()), 140); });
        render();
        lanes.forEach(({ run }) => run.rest());
    });

    // 2. CATÁLOGO ----------------------------------------------------
    document.querySelectorAll('[data-demo="catalogo"]').forEach((demo) => {
        const shelf = demo.querySelector('.shelf');
        const track = demo.querySelector('.shelf-track');
        const items = [...track.children];
        const message = demo.querySelector('.order pre');
        const order = new Map();
        const courier = demo.querySelector('.courier');
        const courierTrack = courier.querySelector('.courier-track');
        const send = courier.querySelector('button');
        const note = courier.querySelector('p');
        const carrier = actor(courier.querySelector('canvas'));
        const setCargo = (on) => { if (carrier.raptor) { carrier.raptor.state.carry = on; if (calm) carrier.raptor.set(0, 0); } };
        let away = false;
        send.addEventListener('click', () => {
            if (away) return;
            away = true;
            send.disabled = true;
            note.textContent = 'En camino…';
            const width = courierTrack.clientWidth;
            carrier.dash(width + 40, 950, () => {
                setCargo(false);
                order.clear();
                items.forEach((i) => { i.querySelector('.qty output').textContent = 0; i.querySelector('.qty button').disabled = true; });
                renderOrder();
                note.textContent = 'Entrega simulada: el pedido llegó y la canasta quedó vacía.';
                if (calm) { carrier.put(0); away = false; return; }
                carrier.put(-260);
                carrier.dash(0, 900, () => { away = false; send.disabled = !items.some((i) => order.get(i)); });
            }, false);
        });

        // Pedido
        const renderOrder = () => {
            const lines = items.filter((i) => order.get(i)).map((i) => `${order.get(i)} × ${i.dataset.name}: ${money(order.get(i) * i.dataset.price)}`);
            const total = items.reduce((sum, i) => sum + (order.get(i) || 0) * i.dataset.price, 0);
            message.textContent = lines.length
                ? `Hola, quiero hacer este pedido:\n${lines.join('\n')}\nTotal: ${money(total)}`
                : 'Agrega productos y aquí verás el mensaje que recibirías por WhatsApp.';
            if (!away) { setCargo(lines.length > 0); send.disabled = !lines.length; }
            else if (lines.length) setCargo(true);
        };
        items.forEach((item) => {
            const [less, more] = item.querySelectorAll('button');
            const count = item.querySelector('output');
            const change = (d) => {
                const n = Math.max(0, Math.min(99, (order.get(item) || 0) + d));
                order.set(item, n);
                count.textContent = n;
                less.disabled = n === 0;
                renderOrder();
                if (d > 0) {
                    if (!away) note.textContent = 'El raptor ya tiene tu pedido. Mándalo cuando quieras.';
                    item.classList.add('bump');
                    setTimeout(() => item.classList.remove('bump'), 180);
                }
            };
            less.addEventListener('click', () => change(-1));
            more.addEventListener('click', () => change(1));
        });

        // Arrastre: 1:1 con el dedo; al soltar, un resorte hereda la velocidad
        let x = 0, v = 0, raf = 0, target = 0, drag = null, moved = false;
        const visible = () => items.filter((i) => !i.hidden);
        const min = () => {
            const s = getComputedStyle(shelf);
            return Math.min(0, shelf.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight) - track.offsetWidth);
        };
        const put = (n) => { x = n; track.style.transform = `translate3d(${n.toFixed(2)}px, 0, 0)`; };
        const stops = () => visible().map((i) => Math.max(min(), -i.offsetLeft + visible()[0].offsetLeft));
        const nearest = (n) => stops().reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a), 0);
        const settle = (to, velocity = 0, damping = 30) => {
            cancelAnimationFrame(raf);
            target = to; v = velocity;
            if (calm) { put(to); return; }
            let last = performance.now();
            const step = (now) => {
                let dt = Math.min(0.032, (now - last) / 1000);
                last = now;
                for (; dt > 0; dt -= 0.004) { // pasos cortos: resorte estable
                    const h = Math.min(dt, 0.004);
                    v += (-230 * (x - target) - damping * v) * h;
                    x += v * h;
                }
                if (Math.abs(x - target) < 0.3 && Math.abs(v) < 5) { put(target); return; }
                put(x);
                raf = requestAnimationFrame(step);
            };
            raf = requestAnimationFrame(step);
        };
        const rubber = (n) => (n > 0 ? n * 0.22 : n < min() ? min() + (n - min()) * 0.22 : n);

        shelf.addEventListener('pointerdown', (e) => {
            moved = false;
            if (drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
            cancelAnimationFrame(raf); // se puede atrapar en pleno movimiento
            drag = { id: e.pointerId, from: e.clientX, base: x, lastX: e.clientX, lastT: performance.now(), speed: 0 };
        });
        shelf.addEventListener('pointermove', (e) => {
            if (!drag || e.pointerId !== drag.id) return;
            const dx = e.clientX - drag.from;
            if (!moved && Math.abs(dx) < 6) return;
            if (!moved) { moved = true; drag.from = e.clientX; shelf.setPointerCapture(e.pointerId); shelf.classList.add('dragging'); }
            const now = performance.now();
            if (e.clientX !== drag.lastX) {
                drag.speed = ((e.clientX - drag.lastX) / Math.max(now - drag.lastT, 8)) * 1000;
                drag.lastX = e.clientX; drag.lastT = now;
            }
            put(rubber(drag.base + e.clientX - drag.from));
        });
        const release = (e) => {
            if (!drag || e.pointerId !== drag.id) return;
            const rested = performance.now() - drag.lastT > 50;
            const speed = e.type === 'pointercancel' || rested || !moved ? 0 : drag.speed;
            drag = null;
            shelf.classList.remove('dragging');
            settle(nearest(x + (calm ? 0 : speed * 0.18)), calm ? 0 : speed, 24);
        };
        ['pointerup', 'pointercancel'].forEach((t) => window.addEventListener(t, release));
        // Un arrastre que termina sobre un botón no cuenta como clic
        shelf.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
        shelf.addEventListener('dragstart', (e) => e.preventDefault());

        const [prev, next] = demo.querySelectorAll('.shelf-nav button');
        const go = (dir) => {
            const list = stops();
            const now = list.indexOf(nearest(target));
            settle(list[Math.max(0, Math.min(list.length - 1, now + dir))]);
        };
        prev.addEventListener('click', () => go(-1));
        next.addEventListener('click', () => go(1));
        // Con teclado, el producto enfocado siempre queda a la vista
        track.addEventListener('focusin', (e) => {
            if (!e.target.matches(':focus-visible')) return;
            shelf.scrollLeft = 0;
            settle(Math.max(min(), -e.target.closest('.product').offsetLeft + visible()[0].offsetLeft));
        });

        const chips = [...demo.querySelectorAll('.chip')];
        chips.forEach((chip) => chip.addEventListener('click', () => {
            chips.forEach((c) => c.setAttribute('aria-pressed', c === chip));
            items.forEach((i) => { i.hidden = chip.value !== 'todos' && i.dataset.type !== chip.value; });
            cancelAnimationFrame(raf);
            target = 0; put(0);
        }));
        window.addEventListener('resize', () => settle(nearest(target)));
        renderOrder();
    });

    // 3. PANEL -------------------------------------------------------
    document.querySelectorAll('[data-demo="panel"]').forEach((demo) => {
        const STATES = ['Pendiente', 'En ruta', 'Entregado'];
        const rows = [
            ['1048', 'Sucursal Norte', 184.5, 0], ['1047', 'Tienda web', 62, 1], ['1046', 'Sucursal Sur', 240, 2],
            ['1045', 'Tienda web', 35.9, 0], ['1044', 'Distribuidor', 910, 1], ['1043', 'Sucursal Norte', 128.4, 2],
            ['1042', 'Tienda web', 77.25, 2], ['1041', 'Distribuidor', 655, 0]
        ].map(([id, from, total, state]) => ({ id, from, total, state }));
        const body = demo.querySelector('tbody');
        const [count, sum, pending] = demo.querySelectorAll('.totals dd');
        const chips = [...demo.querySelectorAll('.chip')];
        const note = demo.querySelector('[role="status"]');
        let filter = 'todos';

        // El raptor lleva cada pedido a la estación de su nuevo estado
        const route = demo.querySelector('.route');
        const porter = actor(route.querySelector('canvas'));
        const station = (i) => ((i + 0.5) / 3) * route.clientWidth - porter.raptor.el.clientWidth / 2;
        let at = 0;
        const deliver = (state) => {
            if (!porter.raptor) return;
            at = state;
            porter.raptor.state.carry = true;
            porter.dash(station(state), 760, () => {
                porter.raptor.state.carry = state !== 2;
                if (calm) porter.raptor.set(0, 0);
                if (state === 2) { porter.raptor.attack(); }
            });
        };
        if (porter.raptor) {
            porter.put(station(0)); porter.rest();
            window.addEventListener('resize', () => { porter.put(station(at)); porter.rest(); });
        }

        const render = (focusId) => {
            const list = rows.filter((r) => filter === 'todos' || r.state === Number(filter));
            body.replaceChildren(...list.map((r) => {
                const btn = el('button', { type: 'button', className: 'state', textContent: STATES[r.state] });
                btn.dataset.s = r.state;
                btn.setAttribute('aria-label', `Pedido ${r.id}: ${STATES[r.state]}. Cambiar estado`);
                btn.addEventListener('click', () => {
                    r.state = (r.state + 1) % 3;
                    note.textContent = `Pedido ${r.id}: ${STATES[r.state]}.`;
                    render(r.id);
                    deliver(r.state);
                });
                const row = el('tr', {}, el('td', { textContent: r.id }), el('td', { textContent: r.from }), el('td', {}, btn), el('td', { className: 'num', textContent: money(r.total) }));
                if (r.id === focusId) queueMicrotask(() => btn.focus());
                return row;
            }));
            if (!list.length) body.append(el('tr', {}, el('td', { colSpan: 4, textContent: 'No hay pedidos en este estado.' })));
            if (focusId && !list.some((r) => r.id === focusId)) chips.find((c) => c.value === filter).focus();
            count.textContent = list.length;
            sum.textContent = money(list.reduce((a, r) => a + r.total, 0));
            pending.textContent = money(list.filter((r) => r.state !== 2).reduce((a, r) => a + r.total, 0));
        };
        chips.forEach((chip) => chip.addEventListener('click', () => {
            filter = chip.value;
            chips.forEach((c) => c.setAttribute('aria-pressed', c === chip));
            render();
        }));
        render();
    });
});
