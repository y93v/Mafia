import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, X } from 'lucide-react';
import type { AvatarId, Lang, UserPrefs } from '../types/game';
import type { TranslationDict } from '../data/i18n';
import { getAvatarMeta, HORROR_AVATARS } from '../data/avatars';
import { audioEngine } from '../services/audioEngine';
import { AvatarPortrait } from '../components/AvatarPortrait';

interface HomeScreenProps {
  t: TranslationDict;
  lang: Lang;
  prefs: UserPrefs;
  onUpdatePrefs: (patch: Partial<UserPrefs>) => void;
  onCreateRoom: (name: string) => Promise<void>;
  onJoinRoom: (code: string, name: string) => Promise<void>;
  onOpenHowToPlay: () => void;
  onOpenSettings: () => void;
  onToast: (msg: string, type: 'info' | 'success' | 'error') => void;
}

export function HomeScreen({
  t,
  lang,
  prefs,
  onUpdatePrefs,
  onCreateRoom,
  onJoinRoom,
  onOpenHowToPlay,
  onOpenSettings,
  onToast,
}: HomeScreenProps) {
  const initialInvite =
    typeof window !== 'undefined'
      ? (new URLSearchParams(window.location.search).get('room') || '').toUpperCase()
      : '';
  const [name, setName] = useState(prefs.playerName || '');
  const [roomCode, setRoomCode] = useState(initialInvite);
  const [busy, setBusy] = useState(false);

  const curAv = getAvatarMeta(prefs.avatarId);

  const selectAvatar = (id: AvatarId) => {
    audioEngine.click();
    onUpdatePrefs({ avatarId: id });
  };

  const handleCreate = async () => {
    audioEngine.confirm();
    const trimmed = name.trim();
    if (!trimmed) {
      onToast(t.namePlaceholder, 'error');
      return;
    }
    setBusy(true);
    try {
      await onCreateRoom(trimmed);
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async () => {
    audioEngine.click();
    const trimmed = name.trim();
    const code = roomCode.trim();
    if (!trimmed) {
      onToast(t.namePlaceholder, 'error');
      return;
    }
    if (code.length < 4) {
      onToast(t.roomCode, 'error');
      return;
    }
    setBusy(true);
    try {
      await onJoinRoom(code, trimmed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
      className="max-w-5xl w-full mx-auto my-auto py-1 sm:py-2"
    >
      {/* Hero Title */}
      <div className="text-center mb-5 sm:mb-7">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1C0A10]/85 border border-[#B80F1E]/35 text-[10px] sm:text-[11px] font-bold text-[#D49A35] tracking-[0.18em] uppercase mb-2.5 shadow-lg">
          <span className="w-1.5 h-1.5 rounded-full bg-[#E0162B]" />
          <span className="font-creep tracking-[0.22em]">THE CURSED VILLAGE • +18</span>
          <span className="w-1.5 h-1.5 rounded-full bg-[#E0162B]" />
        </div>
        <h1 className="hero-title-main text-4xl sm:text-5xl md:text-6xl font-black horror-flicker tracking-tight leading-[1.12]">
          {t.brand}
        </h1>
        <p className="text-xs sm:text-sm text-[#E4DDD0]/75 mt-2 max-w-md mx-auto font-medium">
          {t.tagline}
        </p>
      </div>

      {/* Reconnect Banner */}
      {prefs.lastRoomId && (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          className="gothic-frame rounded-2xl px-4 py-3.5 sm:px-5 flex flex-wrap items-center justify-between gap-3 mb-5 border-[#C48B28]/45"
        >
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 rounded-full bg-[#E0162B] shadow-[0_0_12px_#E0162B] heart-pulse shrink-0" />
            <div>
              <div className="text-xs text-[#E5B354] font-black">{t.reconnectTitle}</div>
              <div className="text-xs text-[#94898C] mt-0.5 flex items-center gap-1.5">
                <span>{t.roomCode}:</span>
                <span className="font-mono font-black text-[#F4EFE6] tracking-[0.2em] px-2 py-0.5 rounded bg-black/50 border border-white/10">
                  {prefs.lastRoomId}
                </span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                audioEngine.click();
                void onJoinRoom(prefs.lastRoomId!, name.trim() || prefs.playerName || 'Survivor');
              }}
              className="btn-lantern px-4 py-2 rounded-xl text-xs font-black min-h-[40px]"
            >
              {t.reconnectBtn}
            </button>
            <button
              type="button"
              onClick={() => {
                audioEngine.click();
                onUpdatePrefs({ lastRoomId: null });
              }}
              aria-label={t.close}
              className="hdr-btn w-9 h-9 rounded-xl flex items-center justify-center text-[#94898C] hover:text-[#F4EFE6]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </motion.div>
      )}

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Entry Form */}
        <div className="lg:col-span-5 horror-panel rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="gothic-frame rounded-2xl p-3.5 flex items-center gap-3.5">
              <div className="w-20 h-20 rounded-2xl bg-[#070305] border-2 border-[#E0162B]/75 shadow-[0_0_28px_-4px_rgba(224,22,43,0.45)] shrink-0 overflow-hidden">
                <AvatarPortrait avatarId={curAv.id} square className="w-full h-full" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-black text-[#D49A35] tracking-[0.14em] uppercase">
                  {t.selectedVessel}
                </div>
                <div className="text-lg sm:text-xl font-black text-[#F7F2E9] tracking-tight truncate">
                  {lang === 'ar' ? curAv.ar : curAv.en}
                </div>
                <div className="inline-flex items-center gap-1.5 text-[11px] text-[#94898C] mt-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#3A8F5C]" />
                  <span>{t.readyEnterVillage}</span>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#D49A35] mb-1.5">
                {t.yourName}
              </label>
              <input
                type="text"
                maxLength={18}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t.namePlaceholder}
                className="horror-input w-full px-4 py-3 rounded-xl text-sm font-bold"
              />
            </div>
          </div>

          <div className="space-y-3.5">
            <button
              type="button"
              disabled={busy}
              onClick={handleCreate}
              className="btn-blood w-full py-3.5 rounded-xl font-black text-base tracking-wide"
            >
              {t.createRoom}
            </button>

            <div className="ritual-divider">{t.orJoinRoom}</div>

            <div className="flex gap-2.5">
              <input
                type="text"
                maxLength={4}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="XXXX"
                className="horror-input w-2/5 px-3 py-3 rounded-xl border-[#C48B28]/45 text-center font-mono tracking-[0.25em] uppercase text-[#F4EFE6] text-base font-bold"
              />
              <button
                type="button"
                disabled={busy}
                onClick={handleJoin}
                className="btn-crypt flex-1 py-3 rounded-xl font-bold text-sm"
              >
                {t.joinRoom}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-3 border-t border-white/10">
              <button
                type="button"
                onClick={onOpenHowToPlay}
                className="hdr-btn py-2.5 rounded-xl text-xs font-bold text-[#E4DDD0] hover:text-white"
              >
                {t.howToPlay}
              </button>
              <button
                type="button"
                onClick={onOpenSettings}
                className="hdr-btn py-2.5 rounded-xl text-xs font-bold text-[#E4DDD0] hover:text-white"
              >
                {t.settings}
              </button>
            </div>
          </div>
        </div>

        {/* 12 Painted Portrait Cards */}
        <div className="lg:col-span-7 horror-panel rounded-3xl p-5 sm:p-6 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
            <div>
              <h2 className="text-sm sm:text-base font-black text-[#F4EFE6]">{t.chooseAvatar}</h2>
              <p className="text-[11px] text-[#94898C] mt-0.5">{t.chooseAvatarSub}</p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#1C0B10] border border-[#C48B28]/35 text-[11px] text-[#E5B354] font-bold shrink-0">
              {HORROR_AVATARS.length} {t.soulsLabel}
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 sm:gap-3">
            {HORROR_AVATARS.map((av) => {
              const selected = prefs.avatarId === av.id;
              const label = lang === 'ar' ? av.ar : av.en;
              return (
                <button
                  key={av.id}
                  type="button"
                  title={label}
                  aria-pressed={selected}
                  onClick={() => selectAvatar(av.id)}
                  className={`avatar-tile aspect-[4/4.5] flex flex-col justify-end text-center ${
                    selected ? 'is-selected' : ''
                  }`}
                >
                  <div className="absolute inset-0">
                    <AvatarPortrait avatarId={av.id} square className="w-full h-full" />
                  </div>
                  <div className="absolute inset-0 bg-gradient-to-t from-[#060204] via-[#060204]/25 to-transparent pointer-events-none" />
                  {selected && (
                    <span className="avatar-tile-check" aria-hidden="true">
                      <Check className="w-3 h-3" strokeWidth={3.2} />
                    </span>
                  )}
                  <span className="relative z-[2] px-2 pb-2 pt-4 text-[11px] sm:text-xs font-extrabold text-[#F4EFE6] drop-shadow-[0_1px_6px_rgba(0,0,0,0.95)] leading-tight line-clamp-1 w-full">
                    {label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
