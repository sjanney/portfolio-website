const { test, expect } = require('@playwright/test');

test.describe('Learned indexes article', () => {
  test('Lookup walkthrough explains each stage with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/dev-learned-indexes.html');
    await expect(page.locator('#lookup-play')).toBeDisabled();
    await expect(page.locator('#lookup-next')).toBeEnabled();
    const stages = ['stage0', 'stage1', 'stage1', 'stage1', 'search', 'search', 'result', 'result'];
    for (const [index, stage] of stages.entries()) {
      await page.locator('#lookup-next').click();
      await expect(page.locator('.lookup-block[aria-current="step"]')).toHaveAttribute('data-lookup-stage', stage);
      await expect(page.locator('#lookup-progress')).toHaveText(`${index + 2} / 9`);
    }
    await expect(page.locator('#lookup-stage-title')).toHaveText('Or fall back to the delta buffer');
    await page.locator('#lookup-next').click();
    await expect(page.locator('#lookup-progress')).toHaveText('1 / 9');
    expect(await page.locator('.lookup-walkthrough').evaluate(element => element.getAnimations({ subtree: true }).length)).toBe(0);
  });

  test('Walkthrough plays once, pauses, and can replay', async ({ page }) => {
    // Pause the clock after load so only runFor moves the walkthrough;
    // with time flowing, a slow CI machine could step it between checks.
    await page.clock.install({ time: new Date('2026-01-01T08:00:00') });
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/dev-learned-indexes.html');
    await page.clock.pauseAt(new Date('2026-01-01T08:00:05'));
    await page.locator('#lookup-next').click();
    await page.locator('#lookup-play').click();
    await page.clock.runFor(2200);
    await expect(page.locator('#lookup-progress')).toHaveText('3 / 9');
    await page.locator('#lookup-play').click();
    await page.clock.runFor(4400);
    await expect(page.locator('#lookup-progress')).toHaveText('3 / 9');
    await page.locator('#lookup-play').click();
    await page.clock.runFor(13200);
    await expect(page.locator('#lookup-progress')).toHaveText('9 / 9');
    await expect(page.locator('#lookup-play')).toHaveText('Replay walkthrough');
    await page.clock.runFor(4400);
    await expect(page.locator('#lookup-progress')).toHaveText('9 / 9');
    await page.locator('#lookup-play').click();
    await expect(page.locator('#lookup-progress')).toHaveText('1 / 9');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.locator('#lookup-play')).toBeDisabled();
    await page.clock.runFor(4400);
    await expect(page.locator('#lookup-progress')).toHaveText('1 / 9');
  });

  test('Example motion is finite, interruptible, and settles on the selected data', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/dev-learned-indexes.html');
    await expect(page.locator('[data-size="10000"]')).toBeEnabled();
    await page.locator('[data-size="10000"]').click();
    await expect(page.locator('#learned-bar')).toHaveCSS('transition-property', 'transform');
    await page.locator('[data-size="5000000"]').click();
    await page.locator('[data-size="100000"]').click();
    await expect(page.locator('#learned-score')).toHaveText('9.4 KB');
    await expect.poll(() => page.locator('#learned-bar').evaluate(element => (
      Number(new DOMMatrix(getComputedStyle(element).transform).a.toFixed(4))
    ))).toBe(.4415);
    await page.locator('#predict-clustered').check();
    await expect.poll(() => page.locator('.predict-result').evaluate(element => element.getAnimations({ subtree: true }).length)).toBeGreaterThan(0);
    await page.locator('#predict-clustered').uncheck();
    await expect(page.locator('#predict-epsilon')).toHaveText('± 1');
    await page.locator('#insert-structure').selectOption('array');
    await expect(page.locator('#insert-cost')).toHaveText('19.10 µs');
    await expect.poll(() => page.locator('.insert-flow').evaluate(element => element.getAnimations({ subtree: true }).length)).toBeGreaterThan(0);
    await expect.poll(() => page.locator('.dev-article').evaluate(element => element.getAnimations({ subtree: true }).length)).toBe(0);
  });

  test('Changing to reduced motion cancels active example animation', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/dev-learned-indexes.html');
    await expect(page.locator('#insert-structure')).toBeEnabled();
    await page.locator('#insert-structure').selectOption('btree');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.locator('#predict-clustered').check();
    await page.locator('[data-size="10000"]').click();
    await expect(page.locator('#learned-score')).toHaveText('984 B');
    await expect(page.locator('#learned-bar')).toHaveCSS('transition-duration', '0s');
    await expect(page.locator('#latency-chart circle').last()).toHaveCSS('transition-duration', '0s');
    await expect.poll(() => page.locator('.dev-article').evaluate(element => element.getAnimations({ subtree: true }).length)).toBe(0);
  });

  test('Dev work links to the benchmark article and keeps the research page', async ({ page }) => {
    await page.goto('/dev-work.html');
    await expect(page.locator('a[href="dev-huginn.html"]')).toBeVisible();
    await page.locator('a[href="dev-learned-indexes.html"]').click();
    await expect(page).toHaveTitle('Learned Indexes for Filesystem Metadata: A From Scratch Implementation and Benchmark Study Shane Janney');
    await expect(page.locator('h1')).toContainText('Learned Indexes for Filesystem Metadata');
    await expect(page.locator('.dev-article-meta')).toContainText('Shane Janney');
    await expect(page.locator('body')).not.toContainText(/mermaid/i);
  });

  test('Prediction demo fits a real line and separates prediction from correctness', async ({ page }) => {
    await page.goto('/dev-learned-indexes.html');
    await expect(page.locator('#predict-key')).toBeEnabled();
    await expect(page.locator('#predict-chart svg')).toBeVisible();
    await expect(page.locator('#predict-epsilon')).toHaveText('± 1');
    await expect(page.locator('#predict-probes')).toHaveText('2 vs 9');
    await expect(page.locator('#predict-prediction')).toHaveText('128.3');
    // Bending the key distribution must widen the bound, never change correctness.
    await page.locator('#predict-clustered').check();
    await expect(page.locator('#predict-epsilon')).toHaveText('± 16');
    await expect(page.locator('#predict-probes')).toHaveText('6 vs 9');
    await expect(page.locator('#predict-note')).toContainText('never returns a wrong position');
    const slider = page.locator('#predict-key');
    await slider.focus();
    await slider.press('Home');
    await expect(page.locator('#predict-key-value')).toHaveText('Key 1000 · position 0');
    await slider.press('End');
    await expect(page.locator('#predict-key-value')).toHaveText('Key 13035 · position 255');
    await page.locator('#predict-clustered').uncheck();
    await expect(page.locator('#predict-key-value')).toHaveText('Key 10441 · position 255');
  });

  test('Latency chart reads real CSV data and works with the keyboard', async ({ page }) => {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/dev-learned-indexes.html');
    const slider = page.locator('#size-slider');
    await expect(slider).toBeEnabled();
    await expect(page.locator('#latency-chart svg')).toBeVisible();
    await expect(page.locator('#latency-score')).toHaveText('123.2 ns');
    await slider.focus();
    await slider.press('Home');
    await expect(page.locator('#latency-score')).toHaveText('37.2 ns');
    await expect(page.locator('#size-number')).toHaveText('10K keys');
    await expect(page.locator('#latency-compare')).toHaveText('2.3x the sorted array · 2.1x the B+tree');
    await slider.press('End');
    await expect(page.locator('#latency-score')).toHaveText('123.2 ns');
    await expect(slider).toHaveAttribute('aria-valuetext', '5M keys, learned index 123.2 ns');
    await slider.fill('2');
    await expect(page.locator('#latency-score')).toHaveText('78.0 ns');
    await expect(page.locator('#latency-table tbody tr[aria-current="true"]')).toHaveCount(1);
    await expect(page.locator('#latency-table tbody tr[aria-current="true"]')).toContainText('1,000,000');
    expect(errors).toEqual([]);
  });

  test('Memory figure reports every measured size and its ratio', async ({ page }) => {
    await page.goto('/dev-learned-indexes.html');
    const cases = [
      [10000, '677.0 KB', '984 B', '688x'],
      [100000, '6.5 MB', '9.4 KB', '689x'],
      [1000000, '64.5 MB', '93.8 KB', '688x'],
      [5000000, '322.5 MB', '468.8 KB', '688x'],
    ];
    for (const [size, btree, learned, ratio] of cases) {
      const button = page.locator(`[data-size="${size}"]`);
      await expect(button).toBeEnabled();
      await button.click();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#btree-score')).toHaveText(btree);
      await expect(page.locator('#learned-score')).toHaveText(learned);
      await expect(page.locator('#memory-ratio')).toHaveText(ratio);
      await expect(page.locator('#memory-note')).toContainText('uniform distribution');
    }
  });

  test('Insert figure reports each structure and marks the unreported cell', async ({ page }) => {
    await page.goto('/dev-learned-indexes.html');
    await expect(page.locator('#insert-structure')).toBeEnabled();
    await expect(page.locator('#insert-cost')).toHaveText('1.14 µs');
    await expect(page.locator('#insert-lookup')).toHaveText('117.0 ns');
    await expect(page.locator('#insert-note')).toContainText('hides the shape of the cost');
    await page.locator('#insert-structure').selectOption('btree');
    await expect(page.locator('#insert-cost')).toHaveText('2.78 µs');
    await expect(page.locator('#insert-lookup')).toHaveText('250.0 ns');
    await page.locator('#insert-structure').selectOption('array');
    await expect(page.locator('#insert-cost')).toHaveText('19.10 µs');
    await expect(page.locator('#insert-lookup')).toHaveText('not reported');
  });

  test('Article and default results remain useful when data fails', async ({ page }) => {
    await page.route('**/assets/research/learned-indexes/*.csv', route => route.fulfill({ status: 503, body: 'Unavailable' }));
    await page.goto('/dev-learned-indexes.html');
    await expect(page.locator('.readout-note[role="status"]')).toHaveCount(3);
    await expect(page.locator('#size-slider')).toBeDisabled();
    await expect(page.locator('#latency-score')).toHaveText('123.2 ns');
    await expect(page.locator('#memory h2')).toBeVisible();
    // The demo is computed in the page, so it survives a data outage.
    await expect(page.locator('#predict-key')).toBeEnabled();
    await page.locator('#predict-clustered').check();
    await expect(page.locator('#predict-epsilon')).toHaveText('± 16');
  });

  test('Malformed measurements fail closed without inventing a graph', async ({ page }) => {
    await page.route('**/lookup_latency.csv', route => route.fulfill({ status: 200, body: 'distribution,n,array_ns\nuniform,10000,invalid\n' }));
    await page.goto('/dev-learned-indexes.html');
    await expect(page.locator('#latency-chart [role="status"]')).toBeVisible();
    await expect(page.locator('#size-slider')).toBeDisabled();
    await expect(page.locator('#latency-chart svg')).toHaveCount(0);
    await expect(page.locator('#insert-structure')).toBeEnabled();
  });

  test('Data sources and local navigation targets resolve', async ({ page, request }) => {
    await page.goto('/dev-learned-indexes.html');
    const paths = await page.locator('a[href]').evaluateAll(links => [...new Set(links.map(link => link.getAttribute('href')))]);
    for (const path of paths) {
      if (path.startsWith('#')) {
        await expect(page.locator(path)).toHaveCount(1);
      } else if (!path.startsWith('http')) {
        const response = await request.get(`/${path}`);
        expect(response.status(), path).toBe(200);
        if (path.endsWith('.csv')) expect((await response.text()).split('\n')[0]).toContain(',');
      }
    }
  });

  for (const width of [320, 390, 768, 1440]) {
    test(`Article layout fits ${width}px and reduced motion remains usable`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto('/dev-learned-indexes.html');
      await expect(page.locator('#size-slider')).toBeEnabled();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      // The results table scrolls inside its own container; everything else must fit.
      const escaping = await page.locator('.dev-article *').evaluateAll(elements => elements.filter(element => {
        if (element.closest('[data-scroll-x]')) return false;
        const rect = element.getBoundingClientRect();
        return rect.width && (rect.right > innerWidth + 1 || rect.left < -1);
      }).map(element => element.tagName));
      expect(escaping).toEqual([]);
      await page.locator('[data-size="10000"]').click();
      await expect(page.locator('#learned-score')).toHaveText('984 B');
      await page.locator('#size-slider').focus();
      await page.locator('#size-slider').press('Home');
      await expect(page.locator('#latency-score')).toHaveText('37.2 ns');
    });
  }

  test('Article is readable without JavaScript', async ({ browser, baseURL }) => {
    const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const page = await context.newPage();
    await page.goto('/dev-learned-indexes.html');
    await expect(page.locator('h1')).toBeVisible();
    await expect(page.locator('.nav-link').first()).toBeVisible();
    await expect(page.locator('#latency-score')).toHaveText('123.2 ns');
    await expect(page.locator('#latency-table tbody tr')).toHaveCount(4);
    await expect(page.locator('noscript p')).toBeVisible();
    await context.close();
  });
});
