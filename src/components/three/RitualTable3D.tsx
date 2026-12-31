import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { GamePhase } from '../../types/game';

interface RitualTable3DProps {
  phase: GamePhase;
  playerCount: number;
  reducedMotion: boolean;
  lowPerf: boolean;
}

function getPhaseColor(phase: GamePhase): number {
  if (phase === 'NIGHT_DOCTOR') return 0x3a8f5c;
  if (phase === 'NIGHT_DETECTIVE') return 0xc48b28;
  if (phase === 'DEFENSE' || phase === 'VERDICT' || phase === 'NIGHT_MAFIA') return 0xe0162b;
  if (phase === 'VOTING' || phase === 'VOTE_REVEAL') return 0xd49a35;
  return 0xb80f1e;
}

export function RitualTable3D({ phase, playerCount, reducedMotion, lowPerf }: RitualTable3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const phaseRef = useRef<GamePhase>(phase);
  phaseRef.current = phase;
  const reducedRef = useRef(reducedMotion);
  reducedRef.current = reducedMotion;

  useEffect(() => {
    const container = mountRef.current;
    if (!container || lowPerf) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }

    const w = container.clientWidth || 480;
    const h = container.clientHeight || 300;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h);
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, w / h, 0.1, 40);
    camera.position.set(0, 4.6, 5.2);
    camera.lookAt(0, 0, 0);

    const amb = new THREE.AmbientLight(0x3a121a, 1.2);
    scene.add(amb);

    const altarLight = new THREE.PointLight(getPhaseColor(phase), 6, 16);
    altarLight.position.set(0, 2.2, 0.5);
    scene.add(altarLight);

    // Stone circular altar base
    const altar = new THREE.Mesh(
      new THREE.CylinderGeometry(2.75, 2.95, 0.28, 36),
      new THREE.MeshStandardMaterial({ color: 0x16080d, roughness: 0.85, metalness: 0.28 })
    );
    altar.position.y = -0.15;
    scene.add(altar);

    // Outer & inner engraved glowing ritual rings
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: getPhaseColor(phase),
      transparent: true,
      opacity: 0.65,
    });
    const outerRing = new THREE.Mesh(new THREE.TorusGeometry(2.45, 0.032, 8, 64), outerRingMat);
    outerRing.rotation.x = Math.PI / 2;
    outerRing.position.y = 0.03;
    scene.add(outerRing);

    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0xc48b28,
      transparent: true,
      opacity: 0.45,
    });
    const innerRing = new THREE.Mesh(new THREE.TorusGeometry(1.62, 0.02, 8, 48), innerRingMat);
    innerRing.rotation.x = Math.PI / 2;
    innerRing.position.y = 0.04;
    scene.add(innerRing);

    // Ritual pentagram / geometric star lines rotating slowly
    const sigilGroup = new THREE.Group();
    const starPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 5; i++) {
      const a = ((i * 2) % 5) * ((Math.PI * 2) / 5) - Math.PI / 2;
      starPts.push(new THREE.Vector3(Math.cos(a) * 1.56, 0.05, Math.sin(a) * 1.56));
    }
    const sigilLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(starPts),
      new THREE.LineBasicMaterial({ color: 0xb80f1e, transparent: true, opacity: 0.45 })
    );
    sigilGroup.add(sigilLine);
    scene.add(sigilGroup);

    // Flickering altar candles around the rim
    const candleCount = Math.max(4, Math.min(8, playerCount || 6));
    const flames: THREE.Mesh[] = [];
    const waxMat = new THREE.MeshStandardMaterial({ color: 0xd9d2c5, roughness: 0.7 });
    for (let i = 0; i < candleCount; i++) {
      const angle = (i / candleCount) * Math.PI * 2;
      const cx = Math.cos(angle) * 2.18;
      const cz = Math.sin(angle) * 2.18;
      const hWax = 0.28 + (i % 3) * 0.09;
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, hWax, 8), waxMat);
      candle.position.set(cx, hWax / 2, cz);
      scene.add(candle);

      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.045, 0.14, 6),
        new THREE.MeshBasicMaterial({ color: 0xffb347 })
      );
      flame.position.set(cx, hWax + 0.09, cz);
      scene.add(flame);
      flames.push(flame);
    }

    // 3D Iron Cage (appears during DEFENSE / VERDICT phases)
    const cageGroup = new THREE.Group();
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x382d31, roughness: 0.5, metalness: 0.85 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.9, 6), ironMat);
      bar.position.set(Math.cos(a) * 1.1, 0.95, Math.sin(a) * 1.1);
      cageGroup.add(bar);
    }
    const topCap = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.045, 6, 24), ironMat);
    topCap.rotation.x = Math.PI / 2;
    topCap.position.y = 1.9;
    cageGroup.add(topCap);
    cageGroup.position.y = 4.2;
    scene.add(cageGroup);

    let rafId = 0;
    let last = performance.now();
    let elapsed = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!reducedRef.current) elapsed += dt;

      const curPhase = phaseRef.current;
      const targetColor = new THREE.Color(getPhaseColor(curPhase));
      altarLight.color.lerp(targetColor, dt * 4);
      outerRingMat.color.lerp(targetColor, dt * 4);

      const showCage = curPhase === 'DEFENSE' || curPhase === 'VERDICT';
      const targetCageY = showCage ? 0 : 4.6;
      cageGroup.position.y += (targetCageY - cageGroup.position.y) * Math.min(1, dt * 5.5);
      if (showCage) {
        cageGroup.rotation.y += dt * 0.28;
      }

      if (!reducedRef.current) {
        sigilGroup.rotation.y = elapsed * 0.18;
        flames.forEach((f, idx) => {
          const pulse = 0.85 + Math.sin(elapsed * 9 + idx * 1.7) * 0.22;
          f.scale.set(1, pulse, 1);
        });
      }

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    const onResize = () => {
      const nw = container.clientWidth || 480;
      const nh = container.clientHeight || 300;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
      container.replaceChildren();
    };
  }, [lowPerf, playerCount]);

  if (lowPerf) return null;

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="absolute inset-0 rounded-[inherit] overflow-hidden opacity-55 pointer-events-none"
    />
  );
}
