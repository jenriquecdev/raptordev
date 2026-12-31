/* ========================================================
   RAPTOR DEV - JAVASCRIPT PRINCIPAL (NATIVO, SIN LIBRERÍAS)
   1. Menú móvil        4. Velociraptors
   2. Scroll            5. Formulario de contacto
   3. Titulares         6. Aviso de cookies
======================================================== */

document.addEventListener('DOMContentLoaded', () => {
    const $ = (s, root = document) => root.querySelector(s);
    const $$ = (s, root = document) => [...root.querySelectorAll(s)];
    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // 1. MENÚ MÓVIL -------------------------------------------------
    const menuToggle = $('#menu-toggle');
    const mobileMenu = $('#mobile-menu');

    if (menuToggle && mobileMenu) {
        const setMenu = (open) => {
            menuToggle.setAttribute('aria-expanded', open);
            menuToggle.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
            mobileMenu.classList.toggle('active', open);
            document.body.style.overflow = open ? 'hidden' : '';
        };
        const isOpen = () => mobileMenu.classList.contains('active');

        menuToggle.addEventListener('click', () => setMenu(!isOpen()));
        mobileMenu.addEventListener('click', (e) => e.target.closest('a') && setMenu(false));
        document.addEventListener('keydown', (e) => {
            if (!isOpen()) return;
            if (e.key === 'Escape') { setMenu(false); menuToggle.focus(); }
            if (e.key === 'Tab') {
                const stops = [menuToggle, ...$$('a', mobileMenu)];
                const edge = e.shiftKey ? stops[0] : stops[stops.length - 1];
                if (document.activeElement === edge) {
                    e.preventDefault();
                    (e.shiftKey ? stops[stops.length - 1] : stops[0]).focus();
                }
            }
        });
        window.matchMedia('(min-width: 961px)').addEventListener('change', () => setMenu(false));
    }

    // 2. SCROLL -----------------------------------------------------
    // Un solo bucle: cada pieza registra una función y todas corren
    // una vez por fotograma, solo mientras hay scroll.
    const onScroll = [];
    let ticking = false;
    const frame = () => {
        ticking = false;
        const view = { y: window.scrollY, h: window.innerHeight, w: document.documentElement.clientWidth };
        onScroll.forEach((fn) => fn(view));
    };
    const requestFrame = () => {
        if (!ticking) { ticking = true; requestAnimationFrame(frame); }
    };
    window.addEventListener('scroll', requestFrame, { passive: true });
    window.addEventListener('resize', requestFrame);

    // Barra de progreso de lectura
    const progressBar = $('#reading-progress');
    if (progressBar) {
        onScroll.push(({ y, h }) => {
            const total = document.documentElement.scrollHeight - h;
            progressBar.style.transform = `scaleX(${total > 0 ? clamp(y / total) : 0})`;
        });
    }

    // Sección que se desgarra con el scroll (ver claw.js)
    const scene = $('.slash-scene');
    if (scene && !calm && window.Claw && window.Raptor) onScroll.push(window.Claw.scene(scene));

    // Diagramas: los cables se dibujan al bajar
    if (!calm) {
        document.querySelectorAll('.diagram').forEach((svg) => {
            const wires = $$('.wire', svg);
            wires.forEach((w) => { w.setAttribute('pathLength', 1); w.style.strokeDasharray = '1 1.1'; });
            onScroll.push(({ h }) => {
                const r = svg.getBoundingClientRect();
                if (r.bottom < -50 || r.top > h + 50) return;
                const p = clamp((h * 0.85 - r.top) / (h * 0.6));
                wires.forEach((w, i) => { w.style.strokeDashoffset = 1.05 * (1 - clamp(p * 1.6 - i * 0.15)); });
            });
        });
    }

    // 3. TITULARES CON ZARPAZO --------------------------------------
    if (!calm && 'IntersectionObserver' in window) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(({ isIntersecting, target }) => {
                if (!isIntersecting) return;
                target.classList.replace('armed', 'struck');
                observer.unobserve(target);
            });
        }, { rootMargin: '0px 0px -12% 0px' });

        $$('[data-claw="scroll"]').forEach((el) => {
            // Lo que ya está en pantalla se queda como está
            if (el.getBoundingClientRect().top < window.innerHeight) return;
            el.classList.add('armed');
            observer.observe(el);
        });
    }

    // 4. VELOCIRAPTORS ----------------------------------------------
    if (window.Raptor) {
        const { mount, VIEW_WIDTH, VIEW_HEIGHT, OX, OY } = window.Raptor;
        const place = (raptor, x) => { raptor.el.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0)`; };
        const unitsPerPx = (raptor) => VIEW_WIDTH / raptor.el.clientWidth;

        // Sigue al cursor con la cabeza, abre la boca si te acercas y ataca si lo tocas
        const befriend = (raptor, zone, core) => {
            if (calm) return;
            const mirrored = getComputedStyle(raptor.el).scale.startsWith('-1');
            const headAt = () => {
                const r = raptor.el.getBoundingClientRect(), a = raptor.anchors ? raptor.anchors.head : [560, 20];
                const x = (a[0] + OX) / VIEW_WIDTH, y = (a[1] + OY) / VIEW_HEIGHT;
                return { x: r.left + r.width * (mirrored ? 1 - x : x), y: r.top + r.height * y, size: r.width };
            };
            window.addEventListener('pointermove', (e) => {
                if (e.pointerType !== 'mouse' || !raptor.visible) return;
                const head = headAt();
                raptor.goal.look = clamp((e.clientY - head.y) / 420, -0.9, 0.8);
                if (!raptor.busy) raptor.goal.jaw = Math.hypot(e.clientX - head.x, e.clientY - head.y) < head.size * 0.13 ? 0.45 : 0;
            }, { passive: true });
            const overBody = (e) => {
                const r = raptor.el.getBoundingClientRect();
                const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
                return x > 0.02 && x < 0.98 && y > 0.05 && y < 0.98 && !e.target.closest('a, button, input, h1, p');
            };
            zone.addEventListener('pointermove', (e) => { zone.style.cursor = overBody(e) ? 'pointer' : ''; }, { passive: true });
            zone.addEventListener('click', (e) => {
                if (!overBody(e)) return;
                raptor.attack();
                // El golpe cae delante de sus garras, no sobre él
                const r = raptor.el.getBoundingClientRect();
                const x = clamp(r.left + r.width * (mirrored ? 0.12 : 0.88), 90, window.innerWidth - 90);
                setTimeout(() => window.Claw.strike(x, r.top + r.height * 0.68, { size: 240, core }), 110);
            });
        };

        // Entra corriendo desde la izquierda y frena en su sitio
        const arrive = (raptor, { duration = 1250, onDone } = {}) => {
            const box = raptor.el.getBoundingClientRect();
            const start = -(box.left + box.width);
            const units = unitsPerPx(raptor);
            const t0 = performance.now();
            let cancelled = false;
            const step = (now) => {
                if (cancelled) return;
                const t = clamp((now - t0) / duration);
                const x = start * (1 - t) ** 2.2;
                place(raptor, x);
                raptor.set(x * units, clamp((1 - t) / 0.28));
                if (t < 1) requestAnimationFrame(step);
                else if (onDone) onDone();
            };
            place(raptor, start);
            requestAnimationFrame(step);
            return () => { cancelled = true; };
        };

        // Portada: llega, ruge, desgarra el fondo, y sale a la carrera con el scroll
        const heroEl = $('[data-raptor="hero"]');
        if (heroEl) {
            const raptor = mount(heroEl, { live: true });
            raptor.stand();
            if (!calm) {
                const hero = heroEl.parentElement;
                const rip = $('.hero-rip', hero);
                const root = document.documentElement;
                const tear = () => root.classList.add('ripped');
                const fresh = window.scrollY < 40;
                if (fresh) root.classList.add('js-rip');
                const stop = fresh ? arrive(raptor, {
                    duration: 1100,
                    onDone: () => { raptor.attack(); setTimeout(tear, 120); }
                }) : () => {};
                befriend(raptor, hero, '#ff5a1f');
                let left = false;
                onScroll.push(({ y, h, w }) => {
                    if (y < 2 && !left) return;
                    if (!left) { left = true; stop(); tear(); }
                    if (y > hero.offsetHeight + h) return;
                    // Cruza lo que le queda de pantalla antes de que se vaya la portada
                    const x = clamp(y / (h * 0.66)) ** 1.25 * w * 0.95;
                    place(raptor, x);
                    raptor.set(x * unitsPerPx(raptor), clamp(x / 90));
                    rip.style.transform = `translate3d(0, ${(y * 0.22).toFixed(1)}px, 0)`;
                });
            }
        }

        // Cabeceras interiores: se asoma, te sigue con la mirada y responde
        const peekEl = $('[data-raptor="peek"]');
        if (peekEl && window.matchMedia('(min-width: 861px)').matches) {
            const raptor = mount(peekEl, { live: true });
            raptor.stand();
            befriend(raptor, peekEl.parentElement, '#ffffff');
            if (!calm) onScroll.push(({ y, h }) => {
                if (y > h * 1.5) return;
                place(raptor, clamp(y / h) * 260); // está reflejado: avanza hacia la izquierda
                raptor.set(clamp(y / h) * 260 * unitsPerPx(raptor), clamp(y / 90));
            });
        }

        // Franjas entre secciones: cruza la página al ritmo del scroll
        $$('[data-raptor="runner"]').forEach((el) => {
            const raptor = mount(el);
            const strip = el.parentElement;
            if (calm) { raptor.stand(); return; }
            onScroll.push(({ h, w }) => {
                const r = strip.getBoundingClientRect();
                if (r.bottom < -50 || r.top > h + 50) return;
                const p = clamp((h - r.top) / (h + r.height));
                const x = lerp(-el.clientWidth, w, p);
                place(raptor, x);
                raptor.run(x * unitsPerPx(raptor));
            });
        });

        // Proceso: el raptor corre de etapa en etapa y la línea se dibuja a su paso
        const race = $('.race');
        if (race && !calm) {
            race.classList.add('is-run');
            const track = $('.steps', race);
            const line = $('.race-ground span', race);
            const raptor = mount($('.raptor', race));
            onScroll.push(({ h, w }) => {
                const r = race.getBoundingClientRect();
                if (r.bottom < -50 || r.top > h + 50) return;
                const p = clamp(-r.top / (r.height - h));
                const travel = Math.max(0, track.scrollWidth - w + 24);
                const run = p * (w - raptor.el.clientWidth - 40);
                track.style.transform = `translate3d(${(-p * travel).toFixed(1)}px, 0, 0)`;
                place(raptor, 20 + run);
                line.style.transform = `scaleX(${((20 + run + raptor.el.clientWidth * 0.5) / w).toFixed(4)})`;
                raptor.run((run + p * travel) * unitsPerPx(raptor));
            });
        }

        // 404 y gracias: llega y se queda
        const endEl = $('[data-raptor="arrive"]');
        if (endEl) {
            const raptor = mount(endEl, { live: true });
            raptor.stand();
            if (!calm) arrive(raptor, { duration: 1400, onDone: () => raptor.attack() });
            befriend(raptor, endEl.closest('section'), '#ffffff');
        }
    }

    // Los botones principales reciben el zarpazo donde los tocas
    if (window.Claw) {
        document.addEventListener('pointerdown', (e) => {
            const target = e.target.closest('.btn, .service-row');
            if (target && e.button === 0) window.Claw.strike(e.clientX, e.clientY, { size: target.matches('.btn') ? 120 : 200 });
        });
    }

    // 5. FORMULARIO DE CONTACTO --------------------------------------
    // Con data-endpoint: envía al backend. Sin él: abre WhatsApp con el
    // mensaje listo y la persona decide si lo manda.
    const contactForm = $('#contact-form');

    if (contactForm) {
        const endpoint = contactForm.dataset.endpoint.trim();
        const submitBtn = $('button[type="submit"]', contactForm);
        const label = $('span', submitBtn);
        const status = $('#form-status');
        const statusText = $('p', status);
        const statusRaptor = window.Raptor && window.Raptor.mount($('canvas', status));
        const apiFields = $('#api-fields');
        let running = 0;

        const buttonText = endpoint ? 'Enviar solicitud' : 'Continuar en WhatsApp';
        const idleText = endpoint
            ? 'Usamos tus datos solo para responder esta solicitud.'
            : 'Se abrirá WhatsApp con tu mensaje listo. Tú decides si lo envías.';
        label.textContent = buttonText;
        statusText.textContent = idleText;
        contactForm.noValidate = true;
        if (endpoint) { apiFields.hidden = false; apiFields.disabled = false; }

        // El servicio llega elegido si se viene de su página
        const wanted = new URLSearchParams(location.search).get('servicio');
        const option = wanted && $(`#servicio option[data-id="${CSS.escape(wanted)}"]`);
        if (option) option.selected = true;

        const MESSAGES = {
            nombre: 'Escribe tu nombre o empresa.',
            mensaje: 'Cuéntanos en una frase qué necesitas.',
            email: 'Escribe un correo válido.',
            whatsapp: 'Mínimo 7 dígitos, sin letras.',
            'legal-consent': 'Falta marcar esta casilla.'
        };
        const fields = $$('input[required], textarea[required]', contactForm).filter((f) => !f.matches(':disabled'));
        const check = (input) => {
            const ok = input.type === 'checkbox'
                ? input.checked
                : input.validity.valid && input.value.trim().length >= Math.max(1, input.minLength);
            input.setAttribute('aria-invalid', !ok);
            $(`#${input.id}-error`).textContent = ok ? '' : MESSAGES[input.id];
            return ok;
        };
        fields.forEach((input) => {
            input.addEventListener(input.type === 'checkbox' ? 'change' : 'input', () => {
                if (input.getAttribute('aria-invalid') === 'true') check(input);
            });
        });

        const setState = (state, text) => {
            status.dataset.state = state;
            statusText.textContent = text;
            submitBtn.disabled = state === 'sending';
            label.textContent = state === 'sending' ? 'Enviando…' : buttonText;
            cancelAnimationFrame(running);
            if (state !== 'sending' || !statusRaptor) return;
            if (calm) { statusRaptor.stand(); return; }
            const { el } = statusRaptor;
            const t0 = performance.now();
            const loop = (now) => {
                const travelled = (now - t0) * 0.26; // px por ms
                const x = (travelled % (status.clientWidth + el.clientWidth)) - el.clientWidth;
                el.style.transform = `translate3d(${x}px, 0, 0)`;
                statusRaptor.run(travelled * window.Raptor.VIEW_WIDTH / el.clientWidth);
                running = requestAnimationFrame(loop);
            };
            running = requestAnimationFrame(loop);
        };

        contactForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if ($('#bot_trap').value !== '') { contactForm.reset(); return; } // honeypot

            const invalid = fields.filter((input) => !check(input));
            if (invalid.length) { invalid[0].focus(); return; }

            const value = (id) => $(`#${id}`).value.trim();
            if (!endpoint) {
                const text = `Hola, RAPTOR DEV. Soy ${value('nombre')}.\nMe interesa: ${value('servicio')}.\n\n${value('mensaje')}`;
                window.open(`https://wa.me/593959197488?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
                setState('idle', 'Abrimos WhatsApp en otra pestaña. Si no apareció, escríbenos al +593 95 919 7488.');
                return;
            }

            setState('sending', '');
            const failed = 'No pudimos enviar tu solicitud. Tus datos siguen aquí: inténtalo de nuevo o escríbenos por WhatsApp.';
            const timeout = new AbortController();
            const timer = setTimeout(() => timeout.abort(), 20000);
            try {
                const response = await fetch(endpoint, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                    body: JSON.stringify(Object.fromEntries(['nombre', 'email', 'whatsapp', 'servicio', 'mensaje'].map((id) => [id, value(id)]))),
                    signal: timeout.signal
                });
                if (response.ok) {
                    contactForm.reset();
                    window.location.href = '/gracias.html';
                } else if (response.status === 429) {
                    setState('error', 'Recibimos varios intentos seguidos. Espera un minuto y vuelve a enviar.');
                } else {
                    setState('error', failed);
                }
            } catch {
                setState('error', failed);
            } finally {
                clearTimeout(timer);
            }
        });
        window.addEventListener('pageshow', (e) => e.persisted && setState('idle', idleText));
    }

    // 6. COOKIES (LOPDP) --------------------------------------------
    // Google Analytics solo se descarga después de aceptar
    const banner = $('#cookie-banner');
    const KEY = 'consentimiento-analitica';
    const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
    const loadAnalytics = () => {
        if (window.gtag) return;
        window.dataLayer = window.dataLayer || [];
        window.gtag = function () { window.dataLayer.push(arguments); };
        window.gtag('js', new Date());
        window.gtag('config', 'G-KX4XMHRY7E');
        const s = document.createElement('script');
        s.async = true;
        s.src = 'https://www.googletagmanager.com/gtag/js?id=G-KX4XMHRY7E';
        document.head.append(s);
    };
    if (read() === 'si') loadAnalytics();
    if (banner) {
        if (!read()) setTimeout(() => banner.classList.add('show'), 1000);
        $$('[data-consent]').forEach((b) => b.addEventListener('click', () => {
            const before = read();
            try { localStorage.setItem(KEY, b.dataset.consent); } catch { /* se volverá a preguntar */ }
            banner.classList.remove('show');
            if (b.dataset.consent === 'si') loadAnalytics();
            else if (before === 'si') location.reload(); // retira la analítica ya cargada
        }));
        $$('[data-open-cookies]').forEach((b) => b.addEventListener('click', () => {
            banner.classList.add('show');
            $('[data-consent]', banner).focus();
        }));
    }

    frame();
});
