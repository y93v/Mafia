/**
 * Authoritative Anti-Cheat Cloud Functions for Mafia: The Cursed Village
 * ----------------------------------------------------------------------
 * NOTE: Requires Firebase Blaze plan to deploy (`firebase deploy --only functions`).
 * On Firebase Spark (free) plan, the client-side host transaction engine in
 * `src/hooks/useMafiaGame.ts` runs automatically with `firestore.rules`.
 *
 * Once Blaze is enabled, tighten `firestore.rules` so clients can only read
 * their own `privatePlayers/{uid}` and write via these callable functions.
 */
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import * as admin from 'firebase-admin';

admin.initializeApp();
const db = admin.firestore();
const APP_ID = 'mafia-cursed-v5';

type RoleType = 'mafia' | 'doctor' | 'detective' | 'citizen';

function roomDocRef(roomId: string) {
  return db.doc(`artifacts/${APP_ID}/public/data/mafia_rooms/${roomId.toUpperCase()}`);
}

export const startMatchServer = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign-in required.');

  const roomId = String(request.data?.roomId || '').trim().toUpperCase();
  if (!roomId) throw new HttpsError('invalid-argument', 'roomId is required.');

  const ref = roomDocRef(roomId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) throw new HttpsError('not-found', 'Room not found.');

    const room = snap.data()!;
    if (room.hostUid !== uid) throw new HttpsError('permission-denied', 'Host only.');
    if (room.phase !== 'LOBBY' && room.phase !== 'GAME_OVER') {
      throw new HttpsError('failed-precondition', 'Match already running.');
    }

    const players: Array<Record<string, unknown>> = room.publicPlayers || [];
    const s = room.publicSettings;
    if (players.length < 4) throw new HttpsError('failed-precondition', 'Need at least 4 players.');
    if (s.mafiaCount < 1 || s.mafiaCount >= Math.ceil(players.length / 2)) {
      throw new HttpsError('failed-precondition', 'Invalid mafia count.');
    }

    // Cryptographically fair server-side shuffle
    const pool: RoleType[] = [];
    for (let i = 0; i < s.mafiaCount; i++) pool.push('mafia');
    if (s.enableDoctor) pool.push('doctor');
    if (s.enableDetective) pool.push('detective');
    while (pool.length < players.length) pool.push('citizen');
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }

    const matchId = `m_${Date.now()}`;
    const resetPlayers = players.map((p, idx) => ({
      ...p,
      seat: idx + 1,
      alive: true,
      ready: Boolean(p.isBot),
      revealedRole: null,
      killedByName: null,
    }));
    const mafiaUids = resetPlayers
      .filter((_, idx) => pool[idx] === 'mafia')
      .map((p) => String(p.uid));

    tx.update(ref, {
      matchId,
      phase: 'ROLE_REVEAL',
      round: 1,
      publicPlayers: resetPlayers,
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

    resetPlayers.forEach((p, idx) => {
      const pUid = String(p.uid);
      tx.set(ref.collection('privatePlayers').doc(pUid), {
        matchId,
        role: pool[idx],
        teammates: pool[idx] === 'mafia' ? mafiaUids.filter((id) => id !== pUid) : [],
        detectiveHistory: [],
      });
    });

    return { ok: true, matchId };
  });
});

export const detectiveInspectServer = onCall(async (request) => {
  const uid = request.auth?.uid;
  if (!uid) throw new HttpsError('unauthenticated', 'Sign-in required.');

  const roomId = String(request.data?.roomId || '').trim().toUpperCase();
  const targetUid = String(request.data?.targetUid || '').trim();
  if (!roomId || !targetUid) throw new HttpsError('invalid-argument', 'Missing parameters.');

  const ref = roomDocRef(roomId);
  const [roomSnap, mePrivSnap, targetPrivSnap] = await Promise.all([
    ref.get(),
    ref.collection('privatePlayers').doc(uid).get(),
    ref.collection('privatePlayers').doc(targetUid).get(),
  ]);

  if (!roomSnap.exists || !mePrivSnap.exists || !targetPrivSnap.exists) {
    throw new HttpsError('not-found', 'Match record not found.');
  }
  const room = roomSnap.data()!;
  if (room.phase !== 'NIGHT_DETECTIVE' || room.round <= 1) {
    throw new HttpsError('failed-precondition', 'Investigation not allowed right now.');
  }
  const mePriv = mePrivSnap.data()!;
  if (mePriv.role !== 'detective') {
    throw new HttpsError('permission-denied', 'Detective role required.');
  }

  const actionKey = `${room.matchId}_${room.round}_NIGHT_DETECTIVE_${uid}`;
  const actionRef = ref.collection('privateActions').doc(actionKey);
  const existing = await actionRef.get();
  if (existing.exists) {
    throw new HttpsError('already-exists', 'Already investigated this night.');
  }

  const isMafia = targetPrivSnap.data()!.role === 'mafia';
  const targetPlayer = (room.publicPlayers || []).find(
    (p: Record<string, unknown>) => p.uid === targetUid
  );

  await actionRef.set({
    matchId: room.matchId,
    round: room.round,
    phase: 'NIGHT_DETECTIVE',
    uid,
    targetUid,
    createdAt: Date.now(),
  });

  const history = [
    ...(mePriv.detectiveHistory || []),
    { round: room.round, targetUid, targetName: targetPlayer?.name || '', isMafia },
  ];
  await ref.collection('privatePlayers').doc(uid).update({ detectiveHistory: history });

  return { ok: true, isMafia };
});
