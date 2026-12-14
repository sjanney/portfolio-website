/* Figures replay the benchmark's CSV artifacts. No index is built or timed here. */
(() => {
    'use strict';
    const byId = id => document.getElementById(id);
    const nanoseconds = value => `${Number(value).toFixed(1)} ns`;
    const microseconds = value => `${Number(value).toFixed(2)} µs`;
    const multiple = value => `${Number(value).toFixed(1)}x`;
    const compactSize = value => {
        const n = Number(value);
        if (n >= 1e6) return `${n / 1e6}M`;
        if (n >= 1e3) return `${n / 1e3}K`;
        return String(n);
    };
    const bytes = value => {
        const n = Number(value);
        if (n >= 1e6) return `${(n / 1e6).toFixed(1)} MB`;
        if (n >= 1e3) return `${(n / 1e3).toFixed(1)} KB`;
        return `${n} B`;
    };
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const activeMotion = new Map();

    // Short, interruptible cues only. Values update immediately, without tweening data.
    function animate(element, keyframes, options = {}) {
        activeMotion.get(element)?.cancel();
        if (reducedMotion.matches || !element || !element.animate) return;
        const animation = element.animate(keyframes, {
            duration: 360, easing: 'cubic-bezier(.22, 1, .36, 1)', ...options,
        });
        activeMotion.set(element, animation);
        const clear = () => { if (activeMotion.get(element) === animation) activeMotion.delete(element); };
        animation.onfinish = clear;
        animation.oncancel = clear;
    }
    reducedMotion.addEventListener('change', () => {
        if (reducedMotion.matches) {
            activeMotion.forEach(animation => animation.cancel());
            activeMotion.clear();
        }
    });
    function traceFlow(selector) {
        document.querySelectorAll(selector).forEach((element, index) => {
            animate(element, [
                { opacity: .4, transform: 'translateX(-5px)' },
                { opacity: 1, transform: 'translateX(0)' },
            ], { delay: index * 65, duration: 400 });
        });
    }
    function refreshReadout(element) {
        animate(element, [
            { opacity: .55, transform: 'translateY(3px)' },
            { opacity: 1, transform: 'translateY(0)' },
        ]);
    }
    function svgElement(name, attributes = {}, text = '') {
        const element = document.createElementNS('http://www.w3.org/2000/svg', name);
        Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, value));
        if (text) element.textContent = text;
        return element;
    }

    // A finite lookup walkthrough: no simulated timings or measured positions.
    (() => {
        const figure = document.querySelector('.lookup-walkthrough');
        const play = byId('lookup-play');
        const next = byId('lookup-next');
        const steps = [
            ['key', 'Start with the key', 'A lookup arrives as a 64-bit key. The index has to turn it into a position in the sorted base array.'],
            ['stage0', 'Triage with Stage 0', 'One linear model reads the key and decides which Stage 1 model is responsible for that slice of the key space. It predicts nothing about the final position.'],
            ['stage1', 'Hand off to a specialist', 'Stage 1 is a set of independent linear models. Each was fitted on its own slice, so each has its own slope and intercept.'],
            ['stage1', 'Predict a position', 'The selected model computes slope × key + intercept. That is two arithmetic operations, not a walk through pointers.'],
            ['stage1', 'Attach the error bound', 'Training recorded that model’s worst-case error, ε. The prediction is only trusted to within ± ε slots.'],
            ['search', 'Open the search window', 'The window is the predicted position ± ε. Everything outside it was ruled out at training time.'],
            ['search', 'Search inside the window', 'A bounded binary search over that window finds the exact slot. The window is small, so this is a handful of comparisons in nearby memory.'],
            ['result', 'Return the position', 'The key is found in the base array. Because the correction step is exact, a wrong prediction costs time, never correctness.'],
            ['result', 'Or fall back to the delta buffer', 'Keys inserted since the last retrain are not in the base array yet. If the bounded search misses, the lookup checks the small delta buffer before reporting a miss.'],
        ];
        let index = 0, timer = null, playing = false, introduced = false;
        function stop() {
            clearTimeout(timer); timer = null; playing = false;
            play.textContent = index === steps.length - 1 ? 'Replay walkthrough' : 'Play walkthrough';
            play.setAttribute('aria-pressed', 'false');
        }
        function render() {
            const [stage, title, description] = steps[index];
            figure.dataset.step = String(index);
            figure.querySelectorAll('[data-lookup-stage]').forEach(block => {
                const selected = block.dataset.lookupStage === stage;
                block.classList.toggle('is-current', selected);
                if (selected) block.setAttribute('aria-current', 'step');
                else block.removeAttribute('aria-current');
            });
            byId('lookup-stage-title').textContent = title;
            byId('lookup-stage-description').textContent = description;
            byId('lookup-progress').textContent = `${index + 1} / ${steps.length}`;
            byId('lookup-window').textContent = index === 5 ? 'Window: ± ε slots'
                : index === 6 ? 'Bounded binary search' : 'Correct the prediction';
            next.textContent = index === steps.length - 1 ? 'Back to start' : 'Next step →';
            refreshReadout(document.querySelector('.lookup-caption'));
            const block = figure.querySelector(`[data-lookup-stage="${stage}"]`);
            animate(block, [{ transform: 'translateY(3px)' }, { transform: 'translateY(0)' }]);
            if (index >= 5 && index <= 6) animate(figure.querySelector('.lookup-narrow'), [
                { transform: 'scaleX(1)' }, { transform: 'scaleX(.35)' },
            ], { duration: 950 });
        }
        function schedule() {
            timer = setTimeout(() => {
                if (!playing) return;
                index++; render();
                if (index === steps.length - 1) stop(); else schedule();
            }, 2200);
        }
        function start() {
            if (reducedMotion.matches) return;
            if (index === steps.length - 1) index = 0;
            playing = true; play.textContent = 'Pause'; play.setAttribute('aria-pressed', 'true');
            render(); schedule();
        }
        play.disabled = reducedMotion.matches; next.disabled = false;
        play.addEventListener('click', () => { introduced = true; if (playing) stop(); else start(); });
        next.addEventListener('click', () => { introduced = true; stop(); index = (index + 1) % steps.length; render(); });
        reducedMotion.addEventListener('change', () => { play.disabled = reducedMotion.matches; if (reducedMotion.matches) stop(); });
        document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
        render();
        if ('IntersectionObserver' in window) {
            const observer = new IntersectionObserver(entries => {
                for (const entry of entries) {
                    if (!entry.isIntersecting) { stop(); continue; }
                    if (!introduced) { introduced = true; start(); }
                }
            }, { threshold: .35 });
            observer.observe(figure);
        }
    })();

    // A teaching illustration. The keys are hand-written and deterministic; the
    // line is a real least-squares fit over them. These are not measured results.
    (() => {
        const COUNT = 256;
        const toyKeys = clustered => Array.from({ length: COUNT }, (_, i) => (clustered
            ? 1000 + Math.round(37 * i + 2600 * Math.pow(i / (COUNT - 1), 3))
            : 1000 + Math.round(37 * i + 12 * Math.sin(i * 0.7))));
        function leastSquares(keys) {
            let sumKey = 0, sumPos = 0, sumKeySquared = 0, sumProduct = 0;
            keys.forEach((key, position) => {
                sumKey += key; sumPos += position;
                sumKeySquared += key * key; sumProduct += key * position;
            });
            const slope = (COUNT * sumProduct - sumKey * sumPos) / (COUNT * sumKeySquared - sumKey * sumKey);
            const intercept = (sumPos - slope * sumKey) / COUNT;
            const epsilon = Math.ceil(keys.reduce((worst, key, position) => (
                Math.max(worst, Math.abs(slope * key + intercept - position))
            ), 0));
            return { slope, intercept, epsilon };
        }
        const models = { smooth: null, clustered: null };
        const width = 640, height = 300, left = 46, right = 16, top = 16, bottom = 40;
        const svg = svgElement('svg', {
            viewBox: `0 0 ${width} ${height}`, role: 'img',
            'aria-labelledby': 'predict-title predict-description',
        });
        svg.append(svgElement('title', { id: 'predict-title' }, 'Key value against position in the sorted array'));
        const description = svgElement('desc', { id: 'predict-description' });
        svg.append(description);
        const band = svgElement('polygon', { fill: '#21684f', 'fill-opacity': .14 });
        const truth = svgElement('polyline', { fill: 'none', stroke: '#4274ab', 'stroke-width': 2 });
        const fitted = svgElement('line', { stroke: '#21684f', 'stroke-width': 2.5, 'stroke-dasharray': '6 4' });
        const cursor = svgElement('line', { class: 'chart-marker', stroke: '#a8722c', 'stroke-width': 1.5, 'stroke-dasharray': '3 4' });
        const dot = svgElement('circle', { class: 'chart-marker', r: 5, fill: '#a8722c', stroke: '#fdfbf7', 'stroke-width': 2 });
        const axes = svgElement('g');
        svg.append(axes, band, truth, fitted, cursor, dot);

        function render() {
            const clustered = byId('predict-clustered').checked;
            const shape = clustered ? 'clustered' : 'smooth';
            const keys = toyKeys(clustered);
            models[shape] ||= leastSquares(keys);
            const { slope, intercept, epsilon } = models[shape];
            const position = Number(byId('predict-key').value);
            const key = keys[position];
            const predicted = slope * key + intercept;
            const windowSize = 2 * epsilon + 1;
            const boundedProbes = Math.ceil(Math.log2(windowSize + 1));
            const binaryProbes = Math.ceil(Math.log2(COUNT + 1));
            const minKey = keys[0], maxKey = keys[COUNT - 1];
            const x = value => left + (value - minKey) / (maxKey - minKey) * (width - left - right);
            const y = value => top + (1 - value / (COUNT - 1)) * (height - top - bottom);

            axes.replaceChildren();
            [0, 64, 128, 192, 255].forEach(slot => {
                axes.append(svgElement('line', { x1: left, x2: width - right, y1: y(slot), y2: y(slot), stroke: '#dedfd8' }));
                axes.append(svgElement('text', { x: left - 9, y: y(slot) + 5, 'text-anchor': 'end', fill: '#60645f', 'font-size': 12 }, String(slot)));
            });
            axes.append(svgElement('text', { x: 12, y: height / 2, 'text-anchor': 'middle', fill: '#60645f', 'font-size': 12, transform: `rotate(-90 12 ${height / 2})` }, 'Position'));
            axes.append(svgElement('text', { x: width / 2, y: height - 4, 'text-anchor': 'middle', fill: '#60645f', 'font-size': 12 }, 'Key value'));

            const upper = keys.map((k, i) => `${x(k)},${y(Math.min(COUNT - 1, i + epsilon))}`);
            const lower = keys.map((k, i) => `${x(k)},${y(Math.max(0, i - epsilon))}`).reverse();
            band.setAttribute('points', `${upper.join(' ')} ${lower.join(' ')}`);
            truth.setAttribute('points', keys.map((k, i) => `${x(k)},${y(i)}`).join(' '));
            fitted.setAttribute('x1', x(minKey));
            fitted.setAttribute('y1', y(slope * minKey + intercept));
            fitted.setAttribute('x2', x(maxKey));
            fitted.setAttribute('y2', y(slope * maxKey + intercept));
            cursor.setAttribute('y1', top);
            cursor.setAttribute('y2', height - bottom);
            cursor.style.transform = `translateX(${x(key)}px)`;
            dot.style.transform = `translate(${x(key)}px, ${y(Math.min(COUNT - 1, Math.max(0, predicted)))}px)`;
            description.textContent = `The fitted line tracks the keys with a worst-case error of ${epsilon} slots. `
                + `Key ${key} sits at position ${position} and the model predicts ${predicted.toFixed(1)}.`;

            byId('predict-key-value').textContent = `Key ${key} · position ${position}`;
            byId('predict-key').setAttribute('aria-valuetext', `Key ${key}, true position ${position}, predicted ${predicted.toFixed(1)}`);
            byId('predict-prediction').textContent = predicted.toFixed(1);
            byId('predict-epsilon').textContent = `± ${epsilon}`;
            byId('predict-probes').textContent = `${boundedProbes} vs ${binaryProbes}`;
            byId('predict-note').textContent = clustered
                ? `Bending the key distribution widens the error bound to ± ${epsilon} slots, so the bounded search has more ground to cover. The model still never returns a wrong position.`
                : `A near-linear key distribution keeps the error bound at ± ${epsilon} slots, so the bounded search finishes in ${boundedProbes} probes instead of ${binaryProbes}.`;
        }
        byId('predict-chart').replaceChildren(svg);
        byId('predict-key').disabled = false;
        byId('predict-clustered').disabled = false;
        byId('predict-key').addEventListener('input', render);
        byId('predict-clustered').addEventListener('change', () => {
            render();
            traceFlow('.predict-result > div');
            refreshReadout(byId('predict-note'));
        });
        render();
    })();

    // Handle quoted fields so the original CSVs can be used without an export step.
    function parseCSV(text) {
        const rows = [];
        let row = [], field = '', quoted = false;
        const input = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
        for (let i = 0; i < input.length; i++) {
            const character = input[i];
            if (character === '"') {
                if (quoted && input[i + 1] === '"') { field += '"'; i++; }
                else quoted = !quoted;
            } else if (!quoted && (character === ',' || character === '\n')) {
                row.push(field); field = '';
                if (character === '\n') { if (row.some(Boolean)) rows.push(row); row = []; }
            } else field += character;
        }
        if (quoted) throw new Error('Unclosed CSV field');
        if (field || row.length) { row.push(field); rows.push(row); }
        const headers = rows.shift();
        if (!headers || rows.some(values => values.length !== headers.length)) throw new Error('Invalid CSV shape');
        return rows.map(values => Object.fromEntries(headers.map((key, index) => [key, values[index]])));
    }

    async function loadCSV(name) {
        const response = await fetch(`assets/research/learned-indexes/${name}.csv`);
        if (!response.ok) throw new Error(`Could not load ${name}`);
        return parseCSV(await response.text());
    }

    function numeric(row, fields) {
        if (!row || fields.some(field => row[field] === '' || !Number.isFinite(Number(row[field])))) {
            throw new Error('Missing measurement');
        }
        return row;
    }

    const SIZES = [10000, 100000, 1000000, 5000000];

    function setupLatency(rows) {
        const data = SIZES.map(n => numeric(
            rows.find(row => row.distribution === 'uniform' && Number(row.n) === n),
            ['array_ns', 'btree_ns', 'learned_ns'],
        ));
        const width = 640, height = 340, left = 52, right = 18, top = 22, bottom = 46;
        const ceiling = 500;
        const x = index => left + index / (SIZES.length - 1) * (width - left - right);
        const y = value => top + (1 - Number(value) / ceiling) * (height - top - bottom);
        const svg = svgElement('svg', { viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-labelledby': 'latency-title latency-description' });
        svg.append(svgElement('title', { id: 'latency-title' }, 'Average lookup latency against dataset size'));
        svg.append(svgElement('desc', { id: 'latency-description' }, 'The learned index measures 37.2 nanoseconds at 10,000 keys and 123.2 nanoseconds at 5 million keys. The sorted array and the block B+tree both rise faster, reaching 416.2 and 494.8 nanoseconds at 5 million keys.'));
        [0, 100, 200, 300, 400, 500].forEach(value => {
            svg.append(svgElement('line', { x1: left, x2: width - right, y1: y(value), y2: y(value), stroke: '#dedfd8' }));
            svg.append(svgElement('text', { x: left - 10, y: y(value) + 5, 'text-anchor': 'end', fill: '#60645f', 'font-size': 13 }, String(value)));
        });
        svg.append(svgElement('text', { x: 14, y: height / 2, 'text-anchor': 'middle', fill: '#60645f', 'font-size': 13, transform: `rotate(-90 14 ${height / 2})` }, 'ns per lookup'));
        SIZES.forEach((n, index) => svg.append(svgElement('text', { x: x(index), y: height - 22, 'text-anchor': 'middle', fill: '#60645f', 'font-size': 13 }, compactSize(n))));
        svg.append(svgElement('text', { x: width / 2, y: height - 2, 'text-anchor': 'middle', fill: '#60645f', 'font-size': 13 }, 'Keys in the index (not to scale)'));
        [['array_ns', '#a8722c'], ['btree_ns', '#4274ab'], ['learned_ns', '#21684f']].forEach(([key, colour]) => {
            svg.append(svgElement('polyline', {
                points: data.map((row, index) => `${x(index)},${y(row[key])}`).join(' '),
                fill: 'none', stroke: colour, 'stroke-width': 2.5, 'stroke-linejoin': 'round',
            }));
            data.forEach((row, index) => svg.append(svgElement('circle', { cx: x(index), cy: y(row[key]), r: 3.5, fill: colour })));
        });
        const cursor = svgElement('line', { class: 'chart-marker', x1: 0, x2: 0, y1: top, y2: height - bottom, stroke: '#21684f', 'stroke-opacity': .5, 'stroke-dasharray': '3 4' });
        const dot = svgElement('circle', { class: 'chart-marker', cx: 0, cy: 0, r: 5.5, fill: '#21684f', stroke: '#fdfbf7', 'stroke-width': 2 });
        svg.append(cursor, dot);
        byId('latency-chart').replaceChildren(svg);
        const slider = byId('size-slider');
        function update() {
            const index = Number(slider.value);
            const row = data[index];
            byId('size-number').textContent = `${compactSize(row.n)} keys`;
            byId('latency-score').textContent = nanoseconds(row.learned_ns);
            byId('latency-compare').textContent = `${multiple(row.array_ns / row.learned_ns)} the sorted array · ${multiple(row.btree_ns / row.learned_ns)} the B+tree`;
            byId('latency-context').textContent = index === 0
                ? 'Even at 10,000 keys the learned index is already more than twice as fast as binary search over the array.'
                : index === SIZES.length - 1
                    ? 'The gap widens with scale: a lookup is mostly arithmetic plus a small local search, rather than a walk across scattered memory.'
                    : 'Array and B+tree latency climbs with log n and with cache misses. The learned index climbs far more slowly.';
            slider.setAttribute('aria-valuetext', `${compactSize(row.n)} keys, learned index ${nanoseconds(row.learned_ns)}`);
            document.querySelectorAll('#latency-table tbody tr').forEach((tableRow, tableIndex) => {
                tableRow.setAttribute('aria-current', String(tableIndex === index));
            });
            cursor.style.transform = `translateX(${x(index)}px)`;
            dot.style.transform = `translate(${x(index)}px, ${y(row.learned_ns)}px)`;
        }
        slider.disabled = false;
        slider.addEventListener('input', update);
        update();
    }

    function setupMemory(rows) {
        const data = SIZES.map(n => numeric(
            rows.find(row => row.distribution === 'uniform' && Number(row.n) === n),
            ['btree_bytes', 'learned_bytes', 'memory_ratio'],
        ));
        // A logarithmic track: 1 B at the left edge, 1 GB at the right.
        const track = value => Math.min(1, Math.log10(Number(value)) / 9);
        const buttons = [...document.querySelectorAll('[data-size]')];
        ['btree', 'learned'].forEach(name => {
            const bar = byId(`${name}-bar`);
            const initial = Number.parseFloat(bar.style.width) / 100;
            bar.style.width = '100%';
            bar.style.transform = `scaleX(${initial})`;
        });
        function update(n) {
            const row = data[SIZES.indexOf(n)];
            [['btree', row.btree_bytes], ['learned', row.learned_bytes]].forEach(([name, value]) => {
                byId(`${name}-bar`).style.transform = `scaleX(${track(value).toFixed(4)})`;
                byId(`${name}-score`).textContent = bytes(value);
            });
            byId('memory-note').textContent = `Index memory at ${compactSize(n)} keys, uniform distribution. The sorted array is not shown because the array is its own index.`;
            byId('memory-ratio').textContent = `${row.memory_ratio}x`;
            byId('memory-detail').textContent = `${bytes(row.btree_bytes)} of B+tree structure against ${bytes(row.learned_bytes)} of model coefficients`;
            buttons.forEach(button => button.setAttribute('aria-pressed', String(Number(button.dataset.size) === n)));
        }
        buttons.forEach(button => {
            button.disabled = false;
            button.addEventListener('click', () => {
                if (button.getAttribute('aria-pressed') === 'true') return;
                update(Number(button.dataset.size));
                refreshReadout(document.querySelector('.ratio-readout'));
            });
        });
        update(5000000);
    }

    function setupInserts(rows) {
        const data = Object.fromEntries(rows.map(row => [row.structure, row]));
        ['array', 'btree', 'learned'].forEach(structure => numeric(data[structure], ['insert_us']));
        ['btree', 'learned'].forEach(structure => numeric(data[structure], ['lookup_during_insert_ns']));
        const select = byId('insert-structure');
        function update() {
            const row = data[select.value];
            byId('insert-cost').textContent = microseconds(row.insert_us);
            byId('insert-lookup').textContent = row.lookup_during_insert_ns === ''
                ? 'not reported' : nanoseconds(row.lookup_during_insert_ns);
            byId('insert-note').textContent = select.value === 'learned'
                ? 'That mean hides the shape of the cost. Most inserts land in the delta buffer for almost nothing; the periodic merge and full retrain is a real spike that an average does not show.'
                : select.value === 'array'
                    ? 'Every insert shifts each key after it one slot to the right. This is the O(n) cost that motivated tree indexes in the first place.'
                    : 'Inserts shift keys only inside one 128-key leaf, with an occasional leaf split when a block overflows.';
        }
        select.disabled = false;
        select.addEventListener('change', () => {
            update();
            traceFlow('.insert-flow > *');
            refreshReadout(byId('insert-note'));
        });
        update();
    }

    function unavailable(target) {
        const message = document.createElement('p');
        message.className = 'readout-note';
        message.setAttribute('role', 'status');
        message.textContent = 'The interactive data could not load. The default summary is shown; use the source CSV link below for the full results.';
        target.append(message);
    }
    loadCSV('lookup_latency').then(setupLatency).catch(() => unavailable(byId('latency-chart')));
    loadCSV('index_memory').then(setupMemory).catch(() => unavailable(byId('memory-chart')));
    loadCSV('insert_costs').then(setupInserts).catch(() => unavailable(byId('insert-note').parentElement));
})();
