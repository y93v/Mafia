import { motion } from 'framer-motion';
import type { Lang, RoleType, RoomDoc } from '../types/game';
import type { TranslationDict } from '../data/i18n';
import { getRoleCopy } from '../data/i18n';
import { AvatarPortrait } from '../components/AvatarPortrait';

interface GameOverScreenProps {
  t: TranslationDict;
  lang: Lang;
  room: RoomDoc;
  isHost: boolean;
  onPlayAgain: () => void;
  onReturnLobby: () => void;
  onLeaveRoom: () => void;
}

export function GameOverScreen({
  t,
  lang,
  room,
  isHost,
  onPlayAgain,
  onReturnLobby,
  onLeaveRoom,
}: GameOverScreenProps) {
  const isMafia = room.winner === 'mafia';
  const endMs = room.endedAt || Date.now();
  const mins = room.startedAt ? Math.max(1, Math.round((endMs - room.startedAt) / 60000)) : 1;
  const survivors = room.publicPlayers.filter((p) => p.alive).length;
  const roleColors: Record<RoleType, string> = {
    mafia: 'text-[#E0162B]',
    doctor: 'text-[#3A8F5C]',
    detective: 'text-[#E5B354]',
    citizen: 'text-[#E4DDD0]/80',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.32, ease: [0.23, 1, 0.32, 1] }}
      className="max-w-3xl w-full mx-auto space-y-5"
    >
      <div
        className={`gothic-frame rounded-3xl p-7 text-center border-2 ${
          isMafia ? 'border-[#E0162B]' : 'border-[#C48B28]'
        }`}
      >
        <div
          className={`inline-block px-3.5 py-1 rounded-full text-[10px] font-black tracking-[0.2em] uppercase border mb-3 ${
            isMafia
              ? 'bg-[#B80F1E]/25 border-[#E0162B] text-[#E0162B]'
              : 'bg-[#C48B28]/20 border-[#C48B28] text-[#E5B354]'
          }`}
        >
          {isMafia ? 'MAFIA VICTORY' : 'VILLAGE VICTORY'}
        </div>
        <h2
          className={`text-2xl sm:text-4xl font-black ${
            isMafia ? 'text-[#E0162B] horror-flicker' : 'text-[#E5B354]'
          }`}
        >
          {isMafia ? t.mafiaWins : t.citizensWins}
        </h2>
        <p className="text-sm text-[#E4DDD0]/85 mt-2 max-w-md mx-auto">
          {isMafia ? t.mafiaWinsSub : t.citizensWinsSub}
        </p>
        <div className="flex flex-wrap justify-center gap-3 mt-5 text-xs font-bold">
          <span className="px-3.5 py-1.5 rounded-xl bg-black/45 border border-white/10 text-[#E5B354]">
            {t.rounds}: {room.round}
          </span>
          <span className="px-3.5 py-1.5 rounded-xl bg-black/45 border border-white/10 text-[#E5B354]">
            {t.duration}: {mins}m
          </span>
          <span className="px-3.5 py-1.5 rounded-xl bg-black/45 border border-white/10 text-[#83DDB5]">
            {t.alive}: {survivors}/{room.publicPlayers.length}
          </span>
        </div>
      </div>

      <div className="horror-panel rounded-3xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
        {room.publicPlayers.map((p) => (
          <div
            key={p.uid}
            className="p-3.5 rounded-2xl bg-[#080406]/90 border border-white/10 flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-xl overflow-hidden border border-white/12 shrink-0">
                <AvatarPortrait avatarId={p.avatarId} alive={p.alive} square className="w-full h-full" />
              </div>
              <div className="min-w-0">
                <div
                  className={`text-sm font-black truncate ${
                    p.alive ? 'text-[#F4EFE6]' : 'text-[#94898C] line-through'
                  }`}
                >
                  {p.name}
                </div>
                {p.revealedRole && (
                  <div className={`text-xs font-bold ${roleColors[p.revealedRole]}`}>
                    {getRoleCopy(lang, p.revealedRole).name}
                  </div>
                )}
                {p.killedByName && (
                  <div className="text-[11px] font-bold text-[#E0162B]/90 mt-0.5">
                    {t.slainBy}: {p.killedByName}
                  </div>
                )}
              </div>
            </div>
            <span
              className={`text-[11px] px-2.5 py-1 rounded-full font-bold shrink-0 ${
                p.alive
                  ? 'bg-[#3A8F5C]/25 text-[#83DDB5] border border-[#3A8F5C]/40'
                  : 'bg-[#B80F1E]/25 text-[#E0162B] border border-[#E0162B]/40'
              }`}
            >
              {p.alive ? t.alive : t.eliminated}
            </span>
          </div>
        ))}
      </div>

      {room.publicEvents.length > 0 && (
        <div className="horror-panel rounded-3xl p-5 space-y-2.5">
          <h3 className="text-sm font-black text-[#E5B354] mb-2">{t.timeline}</h3>
          {room.publicEvents.map((ev, idx) => (
            <div
              key={idx}
              className="text-xs text-[#E4DDD0]/85 border-r-2 border-[#B80F1E] pr-3 py-0.5 leading-relaxed"
            >
              [{t.roundLabel} {ev.round}] {(lang === 'ar' ? ev.textAr : ev.textEn) || ev.text}
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap justify-center gap-3">
        {isHost && (
          <>
            <button
              type="button"
              onClick={onPlayAgain}
              className="btn-blood px-6 py-3 rounded-xl font-black text-sm"
            >
              {t.playAgain}
            </button>
            <button
              type="button"
              onClick={onReturnLobby}
              className="btn-crypt px-5 py-3 rounded-xl font-bold text-sm"
            >
              {t.returnLobby}
            </button>
          </>
        )}
        <button
          type="button"
          onClick={onLeaveRoom}
          className="btn-crypt px-5 py-3 rounded-xl font-bold text-sm"
        >
          {t.leaveRoom}
        </button>
      </div>
    </motion.div>
  );
}
