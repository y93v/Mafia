import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getDoc,
  getDocs,
  getDocsFromServer,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  ConnectionStatus,
  CrimeSceneData,
  Lang,
  PresetKey,
  PrivateAction,
  PrivatePlayer,
  PublicPlayer,
  RoleType,
  RoomDoc,
  RoomSettings,
  ToastItem,
  UserPrefs,
} from '../types/game';
import { BOT_NAMES_AR, BOT_NAMES_EN, HORROR_AVATARS, PRESETS } from '../data/avatars';
import { DICT } from '../data/i18n';
import { firebaseClient, PREFS_STORAGE_KEY } from '../services/firebase';
import { audioEngine } from '../services/audioEngine';
import { checkWinner, generateRoomCode, shuffleRoles, validateLobby } from '../services/rules';

function loadInitialPrefs(): UserPrefs {
  const base: UserPrefs = {
    masterVol: 0.8,
    musicVol: 0.65,
    ambienceVol: 0.6,
    narratorVol: 0.85,
    sfxVol: 0.85,
    muted: false,
    narratorEnabled: true,
    reducedMotion:
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    lowPerf: false,
    haptics: true,
    wakeLock: false,
    avatarId: 'plague',
    playerName: '',
    lastRoomId: null,
  };
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_KEY);
    if (raw) Object.assign(base, JSON.parse(raw));
  } catch {
    // Ignore storage read failures
  }
  return base;
}

export interface SleepOverlayState {
  closed: boolean;
  waking: boolean;
  glow: string;
  roleTag: string;
  turnLabel: string;
}

export function useMafiaGame() {
  const [lang, setLangState] = useState<Lang>('ar');
  const [prefs, setPrefsState] = useState<UserPrefs>(loadInitialPrefs);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [uid, setUid] = useState<string | null>(null);
  const [connStatus, setConnStatus] = useState<ConnectionStatus>(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'connected'
  );

  const [roomId, setRoomId] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomDoc | null>(null);
  const [myPrivate, setMyPrivate] = useState<PrivatePlayer | null>(null);
  const [privateActions, setPrivateActions] = useState<Record<string, PrivateAction>>({});
  const [mafiaActions, setMafiaActions] = useState<Record<string, string>>({});

  const [selectedTarget, setSelectedTarget] = useState<string | null>(null);
  const [roleCardFlipped, setRoleCardFlipped] = useState(false);
  const [countdownText, setCountdownText] = useState('00:00');
  const [revealedVoteCount, setRevealedVoteCount] = useState(0);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [crimeScene, setCrimeScene] = useState<CrimeSceneData | null>(null);
  const [lightningNonce, setLightningNonce] = useState(0);
  const [sleepState, setSleepState] = useState<SleepOverlayState>({
    closed: false,
    waking: false,
    glow: 'rgba(120, 5, 15, 0.25)',
    roleTag: '',
    turnLabel: '',
  });

  // Refs for fresh state inside intervals and Firestore callbacks
  const langRef = useRef<Lang>(lang);
  langRef.current = lang;
  const prefsRef = useRef<UserPrefs>(prefs);
  prefsRef.current = prefs;
  const roomRef = useRef<RoomDoc | null>(room);
  roomRef.current = room;
  const roomIdRef = useRef<string | null>(roomId);
  roomIdRef.current = roomId;
  const myPrivateRef = useRef<PrivatePlayer | null>(myPrivate);
  myPrivateRef.current = myPrivate;
  const privateActionsRef = useRef<Record<string, PrivateAction>>(privateActions);
  privateActionsRef.current = privateActions;
  const uidRef = useRef<string | null>(uid);
  uidRef.current = uid;
  const sleepClosedRef = useRef(false);
  const lastPhaseKeyRef = useRef('');
  const lastGavelNonceRef = useRef(0);
  const advancingKeyRef = useRef<string | null>(null);
  const revealedVoteCountRef = useRef(0);
  const toastCounterRef = useRef(0);
  const unsubsRef = useRef<{
    room: Unsubscribe | null;
    priv: Unsubscribe | null;
    actions: Unsubscribe | null;
    mafia: Unsubscribe | null;
    mafiaKey: string;
    presenceTimer: number | null;
    tickTimer: number | null;
  }>({
    room: null,
    priv: null,
    actions: null,
    mafia: null,
    mafiaKey: '',
    presenceTimer: null,
    tickTimer: null,
  });

  const addToast = useCallback((msg: string, type: 'info' | 'success' | 'error' = 'info') => {
    const id = ++toastCounterRef.current;
    setToasts((prev) => [...prev.slice(-3), { id, msg, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }, []);

  const triggerLightning = useCallback(() => {
    if (prefsRef.current.reducedMotion) return;
    setLightningNonce((n) => n + 1);
  }, []);

  const updatePrefs = useCallback((patch: Partial<UserPrefs>) => {
    setPrefsState((prev) => {
      const next = { ...prev, ...patch };
      prefsRef.current = next;
      audioEngine.setPrefs(next);
      void firebaseClient.saveUserPrefs(next);
      return next;
    });
  }, []);

  const setLang = useCallback((nextLang: Lang) => {
    setLangState(nextLang);
    document.documentElement.lang = nextLang;
    document.documentElement.dir = nextLang === 'ar' ? 'rtl' : 'ltr';
  }, []);

  // Keep AudioEngine prefs synced and visibility listener active
  useEffect(() => {
    audioEngine.setPrefs(prefs);
    document.body.classList.toggle('reduced-motion', prefs.reducedMotion);
  }, [prefs]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    const onOnline = () => setConnStatus('connected');
    const onOffline = () => setConnStatus('offline');
    const onVis = () => audioEngine.syncVolumes();
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Auto-unlock Web Audio on first pointer interaction
  useEffect(() => {
    const autoUnlock = () => {
      if (!audioEngine.unlocked && !prefsRef.current.muted) {
        audioEngine.init();
        audioEngine.setPhaseMusic(roomRef.current ? roomRef.current.phase.toLowerCase() : 'home');
      }
    };
    window.addEventListener('pointerdown', autoUnlock, { once: true });
    return () => window.removeEventListener('pointerdown', autoUnlock);
  }, []);

  // Initialize Firebase auth & cloud prefs
  useEffect(() => {
    let active = true;
    firebaseClient
      .init()
      .then(async (u) => {
        if (!active) return;
        setUid(u.uid);
        uidRef.current = u.uid;
        const remote = await firebaseClient.loadUserPrefs();
        if (remote && active) {
          setPrefsState((prev) => {
            const merged = { ...prev, ...remote };
            prefsRef.current = merged;
            audioEngine.setPrefs(merged);
            try {
              localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(merged));
            } catch {
              // Ignore
            }
            return merged;
          });
        }
        setAuthReady(true);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setAuthError(err instanceof Error ? err.message : 'Firebase initialization failed');
      });
    return () => {
      active = false;
    };
  }, []);

  const cleanupListeners = useCallback(() => {
    const u = unsubsRef.current;
    u.room?.();
    u.priv?.();
    u.actions?.();
    u.mafia?.();
    if (u.presenceTimer !== null) window.clearInterval(u.presenceTimer);
    if (u.tickTimer !== null) window.clearInterval(u.tickTimer);
    unsubsRef.current = {
      room: null,
      priv: null,
      actions: null,
      mafia: null,
      mafiaKey: '',
      presenceTimer: null,
      tickTimer: null,
    };
    setMafiaActions({});
  }, []);

  const buildGameOverPlayers = useCallback(
    async (
      curRoomId: string,
      matchId: string,
      updatedPlayers: PublicPlayer[],
      roleMap: Record<string, RoleType>
    ): Promise<PublicPlayer[]> => {
      const actionsCol = firebaseClient.privateActionsCol(curRoomId);
      let actionsSnap;
      try {
        actionsSnap = await getDocsFromServer(actionsCol);
      } catch {
        actionsSnap = await getDocs(actionsCol);
      }
      const mafiaByRound: Record<number, Record<string, string[]>> = {};
      const docByRound: Record<number, string> = {};
      actionsSnap.forEach((d) => {
        const a = d.data() as PrivateAction;
        if (!a || a.matchId !== matchId) return;
        if (a.phase === 'NIGHT_MAFIA' && a.targetUid !== 'skip') {
          if (!mafiaByRound[a.round]) mafiaByRound[a.round] = {};
          if (!mafiaByRound[a.round][a.targetUid]) mafiaByRound[a.round][a.targetUid] = [];
          const kp = updatedPlayers.find((p) => p.uid === a.uid);
          if (kp) mafiaByRound[a.round][a.targetUid].push(kp.name);
        }
        if (a.phase === 'NIGHT_DOCTOR' && a.targetUid !== 'skip') {
          docByRound[a.round] = a.targetUid;
        }
      });

      return updatedPlayers.map((p) => {
        let killedByName: string | null = null;
        if (!p.alive) {
          for (const [rStr, targets] of Object.entries(mafiaByRound)) {
            const r = Number(rStr);
            if (targets[p.uid]?.length && docByRound[r] !== p.uid) {
              killedByName = targets[p.uid].join('، ');
              break;
            }
          }
        }
        return { ...p, revealedRole: roleMap[p.uid] ?? null, killedByName };
      });
    },
    []
  );

  const runBotNightActions = useCallback(
    async (curRoomId: string, curRoom: RoomDoc, targetPhase: 'NIGHT_MAFIA' | 'NIGHT_DOCTOR' | 'NIGHT_DETECTIVE') => {
      const { matchId, round, publicPlayers } = curRoom;
      const alive = publicPlayers.filter((p) => p.alive);
      for (const p of alive) {
        if (!p.isBot) continue;
        const ps = await getDoc(firebaseClient.privatePlayerRef(curRoomId, p.uid));
        if (!ps.exists()) continue;
        const role = (ps.data() as PrivatePlayer).role;
        if (targetPhase === 'NIGHT_MAFIA' && role === 'mafia') {
          const targets = alive.filter((t) => t.uid !== p.uid);
          if (targets.length) {
            const pick = targets[Math.floor(Math.random() * targets.length)].uid;
            await setDoc(
              firebaseClient.privateActionRef(curRoomId, `${matchId}_${round}_${targetPhase}_${p.uid}`),
              { matchId, round, phase: targetPhase, uid: p.uid, targetUid: pick, createdAt: Date.now() }
            );
          }
        } else if (targetPhase === 'NIGHT_DOCTOR' && role === 'doctor') {
          const pick = alive[Math.floor(Math.random() * alive.length)].uid;
          await setDoc(
            firebaseClient.privateActionRef(curRoomId, `${matchId}_${round}_${targetPhase}_${p.uid}`),
            { matchId, round, phase: targetPhase, uid: p.uid, targetUid: pick, createdAt: Date.now() }
          );
        }
      }
    },
    []
  );

  const runBotVotes = useCallback(async (curRoomId: string, curRoom: RoomDoc, isRevote = false) => {
    const { matchId, round, publicPlayers } = curRoom;
    const alive = publicPlayers.filter((p) => p.alive);
    for (const p of alive) {
      if (!p.isBot) continue;
      const others = alive.filter((t) => t.uid !== p.uid);
      const pick =
        Math.random() < 0.2 || !others.length
          ? 'skip'
          : others[Math.floor(Math.random() * others.length)].uid;
      const key = `${matchId}_${round}_VOTING_${isRevote ? 'revote_' : ''}${p.uid}`;
      await setDoc(firebaseClient.privateActionRef(curRoomId, key), {
        matchId,
        round,
        phase: 'VOTING',
        isRevote,
        uid: p.uid,
        targetUid: pick,
        createdAt: Date.now(),
      });
      await updateDoc(firebaseClient.roomRef(curRoomId), { [`publicVotes.${p.uid}`]: pick });
    }
  }, []);

  const runBotVerdictVotes = useCallback(
    async (curRoomId: string, curRoom: RoomDoc, accusedUid: string | null) => {
      const alive = curRoom.publicPlayers.filter((p) => p.alive && p.uid !== accusedUid);
      for (const p of alive) {
        if (!p.isBot) continue;
        const pick = Math.random() < 0.62 ? 'execute' : 'pardon';
        await updateDoc(firebaseClient.roomRef(curRoomId), { [`verdictVotes.${p.uid}`]: pick });
      }
    },
    []
  );

  const resolveNight = useCallback(
    async (curRoomId: string, curRoom: RoomDoc) => {
      const { matchId, round, publicPlayers, publicSettings, publicEvents } = curRoom;
      const actionsCol = firebaseClient.privateActionsCol(curRoomId);
      let actionsSnap;
      try {
        actionsSnap = await getDocsFromServer(actionsCol);
      } catch {
        actionsSnap = await getDocs(actionsCol);
      }
      const mafiaVotes: Record<string, string> = {};
      let doctorTarget: string | null = null;
      actionsSnap.forEach((d) => {
        const a = d.data() as PrivateAction;
        if (a.matchId !== matchId || a.round !== round) return;
        if (a.phase === 'NIGHT_MAFIA' && a.targetUid !== 'skip') mafiaVotes[a.uid] = a.targetUid;
        if (a.phase === 'NIGHT_DOCTOR' && a.targetUid !== 'skip') doctorTarget = a.targetUid;
      });

      const counts: Record<string, number> = {};
      Object.values(mafiaVotes).forEach((tid) => {
        counts[tid] = (counts[tid] || 0) + 1;
      });
      let victimUid: string | null = null;
      let maxV = 0;
      for (const [tid, c] of Object.entries(counts)) {
        if (c > maxV) {
          maxV = c;
          victimUid = tid;
        }
      }

      const roleMap: Record<string, RoleType> = {};
      await Promise.all(
        publicPlayers.map(async (p) => {
          const ps = await getDoc(firebaseClient.privatePlayerRef(curRoomId, p.uid));
          if (ps.exists()) roleMap[p.uid] = (ps.data() as PrivatePlayer).role;
        })
      );

      let killedUid: string | null = null;
      const isAr = langRef.current === 'ar';
      let announcement = isAr
        ? 'مرّت الليلة بصمت مخيف... لم يُقتل أحد.'
        : 'The night passed in eerie silence... nobody died.';
      if (victimUid) {
        const v = publicPlayers.find((p) => p.uid === victimUid);
        if (doctorTarget === victimUid) {
          announcement = isAr
            ? 'هاجم القتلة في الظلام، لكن طبيب الطاعون أنقذ الضحية!'
            : 'Killers struck in the dark, but the Plague Doctor saved them!';
        } else if (v) {
          killedUid = victimUid;
          announcement = isAr
            ? `عُثر على جثة "${v.name}" غارقة في الدماء عند الفجر!`
            : `"${v.name}" was found slain at dawn!`;
        }
      }

      const updatedPlayers = publicPlayers.map((p) =>
        p.uid === killedUid
          ? { ...p, alive: false, revealedRole: publicSettings.revealOnElim ? roleMap[p.uid] : null }
          : p
      );
      const newEvents = [...publicEvents, { round, type: 'dawn' as const, text: announcement }];
      const winner = checkWinner(updatedPlayers, roleMap);

      if (winner) {
        const allRevealed = await buildGameOverPlayers(curRoomId, matchId, updatedPlayers, roleMap);
        await updateDoc(firebaseClient.roomRef(curRoomId), {
          publicPlayers: allRevealed,
          publicEvents: newEvents,
          morningAnnouncement: announcement,
          eliminatedThisPhase: killedUid,
          phase: 'GAME_OVER',
          winner,
          phaseEndsAt: null,
        });
      } else {
        await updateDoc(firebaseClient.roomRef(curRoomId), {
          publicPlayers: updatedPlayers,
          publicEvents: newEvents,
          morningAnnouncement: announcement,
          eliminatedThisPhase: killedUid,
          readyToVoteUids: [],
          phase: 'DISCUSSION',
          phaseEndsAt: Date.now() + (publicSettings.discussionDuration || 90) * 1000,
        });
      }
    },
    [buildGameOverPlayers]
  );

  const startVoting = useCallback(async () => {
    const curRoom = roomRef.current;
    const curRoomId = roomIdRef.current;
    if (!curRoom || !curRoomId || curRoom.hostUid !== uidRef.current) return;
    await updateDoc(firebaseClient.roomRef(curRoomId), {
      phase: 'VOTING',
      revote: false,
      publicVotes: {},
      phaseEndsAt: Date.now() + (curRoom.publicSettings.votingDuration || 45) * 1000,
    });
    await runBotVotes(curRoomId, curRoom, false);
  }, [runBotVotes]);

  const resolveVoting = useCallback(async (curRoomId: string, curRoom: RoomDoc) => {
    const { matchId, round } = curRoom;
    const isRevote = !!curRoom.revote;
    const actionsCol = firebaseClient.privateActionsCol(curRoomId);
    let actionsSnap;
    try {
      actionsSnap = await getDocsFromServer(actionsCol);
    } catch {
      actionsSnap = await getDocs(actionsCol);
    }
    const votes: Record<string, string> = {};
    actionsSnap.forEach((d) => {
      const a = d.data() as PrivateAction;
      if (
        a.matchId === matchId &&
        a.round === round &&
        a.phase === 'VOTING' &&
        Boolean(a.isRevote) === isRevote
      ) {
        votes[a.uid] = a.targetUid;
      }
    });
    const voteRevealList = Object.entries(votes).map(([voterUid, targetUid]) => ({
      voterUid,
      targetUid,
    }));
    const revealMs = Math.max(3200, voteRevealList.length * 800 + 1200);
    await updateDoc(firebaseClient.roomRef(curRoomId), {
      publicVotes: votes,
      voteRevealList,
      voteRevealStartedAt: Date.now(),
      phase: 'VOTE_REVEAL',
      phaseEndsAt: Date.now() + revealMs,
    });
  }, []);

  const finalizeVotingAfterReveal = useCallback(
    async (curRoomId: string, curRoom: RoomDoc) => {
      const { matchId, round, publicPlayers, publicSettings, publicEvents, publicVotes } = curRoom;
      const isRevote = !!curRoom.revote;
      const votes = publicVotes || {};

      const counts: Record<string, number> = {};
      Object.values(votes).forEach((tid) => {
        counts[tid] = (counts[tid] || 0) + 1;
      });
      let topUid: string | null = null;
      let topC = 0;
      let tie = false;
      for (const [tid, c] of Object.entries(counts)) {
        if (c > topC) {
          topC = c;
          topUid = tid;
          tie = false;
        } else if (c === topC) {
          tie = true;
        }
      }

      const isAr = langRef.current === 'ar';
      if (topUid && topUid !== 'skip' && !tie) {
        if (isRevote) {
          const roleMap: Record<string, RoleType> = {};
          await Promise.all(
            publicPlayers.map(async (p) => {
              const ps = await getDoc(firebaseClient.privatePlayerRef(curRoomId, p.uid));
              if (ps.exists()) roleMap[p.uid] = (ps.data() as PrivatePlayer).role;
            })
          );
          const victim = publicPlayers.find((p) => p.uid === topUid);
          const msg = isAr
            ? `الحكم النهائي: أعدمت القرية "${victim?.name || ''}" مباشرة في جولة الإعادة!`
            : `Final Judgment: The village executed "${victim?.name || ''}" directly in the revote!`;
          const updatedPlayers = publicPlayers.map((p) =>
            p.uid === topUid
              ? { ...p, alive: false, revealedRole: publicSettings.revealOnElim ? roleMap[p.uid] : null }
              : p
          );
          const newEvents = [...publicEvents, { round, type: 'vote' as const, text: msg }];
          const winner = checkWinner(updatedPlayers, roleMap);

          if (winner) {
            const allRevealed = await buildGameOverPlayers(curRoomId, matchId, updatedPlayers, roleMap);
            await updateDoc(firebaseClient.roomRef(curRoomId), {
              publicPlayers: allRevealed,
              publicEvents: newEvents,
              publicVotes: votes,
              accusedUid: null,
              verdictVotes: {},
              revote: false,
              eliminatedThisPhase: topUid,
              phase: 'GAME_OVER',
              winner,
              phaseEndsAt: null,
            });
          } else {
            await updateDoc(firebaseClient.roomRef(curRoomId), {
              publicPlayers: updatedPlayers,
              publicEvents: newEvents,
              publicVotes: votes,
              accusedUid: null,
              verdictVotes: {},
              revote: false,
              eliminatedThisPhase: topUid,
              phase: 'NIGHT_START',
              round: round + 1,
              phaseEndsAt: Date.now() + 3500,
            });
          }
        } else {
          const defSec = publicSettings.defenseDuration || 20;
          await updateDoc(firebaseClient.roomRef(curRoomId), {
            publicVotes: votes,
            accusedUid: topUid,
            verdictVotes: {},
            phase: 'DEFENSE',
            phaseEndsAt: Date.now() + defSec * 1000,
          });
        }
      } else {
        const msg = isAr
          ? isRevote
            ? 'انتهت جولة الإعادة بالتعادل — لم يُعدم أحد الليلة.'
            : 'ترددت القرية بالتعادل، لم يُسحب أحد إلى القفص.'
          : isRevote
            ? 'The revote ended in a tie — nobody was executed.'
            : 'The village hesitated in a tie. Nobody was put in the cage.';
        await updateDoc(firebaseClient.roomRef(curRoomId), {
          publicEvents: [...publicEvents, { round, type: 'vote', text: msg }],
          publicVotes: votes,
          accusedUid: null,
          verdictVotes: {},
          revote: false,
          eliminatedThisPhase: null,
          phase: 'NIGHT_START',
          round: round + 1,
          phaseEndsAt: Date.now() + 3500,
        });
      }
    },
    [buildGameOverPlayers]
  );

  const startVerdict = useCallback(
    async (curRoomId: string, curRoom: RoomDoc) => {
      const accusedUid = curRoom.accusedUid;
      const verdSec = curRoom.publicSettings.verdictDuration || 15;
      await updateDoc(firebaseClient.roomRef(curRoomId), {
        phase: 'VERDICT',
        verdictVotes: {},
        phaseEndsAt: Date.now() + verdSec * 1000,
      });
      await runBotVerdictVotes(curRoomId, curRoom, accusedUid);
    },
    [runBotVerdictVotes]
  );

  const resolveVerdict = useCallback(
    async (curRoomId: string, curRoom: RoomDoc) => {
      const { matchId, round, publicPlayers, publicSettings, publicEvents, accusedUid } = curRoom;
      const latestSnap = await getDoc(firebaseClient.roomRef(curRoomId));
      const vVotes: Record<string, 'execute' | 'pardon'> = latestSnap.exists()
        ? ((latestSnap.data() as RoomDoc).verdictVotes || {})
        : curRoom.verdictVotes || {};

      let execCount = 0;
      let pardonCount = 0;
      Object.values(vVotes).forEach((v) => {
        if (v === 'execute') execCount++;
        else if (v === 'pardon') pardonCount++;
      });

      const roleMap: Record<string, RoleType> = {};
      await Promise.all(
        publicPlayers.map(async (p) => {
          const ps = await getDoc(firebaseClient.privatePlayerRef(curRoomId, p.uid));
          if (ps.exists()) roleMap[p.uid] = (ps.data() as PrivatePlayer).role;
        })
      );

      const accused = publicPlayers.find((p) => p.uid === accusedUid);
      const isAr = langRef.current === 'ar';
      let elimUid: string | null = null;
      let msg = isAr
        ? `نال "${accused?.name || ''}" العفو وخرج من القفص (${pardonCount} عفو مقابل ${execCount} إعدام) — يُعاد التصويت بنصف المدة لحكم نهائي!`
        : `"${accused?.name || ''}" was pardoned (${pardonCount} pardon vs ${execCount} execute) — revote starts at half duration for a final judgment!`;

      if (accused && execCount > pardonCount) {
        elimUid = accused.uid;
        msg = isAr
          ? `نفّذت القرية حكم الإعدام في "${accused.name}" (${execCount} إعدام مقابل ${pardonCount} عفو)!`
          : `The village executed "${accused.name}" (${execCount} execute vs ${pardonCount} pardon)!`;
      }

      const newEvents = [...publicEvents, { round, type: 'vote' as const, text: msg }];

      if (!elimUid) {
        const halfVotingSec = Math.max(10, Math.ceil((publicSettings.votingDuration || 45) / 2));
        await updateDoc(firebaseClient.roomRef(curRoomId), {
          publicEvents: newEvents,
          accusedUid: null,
          verdictVotes: {},
          publicVotes: {},
          revote: true,
          eliminatedThisPhase: null,
          phase: 'VOTING',
          phaseEndsAt: Date.now() + halfVotingSec * 1000,
        });
        await runBotVotes(curRoomId, { ...curRoom, revote: true }, true);
        return;
      }

      const updatedPlayers = publicPlayers.map((p) =>
        p.uid === elimUid
          ? { ...p, alive: false, revealedRole: publicSettings.revealOnElim ? roleMap[p.uid] : null }
          : p
      );
      const winner = checkWinner(updatedPlayers, roleMap);

      if (winner) {
        const allRevealed = await buildGameOverPlayers(curRoomId, matchId, updatedPlayers, roleMap);
        await updateDoc(firebaseClient.roomRef(curRoomId), {
          publicPlayers: allRevealed,
          publicEvents: newEvents,
          accusedUid: null,
          verdictVotes: {},
          revote: false,
          eliminatedThisPhase: elimUid,
          phase: 'GAME_OVER',
          winner,
          phaseEndsAt: null,
        });
      } else {
        await updateDoc(firebaseClient.roomRef(curRoomId), {
          publicPlayers: updatedPlayers,
          publicEvents: newEvents,
          accusedUid: null,
          verdictVotes: {},
          revote: false,
          eliminatedThisPhase: elimUid,
          phase: 'NIGHT_START',
          round: round + 1,
          phaseEndsAt: Date.now() + 3500,
        });
      }
    },
    [buildGameOverPlayers, runBotVotes]
  );

  const advancePhaseIfExpired = useCallback(async () => {
    const curRoom = roomRef.current;
    const curRoomId = roomIdRef.current;
    if (!curRoom || !curRoomId || curRoom.hostUid !== uidRef.current) return;

    const { matchId, round, phase } = curRoom;
    const revTag = curRoom.revote ? '_revote' : '';
    const idempKey = `${matchId}_${round}_${phase}${revTag}`;
    if (advancingKeyRef.current === idempKey) return;
    if (curRoom.resolvedKeys && curRoom.resolvedKeys[idempKey]) return;
    advancingKeyRef.current = idempKey;

    const ref = firebaseClient.roomRef(curRoomId);
    try {
      const claimed = await runTransaction(firebaseClient.db!, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) return false;
        const d = snap.data() as RoomDoc;
        if (
          d.phase !== phase ||
          d.round !== round ||
          Boolean(d.revote) !== Boolean(curRoom.revote) ||
          (d.resolvedKeys && d.resolvedKeys[idempKey])
        ) {
          return false;
        }
        tx.update(ref, { [`resolvedKeys.${idempKey}`]: true });
        return true;
      });
      if (!claimed) {
        advancingKeyRef.current = null;
        return;
      }
    } catch {
      advancingKeyRef.current = null;
      return;
    }

    const nightMs = (curRoom.publicSettings.nightDuration || 20) * 1000;
    try {
      if (phase === 'NIGHT_START') {
        await runBotNightActions(curRoomId, curRoom, 'NIGHT_MAFIA');
        await updateDoc(ref, { phase: 'NIGHT_MAFIA', phaseEndsAt: Date.now() + nightMs });
      } else if (phase === 'NIGHT_MAFIA') {
        await runBotNightActions(curRoomId, curRoom, 'NIGHT_DOCTOR');
        await updateDoc(ref, { phase: 'NIGHT_DOCTOR', phaseEndsAt: Date.now() + nightMs });
      } else if (phase === 'NIGHT_DOCTOR') {
        await runBotNightActions(curRoomId, curRoom, 'NIGHT_DETECTIVE');
        await updateDoc(ref, { phase: 'NIGHT_DETECTIVE', phaseEndsAt: Date.now() + nightMs });
      } else if (phase === 'NIGHT_DETECTIVE') {
        await resolveNight(curRoomId, curRoom);
      } else if (phase === 'DISCUSSION') {
        await startVoting();
      } else if (phase === 'VOTING') {
        await resolveVoting(curRoomId, curRoom);
      } else if (phase === 'VOTE_REVEAL') {
        await finalizeVotingAfterReveal(curRoomId, curRoom);
      } else if (phase === 'DEFENSE') {
        await startVerdict(curRoomId, curRoom);
      } else if (phase === 'VERDICT') {
        await resolveVerdict(curRoomId, curRoom);
      }
    } catch {
      await updateDoc(ref, { [`resolvedKeys.${idempKey}`]: false }).catch(() => {});
    } finally {
      advancingKeyRef.current = null;
    }
  }, [
    finalizeVotingAfterReveal,
    resolveNight,
    resolveVerdict,
    resolveVoting,
    runBotNightActions,
    startVerdict,
    startVoting,
  ]);

  const leaveRoom = useCallback(
    async (notifyServer = true) => {
      const oldRoomId = roomIdRef.current;
      const oldPhase = roomRef.current?.phase;
      const myUid = uidRef.current;

      cleanupListeners();
      sleepClosedRef.current = false;
      setSleepState({
        closed: false,
        waking: false,
        glow: 'rgba(120, 5, 15, 0.25)',
        roleTag: '',
        turnLabel: '',
      });
      audioEngine.stopHeartbeat();
      audioEngine.setPhaseMusic('home');
      document.body.classList.remove('mode-day');

      setRoomId(null);
      roomIdRef.current = null;
      setRoom(null);
      roomRef.current = null;
      setMyPrivate(null);
      myPrivateRef.current = null;
      setPrivateActions({});
      privateActionsRef.current = {};
      setSelectedTarget(null);
      setRoleCardFlipped(false);
      setCrimeScene(null);
      setRevealedVoteCount(0);
      revealedVoteCountRef.current = 0;
      lastPhaseKeyRef.current = '';
      lastGavelNonceRef.current = 0;
      advancingKeyRef.current = null;
      updatePrefs({ lastRoomId: null });

      if (notifyServer && oldRoomId && myUid && oldPhase === 'LOBBY') {
        const ref = firebaseClient.roomRef(oldRoomId);
        try {
          await runTransaction(firebaseClient.db!, async (tx) => {
            const snap = await tx.get(ref);
            if (!snap.exists()) return;
            const d = snap.data() as RoomDoc;
            if (d.phase !== 'LOBBY') return;
            const remaining = (d.publicPlayers || []).filter((p) => p.uid !== myUid);
            let nextHost = d.hostUid;
            if (d.hostUid === myUid) {
              const pMap = d.presence || {};
              const curMyMs = pMap[myUid]?.toMillis ? pMap[myUid]!.toMillis() : null;
              const activeHuman = remaining.find((p) => {
                if (p.isBot) return false;
                const pMs = pMap[p.uid]?.toMillis ? pMap[p.uid]!.toMillis() : null;
                return curMyMs !== null && pMs !== null && curMyMs - pMs < 35000;
              });
              nextHost = (activeHuman || remaining.find((p) => !p.isBot))?.uid || d.hostUid;
            }
            tx.update(ref, { publicPlayers: remaining, hostUid: nextHost });
          });
        } catch {
          // Ignore leave cleanup errors
        }
      }
    },
    [cleanupListeners, updatePrefs]
  );

  // Heartbeat + Host failover
  const heartbeat = useCallback(async () => {
    const curRoomId = roomIdRef.current;
    const myUid = uidRef.current;
    if (!curRoomId || !myUid || !navigator.onLine) return;
    const ref = firebaseClient.roomRef(curRoomId);
    try {
      await updateDoc(ref, { [`presence.${myUid}`]: serverTimestamp() });
    } catch {
      return;
    }

    const curRoom = roomRef.current;
    if (!curRoom || curRoom.hostUid === myUid) return;
    const pres = curRoom.presence || {};
    const myMs = pres[myUid]?.toMillis ? pres[myUid]!.toMillis() : null;
    const hostExists = (curRoom.publicPlayers || []).some(
      (p) => p.uid === curRoom.hostUid && !p.isBot
    );
    const hostMs = pres[curRoom.hostUid]?.toMillis ? pres[curRoom.hostUid]!.toMillis() : null;
    const hostTimedOut = !hostExists || (myMs !== null && hostMs !== null && myMs - hostMs > 60000);
    if (!hostTimedOut) return;

    try {
      await runTransaction(firebaseClient.db!, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) return;
        const d = snap.data() as RoomDoc;
        if (d.hostUid === myUid) return;
        const pMap = d.presence || {};
        const curMyMs = pMap[myUid]?.toMillis ? pMap[myUid]!.toMillis() : null;
        const curHostExists = (d.publicPlayers || []).some(
          (p) => p.uid === d.hostUid && !p.isBot
        );
        const curHostMs = pMap[d.hostUid]?.toMillis ? pMap[d.hostUid]!.toMillis() : null;
        const stillTimedOut =
          !curHostExists || (curMyMs !== null && curHostMs !== null && curMyMs - curHostMs > 60000);
        if (!stillTimedOut) return;

        const active = (d.publicPlayers || []).filter((p) => {
          if (p.isBot) return false;
          const pMs = pMap[p.uid]?.toMillis ? pMap[p.uid]!.toMillis() : null;
          return curMyMs !== null && pMs !== null && curMyMs - pMs < 35000;
        });
        if (active.length > 0 && active[0].uid === myUid) {
          tx.update(ref, { hostUid: myUid });
        }
      });
    } catch {
      // Ignore transaction contention
    }
  }, []);

  const subscribeRoom = useCallback(
    (code: string) => {
      cleanupListeners();
      const upper = code.toUpperCase();
      setRoomId(upper);
      roomIdRef.current = upper;

      unsubsRef.current.room = onSnapshot(
        firebaseClient.roomRef(upper),
        (snap) => {
          if (!snap.exists()) {
            void leaveRoom(false);
            return;
          }
          const nextRoom = snap.data() as RoomDoc;
          roomRef.current = nextRoom;
          setRoom(nextRoom);
          setConnStatus('connected');
        },
        () => setConnStatus('reconnecting')
      );

      unsubsRef.current.priv = onSnapshot(
        firebaseClient.privatePlayerRef(upper, uidRef.current!),
        (snap) => {
          const nextPriv = snap.exists() ? (snap.data() as PrivatePlayer) : null;
          myPrivateRef.current = nextPriv;
          setMyPrivate(nextPriv);
        },
        () => {}
      );

      const myActionsQuery = query(
        firebaseClient.privateActionsCol(upper),
        where('uid', '==', uidRef.current!)
      );
      unsubsRef.current.actions = onSnapshot(
        myActionsQuery,
        (qs) => {
          const map: Record<string, PrivateAction> = {};
          qs.forEach((d) => {
            map[d.id] = d.data() as PrivateAction;
          });
          privateActionsRef.current = map;
          setPrivateActions(map);
        },
        () => {}
      );

      void heartbeat();
      unsubsRef.current.presenceTimer = window.setInterval(() => void heartbeat(), 15000);
      unsubsRef.current.tickTimer = window.setInterval(() => {
        const cur = roomRef.current;
        if (!cur) return;
        const rem = cur.phaseEndsAt ? Math.max(0, Math.ceil((cur.phaseEndsAt - Date.now()) / 1000)) : 0;
        const fmt = `${String(Math.floor(rem / 60)).padStart(2, '0')}:${String(rem % 60).padStart(2, '0')}`;
        setCountdownText(fmt);

        if (cur.phase === 'VOTE_REVEAL') {
          const list = cur.voteRevealList || [];
          const started = cur.voteRevealStartedAt || Date.now();
          const step = Math.min(list.length, Math.floor((Date.now() - started) / 800) + 1);
          if (step > revealedVoteCountRef.current) {
            revealedVoteCountRef.current = step;
            setRevealedVoteCount(step);
            audioEngine.drumHit();
          }
        }

        if (sleepClosedRef.current && rem > 0) {
          audioEngine.startHeartbeat(rem <= 10);
        }

        if (cur.hostUid === uidRef.current && cur.phaseEndsAt && Date.now() >= cur.phaseEndsAt) {
          void advancePhaseIfExpired();
        }
      }, 500);
    },
    [advancePhaseIfExpired, cleanupListeners, heartbeat, leaveRoom]
  );

  useEffect(() => cleanupListeners, [cleanupListeners]);

  // React to room / private / actions updates (eyelids, audio, mafia sub, gavel, crime scene)
  useEffect(() => {
    if (!room || !uid) return;
    const me = room.publicPlayers.find((p) => p.uid === uid);
    if (!me) {
      void leaveRoom(false);
      return;
    }

    // Mafia silent coordination subscription
    const isMafiaNight = room.phase === 'NIGHT_MAFIA' && myPrivate?.role === 'mafia';
    const mafiaKey = isMafiaNight && roomId ? `${roomId}_${room.matchId}_${room.round}` : '';
    if (mafiaKey !== unsubsRef.current.mafiaKey) {
      unsubsRef.current.mafia?.();
      unsubsRef.current.mafia = null;
      unsubsRef.current.mafiaKey = mafiaKey;
      setMafiaActions({});
      if (isMafiaNight && roomId) {
        const q = query(
          firebaseClient.privateActionsCol(roomId),
          where('matchId', '==', room.matchId),
          where('round', '==', room.round),
          where('phase', '==', 'NIGHT_MAFIA')
        );
        unsubsRef.current.mafia = onSnapshot(
          q,
          (qs) => {
            const m: Record<string, string> = {};
            qs.forEach((d) => {
              const a = d.data() as PrivateAction;
              if (a && a.uid) m[a.uid] = a.targetUid;
            });
            setMafiaActions(m);
          },
          () => {}
        );
      }
    }

    // Silence gavel broadcast
    if (room.gavelNonce && room.gavelNonce !== lastGavelNonceRef.current) {
      lastGavelNonceRef.current = room.gavelNonce;
      audioEngine.gavelSlam();
      triggerLightning();
      addToast(DICT[langRef.current].gavelToast, 'info');
    }

    const { matchId, phase, round } = room;
    const phaseKey = `${matchId || ''}_${phase}_${round}_${room.revote ? 'r' : 'n'}`;
    const isNew = phaseKey !== lastPhaseKeyRef.current;
    if (isNew) {
      lastPhaseKeyRef.current = phaseKey;
      setSelectedTarget(null);
      setRoleCardFlipped(false);
      revealedVoteCountRef.current = 0;
      setRevealedVoteCount(0);
    }

    const isDayMode =
      phase === 'DISCUSSION' ||
      phase === 'VOTING' ||
      phase === 'VOTE_REVEAL' ||
      phase === 'DEFENSE' ||
      phase === 'VERDICT';
    document.body.classList.toggle('mode-day', isDayMode);

    const curLang = langRef.current;
    if (isNew) {
      if (phase === 'LOBBY') audioEngine.setPhaseMusic('lobby');
      else if (phase === 'ROLE_REVEAL') audioEngine.setPhaseMusic('role_reveal');
      else if (phase === 'NIGHT_START') {
        audioEngine.setPhaseMusic('night');
        audioEngine.speak('night', curLang);
      } else if (phase === 'DISCUSSION') {
        audioEngine.setPhaseMusic('dawn');
        if (room.eliminatedThisPhase) {
          const victim = room.publicPlayers.find((p) => p.uid === room.eliminatedThisPhase);
          if (victim) {
            triggerLightning();
            audioEngine.thunder();
            audioEngine.elimination();
            setCrimeScene({ victim, announcement: room.morningAnnouncement || '' });
          }
        }
      } else if (phase === 'VOTING') {
        if (room.revote) {
          triggerLightning();
          audioEngine.churchBell(146.83, 0.2);
        }
        audioEngine.setPhaseMusic('voting');
        audioEngine.speak(room.revote ? 'revote' : 'voting', curLang);
      } else if (phase === 'DEFENSE') {
        triggerLightning();
        audioEngine.elimination();
        audioEngine.speak('defense', curLang);
      } else if (phase === 'VERDICT') {
        audioEngine.setPhaseMusic('voting');
        audioEngine.speak('verdict', curLang);
      } else if (phase === 'GAME_OVER') {
        audioEngine.victory(room.winner === 'mafia');
        audioEngine.speak('gameover', curLang);
      }
    }

    // Eyelids & Night turn state
    const isNight = phase.startsWith('NIGHT_');
    if (isNight) {
      const role = myPrivate?.role;
      const myActionKey = `${room.matchId}_${round}_${phase}_${me.uid}`;
      const alreadyActed = !!privateActions[myActionKey];
      const wakeMafia = phase === 'NIGHT_MAFIA' && me.alive && role === 'mafia' && !alreadyActed;
      const wakeDoctor = phase === 'NIGHT_DOCTOR' && me.alive && role === 'doctor' && !alreadyActed;
      const wakeDetective =
        phase === 'NIGHT_DETECTIVE' && me.alive && role === 'detective' && !alreadyActed;
      const t = DICT[curLang];
      const turnMap: Record<string, string> = {
        NIGHT_START: t.turnNightStart,
        NIGHT_MAFIA: t.turnMafia,
        NIGHT_DOCTOR: t.turnDoctor,
        NIGHT_DETECTIVE: t.turnDetective,
      };

      const shouldClose = !(wakeMafia || wakeDoctor || wakeDetective);
      const glow = wakeMafia
        ? 'rgba(224, 22, 43, 0.45)'
        : wakeDoctor
          ? 'rgba(58, 143, 92, 0.38)'
          : wakeDetective
            ? 'rgba(196, 139, 40, 0.38)'
            : 'rgba(0,0,0,0.8)';
      const roleTag = me.alive ? (role ? t.roles[role].name : '') : t.spectator;
      const turnLabel = turnMap[phase] || '';

      document.documentElement.style.setProperty('--vignette-color', glow);

      if (shouldClose) {
        if (!sleepClosedRef.current) {
          sleepClosedRef.current = true;
          audioEngine.setPhaseMusic('night');
          audioEngine.startHeartbeat(false);
        }
        setSleepState({ closed: true, waking: false, glow, roleTag, turnLabel });
      } else {
        const wakeRole: RoleType = wakeMafia ? 'mafia' : wakeDoctor ? 'doctor' : 'detective';
        audioEngine.setPhaseMusic(wakeRole);
        if (sleepClosedRef.current) {
          sleepClosedRef.current = false;
          audioEngine.stopHeartbeat();
          triggerLightning();
          audioEngine.roleCue(wakeRole);
          audioEngine.speak(wakeRole, curLang);
          setSleepState({ closed: false, waking: true, glow, roleTag, turnLabel });
          window.setTimeout(() => {
            setSleepState((prev) => ({ ...prev, waking: false }));
          }, 1300);
        } else {
          setSleepState({ closed: false, waking: false, glow, roleTag, turnLabel });
        }
      }
    } else {
      const glowColor =
        phase === 'DEFENSE' || phase === 'VERDICT'
          ? 'rgba(224, 22, 43, 0.52)'
          : phase === 'DISCUSSION'
            ? 'rgba(184, 15, 30, 0.25)'
            : 'rgba(120, 5, 15, 0.25)';
      document.documentElement.style.setProperty('--vignette-color', glowColor);
      if (sleepClosedRef.current) {
        sleepClosedRef.current = false;
        audioEngine.stopHeartbeat();
        if (isNew && phase === 'DISCUSSION') {
          triggerLightning();
          audioEngine.thunder();
          audioEngine.speak('dawn', curLang);
        }
        setSleepState({ closed: false, waking: true, glow: glowColor, roleTag: '', turnLabel: '' });
        window.setTimeout(() => {
          setSleepState((prev) => ({ ...prev, waking: false }));
        }, 1300);
      } else {
        setSleepState((prev) =>
          prev.closed ? { closed: false, waking: false, glow: glowColor, roleTag: '', turnLabel: '' } : prev
        );
      }
    }
  }, [addToast, leaveRoom, myPrivate, privateActions, room, roomId, triggerLightning, uid]);

  // Public Game Actions
  const createRoom = useCallback(
    async (playerName: string) => {
      if (!uidRef.current) return;
      const code = generateRoomCode();
      const now = Date.now();
      const myUid = uidRef.current;
      await setDoc(firebaseClient.roomRef(code), {
        roomId: code,
        matchId: 'm_' + now,
        hostUid: myUid,
        phase: 'LOBBY',
        round: 1,
        preset: 'classic',
        publicSettings: { ...PRESETS.classic },
        publicPlayers: [
          {
            uid: myUid,
            name: playerName.slice(0, 18),
            avatarId: prefsRef.current.avatarId,
            seat: 1,
            isBot: false,
            alive: true,
            ready: false,
            revealedRole: null,
          },
        ],
        presence: { [myUid]: serverTimestamp() },
        publicEvents: [],
        phaseEndsAt: null,
        morningAnnouncement: null,
        eliminatedThisPhase: null,
        publicVotes: {},
        accusedUid: null,
        verdictVotes: {},
        revote: false,
        winner: null,
        startedAt: null,
        resolvedKeys: {},
        createdAt: now,
      });
      updatePrefs({ playerName, lastRoomId: code });
      subscribeRoom(code);
      addToast(`${DICT[langRef.current].codeCopied}: ${code}`, 'success');
    },
    [addToast, subscribeRoom, updatePrefs]
  );

  const joinRoom = useCallback(
    async (codeRaw: string, playerName: string) => {
      if (!uidRef.current) return;
      const code = codeRaw.trim().toUpperCase();
      const ref = firebaseClient.roomRef(code);
      const myUid = uidRef.current;
      const status = await runTransaction(firebaseClient.db!, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) return 'NOT_FOUND';
        const data = snap.data() as RoomDoc;
        const players = Array.isArray(data.publicPlayers) ? data.publicPlayers : [];
        if (players.find((p) => p.uid === myUid)) {
          tx.update(ref, { [`presence.${myUid}`]: serverTimestamp() });
          return 'OK';
        }
        if (data.phase !== 'LOBBY') return 'STARTED';
        if (players.length >= 12) return 'FULL';
        const nextSeat = Math.max(0, ...players.map((p) => p.seat || 0)) + 1;
        tx.update(ref, {
          publicPlayers: [
            ...players,
            {
              uid: myUid,
              name: playerName.slice(0, 18),
              avatarId: prefsRef.current.avatarId,
              seat: nextSeat,
              isBot: false,
              alive: true,
              ready: false,
              revealedRole: null,
            },
          ],
          [`presence.${myUid}`]: serverTimestamp(),
        });
        return 'OK';
      });

      const isAr = langRef.current === 'ar';
      if (status === 'NOT_FOUND') {
        addToast(isAr ? 'الغرفة غير موجودة' : 'Room not found', 'error');
        return;
      }
      if (status === 'STARTED') {
        addToast(isAr ? 'اللعبة بدأت بالفعل' : 'Match already started', 'error');
        return;
      }
      if (status === 'FULL') {
        addToast(isAr ? 'الغرفة ممتلئة' : 'Room is full', 'error');
        return;
      }
      updatePrefs({ playerName, lastRoomId: code });
      subscribeRoom(code);
    },
    [addToast, subscribeRoom, updatePrefs]
  );

  const updateSettings = useCallback(async (patch: Partial<RoomSettings>, preset: PresetKey = 'custom') => {
    const curRoom = roomRef.current;
    const curRoomId = roomIdRef.current;
    if (!curRoom || !curRoomId || curRoom.hostUid !== uidRef.current) return;
    await updateDoc(firebaseClient.roomRef(curRoomId), {
      preset,
      publicSettings: { ...curRoom.publicSettings, ...patch },
    });
  }, []);

  const addBot = useCallback(async () => {
    const curRoom = roomRef.current;
    const curRoomId = roomIdRef.current;
    if (!curRoom || !curRoomId || curRoom.hostUid !== uidRef.current) return;
    const ref = firebaseClient.roomRef(curRoomId);
    const added = await runTransaction(firebaseClient.db!, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return false;
      const d = snap.data() as RoomDoc;
      if (d.hostUid !== uidRef.current || d.phase !== 'LOBBY') return false;
      const players = d.publicPlayers || [];
      if (players.length >= 12) return false;
      const names = langRef.current === 'ar' ? BOT_NAMES_AR : BOT_NAMES_EN;
      const usedNames = new Set(players.map((p) => p.name));
      const usedAvs = new Set(players.map((p) => p.avatarId));
      const pickName = names.find((n) => !usedNames.has(n)) || `Bot ${players.length + 1}`;
      const pickAv = (
        HORROR_AVATARS.find((a) => !usedAvs.has(a.id)) ||
        HORROR_AVATARS[players.length % HORROR_AVATARS.length]
      ).id;
      const nextSeat = Math.max(0, ...players.map((p) => p.seat || 0)) + 1;
      tx.update(ref, {
        publicPlayers: [
          ...players,
          {
            uid: 'bot_' + Date.now() + '_' + Math.floor(Math.random() * 999),
            name: pickName,
            avatarId: pickAv,
            seat: nextSeat,
            isBot: true,
            alive: true,
            ready: true,
            revealedRole: null,
          },
        ],
      });
      return true;
    });
    if (added) audioEngine.doorCreak();
  }, []);

  const removePlayer = useCallback(async (targetUid: string) => {
    const curRoomId = roomIdRef.current;
    if (!curRoomId || targetUid === uidRef.current) return;
    const ref = firebaseClient.roomRef(curRoomId);
    await runTransaction(firebaseClient.db!, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const d = snap.data() as RoomDoc;
      if (d.hostUid !== uidRef.current) return;
      tx.update(ref, { publicPlayers: (d.publicPlayers || []).filter((p) => p.uid !== targetUid) });
    });
  }, []);

  const transferHost = useCallback(async (targetUid: string) => {
    const curRoom = roomRef.current;
    const curRoomId = roomIdRef.current;
    if (!curRoom || !curRoomId || curRoom.hostUid !== uidRef.current || targetUid === uidRef.current) return;
    await updateDoc(firebaseClient.roomRef(curRoomId), { hostUid: targetUid });
  }, []);

  const startMatch = useCallback(async () => {
    const curRoom = roomRef.current;
    const curRoomId = roomIdRef.current;
    if (!curRoom || !curRoomId || curRoom.hostUid !== uidRef.current) return;
    const ref = firebaseClient.roomRef(curRoomId);
    const prep = await runTransaction(firebaseClient.db!, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return { ok: false as const, reason: 'Room not found' };
      const d = snap.data() as RoomDoc;
      if (d.hostUid !== uidRef.current || (d.phase !== 'LOBBY' && d.phase !== 'GAME_OVER')) {
        return { ok: false as const, reason: '' };
      }
      const s = d.publicSettings || curRoom.publicSettings;
      const rawPlayers = Array.isArray(d.publicPlayers) ? d.publicPlayers : [];
      const check = validateLobby(rawPlayers, s, langRef.current);
      if (!check.ok) return { ok: false as const, reason: check.reason };

      const players = rawPlayers.map((p, i) => ({
        ...p,
        seat: i + 1,
        alive: true,
        ready: p.isBot,
        revealedRole: null,
        killedByName: null,
      }));
      const pool = shuffleRoles(players.length, s);
      const matchId = 'm_' + Date.now();
      const mafiaUids = players.filter((_, idx) => pool[idx] === 'mafia').map((p) => p.uid);

      tx.update(ref, {
        matchId,
        phase: 'ROLE_REVEAL',
        round: 1,
        publicPlayers: players,
        publicEvents: [],
        publicVotes: {},
        accusedUid: null,
        verdictVotes: {},
        revote: false,
        morningAnnouncement: null,
        eliminatedThisPhase: null,
        winner: null,
        startedAt: Date.now(),
        phaseEndsAt: null,
        resolvedKeys: {},
      });
      return { ok: true as const, players, pool, matchId, mafiaUids };
    });

    if (!prep.ok) {
      if (prep.reason) addToast(prep.reason, 'error');
      return;
    }

    setPrivateActions({});
    privateActionsRef.current = {};
    await Promise.all(
      prep.players.map((p, idx) =>
        setDoc(firebaseClient.privatePlayerRef(curRoomId, p.uid), {
          matchId: prep.matchId,
          role: prep.pool[idx],
          teammates: prep.pool[idx] === 'mafia' ? prep.mafiaUids.filter((id) => id !== p.uid) : [],
          detectiveHistory: [],
        })
      )
    );
  }, [addToast]);

  const markReady = useCallback(async () => {
    const curRoomId = roomIdRef.current;
    const myUid = uidRef.current;
    if (!curRoomId || !myUid) return;
    const ref = firebaseClient.roomRef(curRoomId);
    await runTransaction(firebaseClient.db!, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const d = snap.data() as RoomDoc;
      tx.update(ref, {
        publicPlayers: (d.publicPlayers || []).map((p) => (p.uid === myUid ? { ...p, ready: true } : p)),
      });
    });
  }, []);

  const startNightPhase = useCallback(async () => {
    const curRoom = roomRef.current;
    const curRoomId = roomIdRef.current;
    if (!curRoom || !curRoomId || curRoom.hostUid !== uidRef.current || curRoom.phase !== 'ROLE_REVEAL') return;
    await updateDoc(firebaseClient.roomRef(curRoomId), {
      phase: 'NIGHT_START',
      phaseEndsAt: Date.now() + 3500,
    });
  }, []);

  const submitNightAction = useCallback(
    async (targetUid: string) => {
      const curRoom = roomRef.current;
      const curRoomId = roomIdRef.current;
      const priv = myPrivateRef.current;
      const myUid = uidRef.current;
      const me = curRoom?.publicPlayers.find((p) => p.uid === myUid);
      if (!curRoom || !curRoomId || !me || !me.alive || !priv) return;

      const { matchId, round, phase } = curRoom;
      const role = priv.role;
      if (
        (phase === 'NIGHT_MAFIA' && role !== 'mafia') ||
        (phase === 'NIGHT_DOCTOR' && role !== 'doctor') ||
        (phase === 'NIGHT_DETECTIVE' && role !== 'detective')
      ) {
        return;
      }
      if (phase === 'NIGHT_DETECTIVE' && round === 1 && targetUid !== 'skip') {
        addToast(DICT[langRef.current].detectiveFirstNightBlocked, 'error');
        return;
      }

      const key = `${matchId}_${round}_${phase}_${me.uid}`;
      if (privateActionsRef.current[key]) return;
      const action: PrivateAction = { matchId, round, phase, uid: me.uid, targetUid, createdAt: Date.now() };
      setPrivateActions((prev) => {
        const next = { ...prev, [key]: action };
        privateActionsRef.current = next;
        return next;
      });

      try {
        await setDoc(firebaseClient.privateActionRef(curRoomId, key), action);
      } catch {
        setPrivateActions((prev) => {
          const next = { ...prev };
          delete next[key];
          privateActionsRef.current = next;
          return next;
        });
        addToast(
          langRef.current === 'ar' ? 'تعذر حفظ الاختيار، حاول مرة أخرى' : 'Failed to save action, try again',
          'error'
        );
        return;
      }

      if (phase === 'NIGHT_DETECTIVE' && role === 'detective' && targetUid !== 'skip') {
        const targetPriv = await getDoc(firebaseClient.privatePlayerRef(curRoomId, targetUid));
        const isMafia = targetPriv.exists() && (targetPriv.data() as PrivatePlayer).role === 'mafia';
        const tp = curRoom.publicPlayers.find((p) => p.uid === targetUid);
        const history = [...(priv.detectiveHistory || []), { round, targetUid, targetName: tp?.name || '', isMafia }];
        await updateDoc(firebaseClient.privatePlayerRef(curRoomId, me.uid), { detectiveHistory: history });
      }

      audioEngine.confirm();
      setSelectedTarget(null);
      addToast(DICT[langRef.current].actionLocked, 'success');
    },
    [addToast]
  );

  const submitVote = useCallback(
    async (targetUid: string) => {
      const curRoom = roomRef.current;
      const curRoomId = roomIdRef.current;
      const myUid = uidRef.current;
      const me = curRoom?.publicPlayers.find((p) => p.uid === myUid);
      if (!curRoom || !curRoomId || !me || !me.alive) return;

      const { matchId, round, phase } = curRoom;
      const isRevote = !!curRoom.revote;
      const key = `${matchId}_${round}_${phase}_${isRevote ? 'revote_' : ''}${me.uid}`;
      await setDoc(firebaseClient.privateActionRef(curRoomId, key), {
        matchId,
        round,
        phase,
        isRevote,
        uid: me.uid,
        targetUid,
        createdAt: Date.now(),
      });
      await updateDoc(firebaseClient.roomRef(curRoomId), { [`publicVotes.${me.uid}`]: targetUid });
      audioEngine.confirm();
      setSelectedTarget(null);
      addToast(DICT[langRef.current].voteSubmitted, 'success');
    },
    [addToast]
  );

  const submitVerdict = useCallback(
    async (choice: 'execute' | 'pardon') => {
      const curRoom = roomRef.current;
      const curRoomId = roomIdRef.current;
      const myUid = uidRef.current;
      const me = curRoom?.publicPlayers.find((p) => p.uid === myUid);
      if (!curRoom || !curRoomId || !me || !me.alive || curRoom.phase !== 'VERDICT' || me.uid === curRoom.accusedUid) {
        return;
      }
      await updateDoc(firebaseClient.roomRef(curRoomId), { [`verdictVotes.${me.uid}`]: choice });
      if (choice === 'execute') audioEngine.heavyThud();
      else audioEngine.confirm();
      addToast(DICT[langRef.current].verdictSubmitted, 'success');
    },
    [addToast]
  );

  const extendDiscussion = useCallback(async () => {
    const curRoom = roomRef.current;
    const curRoomId = roomIdRef.current;
    if (!curRoom || !curRoomId || curRoom.hostUid !== uidRef.current || curRoom.phase !== 'DISCUSSION') return;
    await updateDoc(firebaseClient.roomRef(curRoomId), {
      phaseEndsAt: (curRoom.phaseEndsAt || Date.now()) + 30000,
    });
  }, []);

  const skipDefenseToVerdict = useCallback(async () => {
    const curRoom = roomRef.current;
    if (!curRoom || curRoom.hostUid !== uidRef.current || curRoom.phase !== 'DEFENSE') return;
    await advancePhaseIfExpired();
  }, [advancePhaseIfExpired]);

  const toggleReadyToVote = useCallback(async () => {
    const curRoom = roomRef.current;
    const curRoomId = roomIdRef.current;
    const myUid = uidRef.current;
    const me = curRoom?.publicPlayers.find((p) => p.uid === myUid);
    if (!curRoom || !curRoomId || !me || !me.alive || curRoom.phase !== 'DISCUSSION') return;
    const ref = firebaseClient.roomRef(curRoomId);
    await runTransaction(firebaseClient.db!, async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists()) return;
      const d = snap.data() as RoomDoc;
      if (d.phase !== 'DISCUSSION') return;
      const list = Array.isArray(d.readyToVoteUids) ? d.readyToVoteUids : [];
      if (list.includes(me.uid)) return;
      const next = [...list, me.uid];
      const aliveHumans = (d.publicPlayers || []).filter((p) => p.alive && !p.isBot).length;
      const needed = Math.floor(aliveHumans / 2) + 1;
      const patch: { readyToVoteUids: string[]; phaseEndsAt?: number } = {
        readyToVoteUids: next,
      };
      if (next.length >= needed) patch.phaseEndsAt = Date.now();
      tx.update(ref, patch);
    });
    audioEngine.confirm();
  }, []);

  const ringGavel = useCallback(async () => {
    const curRoom = roomRef.current;
    const curRoomId = roomIdRef.current;
    if (!curRoom || !curRoomId || curRoom.hostUid !== uidRef.current) return;
    if (curRoom.gavelRound === curRoom.round) return;
    await updateDoc(firebaseClient.roomRef(curRoomId), {
      gavelRound: curRoom.round,
      gavelNonce: Date.now(),
    });
  }, []);

  const returnToLobby = useCallback(async () => {
    const curRoom = roomRef.current;
    const curRoomId = roomIdRef.current;
    if (!curRoom || !curRoomId || curRoom.hostUid !== uidRef.current) return;
    const reset = curRoom.publicPlayers.map((p) => ({
      ...p,
      alive: true,
      ready: p.isBot,
      revealedRole: null,
      killedByName: null,
    }));
    await updateDoc(firebaseClient.roomRef(curRoomId), {
      phase: 'LOBBY',
      round: 1,
      publicPlayers: reset,
      publicEvents: [],
      publicVotes: {},
      accusedUid: null,
      verdictVotes: {},
      revote: false,
      winner: null,
      morningAnnouncement: null,
      eliminatedThisPhase: null,
      phaseEndsAt: null,
    });
  }, []);

  const fetchAllHostRoles = useCallback(async (): Promise<Record<string, RoleType>> => {
    const curRoom = roomRef.current;
    const curRoomId = roomIdRef.current;
    if (!curRoom || !curRoomId || curRoom.hostUid !== uidRef.current) return {};
    const roleMap: Record<string, RoleType> = {};
    await Promise.all(
      (curRoom.publicPlayers || []).map(async (p) => {
        try {
          const ps = await getDoc(firebaseClient.privatePlayerRef(curRoomId, p.uid));
          if (ps.exists()) roleMap[p.uid] = (ps.data() as PrivatePlayer).role;
        } catch {
          // Ignore individual read error
        }
      })
    );
    return roleMap;
  }, []);

  const me = room && uid ? room.publicPlayers.find((p) => p.uid === uid) || null : null;
  const isHost = Boolean(room && uid && room.hostUid === uid);

  return {
    lang,
    setLang,
    t: DICT[lang],
    prefs,
    updatePrefs,
    authReady,
    authError,
    uid,
    connStatus,
    roomId,
    room,
    me,
    isHost,
    myPrivate,
    privateActions,
    mafiaActions,
    selectedTarget,
    setSelectedTarget,
    roleCardFlipped,
    setRoleCardFlipped,
    countdownText,
    revealedVoteCount,
    toasts,
    addToast,
    crimeScene,
    setCrimeScene,
    lightningNonce,
    triggerLightning,
    sleepState,
    actions: {
      createRoom,
      joinRoom,
      leaveRoom,
      updateSettings,
      addBot,
      removePlayer,
      transferHost,
      startMatch,
      markReady,
      startNightPhase,
      submitNightAction,
      submitVote,
      submitVerdict,
      extendDiscussion,
      startVoting,
      skipDefenseToVerdict,
      toggleReadyToVote,
      ringGavel,
      returnToLobby,
      fetchAllHostRoles,
    },
  };
}
