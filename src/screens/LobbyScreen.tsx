import { motion } from 'framer-motion';
import { Copy, Crown } from 'lucide-react';
import type { Lang, PresetKey, RoomDoc, RoomSettings } from '../types/game';
import type { TranslationDict } from '../data/i18n';
import { PRESETS } from '../data/avatars';
import { validateLobby } from '../services/rules';
import { audioEngine } from '../services/audioEngine';
import { AvatarPortrait } from '../components/AvatarPortrait';

interface LobbyScreenProps {
  t: TranslationDict;
  lang: Lang;
  room: RoomDoc;
  myUid: string;
  isHost: boolean;
  onCopyInvite: (url: string) => void;
  onAddBot: () => void;
  onRemovePlayer: (uid: string) => void;
  onTransferHost: (uid: string) => void;
  onUpdateSettings: (patch: Partial<RoomSettings>, preset?: PresetKey) => void;
  onStartMatch: () => void;
}

export function LobbyScreen({
  t,
  lang,
  room,
  myUid,
  isHost,
  onCopyInvite,
  onAddBot,
  onRemovePlayer,
  onTransferHost,
  onUpdateSettings,
  onStartMatch,
}: LobbyScreenProps) {
  const s = room.publicSettings;
  const validation = validateLobby(room.publicPlayers, s, lang);
  const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${room.roomId}`;
  const pres = room.presence || {};
  const myMs = pres[myUid]?.toMillis ? pres[myUid]!.toMillis() : null;

  const timerRow = (
    label: string,
    key: keyof Pick<
      RoomSettings,
      'nightDuration' | 'discussionDuration' | 'votingDuration' | 'defenseDuration' | 'verdictDuration'
    >,
    min: number,
    max: number,
    step: number,
    fallback: number
  ) => {
    const val = s[key] ?? fallback;
    const adjust = (delta: number) => {
      if (!isHost) return;
      const next = Math.max(min, Math.min(max, val + delta));
      if (next !== val) {
        audioEngine.click();
        onUpdateSettings({ [key]: next });
      }
    };
    return (
      <div key={key} className="flex items-center justify-between gap-2">
        <span className="text-[#E4DDD0]/90">{label}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={!isHost || val <= min}
            onClick={() => adjust(-step)}
            className="w-7 h-7 rounded-lg bg-[#050406] border border-white/10 hover:border-[#E0162B]/60 text-[#E4DDD0] font-black text-sm disabled:opacity-35"
          >
            −
          </button>
          <span className="w-12 text-center font-mono font-bold text-[#E5B354]">
            {val}
            {t.secUnit}
          </span>
          <button
            type="button"
            disabled={!isHost || val >= max}
            onClick={() => adjust(step)}
            className="w-7 h-7 rounded-lg bg-[#050406] border border-white/10 hover:border-[#E0162B]/60 text-[#E4DDD0] font-black text-sm disabled:opacity-35"
          >
            +
          </button>
        </div>
      </div>
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.24, ease: [0.23, 1, 0.32, 1] }}
      className="grid grid-cols-1 lg:grid-cols-12 gap-5"
    >
      {/* Players Panel */}
      <div className="lg:col-span-7 horror-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <h2 className="text-base sm:text-lg font-black text-[#F4EFE6]">{t.players}</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-[#1C0B10] border border-[#C48B28]/35 font-mono text-xs font-bold text-[#E5B354]">
              {room.publicPlayers.length}/12
            </span>
          </div>
          <button
            type="button"
            onClick={() => onCopyInvite(inviteUrl)}
            className="btn-crypt px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>{t.copyInvite}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {room.publicPlayers.map((p) => {
            const isHostP = p.uid === room.hostUid;
            const pMs = pres[p.uid]?.toMillis ? pres[p.uid]!.toMillis() : null;
            const isOnline =
              p.isBot || (myMs !== null && pMs !== null ? myMs - pMs < 35000 : true);
            return (
              <motion.div
                layout
                key={p.uid}
                className={`relative p-3.5 rounded-2xl border flex flex-col items-center text-center gap-2 transition ${
                  isHostP
                    ? 'gothic-frame border-[#C48B28]/55'
                    : 'bg-[#090507]/88 border-[#B80F1E]/25 hover:border-[#E0162B]/45'
                }`}
              >
                <span
                  className={`absolute top-2.5 right-2.5 w-2 h-2 rounded-full ${
                    isOnline ? 'bg-[#3A8F5C] shadow-[0_0_8px_#3A8F5C]' : 'bg-[#C48B28]'
                  }`}
                />
                <div
                  className={`w-16 h-16 rounded-2xl overflow-hidden border ${
                    isHostP
                      ? 'border-[#C48B28]/70 shadow-[0_0_16px_rgba(196,139,40,0.3)]'
                      : 'border-white/12 bg-[#060305]'
                  }`}
                >
                  <AvatarPortrait avatarId={p.avatarId} square className="w-full h-full" />
                </div>
                <div className="text-xs sm:text-sm font-black text-[#F4EFE6] truncate w-full">
                  {p.name}
                </div>
                <div className="flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white/5 border border-white/10 text-[#E5B354]">
                  {isHostP && <Crown className="w-3 h-3 text-[#C48B28]" />}
                  <span>{isHostP ? t.host : p.isBot ? t.bot : `#${p.seat}`}</span>
                </div>
                {isHost && p.uid !== myUid && (
                  <div className="flex gap-1.5 mt-0.5">
                    {!p.isBot && (
                      <button
                        type="button"
                        onClick={() => onTransferHost(p.uid)}
                        className="hdr-btn px-2 py-1 rounded-lg text-[10px] font-bold text-[#E5B354]"
                      >
                        {t.makeHost}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onRemovePlayer(p.uid)}
                      className="px-2 py-1 rounded-lg bg-[#B80F1E]/25 hover:bg-[#B80F1E]/55 border border-[#E0162B]/35 text-[10px] font-bold text-[#F4EFE6] transition"
                    >
                      {t.kick}
                    </button>
                  </div>
                )}
              </motion.div>
            );
          })}
        </div>

        {isHost && (
          <button
            type="button"
            onClick={() => {
              audioEngine.click();
              onAddBot();
            }}
            className="btn-crypt w-full py-2.5 rounded-xl text-xs font-extrabold text-[#F26674] border-[#B80F1E]/35"
          >
            + {t.addBot}
          </button>
        )}
      </div>

      {/* Rules Panel */}
      <div className="lg:col-span-5 horror-panel rounded-3xl p-5 sm:p-6 space-y-4 h-fit">
        <h3 className="text-base font-black text-[#F4EFE6] flex items-center gap-2 pb-2.5 border-b border-white/10">
          <span className="w-2 h-2 rounded-full bg-[#E0162B]" />
          <span>{t.roomRules}</span>
        </h3>

        <div className="grid grid-cols-3 gap-1.5 bg-[#060305] p-1.5 rounded-xl border border-white/10">
          {(['classic', 'quick', 'massacre'] as const).map((k) => {
            const label =
              k === 'classic'
                ? t.presetClassic
                : k === 'quick'
                  ? t.presetQuick
                  : t.presetMassacre;
            return (
              <button
                key={k}
                type="button"
                disabled={!isHost}
                onClick={() => {
                  audioEngine.click();
                  onUpdateSettings(PRESETS[k], k);
                }}
                className={`py-2 rounded-lg text-xs font-extrabold transition ${
                  room.preset === k
                    ? 'bg-gradient-to-b from-[#D41427] to-[#8C0A16] text-white shadow-[0_2px_10px_rgba(224,22,43,0.45)]'
                    : 'text-[#94898C] hover:text-[#F4EFE6]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-[#E4DDD0]">{t.mafiaCount}</span>
            <div className="flex gap-1">
              {[1, 2, 3].map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={!isHost}
                  onClick={() => {
                    audioEngine.click();
                    onUpdateSettings({ mafiaCount: n });
                  }}
                  className={`w-8 h-8 rounded-lg font-black ${
                    s.mafiaCount === n ? 'bg-[#B80F1E] text-white' : 'bg-[#050406] text-[#94898C]'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[#E4DDD0]">{t.doctor}</span>
            <button
              type="button"
              disabled={!isHost}
              onClick={() => {
                audioEngine.click();
                onUpdateSettings({ enableDoctor: !s.enableDoctor });
              }}
              className={`px-3 py-1 rounded-lg font-bold ${
                s.enableDoctor
                  ? 'bg-[#3A8F5C]/25 text-[#F4EFE6] border border-[#3A8F5C]'
                  : 'bg-[#050406] text-[#94898C]'
              }`}
            >
              {s.enableDoctor ? t.enabled : t.disabled}
            </button>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[#E4DDD0]">{t.detective}</span>
            <button
              type="button"
              disabled={!isHost}
              onClick={() => {
                audioEngine.click();
                onUpdateSettings({ enableDetective: !s.enableDetective });
              }}
              className={`px-3 py-1 rounded-lg font-bold ${
                s.enableDetective
                  ? 'bg-[#C48B28]/25 text-[#E5B354] border border-[#C48B28]'
                  : 'bg-[#050406] text-[#94898C]'
              }`}
            >
              {s.enableDetective ? t.enabled : t.disabled}
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-white/10 space-y-2 text-xs">
          <div className="text-[11px] font-black text-[#E5B354] mb-1.5">{t.timersTitle}</div>
          {timerRow(t.nightDuration, 'nightDuration', 10, 45, 2, 20)}
          {timerRow(t.discussionDuration, 'discussionDuration', 30, 240, 15, 90)}
          {timerRow(t.votingDuration, 'votingDuration', 15, 90, 5, 45)}
          {timerRow(t.defenseDuration, 'defenseDuration', 10, 60, 5, 20)}
          {timerRow(t.verdictDuration, 'verdictDuration', 10, 45, 5, 15)}
        </div>

        <div className="pt-3 border-t border-white/10 space-y-2 text-xs">
          <div className="text-[11px] font-black text-[#E5B354] mb-1.5">{t.extraRulesTitle}</div>
          <div className="flex items-center justify-between">
            <span className="text-[#E4DDD0]/90">{t.revealOnElim}</span>
            <button
              type="button"
              disabled={!isHost}
              onClick={() => {
                audioEngine.click();
                onUpdateSettings({ revealOnElim: !s.revealOnElim });
              }}
              className={`px-3 py-1 rounded-lg font-bold ${
                s.revealOnElim
                  ? 'bg-[#B80F1E]/30 text-[#F4EFE6] border border-[#E0162B]/60'
                  : 'bg-[#050406] text-[#94898C]'
              }`}
            >
              {s.revealOnElim ? t.enabled : t.disabled}
            </button>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[#E4DDD0]/90">{t.docSelf}</span>
            <button
              type="button"
              disabled={!isHost}
              onClick={() => {
                audioEngine.click();
                onUpdateSettings({ docSelf: !s.docSelf });
              }}
              className={`px-3 py-1 rounded-lg font-bold ${
                s.docSelf
                  ? 'bg-[#3A8F5C]/25 text-[#F4EFE6] border border-[#3A8F5C]'
                  : 'bg-[#050406] text-[#94898C]'
              }`}
            >
              {s.docSelf ? t.enabled : t.disabled}
            </button>
          </div>
        </div>

        {!validation.ok && (
          <div className="p-3 rounded-xl bg-[#B80F1E]/20 border border-[#E0162B]/50 text-xs text-[#F4EFE6]">
            {validation.reason}
          </div>
        )}

        {isHost ? (
          <button
            type="button"
            disabled={!validation.ok}
            onClick={onStartMatch}
            className="btn-blood w-full py-3.5 rounded-xl font-black text-base"
          >
            {t.startGame}
          </button>
        ) : (
          <div className="py-3 rounded-xl bg-[#050406]/80 border border-white/10 text-center text-xs text-[#94898C]">
            {t.waitingHost}
          </div>
        )}
      </div>
    </motion.div>
  );
}
