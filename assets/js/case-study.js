/**
 * Case study pages: feature clips play only while on screen, so the page
 * never decodes more than it shows. With reduced motion they stay paused
 * on their poster, and get controls so they can still be played.
 */
(function () {
    'use strict';


    const clips = document.querySelectorAll('.case-feature-media video');
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (reduceMotion || !('IntersectionObserver' in window)) {
        clips.forEach(clip => { clip.controls = true; });
        return;
    }

    const observer = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            const clip = entry.target;
            if (entry.isIntersecting) {
                clip.play().catch(() => { clip.controls = true; });
            } else {
                clip.pause();
            }
        });
    }, { threshold: 0.35 });

    clips.forEach(clip => observer.observe(clip));
})();
