import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import type { RoleType } from './types/game';
import { useMafiaGame } from './hooks/useMafiaGame';
import { audioEngine } from './services/audioEngine';
import { HorrorBackdropScene } from './components/three/HorrorBackdropScene';
import { HeaderBar } from './components/HeaderBar';
import { Overlays } from './components/Overlays';
import { GameModals, type ModalType } from './components/Modals';
import { HomeScreen } from './screens/HomeScreen';
import { LobbyScreen } from './screens/LobbyScreen';
import { RoleRevealScreen } from './screens/RoleRevealScreen';
import { GameTableScreen } from './screens/GameTableScreen';
import { GameOverScreen } from './screens/GameOverScreen';

export function App() {
  const game = useMafiaGame();
  const [modal, setModal] = useState<ModalType>(null);
  const [hostRoleMap, setHostRoleMap] = useState<Record<string, RoleType> | null>(null);

  const copyText = useCallback(
    async (text: string, successMsg: string) => {
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(text);
          game.addToast(successMsg, 'success');
          return;
        }
      } catch {
        // Fallback below
      }
      const inp = document.createElement('input');
      inp.value = text;
      document.body.appendChild(inp);
      inp.select();
      try {
        document.execCommand('copy');
        game.addToast(successMsg, 'success');
      } catch {
        // Ignore
      }
      inp.remove();
    },
    [game]
  );

  const handleToggleSound = useCallback(() => {
    if (!audioEngine.unlocked) {
      game.updatePrefs({ muted: false });
      audioEngine.init();
      audioEngine.setPhaseMusic(game.room ? game.room.phase.toLowerCase() : 'home');
    } else {
      game.updatePrefs({ muted: !game.prefs.muted });
    }
  }, [game]);

  // Secret Host shortcut `Y` to view all roles during a match
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'KeyY' && e.key !== 'y' && e.key !== 'Y') return;
      const tag = (e.target as HTMLElement | null)?.tagName?.toUpperCase() || '';
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!game.isHost || !game.room || game.room.phase === 'LOBBY') return;
      if (modal === 'hostRoles') {
        setModal(null);
      } else {
        setHostRoleMap(null);
        setModal('hostRoles');
        void game.actions.fetchAllHostRoles().then((map) => setHostRoleMap(map));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [game.actions, game.isHost, game.room, modal]);

  const phase = game.room?.phase;
  const isDayMode =
    phase === 'DISCUSSION' ||
    phase === 'VOTING' ||
    phase === 'VOTE_REVEAL' ||
    phase === 'DEFENSE' ||
    phase === 'VERDICT';

  return (
    <MotionConfig reducedMotion={game.prefs.reducedMotion ? 'always' : 'user'}>
      <HorrorBackdropScene
        isDayMode={isDayMode}
        reducedMotion={game.prefs.reducedMotion}
        lowPerf={game.prefs.lowPerf}
        lightningNonce={game.lightningNonce}
      />

      <Overlays
        t={game.t}
        lang={game.lang}
        sleepState={game.sleepState}
        countdownText={game.countdownText}
        crimeScene={game.crimeScene}
        onDismissCrimeScene={() => game.setCrimeScene(null)}
        toasts={game.toasts}
        offline={game.connStatus === 'offline'}
      />

      <GameModals
        modal={modal}
        onClose={() => setModal(null)}
        t={game.t}
        lang={game.lang}
        prefs={game.prefs}
        onUpdatePrefs={game.updatePrefs}
        myPrivate={game.myPrivate}
        players={game.room?.publicPlayers || []}
        hostRoleMap={hostRoleMap}
      />

      <div id="app-shell" className={game.sleepState.closed ? 'eyes-closed' : ''}>
        <HeaderBar
          t={game.t}
          lang={game.lang}
          connStatus={game.connStatus}
          roomId={game.roomId}
          muted={game.prefs.muted}
          onToggleLang={() => game.setLang(game.lang === 'ar' ? 'en' : 'ar')}
          onToggleSound={handleToggleSound}
          onOpenSettings={() => setModal('settings')}
          onLeaveRoom={() => void game.actions.leaveRoom()}
          onCopyRoomCode={() =>
            game.roomId && void copyText(game.roomId, game.t.codeCopied)
          }
        />

        <main className="flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-6 py-4 sm:py-6 flex flex-col">
          {!game.authReady ? (
            <div className="flex-1 flex flex-col items-center justify-center py-20 text-center">
              {!game.authError ? (
                <>
                  <div className="w-12 h-12 rounded-full border-2 border-[#B80F1E]/25 border-t-[#E0162B] animate-spin mb-4" />
                  <p className="text-sm text-[#94898C] max-w-md leading-relaxed">
                    {game.t.openingGates}
                  </p>
                </>
              ) : (
                <div className="horror-panel rounded-2xl p-6 max-w-md border-[#E0162B]/60 text-sm text-[#E4DDD0]">
                  {game.authError}
                </div>
              )}
            </div>
          ) : (
            <AnimatePresence mode="wait">
              {!game.room || !game.me ? (
                <HomeScreen
                  key="home"
                  t={game.t}
                  lang={game.lang}
                  prefs={game.prefs}
                  onUpdatePrefs={game.updatePrefs}
                  onCreateRoom={game.actions.createRoom}
                  onJoinRoom={game.actions.joinRoom}
                  onOpenHowToPlay={() => setModal('howToPlay')}
                  onOpenSettings={() => setModal('settings')}
                  onToast={game.addToast}
                />
              ) : game.room.phase === 'LOBBY' ? (
                <LobbyScreen
                  key={`lobby-${game.room.roomId}`}
                  t={game.t}
                  lang={game.lang}
                  room={game.room}
                  myUid={game.uid!}
                  isHost={game.isHost}
                  onCopyInvite={(url) => void copyText(url, game.t.inviteCopied)}
                  onAddBot={() => void game.actions.addBot()}
                  onRemovePlayer={(uid) => void game.actions.removePlayer(uid)}
                  onTransferHost={(uid) => void game.actions.transferHost(uid)}
                  onUpdateSettings={(patch, preset) => void game.actions.updateSettings(patch, preset)}
                  onStartMatch={() => {
                    audioEngine.violinScreech();
                    game.triggerLightning();
                    void game.actions.startMatch();
                  }}
                />
              ) : game.room.phase === 'ROLE_REVEAL' ? (
                <RoleRevealScreen
                  key={`reveal-${game.room.matchId}`}
                  t={game.t}
                  lang={game.lang}
                  room={game.room}
                  me={game.me}
                  myPrivate={game.myPrivate}
                  isHost={game.isHost}
                  flipped={game.roleCardFlipped}
                  reducedMotion={game.prefs.reducedMotion}
                  lowPerf={game.prefs.lowPerf}
                  onToggleFlip={() => game.setRoleCardFlipped((f) => !f)}
                  onMarkReady={() => void game.actions.markReady()}
                  onStartNight={() => void game.actions.startNightPhase()}
                />
              ) : game.room.phase === 'GAME_OVER' ? (
                <GameOverScreen
                  key={`over-${game.room.matchId}`}
                  t={game.t}
                  lang={game.lang}
                  room={game.room}
                  isHost={game.isHost}
                  onPlayAgain={() => void game.actions.startMatch()}
                  onReturnLobby={() => void game.actions.returnToLobby()}
                  onLeaveRoom={() => void game.actions.leaveRoom()}
                />
              ) : (
                <GameTableScreen
                  key={`table-${game.room.matchId}-${game.room.phase}-${game.room.round}`}
                  t={game.t}
                  lang={game.lang}
                  room={game.room}
                  me={game.me}
                  myPrivate={game.myPrivate}
                  privateActions={game.privateActions}
                  mafiaActions={game.mafiaActions}
                  isHost={game.isHost}
                  selectedTarget={game.selectedTarget}
                  countdownText={game.countdownText}
                  revealedVoteCount={game.revealedVoteCount}
                  reducedMotion={game.prefs.reducedMotion}
                  lowPerf={game.prefs.lowPerf}
                  onSelectTarget={game.setSelectedTarget}
                  onSubmitNightAction={(uid) => void game.actions.submitNightAction(uid)}
                  onSubmitVote={(uid) => void game.actions.submitVote(uid)}
                  onSubmitVerdict={(c) => void game.actions.submitVerdict(c)}
                  onToggleReadyToVote={() => void game.actions.toggleReadyToVote()}
                  onExtendDiscussion={() => void game.actions.extendDiscussion()}
                  onStartVoting={() => void game.actions.startVoting()}
                  onSkipDefense={() => void game.actions.skipDefenseToVerdict()}
                  onRingGavel={() => void game.actions.ringGavel()}
                  onOpenMyRole={() => setModal('myRole')}
                  onOpenDetectiveLog={() => setModal('detectiveLog')}
                />
              )}
            </AnimatePresence>
          )}
        </main>
      </div>
    </MotionConfig>
  );
}
