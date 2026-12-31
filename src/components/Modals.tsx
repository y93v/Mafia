import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Lang, PrivatePlayer, PublicPlayer, RoleType, UserPrefs } from '../types/game';
import type { TranslationDict } from '../data/i18n';
import { getRoleCopy } from '../data/i18n';
import { roleAssetPath } from '../data/avatars';
import { audioEngine } from '../services/audioEngine';

export type ModalType =
  | null
  | 'settings'
  | 'howToPlay'
  | 'myRole'
  | 'detectiveLog'
  | 'hostRoles';

interface ModalDialogProps {
  open: boolean;
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
}

export function ModalDialog({ open, title, closeLabel, onClose, children }: ModalDialogProps) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-[75] bg-black/82 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            className="horror-panel-solid rounded-3xl max-w-md w-full max-h-[85dvh] overflow-y-auto p-6 space-y-4 border border-[#B80F1E]/55"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-black text-[#E0162B]">{title}</h3>
              <button
                type="button"
                onClick={onClose}
                className="hdr-btn text-xs px-3 py-1.5 rounded-lg font-bold"
              >
                {closeLabel}
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface GameModalsProps {
  modal: ModalType;
  onClose: () => void;
  t: TranslationDict;
  lang: Lang;
  prefs: UserPrefs;
  onUpdatePrefs: (patch: Partial<UserPrefs>) => void;
  myPrivate: PrivatePlayer | null;
  players: PublicPlayer[];
  hostRoleMap: Record<string, RoleType> | null;
}

export function GameModals({
  modal,
  onClose,
  t,
  lang,
  prefs,
  onUpdatePrefs,
  myPrivate,
  players,
  hostRoleMap,
}: GameModalsProps) {
  const titleMap: Record<Exclude<ModalType, null>, string> = {
    settings: t.settings,
    howToPlay: t.howToPlay,
    myRole: t.myRoleBtn,
    detectiveLog: t.detectiveLog,
    hostRoles: t.hostRolesTitle,
  };

  const title = modal ? titleMap[modal] : '';

  const sliderRow = (label: string, val: number, onChange: (v: number) => void) => (
    <div className="space-y-1">
      <div className="flex justify-between text-xs text-[#94898C]">
        <span>{label}</span>
        <span className="font-mono">{Math.round(val * 100)}%</span>
      </div>
      <input
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={val}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="w-full accent-[#E0162B]"
      />
    </div>
  );

  const toggleRow = (label: string, checked: boolean, onChange: (v: boolean) => void) => (
    <label className="flex items-center justify-between text-xs text-[#E4DDD0] cursor-pointer py-1 font-bold">
      <span>{label}</span>
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="accent-[#E0162B] w-4 h-4"
      />
    </label>
  );

  const roleColors: Record<RoleType, string> = {
    mafia: 'text-[#E0162B]',
    doctor: 'text-[#3A8F5C]',
    detective: 'text-[#C48B28]',
    citizen: 'text-[#E4DDD0]',
  };

  return (
    <ModalDialog open={modal !== null} title={title} closeLabel={t.close} onClose={onClose}>
      {modal === 'settings' && (
        <div className="space-y-3">
          <div className="text-xs font-bold text-[#E5B354]">{t.personalPrefs}</div>
          {sliderRow(t.masterVol, prefs.masterVol, (v) => onUpdatePrefs({ masterVol: v }))}
          {sliderRow(t.musicVol, prefs.musicVol, (v) => onUpdatePrefs({ musicVol: v }))}
          {sliderRow(t.sfxVol, prefs.sfxVol, (v) => onUpdatePrefs({ sfxVol: v }))}
          {sliderRow(t.ambienceVol, prefs.ambienceVol, (v) => onUpdatePrefs({ ambienceVol: v }))}
          {sliderRow(t.narratorVol, prefs.narratorVol, (v) => onUpdatePrefs({ narratorVol: v }))}
          <button
            type="button"
            onClick={() => audioEngine.testSting()}
            className="btn-blood w-full py-2.5 rounded-xl text-xs font-bold"
          >
            {t.testHorrorSting}
          </button>
          {toggleRow(t.enableNarrator, prefs.narratorEnabled, (v) =>
            onUpdatePrefs({ narratorEnabled: v })
          )}
          {toggleRow(t.reducedMotion, prefs.reducedMotion, (v) =>
            onUpdatePrefs({ reducedMotion: v })
          )}
          {toggleRow(t.lowPerf, prefs.lowPerf, (v) => onUpdatePrefs({ lowPerf: v }))}
          {toggleRow(t.haptics, prefs.haptics, (v) => onUpdatePrefs({ haptics: v }))}
        </div>
      )}

      {modal === 'howToPlay' && (
        <div className="space-y-3">
          {t.howToPlaySteps.map((step, idx) => (
            <p key={idx} className="text-xs text-[#E4DDD0]/90 leading-relaxed">
              {step}
            </p>
          ))}
        </div>
      )}

      {modal === 'myRole' && myPrivate && (
        <div className="text-center py-2 space-y-2.5">
          <div className="w-36 h-44 mx-auto rounded-2xl overflow-hidden border border-white/15 shadow-[0_0_28px_rgba(0,0,0,0.9)]">
            <img
              src={roleAssetPath(myPrivate.role)}
              alt=""
              className="w-full h-full object-cover object-top"
            />
          </div>
          <div className="text-xl font-black text-[#F4EFE6]">
            {getRoleCopy(lang, myPrivate.role).name}
          </div>
          <p className="text-xs text-[#94898C]">{getRoleCopy(lang, myPrivate.role).obj}</p>
          <p className="text-xs text-[#E0162B] font-bold">
            {getRoleCopy(lang, myPrivate.role).ability}
          </p>
        </div>
      )}

      {modal === 'detectiveLog' && (
        <div className="space-y-2">
          {(myPrivate?.detectiveHistory || []).map((h, idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl bg-[#1C0D12] border border-white/10 flex items-center justify-between text-xs"
            >
              <span className="font-bold text-[#F4EFE6]">
                {h.targetName} ({t.roundLabel} {h.round})
              </span>
              <span className={h.isMafia ? 'text-[#E0162B] font-black' : 'text-[#3A8F5C] font-black'}>
                {h.isMafia ? t.isMafia : t.isInnocent}
              </span>
            </div>
          ))}
        </div>
      )}

      {modal === 'hostRoles' && (
        <div className="space-y-2">
          {!hostRoleMap ? (
            <div className="text-center text-xs text-[#94898C] py-4">{t.loadingLabel}</div>
          ) : (
            players.map((p) => {
              const role = hostRoleMap[p.uid];
              return (
                <div
                  key={p.uid}
                  className="p-3 rounded-xl bg-[#1C0D12] border border-white/10 flex items-center justify-between text-xs"
                >
                  <span
                    className={`font-bold ${p.alive ? 'text-[#F4EFE6]' : 'text-[#94898C] line-through'}`}
                  >
                    {p.name}
                  </span>
                  <span className={`font-black ${role ? roleColors[role] : 'text-[#E4DDD0]'}`}>
                    {role ? getRoleCopy(lang, role).name : '—'}
                  </span>
                </div>
              );
            })
          )}
        </div>
      )}
    </ModalDialog>
  );
}
