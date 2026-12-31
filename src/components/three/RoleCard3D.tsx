import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { RoleType } from '../../types/game';
import { roleAssetPath } from '../../data/avatars';

interface RoleCard3DProps {
  role: RoleType;
  flipped: boolean;
  reducedMotion: boolean;
  lowPerf: boolean;
  onToggleFlip: () => void;
  frontBadge: string;
  frontTitle: string;
  frontSub: string;
  teamLabel: string;
  roleName: string;
  roleObj: string;
  roleAbility: string;
  teammatesText: string | null;
}

const ROLE_COLORS: Record<RoleType, { hex: number; border: string; badge: string }> = {
  mafia: {
    hex: 0xe0162b,
    border: 'border-[#E0162B]',
    badge: 'bg-[#B80F1E]/35 text-[#FF5E6E] border-[#E0162B]/65',
  },
  doctor: {
    hex: 0x3a8f5c,
    border: 'border-[#3A8F5C]',
    badge: 'bg-[#3A8F5C]/30 text-[#83DDB5] border-[#3A8F5C]/65',
  },
  detective: {
    hex: 0xc48b28,
    border: 'border-[#C48B28]',
    badge: 'bg-[#C48B28]/30 text-[#F2C97D] border-[#C48B28]/65',
  },
  citizen: {
    hex: 0xd9d2c5,
    border: 'border-[#D9D2C5]/45',
    badge: 'bg-white/10 text-[#E4DDD0] border-white/25',
  },
};

function createCardBackCanvasTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 720;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(256, 310, 30, 256, 360, 420);
  grad.addColorStop(0, '#2a0b13');
  grad.addColorStop(0.65, '#12060a');
  grad.addColorStop(1, '#070305');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 720);

  // Ornate gold/crimson gothic borders
  ctx.strokeStyle = 'rgba(196, 139, 40, 0.72)';
  ctx.lineWidth = 6;
  ctx.strokeRect(22, 22, 468, 676);
  ctx.strokeStyle = 'rgba(224, 22, 43, 0.48)';
  ctx.lineWidth = 2;
  ctx.strokeRect(38, 38, 436, 644);

  // Sacred crimson eye emblem in center
  ctx.save();
  ctx.translate(256, 330);
  ctx.strokeStyle = 'rgba(196, 139, 40, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 125, 0, Math.PI * 2);
  ctx.stroke();

  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, 102, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = '#E0162B';
  ctx.shadowColor = '#E0162B';
  ctx.shadowBlur = 26;
  ctx.beginPath();
  ctx.moveTo(-82, 0);
  ctx.quadraticCurveTo(0, -68, 82, 0);
  ctx.quadraticCurveTo(0, 68, -82, 0);
  ctx.closePath();
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.fillStyle = '#070305';
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 44, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#C48B28';
  ctx.beginPath();
  ctx.arc(0, -10, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function RoleCard3D({
  role,
  flipped,
  reducedMotion,
  lowPerf,
  onToggleFlip,
  frontBadge,
  frontTitle,
  frontSub,
  teamLabel,
  roleName,
  roleObj,
  roleAbility,
  teammatesText,
}: RoleCard3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const flippedRef = useRef(flipped);
  flippedRef.current = flipped;
  const tiltRef = useRef({ x: 0, y: 0 });
  const [fallback2D, setFallback2D] = useState(false);

  const rs = ROLE_COLORS[role] || ROLE_COLORS.citizen;

  useEffect(() => {
    const container = mountRef.current;
    if (!container || lowPerf) {
      if (lowPerf) setFallback2D(true);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setFallback2D(true);
      return;
    }

    setFallback2D(false);
    const width = container.clientWidth || 340;
    const height = container.clientHeight || 420;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    container.replaceChildren(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 40);
    camera.position.set(0, 0, 6.2);

    const amb = new THREE.AmbientLight(0xffffff, 1.3);
    scene.add(amb);

    const keyLight = new THREE.PointLight(rs.hex, 5.5, 18);
    keyLight.position.set(2.4, 2.6, 4.5);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0xd49a35, 3.2, 16);
    rimLight.position.set(-2.8, -1.8, 3.5);
    scene.add(rimLight);

    // 3D beveled relic card mesh
    const cardGroup = new THREE.Group();
    const cardW = 2.52;
    const cardH = 3.52;
    const cardDepth = 0.09;

    const backTex = createCardBackCanvasTexture();
    const loader = new THREE.TextureLoader();
    const roleTex = loader.load(roleAssetPath(role));
    roleTex.colorSpace = THREE.SRGBColorSpace;

    const edgeMat = new THREE.MeshStandardMaterial({
      color: 0xb07c24,
      roughness: 0.35,
      metalness: 0.82,
    });
    const frontFaceMat = new THREE.MeshStandardMaterial({
      map: backTex,
      roughness: 0.45,
      metalness: 0.25,
    });
    const backFaceMat = new THREE.MeshStandardMaterial({
      map: roleTex,
      roughness: 0.38,
      metalness: 0.18,
    });

    const cardMesh = new THREE.Mesh(new THREE.BoxGeometry(cardW, cardH, cardDepth), [
      edgeMat,
      edgeMat,
      edgeMat,
      edgeMat,
      frontFaceMat,
      backFaceMat,
    ]);
    cardGroup.add(cardMesh);

    // Glowing floating ritual ring behind the card
    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.92, 0.018, 8, 64),
      new THREE.MeshBasicMaterial({ color: rs.hex, transparent: true, opacity: 0.42 })
    );
    haloRing.position.z = -0.35;
    scene.add(haloRing);
    scene.add(cardGroup);

    // Orbiting crimson embers around card
    const sparkCount = 36;
    const sparkPos = new Float32Array(sparkCount * 3);
    for (let i = 0; i < sparkCount; i++) {
      const a = (i / sparkCount) * Math.PI * 2;
      const rad = 1.65 + Math.random() * 0.65;
      sparkPos[i * 3] = Math.cos(a) * rad;
      sparkPos[i * 3 + 1] = Math.sin(a) * rad * 1.18;
      sparkPos[i * 3 + 2] = (Math.random() - 0.5) * 0.8;
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparks = new THREE.Points(
      sparkGeo,
      new THREE.PointsMaterial({
        color: rs.hex,
        size: 0.075,
        transparent: true,
        opacity: 0.78,
        blending: THREE.AdditiveBlending,
      })
    );
    scene.add(sparks);

    let rafId = 0;
    let curFlipY = flippedRef.current ? Math.PI : 0;
    let last = performance.now();
    let elapsed = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      elapsed += dt;

      const targetFlip = flippedRef.current ? Math.PI : 0;
      const lerpSpeed = reducedMotion ? 16 : 7.5;
      curFlipY += (targetFlip - curFlipY) * Math.min(1, dt * lerpSpeed);

      cardGroup.rotation.y = curFlipY + tiltRef.current.x * 0.34;
      cardGroup.rotation.x = tiltRef.current.y * 0.22;
      cardGroup.position.y = reducedMotion ? 0 : Math.sin(elapsed * 2.1) * 0.07;

      haloRing.rotation.z = elapsed * 0.32;
      sparks.rotation.z = -elapsed * 0.24;

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    const onResize = () => {
      const w = container.clientWidth || 340;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      backTex.dispose();
      roleTex.dispose();
      sparkGeo.dispose();
      renderer.dispose();
      container.replaceChildren();
    };
  }, [lowPerf, reducedMotion, role, rs.hex]);

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    tiltRef.current = { x: nx, y: ny };
  };

  const handlePointerLeave = () => {
    tiltRef.current = { x: 0, y: 0 };
  };

  if (fallback2D) {
    return (
      <button
        type="button"
        onClick={onToggleFlip}
        className="perspective-1200 w-full max-w-sm h-96 mx-auto block"
      >
        <div className={`role-card-inner ${flipped ? 'flipped' : ''}`}>
          <div className="role-card-face gothic-frame border-2 border-[#C48B28]/45 flex flex-col items-center justify-center p-6 text-center">
            <div className="text-[10px] font-black tracking-[0.22em] uppercase text-[#C48B28] mb-2">
              {frontBadge}
            </div>
            <h3 className="text-xl font-black text-[#F4EFE6]">{frontTitle}</h3>
            <p className="text-xs text-[#94898C] mt-2.5 max-w-[220px] leading-relaxed">{frontSub}</p>
          </div>
          <div
            className={`role-card-face role-card-back horror-panel-solid border-2 ${rs.border} overflow-hidden flex flex-col items-center justify-end p-5 text-center`}
          >
            <img
              src={roleAssetPath(role)}
              alt={roleName}
              className="absolute inset-0 w-full h-full object-cover object-top"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#050406] via-[#050406]/75 to-transparent" />
            <div className="relative z-10 w-full flex flex-col items-center">
              <div
                className={`text-[10px] uppercase tracking-widest font-black px-3 py-0.5 rounded-full border ${rs.badge}`}
              >
                {teamLabel}
              </div>
              <h3 className="text-2xl sm:text-3xl font-black text-[#F4EFE6] mt-2 drop-shadow-lg">
                {roleName}
              </h3>
              <p className="text-xs text-[#E4DDD0]/90 mt-1.5 leading-relaxed">{roleObj}</p>
              <p className="text-xs text-[#E0162B] font-bold mt-1.5 leading-relaxed">{roleAbility}</p>
              {teammatesText && (
                <div className="mt-3 px-3 py-2 rounded-xl bg-[#B80F1E]/35 border border-[#E0162B]/65 text-xs font-bold text-white w-full backdrop-blur-sm">
                  {teammatesText}
                </div>
              )}
            </div>
          </div>
        </div>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onToggleFlip}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative w-full max-w-sm h-[420px] mx-auto block rounded-3xl focus:outline-none group"
    >
      {/* Live Three.js 3D Relic Card */}
      <div ref={mountRef} className="absolute inset-0 pointer-events-none" />

      {/* Crisp Typography Overlay synced with 3D Flip */}
      <div className="relative z-10 h-full flex flex-col items-center justify-end p-6 pb-7 pointer-events-none">
        {!flipped ? (
          <div className="bg-[#090406]/82 backdrop-blur-md border border-[#C48B28]/45 rounded-2xl px-4 py-3 text-center max-w-[260px] shadow-2xl">
            <div className="text-[10px] font-black tracking-[0.22em] uppercase text-[#E5B354] mb-1">
              {frontBadge}
            </div>
            <div className="text-base font-black text-[#F7F2E9]">{frontTitle}</div>
            <p className="text-[11px] text-[#94898C] mt-1 leading-relaxed">{frontSub}</p>
          </div>
        ) : (
          <div
            className={`w-full max-w-[280px] rounded-2xl bg-[#070305]/86 backdrop-blur-md border ${rs.border} px-4 py-3.5 text-center shadow-2xl`}
          >
            <div
              className={`inline-block text-[10px] uppercase tracking-widest font-black px-3 py-0.5 rounded-full border ${rs.badge}`}
            >
              {teamLabel}
            </div>
            <h3 className="text-2xl font-black text-[#F7F2E9] mt-1.5 drop-shadow">{roleName}</h3>
            <p className="text-[11px] text-[#E4DDD0]/90 mt-1 leading-relaxed">{roleObj}</p>
            <p className="text-[11px] text-[#FF5E6E] font-bold mt-1 leading-relaxed">{roleAbility}</p>
            {teammatesText && (
              <div className="mt-2.5 px-3 py-1.5 rounded-xl bg-[#B80F1E]/40 border border-[#E0162B]/65 text-[11px] font-bold text-white">
                {teammatesText}
              </div>
            )}
          </div>
        )}
      </div>
    </button>
  );
}
