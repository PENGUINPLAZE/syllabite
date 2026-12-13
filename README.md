# Syllabite site (front page)

Plain static site: no build step, no framework, no network requests. Open `index.html` through any
web server (for example `python3 -m http.server` in this folder).

- `index.html`, `css/site.css`, `js/app.js`: the front page (desk, daily five, notebooks, sticker sheet, bookshop, game entry).
- Open a notebook for the topic list; each lesson has Notes, Practice, Flashcards and Papers and help. Addresses look like `#chemistry-2-4`.
- `data/subjects.js`, `data/questions.js`, `data/lessons/<subject>.js`: generated from `../content/dist/` and `../content/links/` by `tools/build.mjs` (instructions at the top of that file). Re-run it after content changes.
- `vendor/katex/`: KaTeX 0.16 with mhchem, loaded only when a lesson with maths opens.
- `fonts/`: self-hosted typefaces (SIL Open Font Licence), so no font requests leave the device.
- Saved state: one `localStorage` key, `syllabite.v1`. Nothing is sent anywhere.

Design tokens live in the `:root` block at the top of `css/site.css`. Desk mats (themes) only override
`--mat`, `--pop`, `--cool` and `--on`; the lamp switch overrides paper and ink.

Live test site: https://penguinplaze.github.io/syllabite/ (GitHub Pages, deploys on every push to `main`; Settings > Pages > Source must be "GitHub Actions").
