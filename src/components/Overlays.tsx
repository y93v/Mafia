import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { CrimeSceneData, Lang, ToastItem } from '../types/game';
import type { TranslationDict } from '../data/i18n';
import type { SleepOverlayState } from '../hooks/useMafiaGame';
import { getRoleCopy } from '../data/i18n';
import { AvatarPortrait } from './AvatarPortrait';
import { audioEngine } from '../services/audioEngine';

interface OverlaysProps {
  t: TranslationDict;
  lang: Lang;
  sleepState: SleepOverlayState;
  countdownText: string;
  crimeScene: CrimeSceneData | null;
  onDismissCrimeScene: () => void;
  toasts: ToastItem[];
  offline: boolean;
}

export function Overlays({
  t,
  lang,
  sleepState,
  countdownText,
  crimeScene,
  onDismissCrimeScene,
  toasts,
  offline,
}: OverlaysProps) {
  const [whisperIdx, setWhisperIdx] = useState(0);

  useEffect(() => {
    if (!sleepState.closed) return;
    const id = window.setInterval(() => {
      setWhisperIdx((i) => (i + 1) % t.sleepLines.length);
    }, 4000);
    return () => window.clearInterval(id);
  }, [sleepState.closed, t.sleepLines.length]);

  useEffect(() => {
    if (!crimeScene) return;
    const timer = window.setTimeout(onDismissCrimeScene, 5400);
    return () => window.clearTimeout(timer);
  }, [crimeScene, onDismissCrimeScene]);

  return (
    <>
      {/* Terrifying Animated Eyelids (Framer Motion) */}
      <div
        aria-hidden="true"
        className={`fixed inset-0 z-[60] overflow-hidden flex flex-col justify-between ${
          sleepState.closed ? 'pointer-events-auto' : 'pointer-events-none'
        }`}
      >
        <motion.div
          className="eyelid eyelid-top"
          initial={false}
          animate={{ y: sleepState.closed ? '4%' : '-108%' }}
          transition={{ duration: sleepState.waking ? 0.95 : 1.15, ease: [0.65, 0, 0.35, 1] }}
        />
        <motion.div
          className="eyelid eyelid-bottom"
          initial={false}
          animate={{ y: sleepState.closed ? '-4%' : '108%' }}
          transition={{ duration: sleepState.waking ? 0.95 : 1.15, ease: [0.65, 0, 0.35, 1] }}
        />
      </div>

      {/* Sleep Darkness HUD with Blinking Red Eyes */}
      <AnimatePresence>
        {sleepState.closed && (
          <motion.div
            key="sleep-hud"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.55 }}
            className="fixed inset-0 z-[65] flex flex-col items-center justify-center p-8 text-center"
          >
            <svg viewBox="0 0 180 60" className="w-40 h-14 mb-5 watching-eyes" aria-hidden="true">
              <path d="M22 30 Q48 12 74 30 Q48 48 22 30 Z" fill="#E0162B" />
              <ellipse cx="48" cy="30" rx="5" ry="11" fill="#050406" />
              <path d="M106 30 Q132 12 158 30 Q132 48 106 30 Z" fill="#E0162B" />
              <ellipse cx="132" cy="30" rx="5" ry="11" fill="#050406" />
            </svg>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#E0162B] tracking-wide mb-2 horror-flicker">
              {t.sleepTitle}
            </h2>
            <AnimatePresence mode="wait">
              <motion.p
                key={whisperIdx}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 0.85, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.35 }}
                className="text-sm sm:text-base text-[#E4DDD0] max-w-md"
              >
                {t.sleepLines[whisperIdx % t.sleepLines.length]}
              </motion.p>
            </AnimatePresence>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3 text-xs">
              <span className="px-3.5 py-1.5 rounded-full bg-[#1C0D12] border border-[#B80F1E]/50 font-mono text-[#E0162B] font-bold heart-pulse">
                {countdownText}
              </span>
              {sleepState.turnLabel && (
                <span className="px-3.5 py-1.5 rounded-full bg-[#C48B28]/20 border border-[#C48B28]/60 text-[#F4EFE6] font-bold">
                  {sleepState.turnLabel}
                </span>
              )}
              {sleepState.roleTag && (
                <span className="px-3.5 py-1.5 rounded-full bg-[#110A0D] border border-white/15 text-[#E4DDD0]">
                  {sleepState.roleTag}
                </span>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dawn Crime Scene Cinematic Overlay */}
      <AnimatePresence>
        {crimeScene && (
          <motion.div
            key="crime-scene"
            role="dialog"
            aria-modal="true"
            aria-live="assertive"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="fixed inset-0 z-[72] bg-[radial-gradient(circle_at_center,rgba(95,6,14,0.88)_0%,rgba(5,4,6,0.97)_75%)] backdrop-blur-md flex items-center justify-center p-5"
          >
            <motion.div
              initial={{ scale: 1.18, rotate: -1.8, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              transition={{ duration: 0.48, ease: [0.22, 1, 0.36, 1] }}
              className="horror-panel-solid max-w-sm w-full rounded-3xl p-6 text-center border-2 border-[#E0162B] space-y-4 relative overflow-hidden"
            >
              <div className="text-[11px] font-black tracking-[0.2em] uppercase text-[#E0162B] horror-flicker">
                {t.crimeSceneBadge}
              </div>
              <div className="relative inline-flex items-center justify-center my-2">
                <AvatarPortrait
                  avatarId={crimeScene.victim.avatarId}
                  alive={false}
                  className="w-28 h-28"
                />
                <motion.svg
                  viewBox="0 0 120 120"
                  initial={{ scale: 0.2, rotate: -18, opacity: 0 }}
                  animate={{ scale: 1, rotate: 0, opacity: 0.9 }}
                  transition={{ delay: 0.18, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="absolute -inset-3 w-[calc(100%+1.5rem)] h-[calc(100%+1.5rem)] pointer-events-none"
                  fill="none"
                >
                  <path
                    d="M58 22 C74 16 94 34 86 52 C102 62 94 88 74 84 C68 102 44 100 42 82 C22 84 18 58 34 48 C26 30 44 14 58 22 Z"
                    fill="#B80F1E"
                    opacity="0.72"
                  />
                  <circle cx="22" cy="30" r="6" fill="#E0162B" opacity="0.85" />
                  <circle cx="100" cy="40" r="5" fill="#E0162B" opacity="0.85" />
                  <circle cx="92" cy="96" r="7" fill="#B80F1E" opacity="0.82" />
                  <path d="M54 84 L52 114 C52 117 57 117 57 114 L58 84 Z" fill="#E0162B" opacity="0.88" />
                </motion.svg>
              </div>
              <h3 className="text-2xl font-black text-[#F4EFE6]">{crimeScene.victim.name}</h3>
              {crimeScene.victim.revealedRole && (
                <div className="inline-block px-3 py-1 rounded-full bg-[#B80F1E]/30 border border-[#E0162B]/60 text-xs font-bold text-[#E0162B]">
                  {getRoleCopy(lang, crimeScene.victim.revealedRole).name}
                </div>
              )}
              <p className="text-xs sm:text-sm text-[#E4DDD0]/85 leading-relaxed">
                {(lang === 'ar' ? crimeScene.announcementAr : crimeScene.announcementEn) ||
                  crimeScene.announcement}
              </p>
              <button
                type="button"
                onClick={() => {
                  audioEngine.click();
                  onDismissCrimeScene();
                }}
                className="btn-blood w-full py-2.5 rounded-xl text-xs font-black"
              >
                {t.crimeSceneReturn}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Animated Toast Stack */}
      <div
        className="fixed top-4 left-1/2 -translate-x-1/2 z-[80] flex flex-col gap-2 w-11/12 max-w-md pointer-events-none"
        aria-live="polite"
      >
        <AnimatePresence>
          {toasts.map((item) => {
            const border =
              item.type === 'error'
                ? 'border-[#E0162B]'
                : item.type === 'success'
                  ? 'border-[#3A8F5C]'
                  : 'border-[#C48B28]/60';
            return (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: -14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -10, scale: 0.96 }}
                transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                className={`pointer-events-auto px-4 py-3 rounded-xl bg-[#110A0D]/95 border ${border} text-[#F4EFE6] text-xs sm:text-sm font-bold shadow-2xl backdrop-blur-md`}
              >
                {item.msg}
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>

      {/* Offline Banner */}
      {offline && (
        <div className="fixed bottom-0 inset-x-0 z-[85] bg-[#B80F1E] text-[#F4EFE6] text-xs font-bold py-2 px-4 text-center">
          {t.offline}
        </div>
      )}
    </>
  );
}
