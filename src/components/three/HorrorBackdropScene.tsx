import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { audioEngine } from '../../services/audioEngine';

interface HorrorBackdropSceneProps {
  isDayMode: boolean;
  reducedMotion: boolean;
  lowPerf: boolean;
  lightningNonce: number;
}

interface ZombieRig {
  root: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  head: THREE.Group;
  torso: THREE.Group;
  dir: number;
  speed: number;
  stride: number;
  strideRate: number;
  baseY: number;
  zDepth: number;
  twitchSeed: number;
}

interface BoltInstance {
  group: THREE.Group;
  life: number;
  decay: number;
  originX: number;
}

function createZombieRig(scale: number, zDepth: number, darkShade: number): ZombieRig {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({
    color: darkShade,
    roughness: 0.92,
    metalness: 0.08,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2238 });

  // Torso (hunched forward)
  const torso = new THREE.Group();
  torso.position.set(0, 1.05, 0);
  torso.rotation.z = -0.34;
  const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.72, 0.24), bodyMat);
  torsoMesh.position.y = 0.34;
  torso.add(torsoMesh);

  // Tattered cloth hanging behind
  const rag = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.56, 4), bodyMat);
  rag.position.set(-0.14, 0.08, 0);
  rag.rotation.z = 0.32;
  torso.add(rag);

  // Head + glowing red eyes
  const head = new THREE.Group();
  head.position.set(0.14, 0.78, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 8), bodyMat);
  skull.scale.set(1.05, 1.15, 0.95);
  head.add(skull);

  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), eyeMat);
  eyeL.position.set(0.15, 0.03, 0.07);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.036, 6, 6), eyeMat);
  eyeR.position.set(0.15, 0.03, -0.07);
  head.add(eyeL, eyeR);
  torso.add(head);

  // Outstretched clawing arms
  const makeArm = (zOff: number) => {
    const arm = new THREE.Group();
    arm.position.set(0.08, 0.62, zOff);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.11, 0.11), bodyMat);
    upper.position.x = 0.3;
    arm.add(upper);
    const claw = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 4), bodyMat);
    claw.rotation.z = -Math.PI / 2;
    claw.position.x = 0.68;
    arm.add(claw);
    return arm;
  };
  const leftArm = makeArm(0.16);
  const rightArm = makeArm(-0.16);
  torso.add(leftArm, rightArm);
  root.add(torso);

  // Articulated legs
  const makeLeg = (zOff: number) => {
    const leg = new THREE.Group();
    leg.position.set(0, 1.05, zOff);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.14), bodyMat);
    thigh.position.y = -0.28;
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.52, 0.12), bodyMat);
    shin.position.set(-0.06, -0.78, 0);
    shin.rotation.z = 0.18;
    leg.add(thigh, shin);
    return leg;
  };
  const leftLeg = makeLeg(0.1);
  const rightLeg = makeLeg(-0.1);
  root.add(leftLeg, rightLeg);

  root.scale.setScalar(scale);

  return {
    root,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    head,
    torso,
    dir: Math.random() < 0.5 ? 1 : -1,
    speed: (2.4 + Math.random() * 1.9) * scale,
    stride: Math.random() * Math.PI * 2,
    strideRate: 8.5 + Math.random() * 3.8,
    baseY: -3.25 + (zDepth > 1 ? -0.32 : 0.12),
    zDepth,
    twitchSeed: Math.random() * 100,
  };
}

function buildHauntedManor(): {
  group: THREE.Group;
  windowMats: THREE.MeshBasicMaterial[];
  smokePuffs: THREE.Mesh[];
} {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    color: 0x0b0508,
    roughness: 0.94,
    metalness: 0.14,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x12060a,
    roughness: 0.88,
    metalness: 0.22,
  });

  // Main manor wings
  const mainBody = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.2, 2.8), stoneMat);
  mainBody.position.set(0, 1.6, 0);
  group.add(mainBody);

  const upperFloor = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.9, 2.4), stoneMat);
  upperFloor.position.set(0, 3.8, 0);
  group.add(upperFloor);

  // Main Gothic pitched roof
  const mainRoof = new THREE.Mesh(new THREE.ConeGeometry(3.3, 2.4, 4), roofMat);
  mainRoof.position.set(0, 5.85, 0);
  mainRoof.rotation.y = Math.PI / 4;
  group.add(mainRoof);

  // Tall left spire tower
  const tower = new THREE.Mesh(new THREE.BoxGeometry(1.5, 5.2, 1.5), stoneMat);
  tower.position.set(-2.15, 2.6, 0.2);
  group.add(tower);

  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.1, 4), roofMat);
  spire.position.set(-2.15, 6.7, 0.2);
  spire.rotation.y = Math.PI / 4;
  group.add(spire);

  // Spire cross
  const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.85, 0.08), roofMat);
  crossV.position.set(-2.15, 8.45, 0.2);
  const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 0.08), roofMat);
  crossH.position.set(-2.15, 8.6, 0.2);
  group.add(crossV, crossH);

  // Right chimney + rising dark smoke puffs
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.2, 0.55), stoneMat);
  chimney.position.set(2.1, 4.1, -0.3);
  group.add(chimney);

  const smokePuffs: THREE.Mesh[] = [];
  for (let i = 0; i < 5; i++) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry(0.32 + i * 0.08, 7, 7),
      new THREE.MeshBasicMaterial({
        color: 0x261217,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      })
    );
    puff.position.set(2.1, 5.3 + i * 0.55, -0.3);
    group.add(puff);
    smokePuffs.push(puff);
  }

  // Flickering bloody & amber Gothic windows
  const windowMats: THREE.MeshBasicMaterial[] = [];
  const winPositions: Array<[number, number, number, number, boolean]> = [
    [-1.4, 1.8, 0.56, 0.92, false],
    [0, 1.8, 0.58, 0.96, true],
    [1.4, 1.8, 0.56, 0.92, false],
    [-0.95, 3.85, 0.5, 0.78, true],
    [0.95, 3.85, 0.5, 0.78, false],
    [-2.15, 4.2, 0.45, 0.78, true],
  ];

  winPositions.forEach(([wx, wy, ww, wh, isBlood]) => {
    const mat = new THREE.MeshBasicMaterial({
      color: isBlood ? 0xe0162b : 0xd49a35,
      transparent: true,
      opacity: 0.75,
    });
    windowMats.push(mat);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), mat);
    pane.position.set(wx, wy, 1.42);
    group.add(pane);

    // Dark iron window crossbars
    const barV = new THREE.Mesh(new THREE.BoxGeometry(0.05, wh, 0.04), stoneMat);
    barV.position.set(wx, wy, 1.44);
    const barH = new THREE.Mesh(new THREE.BoxGeometry(ww, 0.05, 0.04), stoneMat);
    barH.position.set(wx, wy, 1.44);
    group.add(barV, barH);
  });

  // Glowing crimson slit in front door
  const doorSlit = new THREE.Mesh(
    new THREE.PlaneGeometry(0.14, 1.15),
    new THREE.MeshBasicMaterial({ color: 0xff2238, transparent: true, opacity: 0.75 })
  );
  doorSlit.position.set(0, 0.62, 1.43);
  group.add(doorSlit);

  // Iron fence posts
  for (let fx = -4.2; fx <= 4.2; fx += 0.6) {
    if (Math.abs(fx) < 0.75) continue;
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 0.06), stoneMat);
    post.position.set(fx, 0.45, 2.2);
    group.add(post);
  }

  return { group, windowMats, smokePuffs };
}

function createDeadTree(scale: number): THREE.Group {
  const tree = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x080305, roughness: 0.95 });
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.22, 3.2, 6), mat);
  trunk.position.y = 1.6;
  tree.add(trunk);

  const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.09, 1.8, 5), mat);
  b1.position.set(-0.55, 2.8, 0);
  b1.rotation.z = 0.68;
  const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.08, 1.6, 5), mat);
  b2.position.set(0.5, 2.6, 0.1);
  b2.rotation.z = -0.62;
  const b3 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.06, 1.2, 5), mat);
  b3.position.set(0.15, 3.4, -0.1);
  b3.rotation.z = -0.24;
  tree.add(b1, b2, b3);
  tree.scale.setScalar(scale);
  return tree;
}

function buildForkedBolt(originX: number): BoltInstance {
  const group = new THREE.Group();
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfff5f7,
    transparent: true,
    opacity: 1,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0xe0162b,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const up = new THREE.Vector3(0, 1, 0);
  const addSegment = (a: THREE.Vector3, b: THREE.Vector3, radius: number) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 0.01) return;
    const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
    const quat = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());

    const core = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.85, radius, len, 5), coreMat);
    core.position.copy(mid);
    core.quaternion.copy(quat);
    group.add(core);

    const glow = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 3.1, radius * 3.4, len, 5),
      glowMat
    );
    glow.position.copy(mid);
    glow.quaternion.copy(quat);
    group.add(glow);
  };

  const makeBranch = (
    start: THREE.Vector3,
    endY: number,
    spread: number,
    steps: number,
    depth: number
  ) => {
    let prev = start.clone();
    const dy = (endY - start.y) / steps;
    for (let i = 0; i < steps; i++) {
      const next = new THREE.Vector3(
        prev.x + (Math.random() - 0.5) * spread,
        prev.y + dy * (0.78 + Math.random() * 0.44),
        prev.z
      );
      const radius = depth === 0 ? Math.max(0.022, 0.07 - i * 0.004) : Math.max(0.012, 0.032 - i * 0.004);
      addSegment(prev, next, radius);
      if (depth === 0 && i > 1 && i < steps - 2 && Math.random() < 0.55) {
        const side = (Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random() * 1.4);
        const branchTarget = next.y - 2.3 - Math.random() * 2.1;
        makeBranch(next.clone(), branchTarget, Math.abs(side), 5, 1);
      }
      prev = next;
    }
  };

  makeBranch(new THREE.Vector3(originX, 8.2, -3.5), -3.2, 1.9, 11, 0);
  return { group, life: 1, decay: 2.2 + Math.random() * 0.7, originX };
}

export function HorrorBackdropScene({
  isDayMode,
  reducedMotion,
  lowPerf,
  lightningNonce,
}: HorrorBackdropSceneProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const flashRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const strikeTriggerRef = useRef<(() => void) | null>(null);
  const flagsRef = useRef({ isDayMode, reducedMotion, lowPerf });
  flagsRef.current = { isDayMode, reducedMotion, lowPerf };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !lowPerf,
        alpha: true,
        powerPreference: lowPerf ? 'low-power' : 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0c0407, 0.058);

    const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 80);
    camera.position.set(0, 0.8, 12.5);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPerf ? 1 : 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.replaceChildren(renderer.domElement);

    // Lighting
    const ambient = new THREE.AmbientLight(0x3a1019, 1.15);
    scene.add(ambient);

    const moonLight = new THREE.DirectionalLight(0xb81a2c, 1.65);
    moonLight.position.set(7, 8, 4);
    scene.add(moonLight);

    const houseGlow = new THREE.PointLight(0xe0162b, 3.2, 16);
    houseGlow.position.set(-5.8, -0.5, -2.5);
    scene.add(houseGlow);

    const lightningLight = new THREE.PointLight(0xffdfe5, 0, 40);
    lightningLight.position.set(0, 7, -1);
    scene.add(lightningLight);

    // Ground plane
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(56, 36),
      new THREE.MeshStandardMaterial({ color: 0x070305, roughness: 0.96, metalness: 0.05 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -3.35;
    scene.add(ground);

    // Blood Moon + soft glow halo
    const moonGroup = new THREE.Group();
    const moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(1.18, 24, 24),
      new THREE.MeshBasicMaterial({ color: 0xb8182a, transparent: true, opacity: 0.72 })
    );
    const moonHalo = new THREE.Mesh(
      new THREE.CircleGeometry(3.2, 24),
      new THREE.MeshBasicMaterial({
        color: 0xb80f1e,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      })
    );
    moonHalo.position.z = -0.2;
    moonGroup.add(moonMesh, moonHalo);
    moonGroup.position.set(6.4, 4.3, -10);
    scene.add(moonGroup);

    // Haunted Manor on left ridge (frames the UI cleanly)
    const { group: manor, windowMats, smokePuffs } = buildHauntedManor();
    manor.position.set(-6.4, -3.35, -5.2);
    manor.rotation.y = 0.24;
    scene.add(manor);

    // Graveyard crosses & crooked tombstones
    const graveMat = new THREE.MeshStandardMaterial({ color: 0x0d0609, roughness: 0.95 });
    const gravePositions = [-9.2, -3.1, 2.2, 4.6, 7.2, 9.4];
    gravePositions.forEach((gx, idx) => {
      const g = new THREE.Group();
      if (idx % 2 === 0) {
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.05, 0.12), graveMat));
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.15, 0.12), graveMat);
        arm.position.y = 0.22;
        g.add(arm);
      } else {
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.82, 0.14), graveMat));
      }
      g.position.set(gx, -2.92, -3.4 - (idx % 3) * 0.9);
      g.rotation.z = idx % 2 === 0 ? -0.14 : 0.12;
      scene.add(g);
    });

    // Dead swaying trees
    const trees = [
      { obj: createDeadTree(1.25), x: -10.2, z: -4.2, phase: 0.2 },
      { obj: createDeadTree(0.92), x: -2.4, z: -6.2, phase: 1.7 },
      { obj: createDeadTree(1.18), x: 8.8, z: -4.6, phase: 3.1 },
      { obj: createDeadTree(0.86), x: 5.2, z: -7.1, phase: 4.4 },
    ];
    trees.forEach((t) => {
      t.obj.position.set(t.x, -3.35, t.z);
      scene.add(t.obj);
    });

    // Running Zombies across two depth lanes
    const zombieCount = lowPerf ? 4 : 7;
    const zombies: ZombieRig[] = [];
    for (let i = 0; i < zombieCount; i++) {
      const isClose = i % 3 === 0;
      const zDepth = isClose ? 2.4 + Math.random() * 1.4 : -1.5 - Math.random() * 2.1;
      const scale = isClose ? 1.15 + Math.random() * 0.28 : 0.78 + Math.random() * 0.24;
      const rig = createZombieRig(scale, zDepth, isClose ? 0x070204 : 0x0f0508);
      rig.root.position.set((Math.random() - 0.5) * 22, rig.baseY, zDepth);
      rig.root.scale.x = rig.dir * scale;
      scene.add(rig.root);
      zombies.push(rig);
    }

    // Slanted Storm Rain (LineSegments)
    const rainCount = lowPerf ? 110 : 280;
    const rainPos = new Float32Array(rainCount * 6);
    const rainSpeeds = new Float32Array(rainCount);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 28;
      const ry = (Math.random() - 0.5) * 16;
      const rz = (Math.random() - 0.5) * 12;
      rainPos[i * 6] = rx;
      rainPos[i * 6 + 1] = ry;
      rainPos[i * 6 + 2] = rz;
      rainPos[i * 6 + 3] = rx - 0.16;
      rainPos[i * 6 + 4] = ry - 0.65;
      rainPos[i * 6 + 5] = rz;
      rainSpeeds[i] = 12 + Math.random() * 8;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0xd8c8ce, transparent: true, opacity: 0.2 })
    );
    scene.add(rainLines);

    // Rising Red Embers / Spores
    const emberCount = lowPerf ? 45 : 115;
    const emberPos = new Float32Array(emberCount * 3);
    const emberVel = new Float32Array(emberCount * 2);
    for (let i = 0; i < emberCount; i++) {
      emberPos[i * 3] = (Math.random() - 0.5) * 24;
      emberPos[i * 3 + 1] = (Math.random() - 0.5) * 13;
      emberPos[i * 3 + 2] = (Math.random() - 0.5) * 10;
      emberVel[i * 2] = (Math.random() - 0.5) * 0.4;
      emberVel[i * 2 + 1] = 0.45 + Math.random() * 0.75;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    const embers = new THREE.Points(
      emberGeo,
      new THREE.PointsMaterial({
        color: 0xe0162b,
        size: 0.12,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    scene.add(embers);

    // Forked Lightning Management
    const activeBolts: BoltInstance[] = [];
    let flashPower = 0;
    let nextStrikeAt = Date.now() + 4200;

    const triggerStrike = (playThunder: boolean) => {
      if (flagsRef.current.reducedMotion || document.hidden) return;
      const ox = (Math.random() - 0.5) * 13;
      const bolt = buildForkedBolt(ox);
      scene.add(bolt.group);
      activeBolts.push(bolt);
      lightningLight.position.set(ox, 6.8, -1.5);
      flashPower = 1;

      if (flashRef.current) {
        flashRef.current.classList.remove('flash');
        void flashRef.current.offsetWidth;
        flashRef.current.classList.add('flash');
      }

      zombies.forEach((z) => {
        z.strideRate = Math.min(14.5, z.strideRate + 1.6);
      });

      if (playThunder) audioEngine.thunder();
    };

    strikeTriggerRef.current = () => triggerStrike(false);

    // Subtle pointer parallax
    let targetCamX = 0;
    let targetCamY = 0.8;
    const onPointerMove = (e: PointerEvent) => {
      if (flagsRef.current.reducedMotion) return;
      const nx = e.clientX / Math.max(1, window.innerWidth) - 0.5;
      const ny = e.clientY / Math.max(1, window.innerHeight) - 0.5;
      targetCamX = nx * 0.85;
      targetCamY = 0.8 - ny * 0.45;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      manor.position.x = w < 640 ? 0 : -6.4;
    };
    onResize();
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      const { isDayMode: day, reducedMotion: rm } = flagsRef.current;

      if (rm) {
        renderer.render(scene, camera);
        return;
      }

      elapsed += dt;

      // Camera smooth drift + thunder micro-shudder
      const shakeX = flashPower > 0.35 ? (Math.random() - 0.5) * 0.16 * flashPower : 0;
      const shakeY = flashPower > 0.35 ? (Math.random() - 0.5) * 0.12 * flashPower : 0;
      camera.position.x += (targetCamX - camera.position.x) * dt * 2.5 + shakeX;
      camera.position.y += (targetCamY - camera.position.y) * dt * 2.5 + shakeY;
      camera.lookAt(0, -0.35, -3);

      // Day vs Night fog & lighting mood
      scene.fog = new THREE.FogExp2(day ? 0x160a0d : 0x0b0306, day ? 0.045 : 0.058);
      ambient.intensity = day ? 1.45 : 1.05;

      // Sudden random lightning strikes
      if (Date.now() > nextStrikeAt) {
        const minWait = day ? 16000 : 6200;
        const extra = day ? 16000 : 8800;
        nextStrikeAt = Date.now() + minWait + Math.random() * extra;
        triggerStrike(true);
        if (!day && Math.random() < 0.36) {
          window.setTimeout(() => triggerStrike(false), 200);
        }
      }

      // Decay lightning
      flashPower = Math.max(0, flashPower - dt * 2.7);
      lightningLight.intensity = flashPower * 26;
      for (let i = activeBolts.length - 1; i >= 0; i--) {
        const b = activeBolts[i];
        b.life -= dt * b.decay;
        b.group.children.forEach((child) => {
          const mesh = child as THREE.Mesh;
          const m = mesh.material as THREE.MeshBasicMaterial;
          m.opacity = Math.max(0, b.life * (0.65 + 0.35 * Math.sin(elapsed * 75)));
        });
        if (b.life <= 0) {
          scene.remove(b.group);
          const disposedMats = new Set<THREE.Material>();
          b.group.children.forEach((child) => {
            const mesh = child as THREE.Mesh;
            mesh.geometry.dispose();
            const mat = mesh.material as THREE.Material;
            if (!disposedMats.has(mat)) {
              disposedMats.add(mat);
              mat.dispose();
            }
          });
          activeBolts.splice(i, 1);
        }
      }

      // Flickering haunted windows & rising chimney smoke
      windowMats.forEach((m, idx) => {
        const flick = 0.55 + 0.32 * Math.sin(elapsed * (5.2 + idx * 1.1) + idx * 2.1);
        m.opacity = Math.max(0.12, Math.min(1, flick));
      });
      smokePuffs.forEach((puff, idx) => {
        const cycle = (elapsed * 0.28 + idx * 0.2) % 1;
        puff.position.set(2.1 - cycle * 1.4 + Math.sin(elapsed + idx) * 0.22, 5.1 + cycle * 3.1, -0.3);
        puff.scale.setScalar(0.65 + cycle * 1.5);
        (puff.material as THREE.MeshBasicMaterial).opacity = (1 - cycle) * 0.24;
      });

      // Swaying dead trees
      trees.forEach((t) => {
        t.obj.rotation.z = Math.sin(elapsed * 1.3 + t.phase) * 0.045;
      });

      // Sprinting zombies animation
      for (const z of zombies) {
        if (z.strideRate > 12) z.strideRate = Math.max(10.2, z.strideRate - dt * 0.7);
        const surge = 1 + Math.sin(elapsed * 2.5 + z.twitchSeed) * 0.16;
        z.root.position.x += z.dir * z.speed * surge * dt;
        z.stride += z.strideRate * dt;
        z.root.position.y = z.baseY + Math.abs(Math.sin(z.stride)) * 0.14;
        z.leftLeg.rotation.z = Math.sin(z.stride) * 0.72;
        z.rightLeg.rotation.z = Math.sin(z.stride + Math.PI) * 0.72;
        z.leftArm.rotation.z = Math.sin(z.stride) * 0.25;
        z.rightArm.rotation.z = Math.sin(z.stride + 0.8) * 0.25;
        z.head.rotation.z =
          Math.sin(elapsed * 18 + z.twitchSeed) > 0.92 ? Math.sin(elapsed * 55) * 0.28 : 0;

        if (z.dir === 1 && z.root.position.x > 13.5) {
          z.root.position.x = -13.5 - Math.random() * 4;
        } else if (z.dir === -1 && z.root.position.x < -13.5) {
          z.root.position.x = 13.5 + Math.random() * 4;
        }
      }

      // Rain & rising embers
      const rArr = rainGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < rainCount; i++) {
        const sp = rainSpeeds[i] * dt;
        rArr[i * 6] -= sp * 0.22;
        rArr[i * 6 + 1] -= sp;
        rArr[i * 6 + 3] -= sp * 0.22;
        rArr[i * 6 + 4] -= sp;
        if (rArr[i * 6 + 1] < -7.5) {
          const nx = (Math.random() - 0.5) * 28;
          const ny = 8.5 + Math.random() * 2;
          rArr[i * 6] = nx;
          rArr[i * 6 + 1] = ny;
          rArr[i * 6 + 3] = nx - 0.16;
          rArr[i * 6 + 4] = ny - 0.65;
        }
      }
      rainGeo.attributes.position.needsUpdate = true;

      const eArr = emberGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < emberCount; i++) {
        eArr[i * 3] += emberVel[i * 2] * dt;
        eArr[i * 3 + 1] += emberVel[i * 2 + 1] * dt;
        if (eArr[i * 3 + 1] > 7) {
          eArr[i * 3 + 1] = -6.5;
          eArr[i * 3] = (Math.random() - 0.5) * 24;
        }
      }
      emberGeo.attributes.position.needsUpdate = true;

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      strikeTriggerRef.current = null;
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      container.replaceChildren();
    };
  }, [lowPerf]);

  // Trigger visible WebGL bolt whenever game state dispatches lightning
  useEffect(() => {
    if (lightningNonce > 0) {
      strikeTriggerRef.current?.();
    }
  }, [lightningNonce]);

  return (
    <>
      {/* Painted Gothic Village Backdrop */}
      <div id="village-backdrop" aria-hidden="true">
        <img
          src="./assets/village-backdrop.jpg"
          alt=""
          className="w-full h-full object-cover object-center opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#050406]/72 via-[#050406]/36 to-[#050406]/92" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_22%,rgba(5,4,6,0.82)_100%)]" />
      </div>

      {/* Three.js WebGL Haunted World (House, Running Zombies, Forked Lightning, Rain, Embers) */}
      {!webglFailed && (
        <div
          ref={mountRef}
          id="horror-webgl-mount"
          aria-hidden="true"
          className={`fixed inset-0 z-[1] pointer-events-none transition-opacity duration-1000 ${
            isDayMode ? 'opacity-55' : 'opacity-100'
          }`}
        />
      )}

      <div className="fog-layer" aria-hidden="true" />
      <div className="film-grain" aria-hidden="true" />
      <div id="vignette-layer" aria-hidden="true" />
      <div ref={flashRef} id="lightning-flash" aria-hidden="true" />
    </>
  );
}
