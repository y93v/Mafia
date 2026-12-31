import { motion } from 'framer-motion';
import { Crown, Skull } from 'lucide-react';
import type {
  Lang,
  PrivateAction,
  PrivatePlayer,
  PublicPlayer,
  RoomDoc,
} from '../types/game';
import type { TranslationDict } from '../data/i18n';
import { getRoleCopy } from '../data/i18n';
import { audioEngine } from '../services/audioEngine';
import { AvatarPortrait } from '../components/AvatarPortrait';
import { RitualTable3D } from '../components/three/RitualTable3D';

interface GameTableScreenProps {
  t: TranslationDict;
  lang: Lang;
  room: RoomDoc;
  me: PublicPlayer;
  myPrivate: PrivatePlayer | null;
  privateActions: Record<string, PrivateAction>;
  mafiaActions: Record<string, string>;
  isHost: boolean;
  selectedTarget: string | null;
  countdownText: string;
  revealedVoteCount: number;
  reducedMotion: boolean;
  lowPerf: boolean;
  onSelectTarget: (uid: string | null) => void;
  onSubmitNightAction: (uid: string) => void;
  onSubmitVote: (uid: string) => void;
  onSubmitVerdict: (choice: 'execute' | 'pardon') => void;
  onToggleReadyToVote: () => void;
  onExtendDiscussion: () => void;
  onStartVoting: () => void;
  onSkipDefense: () => void;
  onRingGavel: () => void;
  onOpenMyRole: () => void;
  onOpenDetectiveLog: () => void;
}

export function GameTableScreen({
  t,
  lang,
  room,
  me,
  myPrivate,
  privateActions,
  mafiaActions,
  isHost,
  selectedTarget,
  countdownText,
  revealedVoteCount,
  reducedMotion,
  lowPerf,
  onSelectTarget,
  onSubmitNightAction,
  onSubmitVote,
  onSubmitVerdict,
  onToggleReadyToVote,
  onExtendDiscussion,
  onStartVoting,
  onSkipDefense,
  onRingGavel,
  onOpenMyRole,
  onOpenDetectiveLog,
}: GameTableScreenProps) {
  const phase = room.phase;
  const isNight = phase.startsWith('NIGHT_');
  const myActionKey = `${room.matchId}_${room.round}_${phase}_${me.uid}`;
  const alreadyActed = Boolean(privateActions[myActionKey]);

  let canSelect = false;
  let selectStyle = 'selected';
  let title = '';
  let subtitle = '';

  if (phase === 'NIGHT_MAFIA' && me.alive && myPrivate?.role === 'mafia') {
    canSelect = !alreadyActed;
    selectStyle = 'selected';
    title = t.mafiaWakeTitle;
    subtitle = t.mafiaWakeSub;
  } else if (phase === 'NIGHT_DOCTOR' && me.alive && myPrivate?.role === 'doctor') {
    canSelect = !alreadyActed;
    selectStyle = 'selected-doctor';
    title = t.doctorWakeTitle;
    subtitle = t.doctorWakeSub;
  } else if (phase === 'NIGHT_DETECTIVE' && me.alive && myPrivate?.role === 'detective') {
    title = t.detectiveWakeTitle;
    if (room.round === 1) {
      canSelect = false;
      subtitle = t.detectiveFirstNightBlocked;
    } else {
      canSelect = !alreadyActed;
      selectStyle = 'selected-detective';
      subtitle = t.detectiveWakeSub;
    }
  } else if (phase === 'DISCUSSION') {
    title = t.discussionTitle;
    subtitle = room.morningAnnouncement || t.discussionSub;
  } else if (phase === 'VOTING') {
    canSelect = me.alive;
    selectStyle = 'selected';
    title = room.revote ? t.revoteTitle : t.votingTitle;
    subtitle = room.revote ? t.revoteSub : t.votingSub;
  } else if (phase === 'VOTE_REVEAL') {
    title = t.voteRevealTitle;
    const rList = room.voteRevealList || [];
    const idx = Math.max(0, Math.min(rList.length - 1, (revealedVoteCount || 1) - 1));
    const curV = rList[idx];
    if (curV) {
      const vn = room.publicPlayers.find((p) => p.uid === curV.voterUid)?.name || '';
      const tn =
        curV.targetUid === 'skip'
          ? t.skipVote
          : room.publicPlayers.find((p) => p.uid === curV.targetUid)?.name || '';
      subtitle = `${vn} -> ${tn}`;
    } else {
      subtitle = t.voteRevealSub;
    }
  } else if (phase === 'DEFENSE') {
    title = t.defenseTitle;
    subtitle = t.defenseSub;
  } else if (phase === 'VERDICT') {
    title = t.verdictTitle;
    subtitle = t.verdictSub;
  }

  const voteCounts: Record<string, number> = {};
  if (phase === 'VOTING') {
    Object.values(room.publicVotes || {}).forEach((tid) => {
      voteCounts[tid] = (voteCounts[tid] || 0) + 1;
    });
  } else if (phase === 'VOTE_REVEAL') {
    (room.voteRevealList || []).slice(0, revealedVoteCount).forEach((item) => {
      voteCounts[item.targetUid] = (voteCounts[item.targetUid] || 0) + 1;
    });
  }

  const mafiaTargetSet = new Set<string>();
  if (phase === 'NIGHT_MAFIA' && myPrivate?.role === 'mafia') {
    Object.values(mafiaActions).forEach((tid) => {
      if (tid && tid !== 'skip') mafiaTargetSet.add(tid);
    });
  }

  const players = room.publicPlayers;
  const accusedPlayer =
    phase === 'DEFENSE' || phase === 'VERDICT'
      ? players.find((p) => p.uid === room.accusedUid) || null
      : null;

  let execCount = 0;
  let pardonCount = 0;
  if (phase === 'VERDICT') {
    Object.values(room.verdictVotes || {}).forEach((v) => {
      if (v === 'execute') execCount++;
      else if (v === 'pardon') pardonCount++;
    });
  }

  const aliveCount = players.filter((p) => p.alive).length;
  const votedCount = phase === 'VOTING' ? Object.keys(room.publicVotes || {}).length : 0;
  const totalVerdict = execCount + pardonCount;
  const execPct = totalVerdict > 0 ? Math.round((execCount / totalVerdict) * 100) : 50;

  const selPlayer = selectedTarget ? players.find((p) => p.uid === selectedTarget) : null;
  const selSuffix = selPlayer ? `: ${selPlayer.name}` : '';
  const gavelUsed = (room.gavelRound || 0) === room.round;

  const readyList = Array.isArray(room.readyToVoteUids) ? room.readyToVoteUids : [];
  const aliveHumans = players.filter((p) => p.alive && !p.isBot).length;
  const neededReady = Math.floor(aliveHumans / 2) + 1;
  const iAmReadyToVote = readyList.includes(me.uid);

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.24 }}
      className="table-stage flex-1 flex flex-col justify-between gap-4"
    >
      {!me.alive && (
        <div className="mb-1 px-4 py-2.5 rounded-xl bg-[#1C0D12] border border-[#B80F1E]/50 text-xs text-[#E4DDD0] text-center font-bold">
          {t.spectatorBanner}
        </div>
      )}

      <div className="table-ring-container">
        {/* Center Ritual Altar with Three.js 3D Altar & Iron Cage */}
        <div className="ritual-table-surface">
          <RitualTable3D
            phase={phase}
            playerCount={players.length}
            reducedMotion={reducedMotion}
            lowPerf={lowPerf}
          />
          <div className="relative z-10 flex flex-col items-center">
            <div className="px-3 py-0.5 rounded-full bg-[#B80F1E]/25 border border-[#E0162B]/45 text-[10px] uppercase tracking-[0.2em] text-[#FF5E6E] font-black backdrop-blur-sm">
              {t.roundLabel} {room.round}
            </div>
            <h2 className="text-lg sm:text-xl font-black text-[#F7F2E9] mt-1.5 drop-shadow">
              {title}
            </h2>

            {accusedPlayer && (
              <div className="my-2 flex flex-col items-center gap-1.5">
                <div className="cage-portrait-wrap p-1 bg-[#1A0509]">
                  <AvatarPortrait avatarId={accusedPlayer.avatarId} className="w-16 h-16" />
                </div>
                <div className="text-sm font-black text-[#E0162B] horror-flicker">
                  {accusedPlayer.name}
                </div>
                {phase === 'VERDICT' && (
                  <>
                    <div className="flex items-center gap-3 text-xs font-black mt-0.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#B80F1E]/35 border border-[#E0162B] text-[#F4EFE6]">
                        {t.btnExecute}: {execCount}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#3A8F5C]/25 border border-[#3A8F5C] text-[#E4DDD0]">
                        {t.btnPardon}: {pardonCount}
                      </span>
                    </div>
                    <div className="w-44 h-2 rounded-full bg-[#3A8F5C]/45 overflow-hidden border border-white/15 mt-1">
                      <div
                        className="h-full bg-[#E0162B] transition-all duration-300"
                        style={{ width: `${execPct}%` }}
                      />
                    </div>
                  </>
                )}
              </div>
            )}

            <p className="text-xs text-[#E4DDD0]/85 mt-1 max-w-xs leading-relaxed drop-shadow">
              {subtitle}
            </p>

            {phase === 'VOTING' && (
              <div className="mt-1.5 px-2.5 py-0.5 rounded-full bg-[#C48B28]/18 border border-[#C48B28]/40 text-[11px] font-bold text-[#E5B354]">
                {t.votesLabel}: {votedCount} / {aliveCount}
              </div>
            )}

            <div className="mt-2 px-4 py-1 rounded-xl bg-[#050406]/88 border border-[#B80F1E]/45 font-mono text-xl sm:text-2xl font-black text-[#E0162B] tracking-wider shadow-inner">
              {countdownText}
            </div>
          </div>
        </div>

        {/* Player Seats Ring / Mobile Grid */}
        <div className="seats-mobile-grid">
          {players.map((p, idx) => {
            const angle = (idx / players.length) * Math.PI * 2 - Math.PI / 2;
            const x = 50 + 44 * Math.cos(angle);
            const y = 50 + 42 * Math.sin(angle);

            let eligible = canSelect && p.alive;
            if (
              phase === 'NIGHT_MAFIA' &&
              (p.uid === me.uid || (myPrivate?.teammates || []).includes(p.uid))
            ) {
              eligible = false;
            }
            if (phase === 'NIGHT_DOCTOR' && !room.publicSettings.docSelf && p.uid === me.uid) {
              eligible = false;
            }
            if ((phase === 'NIGHT_DETECTIVE' || phase === 'VOTING') && p.uid === me.uid) {
              eligible = false;
            }

            const isSelected = selectedTarget === p.uid;
            const isAccused = (phase === 'DEFENSE' || phase === 'VERDICT') && p.uid === room.accusedUid;
            const vCount = voteCounts[p.uid] || 0;
            const isMafiaTarget = mafiaTargetSet.has(p.uid);
            const isMe = p.uid === me.uid;

            return (
              <div
                key={p.uid}
                className="seat-node"
                style={{ left: `${x}%`, top: `${y}%` }}
              >
                <button
                  type="button"
                  disabled={!eligible}
                  onClick={() => {
                    if (!eligible) return;
                    audioEngine.click();
                    onSelectTarget(selectedTarget === p.uid ? null : p.uid);
                  }}
                  className={`seat-card w-full ${p.alive ? '' : 'eliminated'} flex flex-col items-center text-center gap-1.5 ${
                    isMe ? 'border-[#C48B28]/50' : ''
                  } ${eligible ? 'selectable' : ''} ${isSelected ? selectStyle : ''} ${
                    isAccused ? 'accused-cage' : ''
                  }`}
                >
                  <div className="relative p-0.5 rounded-full bg-[#060305] border border-white/10">
                    <AvatarPortrait
                      avatarId={p.avatarId}
                      alive={p.alive}
                      className="w-12 h-12 sm:w-14 sm:h-14"
                    />
                    {isMafiaTarget && (
                      <span
                        title={t.mafiaTargetTag}
                        className="absolute -top-1 -left-1 p-1 rounded-full bg-[#1C0408] border border-[#E0162B] shadow-[0_0_12px_#E0162B]"
                      >
                        <Skull className="w-3.5 h-3.5 text-[#E0162B]" />
                      </span>
                    )}
                    {vCount > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[20px] px-1.5 py-0.5 rounded-full bg-[#E0162B] text-[10px] font-black text-white shadow ring-2 ring-[#0A0507]">
                        {vCount}
                      </span>
                    )}
                    {isAccused && (
                      <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-[#E0162B] text-[9px] font-black text-white whitespace-nowrap shadow z-10">
                        {t.accusedTag}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-black text-[#F4EFE6] truncate w-full px-1">
                    {p.name}
                  </div>
                  <div className="text-[10px] font-bold flex items-center gap-1">
                    {p.uid === room.hostUid && <Crown className="w-3 h-3 text-[#C48B28]" />}
                    {!p.alive ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#B80F1E]/25 text-[#E0162B]">
                        {p.revealedRole ? getRoleCopy(lang, p.revealedRole).name : t.eliminated}
                      </span>
                    ) : isMe ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#C48B28]/20 text-[#E5B354]">
                        {t.you}
                      </span>
                    ) : (
                      <span className="text-[#94898C]">#{p.seat}</span>
                    )}
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom Sticky Action Bar */}
      <div className="sticky bottom-2 z-30 max-w-2xl w-full mx-auto horror-panel rounded-2xl p-2.5 sm:p-3 flex flex-wrap items-center justify-center gap-2">
        {isNight && canSelect && (
          <>
            <button
              type="button"
              disabled={!selectedTarget}
              onClick={() => selectedTarget && onSubmitNightAction(selectedTarget)}
              className="btn-blood px-6 py-3 rounded-xl font-black text-sm flex-1 sm:flex-none"
            >
              {t.confirmAction}
              {selSuffix}
            </button>
            <button
              type="button"
              onClick={() => onSubmitNightAction('skip')}
              className="btn-crypt px-4 py-3 rounded-xl font-bold text-xs"
            >
              {t.skipAction}
            </button>
          </>
        )}

        {phase === 'NIGHT_DETECTIVE' && me.alive && myPrivate?.role === 'detective' && room.round === 1 && (
          <div className="px-4 py-2.5 rounded-xl bg-[#C48B28]/20 border border-[#C48B28]/60 text-xs font-black text-[#F4EFE6]">
            {t.detectiveFirstNightBlocked}
          </div>
        )}

        {phase === 'DISCUSSION' && (
          <>
            {me.alive && (
              <button
                type="button"
                disabled={iAmReadyToVote}
                onClick={onToggleReadyToVote}
                className={`btn-lantern px-4 py-3 rounded-xl text-xs font-black ${
                  iAmReadyToVote ? 'opacity-70' : ''
                }`}
              >
                {t.readyToVote} ({readyList.length}/{neededReady})
              </button>
            )}
            {isHost && (
              <>
                <button
                  type="button"
                  onClick={onExtendDiscussion}
                  className="btn-crypt px-4 py-3 rounded-xl text-xs font-bold"
                >
                  {t.extendTime}
                </button>
                <button
                  type="button"
                  onClick={onStartVoting}
                  className="btn-blood px-6 py-3 rounded-xl text-sm font-black"
                >
                  {t.goToVote}
                </button>
              </>
            )}
          </>
        )}

        {phase === 'VOTING' && me.alive && (
          <>
            <button
              type="button"
              disabled={!selectedTarget}
              onClick={() => selectedTarget && onSubmitVote(selectedTarget)}
              className="btn-blood px-6 py-3 rounded-xl font-black text-sm flex-1 sm:flex-none"
            >
              {t.confirmVote}
              {selSuffix}
            </button>
            <button
              type="button"
              onClick={() => onSubmitVote('skip')}
              className="btn-crypt px-4 py-3 rounded-xl font-bold text-xs"
            >
              {t.skipVote}
            </button>
          </>
        )}

        {phase === 'DEFENSE' && isHost && (
          <button
            type="button"
            onClick={onSkipDefense}
            className="btn-blood px-6 py-3 rounded-xl text-sm font-black"
          >
            {t.skipToVerdict}
          </button>
        )}

        {phase === 'VERDICT' && me.alive && (
          <>
            {me.uid === room.accusedUid ? (
              <div className="px-4 py-2.5 rounded-xl bg-[#B80F1E]/25 border border-[#E0162B]/60 text-xs font-bold text-[#F4EFE6]">
                {t.onTrialWait}
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onSubmitVerdict('execute')}
                  className={`btn-blood px-6 py-3 rounded-xl font-black text-sm flex-1 sm:flex-none ${
                    room.verdictVotes?.[me.uid] === 'execute' ? 'ring-2 ring-white' : ''
                  }`}
                >
                  {t.btnExecute}
                </button>
                <button
                  type="button"
                  onClick={() => onSubmitVerdict('pardon')}
                  className={`btn-crypt px-6 py-3 rounded-xl font-black text-sm flex-1 sm:flex-none border-[#3A8F5C]/70 text-[#83DDB5] ${
                    room.verdictVotes?.[me.uid] === 'pardon'
                      ? 'ring-2 ring-[#3A8F5C] bg-[#3A8F5C]/25'
                      : ''
                  }`}
                >
                  {t.btnPardon}
                </button>
              </>
            )}
          </>
        )}

        {isHost &&
          (phase === 'DISCUSSION' || phase === 'VOTING' || phase === 'DEFENSE' || phase === 'VERDICT') && (
            <button
              type="button"
              disabled={gavelUsed}
              onClick={onRingGavel}
              className={`btn-crypt px-3.5 py-3 rounded-xl text-xs font-black border-[#C48B28]/50 text-[#E5B354] ${
                gavelUsed ? 'opacity-40 cursor-not-allowed' : ''
              }`}
            >
              {t.gavelBtn}
            </button>
          )}

        {myPrivate?.role && (
          <button
            type="button"
            onClick={onOpenMyRole}
            className="btn-crypt px-3.5 py-3 rounded-xl text-xs font-bold text-[#E5B354]"
          >
            {t.myRoleBtn}
          </button>
        )}

        {myPrivate?.role === 'detective' && (myPrivate.detectiveHistory || []).length > 0 && (
          <button
            type="button"
            onClick={onOpenDetectiveLog}
            className="btn-lantern px-3.5 py-3 rounded-xl text-xs font-black"
          >
            {t.detectiveLog}
          </button>
        )}
      </div>
    </motion.div>
  );
}
