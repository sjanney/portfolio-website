/**
 * Post charts: hovering or dragging over a line chart shows the values at that
 * point. The lines are in the page already, so nothing here is needed to read it.
 */
(function () {
    'use strict';

    const source = document.getElementById('post-data');
    if (!source) return;
    const { box, xMax, names, steps, panels } = JSON.parse(source.textContent);
    const x = (m) => box.left + (m / xMax) * (box.right - box.left);

    document.querySelectorAll('.post-panel').forEach((panel) => {
        const values = panels[panel.dataset.panel];
        const svg = panel.querySelector('svg');
        const cursor = svg.querySelector('.cursor');
        const tip = panel.querySelector('.post-tip');

        const move = (event) => {
            const rect = svg.getBoundingClientRect();
            const at = ((event.clientX - rect.left) / rect.width) * box.width;
            let i = 0;
            steps.forEach((s, k) => { if (Math.abs(x(s) - at) < Math.abs(x(steps[i]) - at)) i = k; });
            cursor.setAttribute('x1', x(steps[i]));
            cursor.setAttribute('x2', x(steps[i]));
            cursor.removeAttribute('visibility');

            const head = document.createElement('b');
            head.textContent = `${steps[i].toFixed(1)} million steps`;
            const rows = ['a', 'b'].map((key) => {
                const row = document.createElement('span');
                row.dataset.s = key;
                row.textContent = `${names[key]}: ${Math.round(values[key][i])}%`;
                return row;
            });
            tip.replaceChildren(head, ...rows);
            tip.hidden = false;
            const left = (x(steps[i]) / box.width) * rect.width;
            const flip = left + tip.offsetWidth + 12 > rect.width;
            tip.style.transform = `translateX(${Math.max(0, flip ? left - tip.offsetWidth - 12 : left + 12)}px)`;
        };
        const leave = () => {
            tip.hidden = true;
            cursor.setAttribute('visibility', 'hidden');
        };
        svg.addEventListener('pointermove', move);
        svg.addEventListener('pointerdown', move);
        svg.addEventListener('pointerleave', leave);
    });
})();
