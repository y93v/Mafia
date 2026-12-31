import type { Lang, PublicPlayer, RoleType, RoomSettings } from '../types/game';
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
