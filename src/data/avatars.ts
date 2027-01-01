import type { AvatarId, PresetKey, RoomSettings } from '../types/game';

export interface AvatarMeta {
  id: AvatarId;
  ar: string;
  en: string;
  accent: string;
}

export const HORROR_AVATARS: AvatarMeta[] = [
  { id: 'plague', ar: 'طبيب الطاعون', en: 'Plague Doctor', accent: '#3A8F5C' },
  { id: 'doll', ar: 'الدمية المخيطة', en: 'Stitched Doll', accent: '#B80F1E' },
  { id: 'ghost', ar: 'الشبح الباكي', en: 'Weeping Spirit', accent: '#94898C' },
  { id: 'butcher', ar: 'السفاح المقنع', en: 'Masked Butcher', accent: '#E0162B' },
  { id: 'nun', ar: 'الراهبة الملعونة', en: 'Cursed Nun', accent: '#D9D2C5' },
  { id: 'skull', ar: 'الجمجمة الجوفاء', en: 'Hollow Skull', accent: '#B80F1E' },
  { id: 'clown', ar: 'المهرج المسكون', en: 'Possessed Clown', accent: '#E0162B' },
  { id: 'faceless', ar: 'ظل بلا وجه', en: 'Faceless Shadow', accent: '#94898C' },
  { id: 'vampire', ar: 'كونتيسة الدم', en: 'Blood Countess', accent: '#B80F1E' },
  { id: 'asylum', ar: 'نزيل المصحة', en: 'Asylum Patient', accent: '#C48B28' },
  { id: 'raven', ar: 'قناع الغراب', en: 'Raven Cultist', accent: '#C48B28' },
  { id: 'woodsman', ar: 'الحطاب الملعون', en: 'Cursed Woodsman', accent: '#B80F1E' },
];

export const PRESETS: Record<Exclude<PresetKey, 'custom'>, RoomSettings> = {
  classic: {
    mafiaCount: 1,
    enableDoctor: true,
    enableDetective: true,
    nightDuration: 20,
    discussionDuration: 90,
    votingDuration: 45,
    defenseDuration: 20,
    verdictDuration: 15,
    revealOnElim: false,
    docSelf: true,
  },
  quick: {
    mafiaCount: 1,
    enableDoctor: true,
    enableDetective: true,
    nightDuration: 14,
    discussionDuration: 45,
    votingDuration: 25,
    defenseDuration: 15,
    verdictDuration: 10,
    revealOnElim: true,
    docSelf: true,
  },
  massacre: {
    mafiaCount: 2,
    enableDoctor: true,
    enableDetective: true,
    nightDuration: 22,
    discussionDuration: 110,
    votingDuration: 40,
    defenseDuration: 25,
    verdictDuration: 15,
    revealOnElim: false,
    docSelf: false,
  },
};

export const BOT_NAMES_AR = [
  'الجلاد',
  'الدمية',
  'المقنّع',
  'الغراب',
  'سارة',
  'عمر',
  'ليلى',
  'طارق',
  'نورة',
  'فيصل',
];

export const BOT_NAMES_EN = [
  'Butcher',
  'Doll',
  'Hollow',
  'Raven',
  'Sara',
  'Omar',
  'Layla',
  'Tariq',
  'Noura',
  'Faisal',
];

export function avatarAssetPath(id: AvatarId): string {
  return `./assets/av-${id}.jpg?v=2`;
}

export function roleAssetPath(role: string): string {
  const safe = ['mafia', 'doctor', 'detective', 'citizen'].includes(role) ? role : 'citizen';
  return `./assets/role-${safe}.jpg`;
}

export function getAvatarMeta(id: string): AvatarMeta {
  return HORROR_AVATARS.find((a) => a.id === id) || HORROR_AVATARS[0];
}
