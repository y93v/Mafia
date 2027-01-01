import type { AvatarId } from '../types/game';
import { avatarAssetPath } from '../data/avatars';

interface AvatarPortraitProps {
  avatarId: AvatarId;
  alive?: boolean;
  className?: string;
  square?: boolean;
}

export function AvatarPortrait({
  avatarId,
  alive = true,
  className = 'w-12 h-12',
  square = false,
}: AvatarPortraitProps) {
  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-[#070406] ${
        square ? 'rounded-none border-0' : 'rounded-full border border-white/15 shadow-lg'
      } ${className}`}
    >
      <img
        src={avatarAssetPath(avatarId)}
        loading="lazy"
        decoding="async"
        alt=""
        className={`w-full h-full object-cover object-center ${
          !alive ? 'grayscale contrast-125 opacity-55' : ''
        }`}
      />
      {!alive && (
        <svg
          viewBox="0 0 100 100"
          className="absolute inset-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <path
            d="M22 24 L78 76 M78 24 L22 76"
            stroke="#E0162B"
            strokeWidth="7"
            strokeLinecap="round"
            opacity="0.9"
          />
        </svg>
      )}
    </div>
  );
}

export function CursedEyeLogo({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg viewBox="0 0 44 44" className={className} fill="none" aria-hidden="true">
      <circle cx="22" cy="22" r="18" fill="#1C0D12" stroke="#B80F1E" strokeWidth="2" />
      <path d="M13 21 Q22 10 31 21 Q22 30 13 21 Z" fill="#E0162B" />
      <ellipse cx="22" cy="21" rx="2.5" ry="6" fill="#050406" />
      <path d="M22 29 L24 38 L22 41 L20 38 Z" fill="#B80F1E" />
    </svg>
  );
}
