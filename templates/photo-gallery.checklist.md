# Event Gallery Checklist

Every event page follows the Slawn layout (`work-detail.html?id=0`): a full-screen cover photo with the header, time/location and text laid over it, then the rest of the photos on white once you scroll. Fill in `photo-gallery.config.json` first.

## Cover photo

- [ ] Pick one photo with the subject on one side and open space on the other for the text.
- [ ] Crop it with FFmpeg to about 1.44:1 and save it to `assets/images/web/<slug>-hero.jpg`. Check it opens correctly (not black).
- [ ] Put it in a `.slawn-hero` section with `width`/`height` attributes and `fetchpriority="high"`.
- [ ] Add the description (`.slawn-hero-intro`, with a `.slawn-hero-break` where the desktop line should end) and the title (`.slawn-gallery-title`, written lowercase; CSS makes it uppercase).
- [ ] Check the text is readable over the photo on a phone. The mobile styles switch it to white.

## Grid photos

- [ ] Copy the source photos without modifying the originals, and optimize them with FFmpeg into `assets/images/<slug>/` (not macOS `sips`).
- [ ] List each one in the gallery script as `[file, width, height]`, so thumbnails keep their space while loading.
- [ ] Leave the cover photo out of the grid.
- [ ] Thumbnails stay uncropped at their natural proportions, and clicking one opens the lightbox.

## Validation

- [ ] Update the Playwright gallery test: the photo count, the cover filling the screen, and the thumbnails keeping their proportions.
- [ ] Bump the `?v=` tag on any shared CSS/JS you changed.
- [ ] Run `npm run check`.
- [ ] Check a desktop and a phone viewport: no white gap around the cover, and no sideways overflow.
