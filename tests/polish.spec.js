const { test, expect } = require('@playwright/test');

const sitePages = [
  '/index.html',
  '/bio.html',
  '/work.html',
  '/work-detail.html',
  '/contact.html',
  '/projects.html',
  '/stem.html',
  '/anvil.html',
  '/medidog.html',
  '/driftfix.html',
  '/togmi.html',
  '/prism.html',
  '/mario.html',
  '/basket.html',
  '/dev-work.html',
  '/dev-huginn.html',
  '/dev-learned-indexes.html',
  '/construction.html',
  '/success.html',
  '/404.html',
];

async function waitForPolish(page) {
  const link = page.locator('link[data-site-polish]');
  await expect(link).toHaveCount(1);
  await expect.poll(() => link.evaluate((element) => Boolean(element.sheet))).toBe(true);
}

test.describe('Site polish', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('permissionsPrompted', 'false'));
  });

  test('rendered site pages and titles contain no emoji, decorative arrows, or dash punctuation', async ({ page }) => {
    for (const path of sitePages) {
      await page.goto(path);
      await waitForPolish(page);
      const text = await page.locator('body').innerText();
      const title = await page.title();
      expect(text, path).not.toMatch(/[\p{Extended_Pictographic}←↑→↓↖↗↘↙↻\-‐‑‒–—―]/u);
      expect(title, `${path} title`).not.toMatch(/[-‐‑‒–—―]/);
    }
  });

  test('dynamic Huginn architecture controls stay free of decorative glyphs and dashes', async ({ page }) => {
    await page.goto('/dev-huginn.html');
    await waitForPolish(page);
    const explorer = page.locator('#architecture-explorer');
    await expect(explorer).toBeVisible();
    await explorer.locator('[data-architecture-stage="3"]').click();
    await explorer.locator('[data-architecture-depth="32"]').click();
    const text = await explorer.innerText();
    expect(text).not.toMatch(/[←↑→↓↖↗↘↙↻\-‐‑‒–—―]/);
  });

  test('every page sets its text in the one site font', async ({ page }) => {
    for (const path of sitePages) {
      await page.goto(path);
      await waitForPolish(page);
      const others = await page.evaluate(() => [...document.querySelectorAll('body *')]
        .filter(el => el.getBoundingClientRect().width && !el.closest('code, pre, svg')
          && [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
        .map(el => getComputedStyle(el).fontFamily)
        .filter(f => !f.startsWith('Helvetica')));
      expect([...new Set(others)], path).toEqual([]);
    }
  });

  for (const width of [320, 390, 768]) {
    test(`Mobile layouts stay inside the viewport at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const path of sitePages) {
        await page.goto(path);
        await waitForPolish(page);
        const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
        expect(fits, `${path} at ${width}px`).toBe(true);
      }
    });
  }

  test('Huginn gets the architecture explorer and two data backed evidence interactions', async ({ page }) => {
    await page.goto('/dev-huginn.html');
    await waitForPolish(page);

    const architecture = page.locator('#architecture-explorer');
    const signal = page.locator('#signal-example');
    const causal = page.locator('#causal-example');
    await expect(architecture).toBeVisible();
    await expect(signal).toBeVisible();
    await expect(causal).toBeVisible();

    await expect(architecture).toContainText('How recurrent computation changes with depth');
    await expect(architecture.locator('[data-architecture-depth="16"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(architecture).toContainText('The architecture and weights stay the same');

    await expect(signal).toContainText('paired held out measurements');
    await expect(signal).not.toContainText('conceptual animation');
    await expect(signal.locator('[data-evidence-depth="16"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(signal.locator('[data-readout="state"]')).toHaveText('91.9%');
    await expect(signal.locator('[data-readout="text"]')).toHaveText('43.2%');
    await expect(signal.locator('[data-readout="task"]')).toHaveText('50.0%');

    await signal.locator('[data-evidence-depth="32"]').click();
    await expect(signal.locator('[data-readout="state"]')).toHaveText('86.5%');
    await expect(signal.locator('[data-readout="task"]')).toHaveText('47.3%');
    await expect(signal.locator('[data-readout="insight"]')).toContainText('43.2 percentage points above');

    await expect(causal).toContainText('measured patching effects');
    await expect(causal.locator('[data-evidence-loop="16"]')).toHaveAttribute('aria-pressed', 'true');
    await expect(causal.locator('[data-patch-readout="counterfactual"]')).toHaveText('+0.0020');
    await expect(causal.locator('[data-patch-readout="control"]')).toHaveText('−0.0082');

    await causal.locator('[data-evidence-loop="32"]').click();
    await expect(causal.locator('[data-patch-readout="counterfactual"]')).toHaveText('+0.0176');
    await expect(causal.locator('[data-patch-readout="control"]')).toHaveText('+0.0045');
    await expect(causal.locator('[data-patch-readout="insight"]')).toContainText('0 / 24');
  });

  test('Evidence selections glide between measured states after user input', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/dev-huginn.html');
    await waitForPolish(page);
    const signal = page.locator('#signal-example');
    await expect(signal).toBeVisible();

    const positions = await signal.evaluate(async (element) => {
      const line = element.querySelector('.evidence-selection-line');
      const button = element.querySelector('[data-evidence-depth="32"]');
      const before = Number(line.getAttribute('x1'));
      button.click();
      const immediate = Number(line.getAttribute('x1'));
      await new Promise((resolve) => setTimeout(resolve, 110));
      const during = Number(line.getAttribute('x1'));
      return { before, immediate, during };
    });

    expect(positions.immediate).toBeCloseTo(positions.before, 3);
    expect(positions.during).toBeGreaterThan(positions.before);
    expect(positions.during).toBeLessThan(692);
    await expect.poll(() => signal.locator('.evidence-selection-line').getAttribute('x1').then(Number)).toBeCloseTo(692, 1);
    await expect.poll(() => signal.locator('#observability-evidence-readout').evaluate((element) => element.getAnimations().length)).toBe(0);

    const depth32 = signal.locator('[data-evidence-depth="32"]');
    await depth32.focus();
    await depth32.press('ArrowLeft');
    await expect(signal.locator('[data-evidence-depth="16"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('New research interactions respect reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/dev-huginn.html');
    await waitForPolish(page);
    await expect(page.locator('#architecture-explorer')).toBeVisible();
    await expect(page.locator('#signal-example')).toBeVisible();
    await expect(page.locator('#causal-example')).toBeVisible();

    await page.locator('[data-architecture-stage="5"]').click();
    await page.locator('[data-architecture-depth="32"]').click();
    await page.locator('[data-evidence-depth="32"]').click();
    await page.locator('[data-evidence-loop="32"]').click();
    const animations = await page.locator('#architecture-explorer, .polish-example').evaluateAll((elements) =>
      elements.flatMap((element) => element.getAnimations({ subtree: true })).length
    );
    expect(animations).toBe(0);
  });
});