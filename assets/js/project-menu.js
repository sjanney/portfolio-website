(function () {
    'use strict';

    const menu = document.getElementById('projectMenu');
    const trigger = document.querySelector('.nav-link[aria-controls="projectMenu"]');
    if (!menu || !trigger) return;

    const videos = [...menu.querySelectorAll('video')];
    const stillMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer;
    let lastPointer = 'mouse';

    const isOpen = () => menu.classList.contains('is-open');

    function play(video) {
        if (!stillMotion.matches) video.play().catch(() => {});
    }

    // The posters and clips load on first use, so they never slow the home page
    function loadMedia() {
        videos.forEach((video) => {
            if (video.poster) return;
            video.poster = video.dataset.poster;
            video.src = video.dataset.src;
        });
    }

    function setOpen(open) {
        clearTimeout(timer);
        if (open) loadMedia();
        menu.classList.toggle('is-open', open);
        trigger.setAttribute('aria-expanded', String(open));
        videos.forEach((video) => {
            if (open && lastPointer !== 'mouse') play(video);
            else video.pause();
        });
    }

    const setOpenSoon = (open, delay) => {
        clearTimeout(timer);
        timer = setTimeout(() => setOpen(open), delay);
    };

    trigger.setAttribute('aria-expanded', 'false');

    document.addEventListener('pointerdown', (event) => {
        lastPointer = event.pointerType;
        if (isOpen() && !menu.contains(event.target) && !trigger.contains(event.target)) setOpen(false);
    }, true);

    trigger.addEventListener('pointerenter', (event) => {
        if (event.pointerType !== 'mouse') return;
        lastPointer = 'mouse';
        loadMedia();
        setOpenSoon(true, 90);
    });

    [trigger, menu].forEach((element) => {
        element.addEventListener('pointerleave', (event) => {
            if (event.pointerType === 'mouse') setOpenSoon(false, 220);
        });
    });

    menu.addEventListener('pointerenter', () => clearTimeout(timer));

    // A mouse click follows the link. A first tap opens the strip, a second one follows it.
    trigger.addEventListener('click', (event) => {
        if (event.detail === 0 || lastPointer === 'mouse' || isOpen()) return;
        event.preventDefault();
        setOpen(true);
    });

    trigger.addEventListener('focus', () => {
        if (trigger.matches(':focus-visible')) setOpen(true);
    });

    [trigger, menu].forEach((element) => {
        element.addEventListener('focusout', (event) => {
            const next = event.relatedTarget;
            if (next && next !== trigger && !menu.contains(next)) setOpen(false);
        });
    });

    document.addEventListener('keydown', (event) => {
        if (event.key !== 'Escape' || !isOpen()) return;
        if (menu.contains(document.activeElement)) trigger.focus();
        setOpen(false);
    });

    menu.querySelectorAll('.project-menu-item').forEach((item) => {
        const video = item.querySelector('video');
        const stop = () => {
            if (lastPointer === 'mouse') video.pause();
        };
        item.addEventListener('pointerenter', () => play(video));
        item.addEventListener('focus', () => play(video));
        item.addEventListener('pointerleave', stop);
        item.addEventListener('blur', stop);
    });
})();
