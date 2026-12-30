(function () {
    'use strict';

    const sheet = document.getElementById('homeSheet');
    const menu = document.getElementById('projectMenu');
    if (!sheet || !menu) return;

    const PAPER_SHADES = [[0, '#cfcabd'], [0.08, '#efece3'], [0.22, '#fffefb'], [0.6, '#f4f1e9'], [1, '#ebe7dc']];
    const UNDER_COLOR = '#e9e5dc';
    const REST = { x: 46, y: 40 }; // how far the resting corner is lifted
    const FLICK = 9;               // px per move event that counts as a flick
    const NEAR = 420;              // px from the corner where it starts to lift

    const stillMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const root = document.documentElement;

    const make = (html) => {
        const holder = document.createElement('template');
        holder.innerHTML = html.trim();
        return holder.content.firstElementChild;
    };

    const fold = make('<canvas class="page-fold" aria-hidden="true"></canvas>');
    const grip = make('<button type="button" class="page-grip" aria-label="Peel the page back to see projects" aria-expanded="false" aria-controls="pageUnder"></button>');
    const under = make(`
        <section class="page-under" id="pageUnder" aria-label="Projects">
            <div class="page-under-bar">
                <a href="projects.html">all projects</a>
                <button type="button">fold it back</button>
            </div>
            <div class="page-under-grid"></div>
        </section>`);
    const back = under.querySelector('button');
    const pen = fold.getContext('2d');

    // The menu already lists every project, so the tiles are copies of it
    menu.querySelectorAll('.project-menu-item').forEach((item) => {
        const tile = item.cloneNode(true);
        tile.className = 'page-under-item';
        under.querySelector('.page-under-grid').append(tile);
    });
    const videos = [...under.querySelectorAll('video')];

    let width = 0;
    let height = 0;
    let corner = { x: 0, y: 0 }; // where the page's bottom right corner is now
    let frame = 0;
    let pull = null;
    let opened = false;
    let lifted = false;
    let print = null;            // the page's text, seen faintly through the paper

    const restCorner = () => ({ x: width - REST.x, y: height - REST.y });
    const openCorner = () => ({ x: -width * 0.9, y: -height * 0.9 });
    const isAtRest = () => !pull && !opened && Math.hypot(corner.x - width + REST.x, corner.y - height + REST.y) < 1;

    function loadPosters() {
        videos.forEach((video) => {
            if (!video.poster) video.poster = video.dataset.poster;
        });
    }

    function playVideos() {
        loadPosters();
        if (stillMotion.matches) return;
        videos.forEach((video) => {
            if (!video.getAttribute('src')) video.src = video.dataset.src;
            video.play().catch(() => {});
        });
    }

    /* ---------- drawing ---------- */

    // Keep the part of a polygon on one side of the crease
    function cut(points, crease, side) {
        const distance = (p) => ((p[0] - crease.x) * crease.nx + (p[1] - crease.y) * crease.ny) * side;
        const kept = [];
        points.forEach((a, i) => {
            const b = points[(i + 1) % points.length];
            const u = distance(a);
            const v = distance(b);
            if (u <= 0) kept.push(a);
            if ((u < 0 && v > 0) || (u > 0 && v < 0)) {
                const t = u / (u - v);
                kept.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
            }
        });
        return kept;
    }

    function trace(points) {
        pen.beginPath();
        points.forEach((p, i) => pen[i ? 'lineTo' : 'moveTo'](p[0], p[1]));
        pen.closePath();
    }

    function readPrint() {
        const layer = document.createElement('canvas');
        layer.width = fold.width;
        layer.height = fold.height;
        const ink = layer.getContext('2d');
        ink.setTransform(fold.width / width, 0, 0, fold.height / height, 0, 0);
        ink.fillStyle = '#111';
        ink.textBaseline = 'middle';
        const lines = [];
        sheet.querySelectorAll('.nav-link, .bio-header, .bio-intro-text, .pglang-title, .pglang-desc, .bio-footer a').forEach((element) => {
            const style = getComputedStyle(element);
            element.childNodes.forEach((node) => {
                if (node.nodeType !== Node.TEXT_NODE) return;
                let line = null;
                for (const word of node.textContent.matchAll(/\S+/g)) {
                    const range = document.createRange();
                    range.setStart(node, word.index);
                    range.setEnd(node, word.index + word[0].length);
                    const box = range.getBoundingClientRect();
                    if (box.bottom < 0 || box.top > height) continue;
                    if (!line || Math.abs(box.top - line.top) > 4) {
                        line = { top: box.top, x: box.left, y: box.top + box.height / 2, text: word[0], font: `${style.fontSize} ${style.fontFamily}` };
                        lines.push(line);
                    } else {
                        line.text += ` ${word[0]}`;
                    }
                }
            });
        });
        lines.forEach((line) => {
            ink.font = line.font;
            ink.fillText(line.text, line.x, line.y);
        });
        return layer;
    }

    function drawPrint(crease, flap) {
        if (!print) print = readPrint();
        const { x, y, nx, ny } = crease;
        const shift = 2 * (x * nx + y * ny);
        pen.save();
        trace(flap);
        pen.clip();
        pen.transform(1 - 2 * nx * nx, -2 * nx * ny, -2 * nx * ny, 1 - 2 * ny * ny, shift * nx, shift * ny);
        pen.globalAlpha = 0.09;
        pen.drawImage(print, 0, 0, width, height);
        pen.restore();
    }

    function draw() {
        const dx = width - corner.x;
        const dy = height - corner.y;
        const reach = Math.hypot(dx, dy) || 1;
        const crease = { x: (width + corner.x) / 2, y: (height + corner.y) / 2, nx: dx / reach, ny: dy / reach };
        const page = [[0, 0], [width, 0], [width, height], [0, height]];
        const gone = cut(page, crease, -1);
        const flap = gone.map(([px, py]) => {
            const s = ((px - crease.x) * crease.nx + (py - crease.y) * crease.ny) * 2;
            return [px - s * crease.nx, py - s * crease.ny];
        });

        // At rest the corner is only painted on, so scrolling never has to cut the page again
        lifted = !isAtRest();
        under.classList.toggle('is-visible', lifted);
        if (lifted) {
            const box = sheet.getBoundingClientRect();
            const kept = cut(page, crease, 1).map(([px, py]) => `${(px - box.left).toFixed(1)}px ${(py - box.top).toFixed(1)}px`);
            sheet.style.clipPath = `polygon(${kept.join(',') || '0 0'})`;
        } else {
            sheet.style.clipPath = '';
        }

        pen.clearRect(0, 0, width, height);
        if (flap.length < 3) return;

        if (!lifted) {
            pen.fillStyle = UNDER_COLOR;
            trace(gone);
            pen.fill();
        }

        const shadowLength = Math.min(60, reach * 0.25);
        const shadow = pen.createLinearGradient(crease.x, crease.y, crease.x + crease.nx * shadowLength, crease.y + crease.ny * shadowLength);
        shadow.addColorStop(0, 'rgba(40, 30, 10, 0.34)');
        shadow.addColorStop(1, 'rgba(40, 30, 10, 0)');
        pen.fillStyle = shadow;
        trace(gone);
        pen.fill();

        const curl = Math.min(reach / 2, 260);
        const paper = pen.createLinearGradient(crease.x, crease.y, crease.x - crease.nx * curl, crease.y - crease.ny * curl);
        PAPER_SHADES.forEach(([stop, color]) => paper.addColorStop(stop, color));
        pen.save();
        pen.shadowColor = 'rgba(40, 30, 10, 0.28)';
        pen.shadowBlur = Math.min(40, reach * 0.12);
        pen.fillStyle = paper;
        trace(flap);
        pen.fill();
        pen.restore();

        if (reach > 90) drawPrint(crease, flap);
    }

    /* ---------- moving ---------- */

    function placeGrip() {
        const half = grip.offsetWidth / 2;
        const at = opened ? { x: width * 0.05, y: height * 0.05 } : { x: width - half * 0.85, y: height - half * 0.85 };
        grip.style.transform = `translate(${at.x - half}px, ${at.y - half}px)`;
    }

    function glide(target, ease) {
        cancelAnimationFrame(frame);
        let last = performance.now();
        const step = (now = last + 16.7) => {
            const share = 1 - (1 - ease) ** (Math.max(1, now - last) / 16.7);
            last = Math.max(last, now);
            corner.x += (target.x - corner.x) * share;
            corner.y += (target.y - corner.y) * share;
            const arrived = stillMotion.matches || Math.hypot(target.x - corner.x, target.y - corner.y) < 0.6;
            if (arrived) corner = { ...target };
            draw();
            if (!arrived) frame = requestAnimationFrame(step);
        };
        step();
    }

    function setOpen(open, byKeyboard) {
        opened = open;
        grip.setAttribute('aria-expanded', String(open));
        grip.setAttribute('aria-label', open ? 'Fold the page back' : 'Peel the page back to see projects');
        sheet.inert = open;
        root.style.overflow = open ? 'hidden' : '';
        if (open) playVideos();
        else videos.forEach((video) => video.pause());
        glide(open ? openCorner() : restCorner(), open ? 0.09 : 0.13);
        placeGrip();
        if (open && byKeyboard) back.focus({ preventScroll: true });
        else if (under.contains(document.activeElement)) grip.focus({ preventScroll: true });
    }

    function resize() {
        const ratio = Math.min(2, window.devicePixelRatio || 1);
        width = fold.clientWidth;
        height = fold.clientHeight;
        fold.width = Math.round(width * ratio);
        fold.height = Math.round(height * ratio);
        pen.setTransform(ratio, 0, 0, ratio, 0, 0);
        print = null;
        if (pull) return;
        cancelAnimationFrame(frame);
        corner = opened ? openCorner() : restCorner();
        draw();
        placeGrip();
    }

    grip.addEventListener('pointerdown', (event) => {
        if (event.button !== 0) return;
        grip.setPointerCapture(event.pointerId);
        cancelAnimationFrame(frame);
        pull = { x: event.clientX, y: event.clientY, lastX: event.clientX, lastY: event.clientY, moved: 0, speed: 0 };
        print = null;
        loadPosters();
    });

    grip.addEventListener('pointermove', (event) => {
        if (!pull) return;
        const dx = event.clientX - pull.lastX;
        const dy = event.clientY - pull.lastY;
        pull.lastX = event.clientX;
        pull.lastY = event.clientY;
        pull.moved += Math.hypot(dx, dy);
        pull.speed = pull.speed * 0.6 + (dx + dy) * 0.4;
        if (pull.moved < 8) return;
        root.style.overflow = 'hidden';
        playVideos();
        const start = openCorner();
        const x = opened ? start.x + (event.clientX - pull.x) * 2 : event.clientX - 10;
        const y = opened ? start.y + (event.clientY - pull.y) * 2 : event.clientY - 10;
        corner = { x: Math.min(x, width - 8), y: Math.min(y, height - 8) };
        draw();
    });

    let dragged = false;
    const letGo = (event) => {
        if (!pull) return;
        const { moved, speed } = pull;
        pull = null;
        dragged = moved >= 8;
        if (!dragged) return; // the click event handles a tap
        const pulled = Math.hypot(width - corner.x, height - corner.y) / Math.hypot(width, height);
        if (event.type === 'pointercancel') setOpen(opened);
        else if (Math.abs(speed) > FLICK) setOpen(speed < 0);
        else setOpen(opened ? pulled > 1.6 : pulled > 0.38);
    };
    grip.addEventListener('pointerup', letGo);
    grip.addEventListener('pointercancel', letGo);

    grip.addEventListener('click', (event) => {
        const wasDrag = dragged && event.detail !== 0;
        dragged = false;
        if (!wasDrag) setOpen(!opened, event.detail === 0);
    });

    back.addEventListener('click', () => setOpen(false));

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && opened) setOpen(false);
    });

    // The corner lifts as a mouse comes near it
    let near = false;
    document.addEventListener('pointermove', (event) => {
        if (pull || opened || stillMotion.matches || event.pointerType !== 'mouse') return;
        const lift = Math.max(0, 1 - Math.hypot(width - event.clientX, height - event.clientY) / NEAR);
        if (lift > 0) {
            if (!near) print = null;
            loadPosters();
            glide({ x: width - REST.x - 90 * lift, y: height - REST.y - 75 * lift }, 0.14);
        } else if (near) {
            glide(restCorner(), 0.14);
        }
        near = lift > 0;
    });
    root.addEventListener('pointerleave', () => {
        if (near && !pull && !opened) glide(restCorner(), 0.14);
        near = false;
    });

    window.addEventListener('scroll', () => {
        print = null;
        if (lifted && !pull) draw();
    }, { passive: true });
    window.addEventListener('resize', resize);

    document.body.append(fold, grip, under);
    resize();

    // One small lift after the page loads, so people notice the corner
    if (!stillMotion.matches) {
        setTimeout(() => {
            if (pull || opened || near) return;
            glide({ x: width - 104, y: height - 92 }, 0.1);
            setTimeout(() => {
                if (!pull && !opened && !near) glide(restCorner(), 0.08);
            }, 620);
        }, 900);
    }
})();
