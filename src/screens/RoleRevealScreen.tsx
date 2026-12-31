import { motion } from 'framer-motion';
import type { Lang, PrivatePlayer, PublicPlayer, RoomDoc } from '../types/game';
import type { TranslationDict } from '../data/i18n';
import { getRoleCopy } from '../data/i18n';
import { audioEngine } from '../services/audioEngine';
import { RoleCard3D } from '../components/three/RoleCard3D';

interface RoleRevealScreenProps {
  t: TranslationDict;
  lang: Lang;
  room: RoomDoc;
  me: PublicPlayer;
  myPrivate: PrivatePlayer | null;
  isHost: boolean;
  flipped: boolean;
  reducedMotion: boolean;
  lowPerf: boolean;
  onToggleFlip: () => void;
  onMarkReady: () => void;
  onStartNight: () => void;
}

export function RoleRevealScreen({
  t,
  lang,
  room,
  me,
  myPrivate,
  isHost,
  flipped,
  reducedMotion,
  lowPerf,
  onToggleFlip,
  onMarkReady,
  onStartNight,
}: RoleRevealScreenProps) {
  if (!myPrivate) {
    return (
      <div className="my-auto text-center text-sm font-bold text-[#E4DDD0]/80 animate-pulse">
        {t.dealingRoles}
      </div>
    );
  }

  const roleMeta = getRoleCopy(lang, myPrivate.role);
  const readyCount = room.publicPlayers.filter((p) => p.ready).length;
  const teammates = (myPrivate.teammates || [])
    .map((uid) => room.publicPlayers.find((p) => p.uid === uid)?.name)
    .filter((n): n is string => Boolean(n));

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
      className="max-w-md w-full mx-auto my-auto text-center space-y-4"
    >
      <RoleCard3D
        role={myPrivate.role}
        flipped={flipped}
        reducedMotion={reducedMotion}
        lowPerf={lowPerf}
        onToggleFlip={() => {
          if (!flipped) audioEngine.roleCue(myPrivate.role);
          onToggleFlip();
        }}
        frontBadge={t.fateCardLabel}
        frontTitle={t.tapToReveal}
        frontSub={t.keepSecret}
        teamLabel={roleMeta.team}
        roleName={roleMeta.name}
        roleObj={roleMeta.obj}
        roleAbility={roleMeta.ability}
        teammatesText={teammates.length ? `${t.teammates}: ${teammates.join('، ')}` : null}
      />

      <p className="text-[11px] text-[#94898C]">{t.dragCardHint}</p>

      <div className="space-y-2.5 max-w-sm mx-auto">
        {!me.ready ? (
          <button
            type="button"
            onClick={() => {
              audioEngine.confirm();
              onMarkReady();
            }}
            className="btn-lantern w-full py-3.5 rounded-xl font-black text-sm"
          >
            {t.imReady}
          </button>
        ) : (
          <div className="py-3 rounded-xl bg-[#3A8F5C]/20 border border-[#3A8F5C]/70 text-xs font-black text-[#F4EFE6]">
            {t.ready} ({readyCount}/{room.publicPlayers.length})
          </div>
        )}

        {isHost && (
          <button
            type="button"
            onClick={() => {
              audioEngine.click();
              onStartNight();
            }}
            className="btn-blood w-full py-3.5 rounded-xl font-black text-sm"
          >
            {t.beginNight}
          </button>
        )}
      </div>
    </motion.div>
  );
}
