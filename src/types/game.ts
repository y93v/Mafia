import type { Timestamp } from 'firebase/firestore';

export type Lang = 'ar' | 'en';

export type RoleType = 'mafia' | 'doctor' | 'detective' | 'citizen';

export type AvatarId =
  | 'plague'
  | 'doll'
  | 'ghost'
  | 'butcher'
  | 'nun'
  | 'skull'
  | 'clown'
  | 'faceless'
  | 'vampire'
  | 'asylum'
  | 'raven'
  | 'woodsman';

export type GamePhase =
  | 'LOBBY'
  | 'ROLE_REVEAL'
  | 'NIGHT_START'
  | 'NIGHT_MAFIA'
  | 'NIGHT_DOCTOR'
  | 'NIGHT_DETECTIVE'
  | 'DISCUSSION'
  | 'VOTING'
  | 'VOTE_REVEAL'
  | 'DEFENSE'
  | 'VERDICT'
  | 'GAME_OVER';

export type PresetKey = 'classic' | 'quick' | 'massacre' | 'custom';

export interface RoomSettings {
  mafiaCount: number;
  enableDoctor: boolean;
  enableDetective: boolean;
  nightDuration: number;
  discussionDuration: number;
  votingDuration: number;
  defenseDuration: number;
  verdictDuration: number;
  revealOnElim: boolean;
  docSelf: boolean;
}

export interface PublicPlayer {
  uid: string;
  name: string;
  avatarId: AvatarId;
  seat: number;
  isBot: boolean;
  alive: boolean;
  ready: boolean;
  revealedRole: RoleType | null;
  killedByName?: string | null;
}

export interface DetectiveRecord {
  round: number;
  targetUid: string;
  targetName: string;
  isMafia: boolean;
}

export interface PrivatePlayer {
  matchId: string;
  role: RoleType;
  teammates: string[];
  detectiveHistory: DetectiveRecord[];
}

export interface PrivateAction {
  matchId: string;
  round: number;
  phase: GamePhase;
  isRevote?: boolean;
  uid: string;
  targetUid: string;
  createdAt: number;
}

export interface PublicEvent {
  round: number;
  type: 'dawn' | 'vote' | string;
  text: string;
  textAr?: string;
  textEn?: string;
}

export interface VoteRevealEntry {
  voterUid: string;
  targetUid: string;
}

export interface RoomDoc {
  roomId: string;
  matchId: string;
  hostUid: string;
  phase: GamePhase;
  round: number;
  preset: PresetKey;
  publicSettings: RoomSettings;
  publicPlayers: PublicPlayer[];
  presence?: Record<string, Timestamp | null>;
  publicEvents: PublicEvent[];
  phaseEndsAt: number | null;
  morningAnnouncement: string | null;
  morningAnnouncementAr?: string | null;
  morningAnnouncementEn?: string | null;
  eliminatedThisPhase: string | null;
  publicVotes: Record<string, string>;
  voteRevealList?: VoteRevealEntry[];
  voteRevealStartedAt?: number;
  accusedUid: string | null;
  verdictVotes: Record<string, 'execute' | 'pardon'>;
  revote: boolean;
  readyToVoteUids?: string[];
  winner: 'mafia' | 'citizens' | null;
  startedAt: number | null;
  endedAt?: number | null;
  resolvedKeys?: Record<string, boolean | number>;
  createdAt: number;
}

export interface UserPrefs {
  masterVol: number;
  musicVol: number;
  ambienceVol: number;
  narratorVol: number;
  sfxVol: number;
  muted: boolean;
  narratorEnabled: boolean;
  reducedMotion: boolean;
  lowPerf: boolean;
  haptics: boolean;
  wakeLock: boolean;
  avatarId: AvatarId;
  playerName: string;
  lastRoomId: string | null;
}

export interface ToastItem {
  id: number;
  msg: string;
  type: 'info' | 'success' | 'error';
}

export interface CrimeSceneData {
  victim: PublicPlayer;
  announcement: string;
  announcementAr?: string;
  announcementEn?: string;
}

export type ConnectionStatus = 'connected' | 'reconnecting' | 'offline';
