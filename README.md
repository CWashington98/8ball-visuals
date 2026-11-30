# 8Ball Visuals

Portfolio site for 8Ball Visuals ([@8ball_visuals](https://www.instagram.com/8ball_visuals/)). Pics, rhymes, and life.

A static site with no build step: `index.html`, `styles.css`, `app.js` and `assets/`.

## Work on it

```sh
npm install
npm run serve          # http://127.0.0.1:4173/
npm test               # browser tests at phone, tablet and desktop; screenshots in test-results/
```

## Add or swap a photo

1. Put the JPEG in `photos/src/<slug>.jpg`.
2. Run `./scripts/build-images.sh` (needs ImageMagick). It writes 480px, native and thumbnail sizes to `assets/img/` and prints the size and dominant colour.
3. Copy a `<figure class="frame">` block in `index.html`, change the slug, size, alt text, date and caption, and renumber the `NN/12` labels.

Captions and dates are the photographer's own, from the Instagram posts.

## Deploy

Every push to `main` deploys to GitHub Pages through `.github/workflows/pages.yml`.
