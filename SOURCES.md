# Sources & Licenses — القرية الملعونة (MAFIA 3D)

All third-party libraries, fonts, and generated assets used in this project are open-source, free for commercial use, or original creations authored directly for this repository.

## 1. 3D Rendering Engine
- **Three.js (r171)**
  - **Source URL:** https://cdn.jsdelivr.net/npm/three@0.171.0/build/three.module.min.js & https://cdn.jsdelivr.net/npm/three@0.171.0/build/three.core.min.js
  - **Project Homepage:** https://threejs.org/ (https://github.com/mrdoob/three.js)
  - **License:** MIT License
  - **Offline Resilience:** Vendored locally under `assets/3d/three.module.min.js` and `assets/3d/three.core.min.js` so the 3D scene runs with zero external CDN dependency.

## 2. Backend / Realtime Multiplayer SDK
- **Firebase JavaScript SDK (v11.6.1 — App, Auth, Firestore)**
  - **Source URL:** https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js
  - **Project Homepage:** https://firebase.google.com/
  - **License:** Apache License 2.0

## 3. Typography
- **Amiri** (Arabic Literary Serif) — https://fonts.google.com/specimen/Amiri — **SIL Open Font License 1.1 (OFL)**
- **Cairo** (Arabic UI Sans) — https://fonts.google.com/specimen/Cairo — **SIL Open Font License 1.1 (OFL)**
- **Cinzel** (Classical Display Serif) — https://fonts.google.com/specimen/Cinzel — **SIL Open Font License 1.1 (OFL)**
- **Offline Fallback:** Native system serif/sans stacks defined in `styles.css`.

## 4. Original Project Assets (Authored in Repository — CC0 / Project-Owned)
- **Brand Identity SVG Logos (`assets/ui/logo-dark.svg`, `assets/ui/logo-light.svg`, `assets/ui/favicon.svg`, `src/brand.js`):** Original vector crest combining Venetian Mafia mask, watchful crimson eyes, gothic watchtower spire, crescent moon, and dagger-compass seal.
- **Procedural Tileable Village Textures (`assets/textures/cobblestone.png`, `stone.png`, `timber.png`, `roof-slate.png`):** Procedurally generated seamless textures stored locally in `assets/textures/`.
- **Procedural 3D Cursed Village Geometry (`assets/3d/village-config.js`, `src/scene3d.js`):** Low-poly procedural village streets, gothic houses, watchtower with sweeping searchlight, dynamic cemetery, flickering streetlamps, swaying trees, iron tribunal cage, and role VFX.
- **Procedural Gothic Foley & Score (`assets/audio/foley-engine.js`):** Real-time Web Audio API synthesizer generating wind, thunder, footsteps, distant gunshot, whispers, church bells, music box, heartbeat, and gavel slam with zero external audio file dependencies.
- **Painted Portraits & Backdrop (`assets/av-*.jpg`, `assets/role-*.jpg`, `assets/village-backdrop.jpg`):** Pre-existing repository artworks preserved for 3D character pedestals, role tarot cards, and the 2.5D WebGL fallback.
