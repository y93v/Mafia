import * as THREE from '../assets/3d/three.module.min.js';
import { VILLAGE_HOUSES, WATCHTOWER_POS, CEMETERY_ZONE, STREET_LAMPS, VILLAGE_TREES } from '../assets/3d/village-config.js';

/**
 * CursedVillage3D — Full Interactive Three.js 3D World for القرية الملعونة (MAFIA)
 * Decoupled from Firebase/game logic: receives state snapshots & emits onSelectPlayer(uid).
 */
export class CursedVillage3D {
    constructor(container, { onSelectPlayer, onFallback } = {}) {
        this.container = container;
        this.onSelectPlayer = onSelectPlayer || (() => {});
        this.onFallback = onFallback || (() => {});

        this.active = false;
        this.quality = 'medium';
        this.fxEnabled = true;
        this.reducedMotion = false;
        this.phase = 'HOME';
        this.winner = null;

        this.clock = new THREE.Clock();
        this.rafId = null;
        this.elapsed = 0;

        // Interactive Perspective Camera spherical orbit state
        this.orbit = {
            theta: 0.35, phi: 1.06, radius: 31,
            targetTheta: 0.35, targetPhi: 1.06, targetRadius: 31,
            lookAt: new THREE.Vector3(0, 2.2, -2),
            targetLookAt: new THREE.Vector3(0, 2.2, -2),
            autoOrbitSpeed: 0.055,
            userInteracting: false,
            lastInteractionAt: 0
        };

        this.pointer = new THREE.Vector2();
        this.raycaster = new THREE.Raycaster();
        this.drag = { down: false, moved: false, x: 0, y: 0, pinchDist: 0 };

        // Dynamic scene handles
        this.windowMeshes = [];
        this.lampLights = [];
        this.lampHalos = [];
        this.treeGroups = [];
        this.smokeParticles = [];
        this.playerNodes = new Map();
        this.playerHitMeshes = [];
        this.textureCache = new Map();
        this.victimGravesCount = 0;
        this.eliminatedSet = new Set();

        this.lightningIntensity = 0;
        this.nextLightningAt = 12;
        this.cinematicLockUntil = 0;

        this._init();
    }

    _supportsWebGL() {
        try {
            const c = document.createElement('canvas');
            return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
        } catch (_) {
            return false;
        }
    }

    _init() {
        if (!this._supportsWebGL()) {
            this.onFallback('WEBGL_UNSUPPORTED');
            return;
        }

        try {
            this.scene = new THREE.Scene();
            this.scene.background = new THREE.Color(0x070910);
            this.scene.fog = new THREE.FogExp2(0x0a0d16, 0.022);

            const w = this.container.clientWidth || window.innerWidth;
            const h = this.container.clientHeight || window.innerHeight;
            this.camera = new THREE.PerspectiveCamera(46, w / h, 0.5, 165);

            this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', alpha: false });
            this.renderer.setSize(w, h);
            this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
            this.renderer.shadowMap.enabled = true;
            this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
            this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
            this.renderer.toneMappingExposure = 1.08;
            this.renderer.domElement.className = 'village-3d-canvas';
            this.renderer.domElement.setAttribute('aria-label', '3D Cursed Village Scene');

            this.container.replaceChildren(this.renderer.domElement);

            this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
                e.preventDefault();
                this.destroy();
                this.onFallback('WEBGL_CONTEXT_LOST');
            });

            this._loadBaseTextures();
            this._buildLightingAndSky();
            this._buildVillageWorld();
            this._buildSpecialRoleFX();
            this._bindInput();

            this.active = true;
            this.setQuality(this.quality);
            this._animate();
        } catch (err) {
            this.onFallback(err?.message || 'WEBGL_INIT_ERROR');
        }
    }

    _loadBaseTextures() {
        const loader = new THREE.TextureLoader();
        const mkTex = (path, rx = 1, ry = 1) => {
            const t = loader.load(path);
            t.wrapS = THREE.RepeatWrapping;
            t.wrapT = THREE.RepeatWrapping;
            t.repeat.set(rx, ry);
            t.colorSpace = THREE.SRGBColorSpace;
            return t;
        };
        this.tex = {
            cobblePlaza: mkTex('assets/textures/cobblestone.png', 6, 6),
            cobbleRoad:  mkTex('assets/textures/cobblestone.png', 2, 10),
            stone:       mkTex('assets/textures/stone.png', 2, 2),
            timber:      mkTex('assets/textures/timber.png', 2, 2),
            slate:       mkTex('assets/textures/roof-slate.png', 2, 2)
        };
    }

    _buildLightingAndSky() {
        // Hemisphere ambient for deep nocturnal blues & damp earth
        this.hemiLight = new THREE.HemisphereLight(0x4b638f, 0x161215, 0.55);
        this.scene.add(this.hemiLight);

        // Moonlight / Sunrise Directional Key Light
        this.keyLight = new THREE.DirectionalLight(0x9ab4e8, 1.15);
        this.keyLight.position.set(18, 34, -22);
        this.keyLight.castShadow = true;
        this.keyLight.shadow.mapSize.set(1024, 1024);
        this.keyLight.shadow.camera.near = 5;
        this.keyLight.shadow.camera.far = 95;
        const d = 34;
        this.keyLight.shadow.camera.left = -d;
        this.keyLight.shadow.camera.right = d;
        this.keyLight.shadow.camera.top = d;
        this.keyLight.shadow.camera.bottom = -d;
        this.keyLight.shadow.bias = -0.0008;
        this.scene.add(this.keyLight);

        // Dramatic Plaza Mood Light (shifts crimson/cyan/amber by role)
        this.moodLight = new THREE.PointLight(0xc9a461, 1.2, 34, 1.4);
        this.moodLight.position.set(0, 9.5, 0);
        this.scene.add(this.moodLight);

        // Lightning flash directional burst
        this.lightningLight = new THREE.DirectionalLight(0xdce8ff, 0);
        this.lightningLight.position.set(-22, 42, -16);
        this.scene.add(this.lightningLight);

        // Celestial Moon (shifts to Blood Moon during Mafia / Sunrise during Dawn)
        this.moonMat = new THREE.MeshBasicMaterial({ color: 0xe8e0d0 });
        this.moonMesh = new THREE.Mesh(new THREE.SphereGeometry(3.4, 20, 20), this.moonMat);
        this.moonMesh.position.set(-24, 38, -58);
        this.scene.add(this.moonMesh);

        // Starfield dome
        const starCount = 260;
        const starPos = new Float32Array(starCount * 3);
        for (let i = 0; i < starCount; i++) {
            const r = 75 + Math.random() * 25;
            const a = Math.random() * Math.PI * 2;
            const el = 0.25 + Math.random() * 1.1;
            starPos[i * 3]     = Math.cos(a) * Math.cos(el) * r;
            starPos[i * 3 + 1] = Math.sin(el) * r;
            starPos[i * 3 + 2] = Math.sin(a) * Math.cos(el) * r;
        }
        const starGeo = new THREE.BufferGeometry();
        starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
        this.stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xd9d2c5, size: 0.45, transparent: true, opacity: 0.65 }));
        this.scene.add(this.stars);
    }

    _buildVillageWorld() {
        // 1. Ground terrain
        const ground = new THREE.Mesh(
            new THREE.CircleGeometry(78, 48),
            new THREE.MeshStandardMaterial({ color: 0x111216, roughness: 0.96, metalness: 0.04 })
        );
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        this.scene.add(ground);

        // 2. Four cobblestone village avenues
        const roadMat = new THREE.MeshStandardMaterial({ map: this.tex.cobbleRoad, color: 0x8e8892, roughness: 0.9 });
        const roadNS = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 58), roadMat);
        roadNS.rotation.x = -Math.PI / 2; roadNS.position.y = 0.02; roadNS.receiveShadow = true;
        const roadEW = new THREE.Mesh(new THREE.PlaneGeometry(58, 5.2), roadMat);
        roadEW.rotation.x = -Math.PI / 2; roadEW.position.y = 0.025; roadEW.receiveShadow = true;
        this.scene.add(roadNS, roadEW);

        // 3. Central Voting Plaza & Antique Brass Tribunal Ring
        const plaza = new THREE.Mesh(
            new THREE.CylinderGeometry(10.8, 11.4, 0.36, 40),
            new THREE.MeshStandardMaterial({ map: this.tex.cobblePlaza, color: 0x9b929d, roughness: 0.86, metalness: 0.1 })
        );
        plaza.position.y = 0.18;
        plaza.receiveShadow = true;
        this.scene.add(plaza);

        const brassMat = new THREE.MeshStandardMaterial({ color: 0xc9a461, roughness: 0.35, metalness: 0.78 });
        const outerRing = new THREE.Mesh(new THREE.TorusGeometry(10.65, 0.11, 10, 48), brassMat);
        outerRing.rotation.x = Math.PI / 2; outerRing.position.y = 0.38;
        const innerRing = new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.08, 10, 36), brassMat);
        innerRing.rotation.x = Math.PI / 2; innerRing.position.y = 0.42;
        this.scene.add(outerRing, innerRing);

        // Central Tribunal Altar / Brazier
        const altar = new THREE.Mesh(
            new THREE.CylinderGeometry(1.7, 2.2, 0.85, 8),
            new THREE.MeshStandardMaterial({ map: this.tex.stone, color: 0x625a63, roughness: 0.82 })
        );
        altar.position.y = 0.62; altar.castShadow = true; altar.receiveShadow = true;
        this.scene.add(altar);

        // Central Iron Tribunal Cage (lowers during DEFENSE & VERDICT!)
        this.ironCageGroup = new THREE.Group();
        const ironMat = new THREE.MeshStandardMaterial({ color: 0x2a272d, roughness: 0.42, metalness: 0.82 });
        const cageTop = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.08, 8, 24), ironMat);
        cageTop.rotation.x = Math.PI / 2; cageTop.position.y = 4.6;
        const cageBot = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.08, 8, 24), ironMat);
        cageBot.rotation.x = Math.PI / 2; cageBot.position.y = 0.5;
        this.ironCageGroup.add(cageTop, cageBot);
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 4.15, 6), ironMat);
            bar.position.set(Math.cos(a) * 2.1, 2.55, Math.sin(a) * 2.1);
            this.ironCageGroup.add(bar);
        }
        this.ironCageGroup.position.y = 14; // Hidden up above until trial
        this.ironCageGroup.visible = false;
        this.scene.add(this.ironCageGroup);

        // 4. Gothic Village Houses with glowing windows & smoking chimneys
        const wallMat = new THREE.MeshStandardMaterial({ map: this.tex.timber, color: 0x8f827c, roughness: 0.88 });
        const baseMat = new THREE.MeshStandardMaterial({ map: this.tex.stone, color: 0x6f6870, roughness: 0.9 });
        const roofMat = new THREE.MeshStandardMaterial({ map: this.tex.slate, color: 0x5c6478, roughness: 0.78 });

        this.chimneyTips = [];
        for (const h of VILLAGE_HOUSES) {
            const g = new THREE.Group();
            g.position.set(h.x, 0, h.z);
            g.rotation.y = h.rot;

            const foundation = new THREE.Mesh(new THREE.BoxGeometry(h.w + 0.3, 1.1, h.d + 0.3), baseMat);
            foundation.position.y = 0.55; foundation.castShadow = true; foundation.receiveShadow = true;
            g.add(foundation);

            const body = new THREE.Mesh(new THREE.BoxGeometry(h.w, h.h, h.d), wallMat);
            body.position.y = 1.1 + h.h / 2; body.castShadow = true; body.receiveShadow = true;
            g.add(body);

            // Pitched low-poly gothic roof (4-sided pyramid stretched)
            const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(h.w, h.d) * 0.78, h.roofH, 4), roofMat);
            roof.rotation.y = Math.PI / 4;
            roof.position.y = 1.1 + h.h + h.roofH / 2 - 0.1;
            roof.castShadow = true;
            g.add(roof);

            // Glowing front windows
            const winMat = new THREE.MeshStandardMaterial({
                color: 0xffc670, emissive: 0xd48b2c, emissiveIntensity: 1.35, roughness: 0.3
            });
            for (const wx of [-h.w * 0.24, h.w * 0.24]) {
                const win = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 1.35), winMat.clone());
                win.position.set(wx, 1.1 + h.h * 0.54, h.d / 2 + 0.03);
                win.userData.phaseOff = Math.random() * 6.28;
                g.add(win);
                this.windowMeshes.push(win);
            }

            if (h.chimney) {
                const ch = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.4, 0.75), baseMat);
                ch.position.set(h.w * 0.26, 1.1 + h.h + h.roofH * 0.55, -h.d * 0.18);
                ch.castShadow = true;
                g.add(ch);
                const worldTip = new THREE.Vector3(h.w * 0.26, 1.1 + h.h + h.roofH * 0.55 + 1.35, -h.d * 0.18);
                worldTip.applyAxisAngle(new THREE.Vector3(0, 1, 0), h.rot).add(g.position);
                this.chimneyTips.push(worldTip);
            }
            this.scene.add(g);
        }

        // 5. Watchtower with sweeping nocturnal searchlight
        const tower = new THREE.Group();
        tower.position.set(WATCHTOWER_POS.x, 0, WATCHTOWER_POS.z);
        const tBase = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.3, 13.5, 8), baseMat);
        tBase.position.y = 6.75; tBase.castShadow = true; tBase.receiveShadow = true;
        const tDeck = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 2.9, 1.5, 8), wallMat);
        tDeck.position.y = 14.0; tDeck.castShadow = true;
        const tSpire = new THREE.Mesh(new THREE.ConeGeometry(3.5, 5.8, 8), roofMat);
        tSpire.position.y = 17.6; tSpire.castShadow = true;
        const tLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 1.2, 8), new THREE.MeshBasicMaterial({ color: 0xf4c772 }));
        tLantern.position.y = 14.3;
        tower.add(tBase, tDeck, tSpire, tLantern);

        // Sweeping searchlight beam from watchtower
        this.watchPivot = new THREE.Group();
        this.watchPivot.position.set(0, 14.2, 0);
        const beamGeo = new THREE.ConeGeometry(5.5, 30, 16, 1, true);
        beamGeo.translate(0, -15, 0);
        beamGeo.rotateX(Math.PI / 2.65);
        this.watchBeamMat = new THREE.MeshBasicMaterial({
            color: 0xe6c88a, transparent: true, opacity: 0.085,
            side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending
        });
        this.watchPivot.add(new THREE.Mesh(beamGeo, this.watchBeamMat));
        tower.add(this.watchPivot);
        this.scene.add(tower);

        // 6. Cursed Cemetery with gravestones, iron posts & dynamic victim graves
        this.cemeteryGroup = new THREE.Group();
        const graveStoneMat = new THREE.MeshStandardMaterial({ map: this.tex.stone, color: 0x6c6b75, roughness: 0.92 });
        for (const gr of CEMETERY_ZONE.graves) {
            this.cemeteryGroup.add(this._makeGravestone(gr.x, gr.z, gr.rot, gr.cross, graveStoneMat));
        }
        // Small cemetery crypt mausoleum
        const crypt = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 4.8), graveStoneMat);
        crypt.position.set(27.5, 1.6, 18.8); crypt.rotation.y = -0.35; crypt.castShadow = true;
        const cryptRoof = new THREE.Mesh(new THREE.ConeGeometry(3.5, 2.2, 4), roofMat);
        cryptRoof.position.set(27.5, 4.3, 18.8); cryptRoof.rotation.y = Math.PI / 4 - 0.35;
        this.cemeteryGroup.add(crypt, cryptRoof);
        this.scene.add(this.cemeteryGroup);

        // 7. Flickering Streetlamps
        const postMat = new THREE.MeshStandardMaterial({ color: 0x1b191f, roughness: 0.5, metalness: 0.78 });
        STREET_LAMPS.forEach((lp, idx) => {
            const lg = new THREE.Group();
            lg.position.set(lp.x, 0, lp.z);
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 4.6, 6), postMat);
            pole.position.y = 2.3; pole.castShadow = true;
            const head = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), new THREE.MeshBasicMaterial({ color: 0xffd27d }));
            head.position.y = 4.7;
            const cap = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.35, 6), postMat);
            cap.position.y = 5.05;
            lg.add(pole, head, cap);
            this.lampHalos.push(head);

            // Place point lights on key plaza lamps for fast mobile perf
            if (idx < 4) {
                const pt = new THREE.PointLight(0xf3b25a, 2.6, 17, 1.6);
                pt.position.set(0, 4.5, 0);
                pt.userData.baseInt = 2.6;
                pt.userData.seed = idx * 1.7 + 0.5;
                lg.add(pt);
                this.lampLights.push(pt);
            }
            this.scene.add(lg);
        });

        // 8. Swaying Low-Poly Gothic Trees
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x241a17, roughness: 0.95 });
        const leafMat = new THREE.MeshStandardMaterial({ color: 0x131d19, roughness: 0.92 });
        VILLAGE_TREES.forEach((tr, i) => {
            const tg = new THREE.Group();
            tg.position.set(tr.x, 0, tr.z);
            tg.scale.setScalar(tr.s);
            const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 3.2, 6), trunkMat);
            trunk.position.y = 1.6; trunk.castShadow = true;
            const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4.4, 7), leafMat);
            c1.position.y = 4.6; c1.castShadow = true;
            const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.4, 7), leafMat);
            c2.position.y = 6.7;
            tg.add(trunk, c1, c2);
            tg.userData.seed = i * 0.9;
            this.treeGroups.push(tg);
            this.scene.add(tg);
        });

        // 9. Atmospheric Drifting Mist & Chimney Smoke Particles
        this._buildAtmosphericParticles();

        // 10. Group holding dynamic 3D player pedestals
        this.playersGroup = new THREE.Group();
        this.scene.add(this.playersGroup);
    }

    _makeGravestone(x, z, rot, isCross, mat) {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        g.rotation.y = rot;
        if (isCross) {
            const v = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.8, 0.16), mat); v.position.y = 0.9;
            const h = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.2, 0.16), mat); h.position.y = 1.3;
            g.add(v, h);
        } else {
            const slab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.45, 0.22), mat); slab.position.y = 0.72;
            const top = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.22, 10), mat);
            top.rotation.x = Math.PI / 2; top.position.y = 1.45;
            g.add(slab, top);
        }
        return g;
    }

    _buildAtmosphericParticles() {
        // Floating embers & mist motes
        const count = 140;
        const pos = new Float32Array(count * 3);
        for (let i = 0; i < count; i++) {
            pos[i * 3]     = (Math.random() - 0.5) * 62;
            pos[i * 3 + 1] = 0.5 + Math.random() * 14;
            pos[i * 3 + 2] = (Math.random() - 0.5) * 62;
        }
        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        this.mistMat = new THREE.PointsMaterial({ color: 0xc9a461, size: 0.22, transparent: true, opacity: 0.45 });
        this.mistPoints = new THREE.Points(geo, this.mistMat);
        this.scene.add(this.mistPoints);

        // Chimney smoke spheres (lightweight procedural low-poly puffs)
        const smokeMat = new THREE.MeshBasicMaterial({ color: 0x3b3d48, transparent: true, opacity: 0.22, depthWrite: false });
        const smokeGeo = new THREE.DodecahedronGeometry(0.48, 0);
        this.chimneyTips.forEach((tip, ci) => {
            for (let k = 0; k < 3; k++) {
                const puff = new THREE.Mesh(smokeGeo, smokeMat.clone());
                puff.userData = { origin: tip.clone(), life: (k / 3) + ci * 0.17 };
                this.scene.add(puff);
                this.smokeParticles.push(puff);
            }
        });
    }

    _buildSpecialRoleFX() {
        // 1. Prowling Mafia Shadow Figure (appears during NIGHT_MAFIA)
        this.mafiaShadow = new THREE.Group();
        const cloakMat = new THREE.MeshStandardMaterial({ color: 0x090609, roughness: 0.9 });
        const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.5, 8), cloakMat);
        cloak.position.y = 1.25;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), cloakMat);
        head.position.y = 2.65;
        const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.36, 0.55, 10), cloakMat);
        hat.position.y = 3.05;
        const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2233 });
        const e1 = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), eyeMat); e1.position.set(-0.11, 2.68, 0.28);
        const e2 = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), eyeMat); e2.position.set( 0.11, 2.68, 0.28);
        this.mafiaShadow.add(cloak, head, hat, e1, e2);
        this.mafiaShadow.visible = false;
        this.scene.add(this.mafiaShadow);

        // 2. Doctor Protective Blue Aura Ring
        this.doctorAura = new THREE.Group();
        const auraMat = new THREE.MeshBasicMaterial({ color: 0x4cc9f0, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
        const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.06, 8, 32), auraMat);
        ring1.rotation.x = Math.PI / 2; ring1.position.y = 0.6;
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 3.2, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x4cc9f0, transparent: true, opacity: 0.16, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
        cyl.position.y = 1.9;
        this.doctorAura.add(ring1, cyl);
        this.doctorAura.visible = false;
        this.scene.add(this.doctorAura);

        // 3. Detective Focused Search Cone & Scanning Lens Ring
        this.detectiveBeam = new THREE.Group();
        const scanCone = new THREE.Mesh(
            new THREE.ConeGeometry(1.8, 12, 20, 1, true),
            new THREE.MeshBasicMaterial({ color: 0xf4c772, transparent: true, opacity: 0.14, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        scanCone.position.y = 6.2;
        const lensRing = new THREE.Mesh(
            new THREE.TorusGeometry(1.45, 0.055, 8, 32),
            new THREE.MeshBasicMaterial({ color: 0xffd584, transparent: true, opacity: 0.8 })
        );
        lensRing.rotation.x = Math.PI / 2; lensRing.position.y = 1.8;
        this.detectiveBeam.add(scanCone, lensRing);
        this.detectiveBeam.visible = false;
        this.scene.add(this.detectiveBeam);
    }

    _getAvatarTexture(avatarId) {
        const key = avatarId || 'plague';
        if (!this.textureCache.has(key)) {
            const t = new THREE.TextureLoader().load(`assets/av-${key}.jpg`);
            t.colorSpace = THREE.SRGBColorSpace;
            this.textureCache.set(key, t);
        }
        return this.textureCache.get(key);
    }

    /**
     * Sync 3D Player Monuments around the Central Voting Plaza
     */
    syncPlayers(players = [], { selectedUid = null, accusedUid = null, voteCounts = {}, mafiaTargets = new Set(), myUid = null, selectable = false } = {}) {
        if (!this.active) return;

        // Clear old hit references
        this.playerHitMeshes = [];
        const activeUids = new Set(players.map(p => p.uid));

        // Remove departed players
        for (const [uid, entry] of this.playerNodes.entries()) {
            if (!activeUids.has(uid)) {
                this.playersGroup.remove(entry.group);
                this.playerNodes.delete(uid);
            }
        }

        const n = Math.max(1, players.length);
        const radius = n > 8 ? 8.9 : 7.8;

        players.forEach((p, idx) => {
            const angle = (idx / n) * Math.PI * 2 - Math.PI / 2;
            const px = Math.cos(angle) * radius;
            const pz = Math.sin(angle) * radius;

            // Spawn fresh memorial grave in cemetery when a player dies!
            if (!p.alive && !this.eliminatedSet.has(p.uid)) {
                this.eliminatedSet.add(p.uid);
                this._spawnVictimGrave();
            }

            let entry = this.playerNodes.get(p.uid);
            if (!entry) {
                entry = this._createPlayerTotem(p);
                this.playerNodes.set(p.uid, entry);
                this.playersGroup.add(entry.group);
            }

            const isAccused = accusedUid === p.uid;
            const isSelected = selectedUid === p.uid;
            const isMafiaTarget = mafiaTargets.has(p.uid);
            const votes = voteCounts[p.uid] || 0;

            // Position (move accused to the center Iron Cage during trial!)
            const tx = isAccused ? 0 : px;
            const tz = isAccused ? 0 : pz;
            entry.targetPos.set(tx, isAccused ? 0.5 : 0.36, tz);
            entry.group.lookAt(0, entry.group.position.y + 1.8, 0);

            // Update portrait texture if avatar changed
            if (entry.avatarId !== p.avatarId) {
                entry.avatarId = p.avatarId;
                entry.portraitMat.map = this._getAvatarTexture(p.avatarId);
                entry.portraitMat.needsUpdate = true;
            }

            // Status visual updates
            entry.portraitMat.color.setHex(p.alive ? 0xffffff : 0x554b4e);
            entry.deadCross.visible = !p.alive;
            entry.group.userData = { uid: p.uid, selectable: selectable && p.alive };

            if (isSelected) {
                const col = this.phase === 'NIGHT_DOCTOR' ? 0x4cc9f0 : (this.phase === 'NIGHT_DETECTIVE' ? 0xffd584 : 0xe02838);
                entry.ringMat.color.setHex(col);
                entry.ringMat.opacity = 0.95;
                entry.beacon.visible = true;
                entry.beaconMat.color.setHex(col);
            } else if (isMafiaTarget) {
                entry.ringMat.color.setHex(0xe02838);
                entry.ringMat.opacity = 0.9;
                entry.beacon.visible = true;
                entry.beaconMat.color.setHex(0xe02838);
            } else if (isAccused) {
                entry.ringMat.color.setHex(0xe02838);
                entry.ringMat.opacity = 0.95;
                entry.beacon.visible = true;
                entry.beaconMat.color.setHex(0xe02838);
            } else if (p.uid === myUid) {
                entry.ringMat.color.setHex(0xc9a461);
                entry.ringMat.opacity = 0.72;
                entry.beacon.visible = false;
            } else {
                entry.ringMat.color.setHex(p.alive ? 0x6b6258 : 0x3a1c20);
                entry.ringMat.opacity = p.alive ? 0.35 : 0.25;
                entry.beacon.visible = false;
            }

            // Vote pillar rises cleanly with vote count
            entry.votePillar.visible = votes > 0;
            if (votes > 0) {
                const vh = Math.min(3.2, 0.55 + votes * 0.48);
                entry.votePillar.scale.y = vh;
                entry.votePillar.position.y = 0.5 + vh * 0.5;
            }

            if (selectable && p.alive) {
                this.playerHitMeshes.push(entry.hitMesh);
            }
        });

        // Position Doctor Aura & Detective Beam on selected player
        const selEntry = selectedUid ? this.playerNodes.get(selectedUid) : null;
        this.doctorAura.visible = this.phase === 'NIGHT_DOCTOR' && !!selEntry;
        if (this.doctorAura.visible && selEntry) {
            this.doctorAura.position.copy(selEntry.targetPos);
        }

        this.detectiveBeam.visible = this.phase === 'NIGHT_DETECTIVE' && !!selEntry;
        if (this.detectiveBeam.visible && selEntry) {
            this.detectiveBeam.position.copy(selEntry.targetPos);
        }
    }

    _createPlayerTotem(player) {
        const group = new THREE.Group();
        const pedMat = new THREE.MeshStandardMaterial({ map: this.tex.stone, color: 0x524c56, roughness: 0.85 });
        const frameMat = new THREE.MeshStandardMaterial({ color: 0xc9a461, roughness: 0.38, metalness: 0.75 });

        // Stone pedestal
        const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 1.0, 0.82, 8), pedMat);
        ped.position.y = 0.41; ped.castShadow = true; ped.receiveShadow = true;
        group.add(ped);

        // Framed oil-painted character portrait totem
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.15, 0.14), frameMat);
        frame.position.y = 2.02; frame.castShadow = true;
        group.add(frame);

        const portraitMat = new THREE.MeshStandardMaterial({
            map: this._getAvatarTexture(player.avatarId),
            roughness: 0.45, metalness: 0.08
        });
        const portraitFront = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 1.94), portraitMat);
        portraitFront.position.set(0, 2.02, 0.08);
        const portraitBack = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 1.94), portraitMat);
        portraitBack.rotation.y = Math.PI;
        portraitBack.position.set(0, 2.02, -0.08);
        group.add(portraitFront, portraitBack);

        // Invisible larger click hitbox for easy touch & mouse targeting
        const hitMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(1.15, 1.15, 3.4, 8),
            new THREE.MeshBasicMaterial({ visible: false })
        );
        hitMesh.position.y = 1.7;
        hitMesh.userData.uid = player.uid;
        group.add(hitMesh);

        // Status Halo Ring
        const ringMat = new THREE.MeshBasicMaterial({ color: 0xc9a461, transparent: true, opacity: 0.5, side: THREE.DoubleSide });
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.98, 1.24, 24), ringMat);
        ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06;
        group.add(ring);

        // Overhead selection light beam
        const beaconMat = new THREE.MeshBasicMaterial({ color: 0xe02838, transparent: true, opacity: 0.24, blending: THREE.AdditiveBlending, depthWrite: false });
        const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.9, 6.5, 12, 1, true), beaconMat);
        beacon.position.y = 3.6;
        beacon.visible = false;
        group.add(beacon);

        // Red elimination cross
        const deadCross = new THREE.Group();
        const xMat = new THREE.MeshBasicMaterial({ color: 0xc82834 });
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 0.06), xMat); b1.rotation.z = Math.PI / 4;
        const b2 = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 0.06), xMat); b2.rotation.z = -Math.PI / 4;
        deadCross.add(b1, b2);
        deadCross.position.set(0, 2.02, 0.12);
        deadCross.visible = false;
        group.add(deadCross);

        // Rising vote pillar beside pedestal
        const votePillar = new THREE.Mesh(
            new THREE.CylinderGeometry(0.18, 0.22, 1, 8),
            new THREE.MeshBasicMaterial({ color: 0xe02838, transparent: true, opacity: 0.78 })
        );
        votePillar.position.set(1.15, 1.0, 0);
        votePillar.visible = false;
        group.add(votePillar);

        return {
            group, hitMesh, portraitMat, ringMat, beacon, beaconMat, deadCross, votePillar,
            avatarId: player.avatarId,
            targetPos: new THREE.Vector3(0, 0.36, 0)
        };
    }

    _spawnVictimGrave() {
        const idx = this.victimGravesCount++;
        const gx = CEMETERY_ZONE.centerX - 3.5 + (idx % 4) * 2.2;
        const gz = CEMETERY_ZONE.centerZ - 5.5 - Math.floor(idx / 4) * 2.4;
        const mat = new THREE.MeshStandardMaterial({ map: this.tex.stone, color: 0x7c464d, roughness: 0.88 });
        this.cemeteryGroup.add(this._makeGravestone(gx, gz, (Math.random() - 0.5) * 0.3, true, mat));
    }

    /**
     * Phase-Driven 3D Cinematography, Lighting & Atmosphere
     */
    setPhase(phase, { winner = null, accusedUid = null } = {}) {
        this.phase = phase;
        this.winner = winner;
        if (!this.active) return;

        // Show / hide Iron Tribunal Cage
        const cageActive = phase === 'DEFENSE' || phase === 'VERDICT';
        this.ironCageGroup.visible = cageActive;
        this.ironCageTargetY = cageActive ? 0.38 : 14;

        // Mafia prowling shadow figure
        this.mafiaShadow.visible = phase === 'NIGHT_MAFIA' || (phase === 'GAME_OVER' && winner === 'mafia');

        // Default night palette
        let sky = 0x070a14, fog = 0x0b101d, fogDensity = 0.022;
        let keyColor = 0x9ab4e8, keyInt = 1.1, hemiInt = 0.55;
        let moodColor = 0xc9a461, moodInt = 1.2, moonColor = 0xe8e0d0;
        let winEmissive = 0xd48b2c, winInt = 1.35;

        if (phase === 'HOME' || phase === 'LOBBY') {
            this._setCameraTarget(0.35, 1.06, 31, 0, 2.5, -2, 0.055);
        } else if (phase === 'ROLE_REVEAL') {
            fogDensity = 0.028;
            this._setCameraTarget(0.0, 1.15, 20, 0, 2.2, 0, 0.03);
        } else if (phase === 'NIGHT_START') {
            sky = 0x04060d; fog = 0x060912; fogDensity = 0.034; keyInt = 0.65; hemiInt = 0.35;
            this._setCameraTarget(0.65, 1.02, 29, 0, 2.4, -3, 0.04);
        } else if (phase === 'NIGHT_MAFIA') {
            sky = 0x160509; fog = 0x1d070c; fogDensity = 0.032;
            keyColor = 0xd63644; keyInt = 1.15; moodColor = 0xe02838; moodInt = 2.8; moonColor = 0xd92634;
            winEmissive = 0x9e1b24; winInt = 0.85;
            this._setCameraTarget(-0.45, 1.12, 22, 0, 2.0, 0, 0.025);
        } else if (phase === 'NIGHT_DOCTOR') {
            sky = 0x05101c; fog = 0x071828; fogDensity = 0.028;
            keyColor = 0x5cc8ff; keyInt = 1.25; moodColor = 0x4cc9f0; moodInt = 2.6; moonColor = 0xc8ecff;
            winEmissive = 0x4cc9f0; winInt = 1.1;
            this._setCameraTarget(0.45, 1.05, 22, 0, 2.0, 0, 0.02);
        } else if (phase === 'NIGHT_DETECTIVE') {
            sky = 0x0b0c12; fog = 0x11121a; fogDensity = 0.026;
            keyColor = 0xf2c572; keyInt = 1.2; moodColor = 0xffd584; moodInt = 2.5;
            this._setCameraTarget(0.15, 0.98, 21.5, 0, 2.0, 0, 0.02);
        } else if (phase === 'DISCUSSION') {
            // Golden-rose Dawn sunrise!
            sky = 0x241d29; fog = 0x382a34; fogDensity = 0.015;
            keyColor = 0xffb88c; keyInt = 1.85; hemiInt = 0.88;
            moodColor = 0xf2c572; moodInt = 1.5; moonColor = 0xffd8a8;
            winEmissive = 0xffd28a; winInt = 0.5;
            this._setCameraTarget(0.0, 1.0, 25, 0, 2.0, 0, 0.018);
        } else if (phase === 'VOTING' || phase === 'VOTE_REVEAL') {
            sky = 0x1b1521; fog = 0x271e2b; fogDensity = 0.017;
            keyColor = 0xe8b57d; keyInt = 1.65; hemiInt = 0.78;
            moodColor = 0xc9a461; moodInt = 2.1;
            this._setCameraTarget(0.0, 0.84, 23.5, 0, 1.6, 0, 0.012);
        } else if (phase === 'DEFENSE' || phase === 'VERDICT') {
            sky = 0x13080d; fog = 0x1b0b12; fogDensity = 0.024;
            keyColor = 0xe05560; keyInt = 1.45; moodColor = 0xe02838; moodInt = 3.2;
            this._setCameraTarget(0.12, 1.18, 12.2, 0, 2.3, 0, 0.02);
        } else if (phase === 'GAME_OVER') {
            if (winner === 'mafia') {
                sky = 0x1c0509; fog = 0x26080e; fogDensity = 0.026;
                keyColor = 0xe02838; keyInt = 1.4; moodColor = 0xe02838; moodInt = 3.2; moonColor = 0xe02838;
                this._setCameraTarget(0.4, 1.02, 26, 0, 5.5, -10, 0.14);
            } else {
                sky = 0x2c3c54; fog = 0x455873; fogDensity = 0.011;
                keyColor = 0xffe4b8; keyInt = 2.2; hemiInt = 1.1; moodColor = 0xf4c772; moodInt = 1.8; moonColor = 0xfff2d6;
                this._setCameraTarget(-0.3, 0.96, 28, 0, 3.0, -4, 0.1);
            }
        }

        this.scene.background.setHex(sky);
        this.scene.fog.color.setHex(fog);
        this.scene.fog.density = this.fxEnabled ? fogDensity : fogDensity * 0.4;
        this.keyLight.color.setHex(keyColor);
        this.keyLight.intensity = keyInt;
        this.hemiLight.intensity = hemiInt;
        this.moodLight.color.setHex(moodColor);
        this.moodLight.intensity = moodInt;
        this.moonMat.color.setHex(moonColor);
        this.mistMat.color.setHex(moodColor);

        this.windowMeshes.forEach(w => {
            w.material.emissive.setHex(winEmissive);
            w.material.emissiveIntensity = winInt;
        });
    }

    /**
     * Short respectful cinematic focus when a player is eliminated
     */
    playEliminationCinematic(victimUid) {
        if (!this.active) return;
        const entry = this.playerNodes.get(victimUid);
        if (entry) {
            this.orbit.targetLookAt.copy(entry.targetPos).add(new THREE.Vector3(0, 1.8, 0));
            this.orbit.targetRadius = 11.5;
            this.orbit.targetPhi = 1.14;
            this.cinematicLockUntil = performance.now() + 2600;
        }
        this.triggerLightning();
    }

    triggerLightning() {
        if (!this.active || !this.fxEnabled || this.reducedMotion) return;
        this.lightningIntensity = 4.2;
    }

    resetCamera() {
        this.orbit.lastInteractionAt = 0;
        this.setPhase(this.phase, { winner: this.winner });
    }

    setQuality(level = 'medium') {
        this.quality = level;
        if (!this.active || !this.renderer) return;
        const dpr = level === 'high' ? 2 : (level === 'low' ? 1 : 1.5);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dpr));
        this.renderer.shadowMap.enabled = level !== 'low';
        if (this.mistPoints) this.mistPoints.visible = this.fxEnabled && level !== 'low';
        this.lampLights.forEach((l, i) => { l.visible = level === 'high' || (level === 'medium' && i < 2); });
    }

    setFxEnabled(enabled) {
        this.fxEnabled = !!enabled;
        if (!this.active) return;
        if (this.mistPoints) this.mistPoints.visible = this.fxEnabled && this.quality !== 'low';
        this.smokeParticles.forEach(s => { s.visible = this.fxEnabled; });
        this.setPhase(this.phase, { winner: this.winner });
    }

    setReducedMotion(val) {
        this.reducedMotion = !!val;
    }

    _setCameraTarget(theta, phi, radius, lx, ly, lz, autoSpeed = 0.03) {
        this.orbit.targetTheta = theta;
        this.orbit.targetPhi = phi;
        this.orbit.targetRadius = radius;
        this.orbit.targetLookAt.set(lx, ly, lz);
        this.orbit.autoOrbitSpeed = autoSpeed;
    }

    _bindInput() {
        const el = this.renderer.domElement;

        const onDown = (e) => {
            if (e.touches && e.touches.length === 2) {
                const dx = e.touches[0].clientX - e.touches[1].clientX;
                const dy = e.touches[0].clientY - e.touches[1].clientY;
                this.drag.pinchDist = Math.hypot(dx, dy);
                return;
            }
            const pt = e.touches ? e.touches[0] : e;
            this.drag.down = true;
            this.drag.moved = false;
            this.drag.x = pt.clientX;
            this.drag.y = pt.clientY;
            this.orbit.userInteracting = true;
        };

        const onMove = (e) => {
            if (e.touches && e.touches.length === 2) {
                const dx = e.touches[0].clientX - e.touches[1].clientX;
                const dy = e.touches[0].clientY - e.touches[1].clientY;
                const dist = Math.hypot(dx, dy);
                if (this.drag.pinchDist > 0) {
                    const delta = (this.drag.pinchDist - dist) * 0.05;
                    this.orbit.targetRadius = Math.max(9, Math.min(46, this.orbit.targetRadius + delta));
                }
                this.drag.pinchDist = dist;
                return;
            }
            if (!this.drag.down) return;
            const pt = e.touches ? e.touches[0] : e;
            const dx = pt.clientX - this.drag.x;
            const dy = pt.clientY - this.drag.y;
            if (Math.abs(dx) > 4 || Math.abs(dy) > 4) this.drag.moved = true;
            this.drag.x = pt.clientX;
            this.drag.y = pt.clientY;
            this.orbit.targetTheta -= dx * 0.0055;
            this.orbit.targetPhi = Math.max(0.45, Math.min(1.36, this.orbit.targetPhi - dy * 0.0045));
            this.orbit.lastInteractionAt = performance.now();
        };

        const onUp = (e) => {
            if (this.drag.down && !this.drag.moved) {
                const pt = e.changedTouches ? e.changedTouches[0] : e;
                this._handlePick(pt.clientX, pt.clientY);
            }
            this.drag.down = false;
            this.drag.pinchDist = 0;
            this.orbit.userInteracting = false;
        };

        const onWheel = (e) => {
            this.orbit.targetRadius = Math.max(9, Math.min(46, this.orbit.targetRadius + e.deltaY * 0.015));
            this.orbit.lastInteractionAt = performance.now();
        };

        el.addEventListener('mousedown', onDown);
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onUp);
        el.addEventListener('wheel', onWheel, { passive: true });
        el.addEventListener('touchstart', onDown, { passive: true });
        el.addEventListener('touchmove', onMove, { passive: true });
        el.addEventListener('touchend', onUp, { passive: true });

        this._onResize = () => {
            if (!this.active) return;
            const w = this.container.clientWidth || window.innerWidth;
            const h = this.container.clientHeight || window.innerHeight;
            this.camera.aspect = w / h;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(w, h);
        };
        window.addEventListener('resize', this._onResize);
    }

    _handlePick(clientX, clientY) {
        if (!this.playerHitMeshes.length) return;
        const rect = this.renderer.domElement.getBoundingClientRect();
        this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
        this.raycaster.setFromCamera(this.pointer, this.camera);
        const hits = this.raycaster.intersectObjects(this.playerHitMeshes, false);
        if (hits.length > 0 && hits[0].object?.userData?.uid) {
            this.onSelectPlayer(hits[0].object.userData.uid);
        }
    }

    _animate() {
        if (!this.active) return;
        this.rafId = requestAnimationFrame(() => this._animate());
        if (document.hidden) return;

        const dt = Math.min(this.clock.getDelta(), 0.06);
        this.elapsed += dt;
        const motionScale = this.reducedMotion ? 0.12 : 1;

        // 1. Smooth Camera Orbit Interpolation
        if (!this.orbit.userInteracting && performance.now() - this.orbit.lastInteractionAt > 4000) {
            this.orbit.targetTheta += this.orbit.autoOrbitSpeed * dt * motionScale;
        }
        const damp = Math.min(1, dt * 4.5);
        this.orbit.theta  += (this.orbit.targetTheta  - this.orbit.theta)  * damp;
        this.orbit.phi    += (this.orbit.targetPhi    - this.orbit.phi)    * damp;
        this.orbit.radius += (this.orbit.targetRadius - this.orbit.radius) * damp;
        this.orbit.lookAt.lerp(this.orbit.targetLookAt, damp);

        const sway = this.reducedMotion ? 0 : Math.sin(this.elapsed * 0.65) * 0.12;
        const cx = this.orbit.lookAt.x + Math.sin(this.orbit.theta) * Math.sin(this.orbit.phi) * this.orbit.radius;
        const cy = this.orbit.lookAt.y + Math.cos(this.orbit.phi) * this.orbit.radius + sway;
        const cz = this.orbit.lookAt.z + Math.cos(this.orbit.theta) * Math.sin(this.orbit.phi) * this.orbit.radius;
        this.camera.position.set(cx, Math.max(2.2, cy), cz);
        this.camera.lookAt(this.orbit.lookAt);

        // 2. Smooth Player Pedestal positioning & floating
        for (const entry of this.playerNodes.values()) {
            entry.group.position.lerp(entry.targetPos, Math.min(1, dt * 6));
        }

        // 3. Iron Tribunal Cage drop animation
        if (this.ironCageGroup.visible && typeof this.ironCageTargetY === 'number') {
            this.ironCageGroup.position.y += (this.ironCageTargetY - this.ironCageGroup.position.y) * Math.min(1, dt * 4.5);
        }

        // 4. Watchtower sweeping searchlight
        if (this.watchPivot) {
            this.watchPivot.rotation.y = Math.sin(this.elapsed * 0.42 * motionScale) * 1.15;
        }

        // 5. Flickering streetlamps & subtle window glow
        this.lampLights.forEach(l => {
            l.intensity = l.userData.baseInt + Math.sin(this.elapsed * 6.5 + l.userData.seed) * 0.28 * motionScale;
        });

        // 6. Swaying trees
        if (!this.reducedMotion) {
            this.treeGroups.forEach(t => {
                t.rotation.z = Math.sin(this.elapsed * 1.1 + t.userData.seed) * 0.032;
            });
        }

        // 7. Rising chimney smoke & floating mist
        if (this.fxEnabled && !this.reducedMotion) {
            this.smokeParticles.forEach(p => {
                p.userData.life = (p.userData.life + dt * 0.22) % 1;
                const l = p.userData.life;
                p.position.set(
                    p.userData.origin.x + Math.sin(l * 5 + this.elapsed) * 0.65,
                    p.userData.origin.y + l * 4.8,
                    p.userData.origin.z + l * 1.1
                );
                p.scale.setScalar(0.55 + l * 1.35);
                p.material.opacity = Math.sin(l * Math.PI) * 0.24;
            });

            if (this.mistPoints && this.mistPoints.visible) {
                this.mistPoints.rotation.y += dt * 0.025;
            }
        }

        // 8. Prowling Mafia Shadow, Doctor Aura Pulse & Detective Scan Ring
        if (this.mafiaShadow.visible) {
            const ma = this.elapsed * 0.65;
            this.mafiaShadow.position.set(Math.cos(ma) * 13.5, 0.05, Math.sin(ma) * 13.5);
            this.mafiaShadow.rotation.y = -ma;
        }
        if (this.doctorAura.visible) {
            this.doctorAura.rotation.y += dt * 1.4;
            const s = 1 + Math.sin(this.elapsed * 4.2) * 0.08;
            this.doctorAura.scale.set(s, 1, s);
        }
        if (this.detectiveBeam.visible) {
            this.detectiveBeam.rotation.y -= dt * 1.8;
        }

        // 9. Ambient Night Lightning Decay
        if (this.lightningIntensity > 0.02) {
            this.lightningIntensity *= Math.pow(0.06, dt);
            this.lightningLight.intensity = this.lightningIntensity;
        } else {
            this.lightningLight.intensity = 0;
        }

        if (this.fxEnabled && !this.reducedMotion && this.phase.startsWith('NIGHT_') && this.elapsed > this.nextLightningAt) {
            this.nextLightningAt = this.elapsed + 14 + Math.random() * 14;
            this.triggerLightning();
        }

        this.renderer.render(this.scene, this.camera);
    }

    destroy() {
        this.active = false;
        if (this.rafId) cancelAnimationFrame(this.rafId);
        if (this._onResize) window.removeEventListener('resize', this._onResize);
        if (this.renderer) {
            this.renderer.dispose();
            this.renderer.domElement?.remove();
        }
    }
}
