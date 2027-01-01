import type { GamePhase, Lang, PublicPlayer, RoleType, RoomSettings } from '../types/game';
import { DICT } from '../data/i18n';

export function validateLobby(
  players: PublicPlayer[],
  s: RoomSettings,
  lang: Lang
): { ok: boolean; reason: string } {
  const n = players.length;
  if (n < 4) return { ok: false, reason: DICT[lang].needMinPlayers };
  if (s.mafiaCount < 1 || s.mafiaCount >= Math.ceil(n / 2)) {
    return { ok: false, reason: DICT[lang].tooManyMafia };
  }
  if (s.mafiaCount + (s.enableDoctor ? 1 : 0) + (s.enableDetective ? 1 : 0) > n) {
    return { ok: false, reason: DICT[lang].tooManyRoles };
  }
  return { ok: true, reason: '' };
}

export function checkWinner(
  publicPlayers: PublicPlayer[],
  roleMap: Record<string, RoleType>
): 'mafia' | 'citizens' | null {
  let mafia = 0;
  let town = 0;
  for (const p of publicPlayers) {
    if (!p.alive) continue;
    if (roleMap[p.uid] === 'mafia') mafia++;
    else town++;
  }
  if (mafia === 0) return 'citizens';
  if (mafia >= town) return 'mafia';
  return null;
}

export function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export function shuffleRoles(playerCount: number, s: RoomSettings): RoleType[] {
  const pool: RoleType[] = [];
  for (let i = 0; i < s.mafiaCount; i++) pool.push('mafia');
  if (s.enableDoctor) pool.push('doctor');
  if (s.enableDetective) pool.push('detective');
  while (pool.length < playerCount) pool.push('citizen');
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}

/**
 * Determine the next step after a night phase, skipping roles that were
 * explicitly disabled in the room's Lobby settings (never skipping enabled roles
 * whose player died, so death of Doctor/Detective is never leaked by timing).
 */
export function getNextNightStep(
  phase: GamePhase,
  settings: RoomSettings
): 'NIGHT_MAFIA' | 'NIGHT_DOCTOR' | 'NIGHT_DETECTIVE' | 'RESOLVE_NIGHT' {
  if (phase === 'NIGHT_START') return 'NIGHT_MAFIA';
  if (phase === 'NIGHT_MAFIA') {
    if (settings.enableDoctor) return 'NIGHT_DOCTOR';
    if (settings.enableDetective) return 'NIGHT_DETECTIVE';
    return 'RESOLVE_NIGHT';
  }
  if (phase === 'NIGHT_DOCTOR') {
    if (settings.enableDetective) return 'NIGHT_DETECTIVE';
    return 'RESOLVE_NIGHT';
  }
  return 'RESOLVE_NIGHT';
}

/**
 * Resolve the Mafia's night target cleanly:
 * - Only living Mafia votes against living non-Mafia targets count.
 * - Breaks multi-Mafia ties fairly using the provided RNG (defaults to Math.random).
 */
export function resolveMafiaNightTarget(
  mafiaVotes: Record<string, string>,
  publicPlayers: PublicPlayer[],
  roleMap: Record<string, RoleType>,
  rng: () => number = Math.random
): { victimUid: string | null; killerUids: string[] } {
  const aliveSet = new Set(publicPlayers.filter((p) => p.alive).map((p) => p.uid));
  const counts: Record<string, number> = {};
  const votersByTarget: Record<string, string[]> = {};

  for (const [voterUid, targetUid] of Object.entries(mafiaVotes)) {
    if (!targetUid || targetUid === 'skip') continue;
    if (!aliveSet.has(voterUid) || roleMap[voterUid] !== 'mafia') continue;
    if (!aliveSet.has(targetUid) || roleMap[targetUid] === 'mafia') continue;
    counts[targetUid] = (counts[targetUid] || 0) + 1;
    if (!votersByTarget[targetUid]) votersByTarget[targetUid] = [];
    votersByTarget[targetUid].push(voterUid);
  }

  let maxVotes = 0;
  let tiedTargets: string[] = [];
  for (const [tid, c] of Object.entries(counts)) {
    if (c > maxVotes) {
      maxVotes = c;
      tiedTargets = [tid];
    } else if (c === maxVotes) {
      tiedTargets.push(tid);
    }
  }

  if (tiedTargets.length === 0) return { victimUid: null, killerUids: [] };
  const chosenIdx =
    tiedTargets.length === 1 ? 0 : Math.min(tiedTargets.length - 1, Math.floor(rng() * tiedTargets.length));
  const victimUid = tiedTargets[chosenIdx];
  return { victimUid, killerUids: votersByTarget[victimUid] || [] };
}

/**
 * Sanitize day votes to only living voters and valid targets (living non-self or 'skip').
 */
export function sanitizeDayVotes(
  rawVotes: Record<string, string>,
  publicPlayers: PublicPlayer[]
): Record<string, string> {
  const aliveSet = new Set(publicPlayers.filter((p) => p.alive).map((p) => p.uid));
  const clean: Record<string, string> = {};
  for (const [voterUid, targetUid] of Object.entries(rawVotes)) {
    if (!aliveSet.has(voterUid)) continue;
    if (targetUid === 'skip' || (aliveSet.has(targetUid) && targetUid !== voterUid)) {
      clean[voterUid] = targetUid;
    }
  }
  return clean;
}

export function tallyDayVotes(votes: Record<string, string>): {
  topUid: string | null;
  topCount: number;
  isTie: boolean;
} {
  const counts: Record<string, number> = {};
  for (const tid of Object.values(votes)) {
    counts[tid] = (counts[tid] || 0) + 1;
  }
  let topUid: string | null = null;
  let topCount = 0;
  let isTie = false;
  for (const [tid, c] of Object.entries(counts)) {
    if (c > topCount) {
      topCount = c;
      topUid = tid;
      isTie = false;
    } else if (c === topCount) {
      isTie = true;
    }
  }
  return { topUid, topCount, isTie };
}

export function tallyVerdictVotes(
  verdictVotes: Record<string, 'execute' | 'pardon'>,
  publicPlayers: PublicPlayer[],
  accusedUid: string | null
): { execCount: number; pardonCount: number; executed: boolean } {
  const aliveSet = new Set(publicPlayers.filter((p) => p.alive).map((p) => p.uid));
  let execCount = 0;
  let pardonCount = 0;
  for (const [voterUid, choice] of Object.entries(verdictVotes)) {
    if (!aliveSet.has(voterUid) || voterUid === accusedUid) continue;
    if (choice === 'execute') execCount++;
    else if (choice === 'pardon') pardonCount++;
  }
  return {
    execCount,
    pardonCount,
    executed: Boolean(accusedUid && aliveSet.has(accusedUid) && execCount > pardonCount),
  };
}
