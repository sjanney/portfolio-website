/**
 * Research charts: pointing at a run or a place on a line shows its values,
 * each chart draws itself once when it's reached, and the 100 scores can be
 * sampled. The small logo also waits while the cover shows the big one. The charts are in the page already, so nothing here is needed to
 * read them.
 */
(function () {
    'use strict';

    // The cover opens and closes on the logo: seconds into pullstart-teaser.mp4
    const cover = document.querySelector('.case-hero video');
    const title = document.querySelector('.case-title');
    const follow = () => title.classList.toggle('is-on-cover', cover.currentTime < 1.5 || cover.currentTime > 17.3);
    cover.addEventListener('timeupdate', follow);
    follow();

    const charts = document.querySelectorAll('.lab-chart');

    charts.forEach((chart) => {
        const tip = document.createElement('div');
        tip.className = 'post-tip';
        tip.hidden = true;
        chart.append(tip);

        const show = (event) => {
            const mark = event.target.closest('[data-tip]');
            tip.hidden = !mark;
            if (!mark) return;
            tip.textContent = mark.dataset.tip;
            const box = chart.getBoundingClientRect();
            const x = event.clientX - box.left;
            const y = event.clientY - box.top;
            const left = x + 14 + tip.offsetWidth > box.width ? x - tip.offsetWidth - 14 : x + 14;
            const top = y - tip.offsetHeight - 12;
            tip.style.transform = `translate(${Math.max(4, left)}px, ${top < 4 ? y + 18 : top}px)`;
        };
        chart.addEventListener('pointermove', show);
        chart.addEventListener('pointerdown', show);
        chart.addEventListener('pointerleave', () => { tip.hidden = true; });
    });

    const swarm = document.querySelector('.lab-swarm');
    if (swarm) {
        const chart = swarm.closest('.lab-chart');
        const dots = [...swarm.querySelectorAll('circle')];
        const area = chart.querySelector('.lab-try');
        const says = area.querySelector('p');
        const legend = chart.querySelector('[data-legend]');
        let tries = 0;
        let fooled = 0;

        area.hidden = false;
        area.querySelector('button').addEventListener('click', () => {
            const left = [...dots];
            const picked = Array.from({ length: 10 }, () => left.splice(Math.floor(Math.random() * left.length), 1)[0]);
            const [base, ...ideas] = picked;
            const score = (dot) => Number(dot.dataset.score);
            const wins = ideas.filter((dot) => score(dot) < score(base));

            dots.forEach((dot) => dot.classList.remove('is-win', 'is-base', 'is-idea'));
            base.classList.add('is-base');
            ideas.forEach((dot) => dot.classList.add(wins.includes(dot) ? 'is-win' : 'is-idea'));
            swarm.classList.add('is-tried');
            legend.innerHTML = '<span data-s="base">the baseline</span><span data-s="b">looks better</span><span data-s="n">looks worse</span>';

            tries += 1;
            if (wins.length) fooled += 1;
            const gain = wins.length ? score(base) - Math.min(...wins.map(score)) : 0;
            const found = wins.length
                ? `${wins.length} of the 9 ${wins.length === 1 ? 'looks' : 'look'} better, by up to ${gain < 0.001 ? 'less than 0.001' : gain.toFixed(3)}. None of them is.`
                : 'None of the 9 looks better this time.';
            says.textContent = tries === 1 ? found : `${found} Fooled in ${fooled} of ${tries} tries.`;
        });
    }

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(({ target, isIntersecting }) => {
            if (!isIntersecting) return;
            observer.unobserve(target);
            target.classList.remove('is-waiting');
            setTimeout(() => target.classList.add('is-drawn'), 1700);
        });
    }, { threshold: 0.3 });
    charts.forEach((chart) => {
        chart.classList.add('is-waiting');
        observer.observe(chart);
    });
})();
