# Claude Context

This repository is a static HTML/CSS/JavaScript portfolio. Keep changes focused, preserve the framework-free architecture, and update `tests/portfolio.spec.js` when behavior changes.

## Project shape

- This is a static, multi-page portfolio site.
- HTML pages live at the repository root.
- Shared styles live in `assets/css/styles.css`.
- Shared behavior lives in `assets/js/script.js`.
- Page-specific scripts and visual experiments live beside them in `assets/js/`.
- Browser coverage lives in `tests/portfolio.spec.js`.
- `index.html` is the bio (home) page; its styles live in `assets/css/home.css`. `bio.html` only redirects to it, so link to `index.html`.
- Shared CSS/JS links carry a version tag (`styles.css?v=2`). When you change one of those files, bump its `?v=` on every page that links it, so browsers don't keep serving a stale cached copy.
- Pages reference web-sized photos in `assets/images/web/` (long edge ≤ 2000px, made with FFmpeg), never the full-resolution originals. Give each `<img>` `width`/`height` attributes so layout doesn't shift while it loads.

## Working rules

- Keep the site framework-free unless a change clearly requires one.
- Prefer semantic HTML, shared CSS variables, and small focused JavaScript helpers.
- Treat touch devices and reduced-motion users as first-class experiences.
- Use `transform` and `opacity` for motion whenever possible; avoid layout-triggering animation.
- Keep external APIs optional. A missing geolocation response must never block the page.
- Add or update a Playwright check when changing navigation, responsive behavior, forms, or interactive effects.
- Avoid editing generated artifacts, large media files, or unrelated pages in the same change.

## Local workflow

```bash
npm install
npm run dev      # http://localhost:8080, no caching
npm run build    # rebuild assets/js/projects.bundle.js after editing projects.jsx
npm run check    # JS syntax + Playwright tests (Playwright starts its own server)
```

## Event photo galleries

- Every event page uses the Slawn layout (`work-detail.html?id=0`) as its template: a full-screen cover photo with the header, time/location, description and uppercase title over it, then uncropped thumbnails on white below.
- Start from `templates/photo-gallery.config.json` and follow `templates/photo-gallery.checklist.md`.
- Use FFmpeg for image work; avoid macOS `sips`, which has produced black copies in this project.

## Before handoff

- Run `npm run check`.
- Check at least one narrow mobile viewport and one desktop viewport.
- Confirm there is no horizontal overflow.
- Confirm `prefers-reduced-motion` still produces usable content.
- Keep pull requests focused and describe any browser-only limitations.
