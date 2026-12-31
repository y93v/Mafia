import { useEffect, useState } from 'react';
import { Copy, LogOut, Settings, Volume2, VolumeX } from 'lucide-react';
import type { ConnectionStatus, Lang } from '../types/game';
import type { TranslationDict } from '../data/i18n';
import { audioEngine } from '../services/audioEngine';
import { CursedEyeLogo } from './AvatarPortrait';

interface HeaderBarProps {
  t: TranslationDict;
  lang: Lang;
  connStatus: ConnectionStatus;
  roomId: string | null;
  muted: boolean;
  onToggleLang: () => void;
  onToggleSound: () => void;
  onOpenSettings: () => void;
  onLeaveRoom: () => void;
  onCopyRoomCode: () => void;
}

export function HeaderBar({
  t,
  lang,
  connStatus,
  roomId,
  muted,
  onToggleLang,
  onToggleSound,
  onOpenSettings,
  onLeaveRoom,
  onCopyRoomCode,
}: HeaderBarProps) {
  const [audioUnlocked, setAudioUnlocked] = useState(audioEngine.unlocked);

  useEffect(() => {
    return audioEngine.subscribe(() => setAudioUnlocked(audioEngine.unlocked));
  }, []);

  const soundActive = !muted && audioUnlocked;

  return (
    <header className="sticky top-0 z-40 border-b border-[#B80F1E]/25 bg-[#070305]/82 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.65)]">
      <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-b from-[#250E15] to-[#110609] border border-[#B80F1E]/55 flex items-center justify-center shrink-0 shadow-[0_0_20px_-4px_rgba(224,22,43,0.45)]">
            <CursedEyeLogo />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base sm:text-lg font-black tracking-wide text-[#F4EFE6]">
                {t.brand}
              </span>
              <span className="px-1.5 py-0.5 rounded-md bg-[#B80F1E]/90 border border-[#FF6B78]/35 text-[10px] font-black text-white tracking-wide">
                +18
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-[#94898C] font-medium">
              <span
                className={`w-2 h-2 rounded-full ${
                  connStatus === 'offline'
                    ? 'bg-[#E0162B]'
                    : connStatus === 'reconnecting'
                      ? 'bg-[#C48B28] animate-pulse'
                      : 'bg-[#3A8F5C] shadow-[0_0_8px_#3A8F5C]'
                }`}
              />
              <span>
                {connStatus === 'offline'
                  ? t.offline
                  : connStatus === 'reconnecting'
                    ? t.reconnecting
                    : t.connected}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {roomId && (
            <button
              type="button"
              onClick={onCopyRoomCode}
              className="hdr-btn px-3 py-1.5 rounded-xl border-[#C48B28]/40 text-[#E5B354] font-mono text-xs sm:text-sm font-bold flex items-center gap-1.5 min-h-[38px]"
              title={t.roomCode}
            >
              <span>{roomId}</span>
              <Copy className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleLang}
            className="hdr-btn px-3 py-1.5 rounded-xl text-xs font-bold min-h-[38px]"
          >
            {lang === 'ar' ? 'EN' : 'عربي'}
          </button>

          <button
            type="button"
            onClick={onToggleSound}
            aria-label="Toggle Horror Audio"
            className={`px-3 py-1.5 rounded-xl border text-[#F4EFE6] text-xs font-bold min-h-[38px] flex items-center gap-1.5 transition ${
              soundActive ? 'hdr-btn' : 'btn-horror-audio-pulse'
            }`}
          >
            {soundActive ? (
              <>
                <span className="inline-flex items-end gap-0.5 h-3.5" aria-hidden="true">
                  <span className="eq-bar" />
                  <span className="eq-bar" />
                  <span className="eq-bar" />
                </span>
                <span className="hidden sm:inline text-[#E5B354]">{t.audioActiveLabel}</span>
              </>
            ) : (
              <>
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span className="hidden sm:inline">{t.enableAudioCta}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label={t.settings}
            className="hdr-btn p-2 rounded-xl min-h-[38px] min-w-[38px] flex items-center justify-center"
          >
            <Settings className="w-4 h-4" />
          </button>

          {roomId && (
            <button
              type="button"
              onClick={onLeaveRoom}
              aria-label={t.leaveRoom}
              className="p-2 rounded-xl bg-[#B80F1E]/20 hover:bg-[#B80F1E]/38 border border-[#E0162B]/45 text-[#F4EFE6] min-h-[38px] min-w-[38px] flex items-center justify-center transition"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
