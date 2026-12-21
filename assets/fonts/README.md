# Fonts — القرية الملعونة (MAFIA 3D)

This project loads three open-source **SIL Open Font License (OFL 1.1)** families from Google Fonts with graceful offline system serif/sans fallbacks:

- **Amiri** (Arabic Classical Literary Serif) — Display & Titles
- **Cairo** (Modern Geometric Arabic UI) — HUD, Controls & Readability
- **Cinzel** (Inscribed Classical Serif) — Latin `MAFIA` Wordmark & Numerals

Offline fallback stacks are defined in `styles.css`:
- `--font-display: 'Amiri', Georgia, 'Times New Roman', serif;`
- `--font-ui: 'Cairo', system-ui, -apple-system, 'Segoe UI', Tahoma, sans-serif;`
- `--font-latin: 'Cinzel', Georgia, serif;`
