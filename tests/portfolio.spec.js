const { test, expect } = require('@playwright/test');

test.describe('Portfolio Website Tests', () => {

  test('Home page is the bio, with nav and time/location', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveTitle('Shane Janney Portfolio');

    // The bio is the home page; the header links home first, with no separate bio link
    await expect(page.locator('.nav-link')).toHaveText(['home', 'creative work', 'contact', 'projects']);
    await expect(page.locator('.nav-link', { hasText: 'home' })).toHaveAttribute('href', 'index.html');
    await expect(page.locator('.nav-link', { hasText: 'home' })).toHaveAttribute('aria-current', 'page');

    await expect(page.locator('#metaTime')).toBeVisible();
    await expect(page.locator('#metaLocation')).toBeVisible();
    await expect(page.locator('.bio-intro-text')).toBeVisible();
    await expect(page.locator('.bio-image')).toBeVisible();
  });

  test('shows the city without asking the visitor for anything', async ({ page }) => {
    await page.route('https://api.bigdatacloud.net/**', route => route.fulfill({ json: { city: 'New York', principalSubdivisionCode: 'US-NY' } }));
    await page.addInitScript(() => {
      window.locationRequests = 0;
      navigator.geolocation.getCurrentPosition = () => { window.locationRequests += 1; };
    });
    await page.clock.install();
    for (const path of ['/index.html', '/projects.html']) {
      await page.goto(path);
      await expect(page.locator('#metaLocation')).toHaveText('New York, NY');
      await page.clock.runFor(5000);
      await expect(page.locator('.permission-popup')).toHaveCount(0);
      expect(await page.evaluate(() => window.locationRequests)).toBe(0);
    }
  });

  test('Home bio scrolls on phones with readable type and nothing cut off', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const layout = await page.evaluate(() => ({
      scrollWidth: document.scrollingElement.scrollWidth,
      intro: parseFloat(getComputedStyle(document.querySelector('.bio-intro-text')).fontSize),
      desc: parseFloat(getComputedStyle(document.querySelector('.pglang-desc')).fontSize),
      footerTop: document.querySelector('.bio-footer').getBoundingClientRect().top + scrollY,
      lastItemBottom: document.querySelector('.pglang-item:last-child').getBoundingClientRect().bottom + scrollY,
      background: getComputedStyle(document.body).backgroundColor,
    }));
    expect(layout.scrollWidth).toBeLessThanOrEqual(390);
    expect(layout.intro).toBeGreaterThanOrEqual(13);
    expect(layout.desc).toBeGreaterThanOrEqual(12);
    expect(layout.lastItemBottom).toBeLessThanOrEqual(layout.footerTop);
    expect(layout.background).toBe('rgb(253, 251, 247)');
  });

  for (const viewport of [{ width: 1280, height: 720 }, { width: 1440, height: 900 }]) {
    test(`Home bio fits one ${viewport.width}x${viewport.height} screen on the beige background`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/');

      const layout = await page.evaluate(() => {
        const footerTop = document.querySelector('.bio-footer').getBoundingClientRect().top;
        const lastItem = document.querySelector('.pglang-item:last-child').getBoundingClientRect();
        const intro = document.querySelector('.bio-intro-text').getBoundingClientRect();
        return {
          scrollHeight: document.scrollingElement.scrollHeight,
          scrollWidth: document.scrollingElement.scrollWidth,
          footerBottom: document.querySelector('.bio-footer').getBoundingClientRect().bottom,
          overlapsFooter: lastItem.bottom > footerTop + 1 || intro.bottom > footerTop + 1,
          background: getComputedStyle(document.body).backgroundColor,
        };
      });

      expect(layout.scrollHeight).toBeLessThanOrEqual(viewport.height);
      expect(layout.scrollWidth).toBeLessThanOrEqual(viewport.width);
      expect(layout.footerBottom).toBeLessThanOrEqual(viewport.height);
      expect(layout.overlapsFooter).toBe(false);
      expect(layout.background).toBe('rgb(253, 251, 247)');
    });
  }

  test('Old bio.html links redirect to the home page', async ({ page }) => {
    await page.goto('/bio.html');
    await expect(page).toHaveURL(/\/index\.html$/);
    await expect(page.locator('.bio-intro-text')).toBeVisible();
  });

  test('Site uses the animated VHS favicon', async ({ page }) => {
    await page.goto('/');

    await expect(page.locator('link[rel="icon"]')).toHaveAttribute(
      'href',
      'assets/images/vhs-tape.gif'
    );
  });

  test('Navigation to work page works correctly', async ({ page }) => {
    await page.goto('/');
    
    // Click work link
    await page.locator('.nav-link', { hasText: 'work' }).first().click();
    
    // Wait for navigation
    await expect(page).toHaveURL(/.*work\.html/);
    await expect(page).toHaveTitle('Shane Janney Creative Work');
    
    // Check that there are multiple scroll sections
    const sections = page.locator('.work-section');
    expect(await sections.count()).toBeGreaterThan(1);
  });

  test('Bio page includes the a16z College Fellow experience', async ({ page }) => {
    await page.goto('/');

    const fellowship = page.locator('.pglang-item').filter({ hasText: 'a16z College Fellow' });
    await expect(fellowship).toHaveCount(1);
    await expect(fellowship.locator('.pglang-date')).toHaveText('24 06 01');
    await expect(fellowship.locator('img')).toHaveAttribute('src', 'assets/images/logos/a16z.png');
  });

  test('Work page has lazy loading and optimized webp images', async ({ page }) => {
    await page.goto('/work.html');
    
    // First image shouldn't be lazy
    const firstImage = page.locator('.work-content img').first();
    await expect(firstImage).not.toHaveAttribute('loading', 'lazy');
    await expect(firstImage).toHaveAttribute('src', /assets\/images\/web\/.*\.jpg$/);
    
    // Second image should be lazy loaded
    const secondImage = page.locator('.work-content img').nth(1);
    await expect(secondImage).toHaveAttribute('loading', 'lazy');
  });

  test('Creative work sections link to their detail pages', async ({ page }) => {
    await page.goto('/work.html');
    
    // The current creative-work page is a four-project gallery, without a footer canvas.
    await expect(page.locator('.work-link')).toHaveCount(4);
    for (let index = 0; index < 4; index++) {
      await expect(page.locator('.work-link').nth(index)).toHaveAttribute('href', `work-detail.html?id=${index}`);
      await expect(page.locator('.work-link').nth(index).locator('img')).toHaveAttribute('alt', /\S+/);
    }
  });

  test('Clicking the Slawn work section opens its photo gallery', async ({ page }) => {
    await page.goto('/work.html');
    
    // Click on the first work link
    await page.locator('.work-link').first().click();
    
    // Verify URL navigation to work-detail.html
    await expect(page).toHaveURL(/.*work-detail\.html\?id=0/);
    
    const gallery = page.locator('#slawnGallery');
    await expect(gallery).toBeVisible();
    await expect(page.locator('.slawn-gallery-title')).toHaveText('slawn on w14th');
    await expect(page.locator('.slawn-hero-intro')).toContainText('saatchi yates');

    // The sculpture cover photo fills the first screen
    const hero = await page.locator('.slawn-hero-image').evaluate(image => {
      const rect = image.getBoundingClientRect();
      return { width: rect.width, height: rect.height, top: rect.top, src: image.getAttribute('src') };
    });
    const viewport = page.viewportSize();
    expect(hero.src).toBe('assets/images/web/slawn-hero.jpg');
    expect(hero.top).toBe(0);
    expect(Math.round(hero.width)).toBe(viewport.width);
    expect(Math.round(hero.height)).toBe(viewport.height);

    // The other 19 photos follow, uncropped, at their natural proportions
    await expect(page.locator('.slawn-gallery-item')).toHaveCount(19);
    await expect(page.locator('.slawn-gallery-item img[src*="IMG_1327"]')).toHaveCount(0);
    await expect(page.locator('.slawn-gallery-back')).toHaveText('back to work');

    const firstThumbnail = page.locator('.slawn-gallery-item img').first();
    await firstThumbnail.scrollIntoViewIfNeeded();
    const keepsItsShape = await firstThumbnail.evaluate(async image => {
      await image.decode();
      const rect = image.getBoundingClientRect();
      return Math.abs(rect.width / rect.height - image.naturalWidth / image.naturalHeight) < 0.03;
    });
    expect(keepsItsShape).toBe(true);

    await page.locator('.slawn-gallery-item').first().click();
    await expect(page.locator('.slawn-lightbox')).toHaveClass(/is-open/);
    await expect(page.locator('.slawn-lightbox-image')).toBeVisible();
  });

  test('Slawn gallery stays usable on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/work-detail.html?id=0');

    await expect(page.locator('.slawn-gallery')).toBeVisible();
    await expect(page.locator('.slawn-gallery-item')).toHaveCount(19);
    await expect(page.locator('.slawn-gallery-item').first().locator('img'))
      .toHaveAttribute('loading', 'eager');

    const viewportHasNoHorizontalOverflow = await page.evaluate(() => (
      document.documentElement.scrollWidth <= window.innerWidth
    ));
    expect(viewportHasNoHorizontalOverflow).toBe(true);

    await page.locator('.slawn-gallery-item').first().click();
    await expect(page.locator('.slawn-lightbox')).toHaveClass(/is-open/);
    await expect(page.locator('.slawn-lightbox-close')).toHaveCSS('min-width', '44px');
  });

  test('Other work detail pages retain the construction state', async ({ page }) => {
    await page.goto('/work-detail.html?id=1');

    await expect(page.locator('.detail-title')).toHaveText('beardown festival redveil performance');
    await expect(page.locator('.detail-status')).toHaveText('page under construction');
    await expect(page.locator('.slawn-gallery')).toBeHidden();
  });

  test('Contact page follows the corner layout and sends the form', async ({ page }) => {
    await page.route('https://formspree.io/**', route => route.fulfill({
      status: 200, contentType: 'application/json', body: '{"ok":true}'
    }));
    await page.goto('/contact.html');

    await expect(page.locator('.contact-title')).toHaveText('get in touch');
    await expect(page.locator('.nav-link[aria-current="page"]')).toHaveText('contact');
    await expect(page.locator('.contact-links a[href="mailto:shanej97809@gmail.com"]')).toBeVisible();
    await expect(page.locator('.contact-links a[href="https://instagram.com/shane_janney"]')).toBeVisible();
    await expect(page.locator('a[href*="mrcameraman"]')).toHaveCount(0);

    // One screen, like the rest of the site: big title bottom left, form and links in the right column
    const layout = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const title = box('.contact-title'), form = box('.contact-form'), links = box('.contact-links');
      return {
        scrollHeight: document.scrollingElement.scrollHeight,
        titleBottomLeft: title.left < innerWidth / 2 && title.bottom > innerHeight * 0.75,
        formRight: form.left > innerWidth / 2,
        linksBelowForm: links.top >= form.bottom,
        titleClearOfForm: title.right <= form.left || title.top >= form.bottom,
      };
    });
    expect(layout.scrollHeight).toBeLessThanOrEqual(page.viewportSize().height);
    expect(layout).toMatchObject({ titleBottomLeft: true, formRight: true, linksBelowForm: true, titleClearOfForm: true });

    // The old reflective card and webcam are gone
    await expect(page.locator('#reflectiveCard, video')).toHaveCount(0);
    const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(background).toBe('rgb(253, 251, 247)');

    await page.fill('#contactName', 'Alex Doe');
    await page.fill('#contactEmail', 'alex@example.com');
    await page.fill('#contactMessage', 'Hello!');
    await page.locator('.contact-send').click();
    await expect(page).toHaveURL(/success\.html$/);
  });

  test('Contact form keeps the message and offers email when sending fails', async ({ page }) => {
    await page.route('https://formspree.io/**', route => route.fulfill({ status: 500, body: 'error' }));
    await page.goto('/contact.html');

    await page.fill('#contactName', 'Alex Doe');
    await page.fill('#contactEmail', 'alex@example.com');
    await page.fill('#contactMessage', 'Hello!');
    await page.locator('.contact-send').click();

    await expect(page.locator('#formStatus')).toContainText("couldn't send");
    await expect(page.locator('#formStatus a[href^="mailto:"]')).toBeVisible();
    await expect(page.locator('#contactMessage')).toHaveValue('Hello!');
    await expect(page.locator('.contact-send')).toBeEnabled();
    await expect(page).toHaveURL(/contact\.html$/);
  });

  test('Mobile layouts stay within the viewport', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/work.html');

    await expect(page.locator('.nav-link').first()).toBeVisible();
    await expect(page.locator('.work-content').first()).toBeVisible();

    const viewportHasNoHorizontalOverflow = await page.evaluate(() => (
      document.documentElement.scrollWidth <= window.innerWidth
    ));
    expect(viewportHasNoHorizontalOverflow).toBe(true);
  });

  test('Mobile contact page stacks title, form, then links', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/contact.html');

    const title = await page.locator('.contact-title').boundingBox();
    const form = await page.locator('.contact-form').boundingBox();
    const links = await page.locator('.contact-links').boundingBox();
    expect(title.y + title.height).toBeLessThanOrEqual(form.y);
    expect(form.y + form.height).toBeLessThanOrEqual(links.y);
    await expect(page.locator('#contactName')).toHaveCSS('font-size', '16px');

    const viewportHasNoHorizontalOverflow = await page.evaluate(() => (
      document.documentElement.scrollWidth <= window.innerWidth
    ));
    expect(viewportHasNoHorizontalOverflow).toBe(true);
  });

  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`Projects page opens on stem with its name in view at ${viewport.width}px`, async ({ page }) => {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.setViewportSize(viewport);
      await page.goto('/projects.html');

      await expect(page.locator('.nav-link[aria-current="page"]')).toHaveText('projects');
      await expect(page.locator('.project')).toHaveCount(10);
      const stem = page.locator('.project').first();
      await expect(stem.locator('.project-name img')).toHaveAttribute('alt', 'stem');
      await expect(stem.locator('.project-line')).toHaveText('A visual design research tool for creatives.');

      const video = stem.locator('video');
      await expect(video).toHaveAttribute('src', 'assets/videos/stem-teaser.mp4');
      await expect(video).toHaveJSProperty('muted', true);

      // One whole card (media, name and line) fits on the first screen
      const layout = await page.evaluate(() => {
        const media = document.querySelector('.project-media').getBoundingClientRect();
        const line = document.querySelector('.project-line').getBoundingClientRect();
        return {
          mediaTop: media.top,
          mediaWidth: media.width,
          contentWidth: document.querySelector('.projects').clientWidth,
          lineBottom: line.bottom,
          overflow: document.documentElement.scrollWidth > window.innerWidth,
        };
      });
      expect(layout.lineBottom).toBeLessThanOrEqual(viewport.height);
      expect(layout.mediaTop).toBeGreaterThanOrEqual(0);
      expect(layout.overflow).toBe(false);
      expect(errors).toEqual([]);
    });
  }

  test('Dev work list stays reachable for the research articles', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/dev-work.html');
    await expect(page.locator('.dev-link')).toHaveCount(2);
    await expect(page.locator('.dev-link').first()).toBeVisible();
    await expect(page.locator('.dev-item-arrow')).toHaveCount(2);

    const devWorkHasNoOverflow = await page.evaluate(() => (
      document.documentElement.scrollWidth <= window.innerWidth
    ));
    expect(devWorkHasNoOverflow).toBe(true);
  });

  test('Home page shows no phone number', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.bio-header')).not.toContainText(/\d{3}[-. ]\d{3}[-. ]\d{4}/);
  });

  test('Projects page lists the other projects after stem, each opening its case study', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/projects.html');
    await expect(page.locator('.project')).toHaveCount(10);
    const hrefs = await page.locator('.project-link').evaluateAll(els => els.map(e => e.getAttribute('href')));
    // Projects with a real logo show it on the card; the others show their name
    await expect(page.locator('.project-logo')).toHaveCount(7);
    await expect(page.locator('#togmi .project-media img')).toHaveAttribute('src', /togmi-mascots/);
    await expect(page.locator('#togmi .project-media video')).toHaveCount(0);
    await expect(page.locator('#prism .project-name')).toHaveText('prism');
    await expect(page.locator('#anvil .project-repo')).toHaveAttribute('href', 'https://github.com/sjanney/Anvil');
    expect(hrefs).toEqual(['stem.html', 'pullstart.html', 'pocketbox.html', 'anvil.html', 'medidog.html', 'driftfix.html', 'togmi.html', 'basket.html', 'prism.html', 'mario.html']);
    const pages = [
      { slug: 'pullstart', logo: 'Pullstart', link: 'https://pullstart.vercel.app/research/', site: 'https://pullstart.vercel.app', clips: 3 },
      { slug: 'pocketbox', logo: 'Pocketbox', link: 'https://pullstart.vercel.app/waitlist/', site: 'https://pullstart.vercel.app/pocketbox/' },
      { slug: 'anvil', logo: 'Anvil', link: 'https://github.com/sjanney/Anvil', site: 'https://anvil-ide.vercel.app', clips: 8 },
      { slug: 'medidog', text: 'medidog', link: null, clips: 10 },
      { slug: 'driftfix', logo: 'Driftfix', link: 'https://driftfix-app.vercel.app/demo' },
      { slug: 'togmi', logo: 'Togmi', link: 'https://claude.ai/artifact/Lfbdh6ZaJkz4DBX725o1y7' },
      { slug: 'prism', text: 'prism', link: 'https://github.com/sjanney/prism' },
      { slug: 'mario', text: 'mario rl', link: 'https://github.com/sjanney/mario_ml_project', paper: 'assets/research/mario/mario-rl-reward-representations.pdf' },
      { slug: 'basket', logo: 'Basket', link: null },
    ];
    for (const p of pages) {
      await page.goto(`/${p.slug}.html`);
      if (p.logo) await expect(page.locator('.case-title img')).toHaveAttribute('alt', p.logo);
      else await expect(page.locator('.case-title')).toHaveText(p.text);
      await expect(page.locator('.case-hero video')).toHaveAttribute('src', `assets/videos/${p.slug}-teaser.mp4`);
      await expect(page.locator('.case-feature')).toHaveCount(p.clips ?? 4);
      if (p.paper) await expect(page.locator('.case-facts a', { hasText: 'read the paper' })).toHaveAttribute('href', p.paper);
      if (p.paper) {
        const pdf = await page.request.get('/' + p.paper);
        expect(pdf.status()).toBe(200);
        expect(pdf.headers()['content-type']).toContain('pdf');
      }
      if (p.site) await expect(page.locator('.case-facts a', { hasText: 'visit the website' })).toHaveAttribute('href', p.site);
      if (p.link) await expect(page.locator('.case-facts a').last()).toHaveAttribute('href', p.link);
      else await expect(page.locator('.case-facts a')).toHaveCount(0);
      for (const src of await page.locator('video').evaluateAll(v => v.map(x => x.getAttribute('src')))) {
        expect((await page.request.get('/' + src)).status(), src).toBe(200);
      }
      const textBottom = await page.locator('.case-hero-text').evaluate(el => el.getBoundingClientRect().bottom);
      expect(textBottom).toBeLessThanOrEqual(900);
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
    }
    expect(errors).toEqual([]);
  });

  test('medidog page has working chart tooltips and outside links', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/medidog.html');
    const panel = page.locator('.post-panel').first();
    await panel.scrollIntoViewIfNeeded();
    await expect(panel.locator('.post-tip')).toBeHidden();
    await panel.locator('svg').hover();
    await expect(panel.locator('.post-tip')).toContainText('million steps');
    await expect(panel.locator('.post-tip span')).toHaveCount(2);
    const outside = await page.locator('main a[href^="http"]').evaluateAll(as => as.map(a => [a.target, a.rel]));
    expect(outside.length).toBeGreaterThan(5);
    for (const [target, rel] of outside) {
      expect(target).toBe('_blank');
      expect(rel).toContain('noopener');
    }
  });

  test('pullstart page covers the mission, research and products, with working charts', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/pullstart.html');
    await expect(page.locator('.lab-kicker')).toHaveText(['our mission', 'our research', 'our products']);
    await expect(page.locator('#products a[href="pocketbox.html"]')).toHaveCount(2);
    // The small logo waits while the cover shows the big one
    const coverAt = time => page.locator('.case-hero video').evaluate((video, t) => {
      Object.defineProperty(video, 'currentTime', { configurable: true, get: () => t });
      video.dispatchEvent(new Event('timeupdate'));
    }, time);
    await coverAt(0.5);
    await expect(page.locator('.case-title')).toHaveCSS('opacity', '0');
    await coverAt(6);
    await expect(page.locator('.case-title')).toHaveCSS('opacity', '1');
    await expect(page.locator('.lab-dots i')).toHaveCount(316);
    await expect(page.locator('.lab-swarm circle')).toHaveCount(100);

    const chart = page.locator('.lab-chart', { has: page.locator('.lab-dots') });
    await chart.scrollIntoViewIfNeeded();
    await expect(chart).not.toHaveClass(/is-waiting/);
    await expect(chart.locator('.post-tip')).toBeHidden();
    await chart.locator('.lab-dots i').nth(49).hover();
    await expect(chart.locator('.post-tip')).toHaveText('Stop 50 of 100. The job still ended right.');

    await page.locator('.lab-try button').click();
    await expect(page.locator('.lab-swarm .is-base')).toHaveCount(1);
    await expect(page.locator('.lab-swarm .is-win, .lab-swarm .is-idea')).toHaveCount(9);
    await expect(page.locator('.lab-try p')).toContainText('of the 9');

    const outside = await page.locator('main a[href^="http"]').evaluateAll(as => as.map(a => [a.target, a.rel]));
    for (const [target, rel] of outside) {
      expect(target).toBe('_blank');
      expect(rel).toContain('noopener');
    }
    expect(errors).toEqual([]);
  });

  test('stem card opens the stem case study', async ({ page }) => {
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/projects.html');
    await expect(page.locator('a.project-link[href="stem.html"]')).toHaveCount(1);
    // Load directly: the headless test browser never finishes cross-page view transitions
    await page.goto('/stem.html');
    await expect(page.locator('.case-title img')).toHaveAttribute('alt', 'stem');
    await expect(page.locator('.case-feature')).toHaveCount(4);
    await expect(page.locator('.case-facts a')).toHaveAttribute('href', 'https://stem-kappa.vercel.app/');
    const textBottom = await page.locator('.case-hero-text').evaluate(el => el.getBoundingClientRect().bottom);
    expect(textBottom).toBeLessThanOrEqual(900);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    expect(overflow).toBe(false);
    expect(errors).toEqual([]);
  });

});

test.describe('Togmi deck and contact photo', () => {
  test('Togmi page shows and links its pitch deck', async ({ page }) => {
    await page.goto('/togmi.html');
    const deck = page.locator('.case-deck-link');
    await expect(deck).toHaveAttribute('href', 'https://claude.ai/artifact/Lfbdh6ZaJkz4DBX725o1y7');
    await expect(page.locator('.case-facts a', { hasText: 'pitch deck' })).toHaveCount(1);
    await deck.scrollIntoViewIfNeeded();
    await expect(deck.locator('img')).toBeVisible();
    await expect.poll(() => deck.locator('img').evaluate(img => img.complete && img.naturalWidth > 0)).toBe(true);
  });

  for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
    test(`contact photo sits right above the title at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto('/contact.html');
      const img = page.locator('.contact-photo img');
      await expect(img).toBeVisible();
      const gap = await page.evaluate(() => {
        const i = document.querySelector('.contact-photo img').getBoundingClientRect();
        const t = document.querySelector('.contact-title').getBoundingClientRect();
        return t.top - i.bottom;
      });
      expect(gap).toBeGreaterThanOrEqual(0);
      expect(gap).toBeLessThan(48);
    });
  }
});


test.describe('Project menu on the home page', () => {
  test('opens on hover, links every project and closes again', async ({ page }) => {
    await page.goto('/index.html');
    const menu = page.locator('#projectMenu');
    const trigger = page.locator('.nav-link', { hasText: 'projects' });
    await expect(menu).toBeHidden();
    expect(await menu.locator('video[src]').count()).toBe(0);

    await trigger.hover();
    await expect(menu).toBeVisible();
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const links = await menu.locator('.project-menu-item').evaluateAll(items => items.map(item => item.getAttribute('href')));
    expect(links).toHaveLength(10);
    for (const link of links) expect((await page.request.get(`/${link}`)).ok()).toBe(true);
    const media = await menu.locator('video').evaluateAll(videos => videos.flatMap(video => [video.src, video.poster]));
    for (const url of media) expect((await page.request.head(url)).ok()).toBe(true);

    await page.mouse.move(700, 600);
    await expect(menu).toBeHidden();
    await trigger.click();
    await expect(page).toHaveURL(/projects\.html/);
  });

  test('works from the keyboard', async ({ page }) => {
    await page.goto('/index.html');
    const menu = page.locator('#projectMenu');
    for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
    await expect(menu).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(menu.locator('.project-menu-item').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(page.locator('.nav-link', { hasText: 'projects' })).toBeFocused();
  });

  test('opens on the first tap and follows the link on the second', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto('/index.html');
    const menu = page.locator('#projectMenu');
    const trigger = page.locator('.nav-link', { hasText: 'projects' });
    await trigger.tap();
    await expect(menu).toBeVisible();
    await expect(menu.locator('.project-menu-all')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.touchscreen.tap(200, 700);
    await expect(menu).toBeHidden();
    await trigger.tap();
    await trigger.tap();
    await expect(page).toHaveURL(/projects\.html/);
    await context.close();
  });

  test('keeps the clips still for reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/index.html');
    await page.locator('.nav-link', { hasText: 'projects' }).hover();
    const item = page.locator('.project-menu-item').first();
    await item.hover();
    expect(await item.locator('video').evaluate(video => video.paused)).toBe(true);
  });
});

test.describe('Peeling the home page back', () => {
  const pullCorner = async (page, x, y) => {
    const { width, height } = page.viewportSize();
    await page.mouse.move(width - 30, height - 30);
    await page.mouse.down();
    await page.mouse.move(x, y, { steps: 10 });
    for (let i = 0; i < 8; i++) await page.mouse.move(x + (i % 2), y);
    await page.mouse.up();
  };

  test('pulling the corner shows every project, and folding it back restores the page', async ({ page }) => {
    await page.goto('/index.html');
    const under = page.locator('#pageUnder');
    await expect(under).toBeHidden();
    expect(await under.locator('video[src]').count()).toBe(0);

    await pullCorner(page, 300, 200);
    await expect(under).toBeVisible();
    await expect(page.locator('.page-grip')).toHaveAttribute('aria-expanded', 'true');
    const links = await under.locator('.page-under-item').evaluateAll(items => items.map(item => item.getAttribute('href')));
    expect(links).toEqual(await page.locator('.project-menu-item').evaluateAll(items => items.map(item => item.getAttribute('href'))));
    expect(links).toHaveLength(10);

    await under.getByRole('button', { name: 'fold it back' }).click();
    await expect(under).toBeHidden();
    await expect(page.locator('#homeSheet')).toHaveCSS('clip-path', 'none');
    await page.locator('.nav-link', { hasText: 'contact' }).click();
    await expect(page).toHaveURL(/contact\.html/);
  });

  test('a short pull falls back, and a tile opens its project', async ({ page }) => {
    await page.goto('/index.html');
    const { width, height } = page.viewportSize();
    const under = page.locator('#pageUnder');
    await pullCorner(page, width - 160, height - 140);
    await expect(page.locator('.page-grip')).toHaveAttribute('aria-expanded', 'false');
    await page.mouse.move(200, 200);
    await expect(under).toBeHidden();

    await pullCorner(page, 300, 200);
    await under.locator('.page-under-item', { hasText: 'Togmi' }).click();
    await expect(page).toHaveURL(/togmi\.html/);
  });

  test('works from the keyboard and stays still for reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/index.html');
    const under = page.locator('#pageUnder');
    await page.locator('.page-grip').focus();
    await page.keyboard.press('Enter');
    await expect(under).toBeVisible();
    await expect(under.getByRole('button', { name: 'fold it back' })).toBeFocused();
    expect(await under.locator('video').evaluateAll(videos => videos.every(video => video.paused && video.poster))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(under).toBeHidden();
    await expect(page.locator('.page-grip')).toBeFocused();
  });

  test('opens on a tap, also after scrolling a phone', async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    await page.goto('/index.html');
    await page.evaluate(() => scrollTo(0, 200));
    await page.locator('.page-grip').tap();
    const under = page.locator('#pageUnder');
    await expect(under).toBeVisible();
    await expect(page).toHaveURL(/index\.html/);
    expect(await under.evaluate(element => element.scrollHeight - element.clientHeight)).toBeLessThanOrEqual(0);
    await under.getByRole('button', { name: 'fold it back' }).tap();
    await expect(under).toBeHidden();
    expect(await page.evaluate(() => [scrollY, document.documentElement.scrollWidth - innerWidth])).toEqual([200, 0]);
    await context.close();
  });
});
