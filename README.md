# Syllabite site (front page)

Plain static site: no build step, no framework, no network requests. Open `index.html` through any
web server (for example `python3 -m http.server` in this folder).

- `index.html`, `css/site.css`, `js/app.js`: the front page (desk, daily five, notebooks, sticker sheet, bookshop, game entry).
- `data/subjects.js`, `data/questions.js`: generated from `../content/dist/` by `tools/build-data.py`. Re-run it after content changes.
- `fonts/`: self-hosted typefaces (SIL Open Font Licence), so no font requests leave the device.
- Saved state: one `localStorage` key, `syllabite.v1`. Nothing is sent anywhere.

Design tokens live in the `:root` block at the top of `css/site.css`. Desk mats (themes) only override
`--mat`, `--pop`, `--cool` and `--on`; the lamp switch overrides paper and ink.
