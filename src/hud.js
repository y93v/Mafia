import { I18n } from './i18n.js';
import { createBrandEmblemSVG, createBrandLockupHTML } from './brand.js';
import { createAudioEngine } from '../assets/audio/foley-engine.js';
import { CursedVillage3D } from './scene3d.js';
import { HORROR_AVATARS, PRESETS, RulesEngine, Prefs, FirebaseService, safeAvatarId, createGameEngine } from './gameEngine.js';

function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'text') node.textContent = String(v);
        else if (k === 'dataset' && typeof v === 'object') {
            for (const [dk, dv] of Object.entries(v)) node.dataset[dk] = String(dv);
        } else if (k.startsWith('on') && typeof v === 'function') {
            node.addEventListener(k.slice(2).toLowerCase(), v);
        } else {
            node.setAttribute(k, v === true ? '' : String(v));
        }
    }
    const list = Array.isArray(children) ? children : [children];
    for (const child of list) {
        if (child === null || child === undefined || child === false) continue;
        node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    }
    return node;
}

function htmlNode(markup, cls = '') {
    const span = document.createElement('span');
    if (cls) span.className = cls;
    span.innerHTML = markup;
    return span;
}

const UIIcons = {
    soundOn:  `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M11 5L6 9H2v6h4l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>`,
    soundOff: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M11 5L6 9H2v6h4l5 4V5Z"/><path d="M23 9l-6 6M17 9l6 6"/></svg>`,
    settings: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09c-.66 0-1.25.4-1.51 1Z"/></svg>`,
    leave:    `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
    crown:    `<svg width="13" height="13" viewBox="0 0 24 24" fill="#C9A461"><path d="M3 18h18v2H3v-2Zm0-2L5 7l5 4 2-6 2 6 5-4 2 9H3Z"/></svg>`,
    copy:     `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>`,
    camera:   `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>`,
    scroll:   `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M8 21h12a2 2 0 0 0 2-2v-2H10v2a2 2 0 1 1-4 0V5a2 2 0 1 0-4 0v3h4"/><path d="M19 17V5a2 2 0 0 0-2-2H4"/></svg>`,
    moon:     `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`,
    sun:      `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`
};

function avatarHTML(avatarId, alive = true, size = 44, gilded = false) {
    const id = safeAvatarId(avatarId);
    const slash = !alive ? `<svg viewBox="0 0 100 100" class="avatar-slash"><path d="M22 24 L78 76 M78 24 L22 76" stroke="#D4303D" stroke-width="7" stroke-linecap="round"/></svg>` : '';
    return `<div class="avatar-medallion ${gilded ? 'is-brass' : ''} ${!alive ? 'is-dead' : ''}" style="width:${size}px;height:${size}px;"><img src="assets/av-${id}.jpg" alt="" loading="lazy" decoding="async" />${slash}</div>`;
}

const AudioEngine = createAudioEngine(Prefs);

const Narrator = {
    speak(key) {
        if (Prefs.muted || !Prefs.narratorEnabled || Prefs.narratorVol <= 0 || !('speechSynthesis' in window)) return;
        const text = I18n.dict[I18n.lang].narratorLines[key];
        if (!text) return;
        try {
            window.speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(text);
            u.lang = I18n.lang === 'ar' ? 'ar-SA' : 'en-US';
            u.volume = Math.min(1, Prefs.masterVol * Prefs.narratorVol);
            u.rate = 0.86; u.pitch = 0.72;
            window.speechSynthesis.speak(u);
        } catch (_) {}
    }
};

const Eyelids = {
    closed: false, whisperTimer: null, whisperIdx: 0,
    set(shouldClose, { roleTag = '', turnLabel = '', isDawn = false, wakeRole = null } = {}) {
        const turnEl = document.getElementById('sleep-turn-tag');
        if (turnEl) { turnEl.textContent = turnLabel; turnEl.classList.toggle('hidden', !turnLabel); }
        const tagEl = document.getElementById('sleep-role-tag');
        if (tagEl) { tagEl.textContent = roleTag; tagEl.classList.toggle('hidden', !roleTag); }

        if (shouldClose) {
            if (!this.closed) {
                this.closed = true;
                document.body.classList.remove('eyes-waking');
                document.body.classList.add('eyes-closed');
                AudioEngine.startDrone(); AudioEngine.startHeartbeat(false); this.startWhispers();
            }
        } else if (this.closed) {
            this.closed = false;
            document.body.classList.remove('eyes-closed');
            document.body.classList.add('eyes-waking');
            AudioEngine.stopDrone(); AudioEngine.stopHeartbeat(); this.stopWhispers();
            if (isDawn) { triggerFlash(); AudioEngine.thunder(); Narrator.speak('dawn'); }
            else if (wakeRole) { triggerFlash(); AudioEngine.roleCue(wakeRole); Narrator.speak(wakeRole); }
            setTimeout(() => document.body.classList.remove('eyes-waking'), 1200);
        }
    },
    startWhispers() {
        if (this.whisperTimer) return;
        this.whisperTimer = setInterval(() => {
            const lines = I18n.t('sleepLines');
            const w = document.getElementById('sleep-whisper');
            if (!w) return;
            w.style.opacity = '0';
            setTimeout(() => { this.whisperIdx = (this.whisperIdx + 1) % lines.length; w.textContent = lines[this.whisperIdx]; w.style.opacity = '1'; }, 350);
        }, 4200);
    },
    stopWhispers() { if (this.whisperTimer) { clearInterval(this.whisperTimer); this.whisperTimer = null; } }
};

function triggerFlash() {
    if (Prefs.reducedMotion || !Prefs.fx3dEnabled) return;
    const fl = document.getElementById('lightning-flash');
    if (fl) { fl.classList.remove('flash'); void fl.offsetWidth; fl.classList.add('flash'); }
    if (Scene3D) Scene3D.triggerLightning();
}

let Scene3D = null;
let AppState = null;

const HUD = {
    homeTab: 'create',
    chronicleOpen: false,
    bannerTimer: null,
    crimeTimer: null,
    _lastScreenKey: '',

    showPhaseBanner(title, sub = '', tone = 'gold') {
        const b = document.getElementById('phase-banner');
        if (!b) return;
        if (this.bannerTimer) clearTimeout(this.bannerTimer);
        b.className = `phase-banner is-${tone} is-visible`;
        b.replaceChildren(
            el('div', { class: 'phase-banner-title', text: title }),
            sub ? el('div', { class: 'phase-banner-sub', text: sub }) : null
        );
        this.bannerTimer = setTimeout(() => b.classList.remove('is-visible'), 3400);
    },

    showCrimeScene(victim, announcement) {
        const overlay = document.getElementById('crime-scene-overlay');
        if (!overlay) return;
        if (this.crimeTimer) clearTimeout(this.crimeTimer);
        triggerFlash();
        AudioEngine.thunder();
        AudioEngine.elimination();
        if (Scene3D) Scene3D.playEliminationCinematic(victim.uid);

        const dismiss = () => { overlay.classList.remove('active'); if (this.crimeTimer) clearTimeout(this.crimeTimer); };
        const card = el('div', { class: 'crime-card hud-glass-solid' }, [
            el('span', { class: 'badge-pill is-crimson', text: I18n.t('crimeSceneBadge') }),
            htmlNode(avatarHTML(victim.avatarId, false, 108, false)),
            el('h3', { class: 'hud-title', text: victim.name }),
            victim.revealedRole ? el('span', { class: 'badge-pill is-gold', text: I18n.role(victim.revealedRole).name }) : null,
            el('p', { class: 'hud-sub', text: announcement || '' }),
            el('button', { type: 'button', class: 'btn btn-primary btn-full', text: I18n.t('crimeSceneReturn'), onClick: () => { AudioEngine.click(); dismiss(); } })
        ]);
        overlay.replaceChildren(card);
        overlay.classList.add('active');
        this.crimeTimer = setTimeout(dismiss, 4800);
    },

    toast(msg, type = 'info') {
        const c = document.getElementById('toast-container');
        const n = el('div', { class: `toast-item ${type === 'error' ? 'is-error' : (type === 'success' ? 'is-success' : '')}`, text: msg });
        c.appendChild(n);
        setTimeout(() => { n.style.opacity = '0'; setTimeout(() => n.remove(), 260); }, 3000);
    },

    setConnStatus(status) {
        const dot = document.getElementById('conn-dot');
        const lbl = document.getElementById('conn-label');
        const ban = document.getElementById('offline-banner');
        if (status === 'offline') { dot.className = 'conn-dot is-offline'; lbl.textContent = I18n.t('offline'); ban.textContent = I18n.t('offline'); ban.classList.remove('hidden'); }
        else if (status === 'reconnecting') { dot.className = 'conn-dot is-reconnecting'; lbl.textContent = I18n.t('reconnecting'); ban.classList.add('hidden'); }
        else { dot.className = 'conn-dot'; lbl.textContent = I18n.t('connected'); ban.classList.add('hidden'); }
    },

    async copyText(text, successMsg) {
        try { if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); this.toast(successMsg, 'success'); return; } } catch (_) {}
        const i = document.createElement('input'); i.value = text; document.body.appendChild(i); i.select();
        try { document.execCommand('copy'); this.toast(successMsg, 'success'); } catch (_) {}
        i.remove();
    },

    updateTimerUI(rem, ratio) {
        const fmt = `${String(Math.floor(rem / 60)).padStart(2, '0')}:${String(rem % 60).padStart(2, '0')}`;
        const tText = document.getElementById('hud-timer-text');
        const tRing = document.getElementById('hud-timer-ring');
        const tSleep = document.getElementById('sleep-timer');
        if (tText) {
            tText.textContent = fmt;
            tText.classList.toggle('is-urgent', rem > 0 && rem <= 10);
        }
        if (tRing) {
            const C = 2 * Math.PI * 22;
            tRing.style.strokeDasharray = `${C}`;
            tRing.style.strokeDashoffset = `${C * (1 - ratio)}`;
            tRing.classList.toggle('is-urgent', rem > 0 && rem <= 10);
        }
        if (tSleep) tSleep.textContent = fmt;
        if (Eyelids.closed && rem > 0) AudioEngine.startHeartbeat(rem <= 10);
    },

    syncSceneAndAtmosphere(isNewPhase) {
        const r = AppState.room;
        if (!r) {
            document.body.classList.remove('mode-day', 'in-match');
            if (Scene3D) { Scene3D.setPhase('HOME'); Scene3D.syncPlayers([]); }
            return;
        }
        const phase = r.phase;
        const me = AppState.me();
        const priv = AppState.myPrivate;
        const isDay = ['DISCUSSION', 'VOTING', 'VOTE_REVEAL', 'DEFENSE', 'VERDICT'].includes(phase);
        document.body.classList.toggle('mode-day', isDay);
        document.body.classList.toggle('in-match', phase !== 'LOBBY');

        if (isNewPhase) {
            if (phase === 'LOBBY') AudioEngine.setPhaseMusic('lobby');
            else if (phase === 'ROLE_REVEAL') { AudioEngine.setPhaseMusic('role_reveal'); this.showPhaseBanner(I18n.t('tapToReveal'), I18n.t('keepSecret'), 'gold'); }
            else if (phase === 'NIGHT_START') { AudioEngine.setPhaseMusic('night'); Narrator.speak('night'); this.showPhaseBanner(I18n.t('turnNightStart'), `${I18n.t('roundLabel')} ${r.round}`, 'blue'); }
            else if (phase === 'DISCUSSION') {
                AudioEngine.setPhaseMusic('dawn');
                this.showPhaseBanner(I18n.t('discussionTitle'), r.morningAnnouncement || '', 'gold');
                if (r.eliminatedThisPhase) {
                    const victim = r.publicPlayers.find(p => p.uid === r.eliminatedThisPhase);
                    if (victim) this.showCrimeScene(victim, r.morningAnnouncement);
                }
            } else if (phase === 'VOTING') {
                if (r.revote) { triggerFlash(); AudioEngine.churchBell(146.83, 0.17); }
                AudioEngine.setPhaseMusic('voting');
                Narrator.speak(r.revote ? 'revote' : 'voting');
                this.showPhaseBanner(r.revote ? I18n.t('revoteTitle') : I18n.t('votingTitle'), '', 'gold');
            } else if (phase === 'DEFENSE') {
                triggerFlash(); AudioEngine.elimination(); Narrator.speak('defense');
                const acc = r.publicPlayers.find(p => p.uid === r.accusedUid);
                this.showPhaseBanner(I18n.t('defenseTitle'), acc ? acc.name : '', 'crimson');
            } else if (phase === 'VERDICT') {
                AudioEngine.setPhaseMusic('voting'); Narrator.speak('verdict');
                this.showPhaseBanner(I18n.t('verdictTitle'), '', 'crimson');
            } else if (phase === 'GAME_OVER') {
                AudioEngine.victory(r.winner === 'mafia'); Narrator.speak('gameover');
                this.showPhaseBanner(r.winner === 'mafia' ? I18n.t('mafiaWins') : I18n.t('citizensWins'), '', r.winner === 'mafia' ? 'crimson' : 'gold');
            }
        }

        const isNight = phase.startsWith('NIGHT_');
        let canSelect = false;
        if (isNight && me) {
            const role = priv?.role;
            const myActionKey = `${r.matchId}_${r.round}_${phase}_${me.uid}`;
            const alreadyActed = !!AppState.privateActions[myActionKey];
            const wakeMafia = phase === 'NIGHT_MAFIA' && me.alive && role === 'mafia' && !alreadyActed;
            const wakeDoctor = phase === 'NIGHT_DOCTOR' && me.alive && role === 'doctor' && !alreadyActed;
            const wakeDetective = phase === 'NIGHT_DETECTIVE' && me.alive && role === 'detective' && !alreadyActed && r.round > 1;
            const turnMap = { NIGHT_START: I18n.t('turnNightStart'), NIGHT_MAFIA: I18n.t('turnMafia'), NIGHT_DOCTOR: I18n.t('turnDoctor'), NIGHT_DETECTIVE: I18n.t('turnDetective') };

            if (wakeMafia) { canSelect = true; AudioEngine.setPhaseMusic('mafia'); Eyelids.set(false, { wakeRole: 'mafia' }); if (isNewPhase) this.showPhaseBanner(I18n.t('mafiaWakeTitle'), '', 'crimson'); }
            else if (wakeDoctor) { canSelect = true; AudioEngine.setPhaseMusic('doctor'); Eyelids.set(false, { wakeRole: 'doctor' }); if (isNewPhase) this.showPhaseBanner(I18n.t('doctorWakeTitle'), '', 'blue'); }
            else if (wakeDetective) { canSelect = true; AudioEngine.setPhaseMusic('detective'); Eyelids.set(false, { wakeRole: 'detective' }); if (isNewPhase) this.showPhaseBanner(I18n.t('detectiveWakeTitle'), '', 'gold'); }
            else { AudioEngine.setPhaseMusic('night'); Eyelids.set(true, { roleTag: me.alive ? (role ? I18n.role(role).name : '') : I18n.t('spectator'), turnLabel: turnMap[phase] || '' }); }
        } else {
            if (phase === 'VOTING' && me?.alive) canSelect = true;
            Eyelids.set(false, { isDawn: isNewPhase && phase === 'DISCUSSION' });
        }

        // Sync 3D Scene!
        if (Scene3D) {
            Scene3D.setPhase(phase, { winner: r.winner, accusedUid: r.accusedUid });
            const voteCounts = {};
            if (phase === 'VOTING') Object.values(r.publicVotes || {}).forEach(t => { voteCounts[t] = (voteCounts[t] || 0) + 1; });
            else if (phase === 'VOTE_REVEAL') (r.voteRevealList || []).slice(0, AppState._revealedVoteCount || 0).forEach(x => { voteCounts[x.targetUid] = (voteCounts[x.targetUid] || 0) + 1; });

            const mafiaTargets = new Set();
            if (phase === 'NIGHT_MAFIA' && priv?.role === 'mafia') {
                Object.values(AppState.mafiaActions || {}).forEach(t => { if (t && t !== 'skip') mafiaTargets.add(t); });
            }
            Scene3D.syncPlayers(r.publicPlayers || [], {
                selectedUid: AppState.selectedTarget,
                accusedUid: (phase === 'DEFENSE' || phase === 'VERDICT') ? r.accusedUid : null,
                voteCounts,
                mafiaTargets,
                myUid: me?.uid || null,
                selectable: canSelect
            });
        }
    },

    renderCurrent() {
        const root = document.getElementById('screen-root');
        if (!AppState.room) {
            this._lastScreenKey = 'HOME';
            this.renderHome(root);
            return;
        }
        if (!AppState.me()) { AppState.leaveRoom(false); return; }
        const p = AppState.room.phase;
        if (p === 'LOBBY') this.renderLobby(root);
        else if (p === 'ROLE_REVEAL') this.renderRoleReveal(root);
        else if (p === 'GAME_OVER') this.renderGameOver(root);
        else this.renderMatchHUD(root);
    },

    /* --- 1. HOME SCREEN (OVER LIVE 3D VILLAGE) --- */
    renderHome(root) {
        const params = new URLSearchParams(window.location.search);
        const inviteCode = (params.get('room') || '').toUpperCase();
        if (inviteCode && this.homeTab !== 'join') this.homeTab = 'join';

        const getAv = (id) => HORROR_AVATARS.find(a => a.id === safeAvatarId(id)) || HORROR_AVATARS[0];
        const curAv = getAv(Prefs.avatarId);

        const nameInput = el('input', { type: 'text', maxlength: 18, value: Prefs.playerName || '', placeholder: I18n.t('namePlaceholder'), class: 'field-input', 'aria-label': I18n.t('yourName') });
        const codeInput = el('input', { type: 'text', maxlength: 4, value: inviteCode, placeholder: 'XXXX', class: 'field-input field-code', 'aria-label': I18n.t('roomCode') });

        const previewImg = el('img', { src: `assets/av-${curAv.id}.jpg`, alt: '' });
        const previewName = el('div', { class: 'vessel-name', text: I18n.lang === 'ar' ? curAv.ar : curAv.en });
        const previewLore = el('div', { class: 'vessel-hint', text: I18n.lang === 'ar' ? curAv.loreAr : curAv.loreEn });

        const tiles = HORROR_AVATARS.map(av => el('button', {
            type: 'button', dataset: { avId: av.id },
            class: `portrait-tile ${safeAvatarId(Prefs.avatarId) === av.id ? 'is-selected' : ''}`,
            title: I18n.lang === 'ar' ? av.ar : av.en,
            onClick: () => {
                AudioEngine.click();
                Prefs.avatarId = av.id;
                FirebaseService.saveUserPrefs();
                previewImg.src = `assets/av-${av.id}.jpg`;
                previewName.textContent = I18n.lang === 'ar' ? av.ar : av.en;
                previewLore.textContent = I18n.lang === 'ar' ? av.loreAr : av.loreEn;
                tiles.forEach(t => t.classList.toggle('is-selected', t.dataset.avId === av.id));
            }
        }, [
            el('img', { src: `assets/av-${av.id}.jpg`, alt: I18n.lang === 'ar' ? av.ar : av.en, loading: 'lazy', decoding: 'async' }),
            el('span', { class: 'portrait-tile-caption', text: I18n.lang === 'ar' ? av.ar : av.en })
        ]));

        const createPane = el('div', { class: this.homeTab === 'create' ? '' : 'hidden' }, [
            el('button', {
                type: 'button', class: 'btn btn-primary btn-full', text: I18n.t('createRoom'),
                onClick: async (e) => {
                    AudioEngine.confirm();
                    const n = nameInput.value.trim();
                    if (!n) { this.toast(I18n.t('namePlaceholder'), 'error'); nameInput.focus(); return; }
                    e.currentTarget.disabled = true;
                    try { await AppState.createRoom(n); } finally { e.currentTarget.disabled = false; }
                }
            })
        ]);

        const joinPane = el('div', { class: this.homeTab === 'join' ? 'join-row' : 'join-row hidden' }, [
            codeInput,
            el('button', {
                type: 'button', class: 'btn btn-gold', text: I18n.t('joinRoom'),
                onClick: async (e) => {
                    AudioEngine.click();
                    const n = nameInput.value.trim(), c = codeInput.value.trim();
                    if (!n) { this.toast(I18n.t('namePlaceholder'), 'error'); nameInput.focus(); return; }
                    if (c.length < 4) { this.toast(I18n.t('roomCode'), 'error'); codeInput.focus(); return; }
                    e.currentTarget.disabled = true;
                    try { await AppState.joinRoom(c, n); } finally { e.currentTarget.disabled = false; }
                }
            })
        ]);

        const tabCreate = el('button', {
            type: 'button', class: `mode-tab ${this.homeTab === 'create' ? 'is-active' : ''}`, text: I18n.t('createTab'),
            onClick: () => { AudioEngine.click(); this.homeTab = 'create'; tabCreate.classList.add('is-active'); tabJoin.classList.remove('is-active'); createPane.classList.remove('hidden'); joinPane.classList.add('hidden'); }
        });
        const tabJoin = el('button', {
            type: 'button', class: `mode-tab ${this.homeTab === 'join' ? 'is-active' : ''}`, text: I18n.t('joinTab'),
            onClick: () => { AudioEngine.click(); this.homeTab = 'join'; tabJoin.classList.add('is-active'); tabCreate.classList.remove('is-active'); joinPane.classList.remove('hidden'); createPane.classList.add('hidden'); codeInput.focus(); }
        });

        const reconnect = Prefs.lastRoomId ? el('div', { class: 'hud-glass is-gilded reconnect-bar' }, [
            el('div', {}, [
                el('div', { class: 'vessel-kicker', text: I18n.t('reconnectTitle') }),
                el('div', { class: 'mono-code', text: Prefs.lastRoomId })
            ]),
            el('button', { type: 'button', class: 'btn btn-gold btn-sm', text: I18n.t('reconnectBtn'), onClick: () => { AudioEngine.click(); AppState.joinRoom(Prefs.lastRoomId, nameInput.value.trim() || Prefs.playerName || 'Survivor'); } })
        ]) : null;

        const wrap = el('div', { class: 'home-overlay fade-up' }, [
            el('div', { class: 'home-brand-hero' }, [
                htmlNode(createBrandLockupHTML({ variant: 'dark', size: 88, subtitle: 'MAFIA · 3D' })),
                el('p', { class: 'home-tagline', text: I18n.t('tagline') }),
                el('span', { class: 'camera-hint-pill', text: I18n.t('cameraHint') })
            ]),
            reconnect,
            el('div', { class: 'home-grid' }, [
                el('div', { class: 'hud-glass is-gilded home-card' }, [
                    el('div', { class: 'vessel-preview' }, [
                        el('div', { class: 'vessel-frame' }, [previewImg]),
                        el('div', { class: 'vessel-meta' }, [previewName, previewLore])
                    ]),
                    el('div', {}, [el('label', { class: 'field-label', text: I18n.t('yourName') }), nameInput]),
                    el('div', { class: 'mode-tabs' }, [tabCreate, tabJoin]),
                    createPane,
                    joinPane,
                    el('div', { class: 'home-links' }, [
                        el('button', { type: 'button', class: 'text-link-btn', text: I18n.t('howToPlay'), onClick: () => this.openHowToPlay() }),
                        el('span', { class: 'link-sep', text: '·' }),
                        el('button', { type: 'button', class: 'text-link-btn', text: I18n.t('settings'), onClick: () => this.openSettings() })
                    ])
                ]),
                el('div', { class: 'hud-glass home-card' }, [
                    el('div', { class: 'card-head-row' }, [
                        el('h2', { class: 'hud-heading', text: I18n.t('chooseAvatar') }),
                        el('span', { class: 'badge-pill is-gold', text: `${HORROR_AVATARS.length}` })
                    ]),
                    el('div', { class: 'portrait-grid' }, tiles)
                ])
            ])
        ]);
        root.replaceChildren(wrap);
    },

    /* --- 2. LOBBY SCREEN (LIVE 3D VILLAGE PLAZA BEHIND) --- */
    renderLobby(root) {
        const room = AppState.room, host = AppState.isHost(), s = room.publicSettings;
        const validation = RulesEngine.validateLobby(room.publicPlayers, s);
        const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${room.roomId}`;
        const pres = room.presence || {}, myUid = FirebaseService.user?.uid;
        const myMs = pres[myUid]?.toMillis ? pres[myUid].toMillis() : null;

        const roster = el('div', { class: 'roster-grid' }, room.publicPlayers.map(p => {
            const isHostP = p.uid === room.hostUid;
            const pMs = pres[p.uid]?.toMillis ? pres[p.uid].toMillis() : null;
            const isOnline = p.isBot || (myMs !== null && pMs !== null ? (myMs - pMs) < 35000 : true);
            return el('div', { class: `roster-card ${isHostP ? 'is-host' : ''}` }, [
                el('span', { class: `status-dot ${isOnline ? '' : 'is-away'}` }),
                htmlNode(avatarHTML(p.avatarId, true, 54, isHostP)),
                el('div', { class: 'roster-name', text: p.name }),
                el('span', { class: `badge-pill ${isHostP ? 'is-gold' : ''}` }, [
                    isHostP ? htmlNode(UIIcons.crown) : null,
                    el('span', { text: isHostP ? I18n.t('host') : (p.isBot ? I18n.t('bot') : `#${p.seat}`) })
                ]),
                host && p.uid !== myUid ? el('div', { class: 'roster-actions' }, [
                    !p.isBot ? el('button', { type: 'button', class: 'mini-btn', text: I18n.t('makeHost'), onClick: () => AppState.transferHost(p.uid) }) : null,
                    el('button', { type: 'button', class: 'mini-btn is-kick', text: I18n.t('kick'), onClick: () => AppState.removePlayer(p.uid) })
                ]) : null
            ]);
        }));

        const timerRow = (label, key, min, max, step, fallback) => {
            const val = s[key] ?? fallback;
            const adjust = (d) => { if (!host) return; const nx = Math.max(min, Math.min(max, val + d)); if (nx !== val) { AudioEngine.click(); AppState.updateSettings({ [key]: nx }); } };
            return el('div', { class: 'rule-row' }, [
                el('span', { text: label }),
                el('div', { class: 'stepper' }, [
                    el('button', { type: 'button', disabled: !host || val <= min, class: 'step-btn', text: '−', onClick: () => adjust(-step) }),
                    el('span', { class: 'step-val', text: `${val}${I18n.t('secUnit')}` }),
                    el('button', { type: 'button', disabled: !host || val >= max, class: 'step-btn', text: '+', onClick: () => adjust(step) })
                ])
            ]);
        };

        const wrap = el('div', { class: 'lobby-layout fade-up' }, [
            el('div', { class: 'lobby-brand-strip hud-glass' }, [
                htmlNode(createBrandLockupHTML({ variant: 'dark', size: 46, compact: true })),
                el('div', { class: 'lobby-code-group' }, [
                    el('span', { class: 'badge-pill is-gold mono-code', text: room.roomId }),
                    el('button', { type: 'button', class: 'btn btn-ghost btn-sm', onClick: () => this.copyText(inviteUrl, I18n.t('inviteCopied')) }, [htmlNode(UIIcons.copy), el('span', { text: I18n.t('copyInvite') })])
                ])
            ]),
            el('div', { class: 'lobby-grid' }, [
                el('div', { class: 'hud-glass is-gilded lobby-panel' }, [
                    el('div', { class: 'card-head-row' }, [
                        el('h2', { class: 'hud-heading', text: `${I18n.t('players')} (${room.publicPlayers.length}/12)` }),
                        host ? el('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: `+ ${I18n.t('addBot')}`, onClick: () => { AudioEngine.click(); AppState.addBot(); } }) : null
                    ]),
                    roster
                ]),
                el('div', { class: 'hud-glass lobby-panel' }, [
                    el('h3', { class: 'hud-heading', text: I18n.t('roomRules') }),
                    el('div', { class: 'preset-tabs' }, ['classic', 'quick', 'massacre'].map(k => el('button', {
                        type: 'button', disabled: !host, class: `preset-btn ${room.preset === k ? 'is-active' : ''}`,
                        text: I18n.t('preset' + k[0].toUpperCase() + k.slice(1)),
                        onClick: () => { AudioEngine.click(); AppState.updateSettings(PRESETS[k], k); }
                    }))),
                    el('div', { class: 'rules-group' }, [
                        el('div', { class: 'rule-row' }, [
                            el('span', { text: I18n.t('mafiaCount') }),
                            el('div', { class: 'count-pills' }, [1, 2, 3].map(n => el('button', {
                                type: 'button', disabled: !host, class: `count-pill ${s.mafiaCount === n ? 'is-active' : ''}`,
                                text: n, onClick: () => { AudioEngine.click(); AppState.updateSettings({ mafiaCount: n }); }
                            })))
                        ]),
                        el('div', { class: 'rule-row' }, [
                            el('span', { text: I18n.t('doctor') }),
                            el('button', { type: 'button', disabled: !host, class: `toggle-pill ${s.enableDoctor ? 'is-on-blue' : ''}`, text: s.enableDoctor ? I18n.t('enabled') : I18n.t('disabled'), onClick: () => { AudioEngine.click(); AppState.updateSettings({ enableDoctor: !s.enableDoctor }); } })
                        ]),
                        el('div', { class: 'rule-row' }, [
                            el('span', { text: I18n.t('detective') }),
                            el('button', { type: 'button', disabled: !host, class: `toggle-pill ${s.enableDetective ? 'is-on-gold' : ''}`, text: s.enableDetective ? I18n.t('enabled') : I18n.t('disabled'), onClick: () => { AudioEngine.click(); AppState.updateSettings({ enableDetective: !s.enableDetective }); } })
                        ])
                    ]),
                    el('div', { class: 'rules-group' }, [
                        el('div', { class: 'rules-title', text: I18n.t('timersTitle') }),
                        timerRow(I18n.t('nightDuration'), 'nightDuration', 10, 45, 2, 20),
                        timerRow(I18n.t('discussionDuration'), 'discussionDuration', 30, 240, 15, 90),
                        timerRow(I18n.t('votingDuration'), 'votingDuration', 15, 90, 5, 45),
                        timerRow(I18n.t('defenseDuration'), 'defenseDuration', 10, 60, 5, 20),
                        timerRow(I18n.t('verdictDuration'), 'verdictDuration', 10, 45, 5, 15)
                    ]),
                    el('div', { class: 'rules-group' }, [
                        el('div', { class: 'rule-row' }, [
                            el('span', { text: I18n.t('revealOnElim') }),
                            el('button', { type: 'button', disabled: !host, class: `toggle-pill ${s.revealOnElim ? 'is-on-crimson' : ''}`, text: s.revealOnElim ? I18n.t('enabled') : I18n.t('disabled'), onClick: () => { AudioEngine.click(); AppState.updateSettings({ revealOnElim: !s.revealOnElim }); } })
                        ]),
                        el('div', { class: 'rule-row' }, [
                            el('span', { text: I18n.t('docSelf') }),
                            el('button', { type: 'button', disabled: !host, class: `toggle-pill ${s.docSelf ? 'is-on-blue' : ''}`, text: s.docSelf ? I18n.t('enabled') : I18n.t('disabled'), onClick: () => { AudioEngine.click(); AppState.updateSettings({ docSelf: !s.docSelf }); } })
                        ])
                    ]),
                    !validation.ok ? el('div', { class: 'validation-box', text: validation.reason }) : null,
                    host ? el('button', {
                        type: 'button', disabled: !validation.ok, class: 'btn btn-primary btn-full', text: I18n.t('startGame'),
                        onClick: () => { AudioEngine.screech(); triggerFlash(); AppState.startMatch(); }
                    }) : el('div', { class: 'hud-sub', style: 'text-align:center;', text: I18n.t('waitingHost') })
                ])
            ])
        ]);
        root.replaceChildren(wrap);
    },

    /* --- 3. ROLE REVEAL OVER 3D ALTAR --- */
    renderRoleReveal(root) {
        const me = AppState.me(), priv = AppState.myPrivate;
        if (!me || !priv) {
            root.replaceChildren(el('div', { class: 'center-msg hud-glass', text: I18n.lang === 'ar' ? 'جاري توزيع الأدوار السرية...' : 'Dealing secret roles...' }));
            return;
        }
        const roleMeta = I18n.role(priv.role);
        const players = AppState.room.publicPlayers || [];
        const readyCount = players.filter(p => p.ready).length;
        const teammates = (priv.teammates || []).map(uid => players.find(p => p.uid === uid)?.name).filter(Boolean);
        const badgeCls = priv.role === 'mafia' ? 'is-crimson' : (priv.role === 'doctor' ? 'is-blue' : (priv.role === 'detective' ? 'is-gold' : ''));

        const cardInner = el('div', { class: `role-card-inner ${AppState.roleCardFlipped ? 'flipped' : ''}` }, [
            el('div', { class: 'role-card-face role-card-front' }, [
                htmlNode(createBrandEmblemSVG({ variant: 'dark', size: 84, animated: true })),
                el('span', { class: 'badge-pill is-gold', text: I18n.lang === 'ar' ? 'بطاقة المصير السرية' : 'SECRET ROLE CARD' }),
                el('h2', { class: 'hud-title', text: I18n.t('tapToReveal') }),
                el('p', { class: 'hud-sub', text: I18n.t('keepSecret') })
            ]),
            el('div', { class: `role-card-face role-card-back role-${priv.role}` }, [
                el('img', { src: `assets/role-${priv.role}.jpg`, alt: roleMeta.name }),
                el('div', { class: 'role-card-scrim' }),
                el('div', { class: 'role-card-copy' }, [
                    el('span', { class: `badge-pill ${badgeCls}`, text: roleMeta.team }),
                    el('h2', { class: 'role-card-title', text: roleMeta.name }),
                    el('p', { class: 'hud-sub', style: 'color:var(--parchment);', text: roleMeta.obj }),
                    el('p', { class: 'role-ability-line', text: roleMeta.ability }),
                    teammates.length ? el('div', { class: 'validation-box', style: 'width:100%;', text: `${I18n.t('teammates')}: ${teammates.join('، ')}` }) : null
                ])
            ])
        ]);

        const wrap = el('div', { class: 'reveal-stage fade-up' }, [
            el('button', {
                type: 'button', class: 'perspective-1200',
                onClick: () => { AppState.roleCardFlipped = !AppState.roleCardFlipped; if (AppState.roleCardFlipped) AudioEngine.roleCue(priv.role); cardInner.classList.toggle('flipped', AppState.roleCardFlipped); }
            }, [cardInner]),
            el('div', { class: 'ready-strip' }, players.map(p => el('span', { class: `ready-chip ${p.ready ? 'is-ready' : ''}`, text: `${p.ready ? '✓ ' : ''}${p.name}` }))),
            el('div', { class: 'reveal-actions' }, [
                !me.ready
                    ? el('button', { type: 'button', class: 'btn btn-gold btn-full', text: I18n.t('imReady'), onClick: () => { AudioEngine.confirm(); AppState.markReady(); } })
                    : el('div', { class: 'badge-pill is-emerald', style: 'justify-content:center;padding:0.65rem 1rem;', text: `${I18n.t('ready')} (${readyCount}/${players.length})` }),
                AppState.isHost() ? el('button', { type: 'button', class: 'btn btn-primary btn-full', text: I18n.t('beginNight'), onClick: () => { AudioEngine.click(); AppState.startNightPhase(); } }) : null
            ])
        ]);
        root.replaceChildren(wrap);
    },

    /* --- 4. SPATIAL 3D-INTEGRATED MATCH HUD (OPEN CENTER 3D VIEWPORT!) --- */
    renderMatchHUD(root) {
        const room = AppState.room, me = AppState.me(), priv = AppState.myPrivate;
        const phase = room.phase, isNight = phase.startsWith('NIGHT_');
        const myActionKey = me ? `${room.matchId}_${room.round}_${phase}_${me.uid}` : '';
        const alreadyActed = !!AppState.privateActions[myActionKey];

        let canSelect = false, title = '', subtitle = '', dayBadge = I18n.t('nightState'), isDayIcon = false;
        if (phase === 'NIGHT_MAFIA' && me?.alive && priv?.role === 'mafia') {
            canSelect = !alreadyActed; title = I18n.t('mafiaWakeTitle'); subtitle = I18n.t('mafiaWakeSub');
        } else if (phase === 'NIGHT_DOCTOR' && me?.alive && priv?.role === 'doctor') {
            canSelect = !alreadyActed; title = I18n.t('doctorWakeTitle'); subtitle = I18n.t('doctorWakeSub');
        } else if (phase === 'NIGHT_DETECTIVE' && me?.alive && priv?.role === 'detective') {
            title = I18n.t('detectiveWakeTitle');
            if (room.round === 1) { canSelect = false; subtitle = I18n.t('detectiveFirstNightBlocked'); }
            else { canSelect = !alreadyActed; subtitle = I18n.t('detectiveWakeSub'); }
        } else if (phase === 'DISCUSSION') {
            dayBadge = I18n.t('dawnState'); isDayIcon = true;
            title = I18n.t('discussionTitle'); subtitle = room.morningAnnouncement || I18n.t('discussionSub');
        } else if (phase === 'VOTING') {
            dayBadge = I18n.t('dayState'); isDayIcon = true; canSelect = !!me?.alive;
            title = room.revote ? I18n.t('revoteTitle') : I18n.t('votingTitle');
            subtitle = room.revote ? I18n.t('revoteSub') : I18n.t('votingSub');
        } else if (phase === 'VOTE_REVEAL') {
            dayBadge = I18n.t('dayState'); isDayIcon = true; title = I18n.t('voteRevealTitle');
            const rList = room.voteRevealList || [];
            const cur = rList[Math.max(0, Math.min(rList.length - 1, (AppState._revealedVoteCount || 1) - 1))];
            if (cur) {
                const vn = room.publicPlayers.find(p => p.uid === cur.voterUid)?.name || '';
                const tn = cur.targetUid === 'skip' ? I18n.t('skipVote') : (room.publicPlayers.find(p => p.uid === cur.targetUid)?.name || '');
                subtitle = `${vn} ← ${tn}`;
            } else subtitle = I18n.t('voteRevealSub');
        } else if (phase === 'DEFENSE') {
            dayBadge = I18n.t('dayState'); isDayIcon = true; title = I18n.t('defenseTitle'); subtitle = I18n.t('defenseSub');
        } else if (phase === 'VERDICT') {
            dayBadge = I18n.t('dayState'); isDayIcon = true; title = I18n.t('verdictTitle'); subtitle = I18n.t('verdictSub');
        }

        const voteCounts = {};
        if (phase === 'VOTING') Object.values(room.publicVotes || {}).forEach(t => { voteCounts[t] = (voteCounts[t] || 0) + 1; });
        else if (phase === 'VOTE_REVEAL') (room.voteRevealList || []).slice(0, AppState._revealedVoteCount || 0).forEach(x => { voteCounts[x.targetUid] = (voteCounts[x.targetUid] || 0) + 1; });

        const suspectSet = new Set();
        (priv?.detectiveHistory || []).forEach(h => { if (h.isMafia) suspectSet.add(h.targetUid); });
        const mafiaTargetSet = new Set();
        if (phase === 'NIGHT_MAFIA' && priv?.role === 'mafia') Object.values(AppState.mafiaActions || {}).forEach(t => { if (t && t !== 'skip') mafiaTargetSet.add(t); });

        // Top Spatial HUD Bar with Circular SVG Timer Ring
        const activeStep = isNight ? 'night' : (phase === 'DISCUSSION' ? 'dawn' : (phase === 'VOTING' || phase === 'VOTE_REVEAL' ? 'vote' : 'trial'));
        const topHud = el('div', { class: 'hud-top-bar hud-glass' }, [
            el('div', { class: 'hud-phase-meta' }, [
                el('div', { class: 'hud-badges-row' }, [
                    el('span', { class: `badge-pill ${isDayIcon ? 'is-gold' : 'is-blue'}` }, [htmlNode(isDayIcon ? UIIcons.sun : UIIcons.moon), el('span', { text: `${dayBadge} · ${I18n.t('roundLabel')} ${room.round}` })]),
                    el('div', { class: 'phase-steps' }, [
                        el('span', { class: `phase-step ${activeStep === 'night' ? 'is-danger' : ''}`, text: I18n.t('stepNight') }),
                        el('span', { class: `phase-step ${activeStep === 'dawn' ? 'is-current' : ''}`, text: I18n.t('stepDawn') }),
                        el('span', { class: `phase-step ${activeStep === 'vote' ? 'is-current' : ''}`, text: I18n.t('stepVote') }),
                        el('span', { class: `phase-step ${activeStep === 'trial' ? 'is-danger' : ''}`, text: I18n.t('stepTrial') })
                    ])
                ]),
                el('div', { class: 'hud-phase-title', text: title }),
                el('div', { class: 'hud-phase-sub', text: subtitle })
            ]),
            el('div', { class: 'hud-timer-tools' }, [
                el('div', { class: 'circular-timer', 'aria-label': 'Phase Timer' }, [
                    htmlNode(`<svg viewBox="0 0 52 52" class="timer-svg"><circle cx="26" cy="26" r="22" class="timer-bg"/><circle id="hud-timer-ring" cx="26" cy="26" r="22" class="timer-fg"/></svg>`),
                    el('span', { id: 'hud-timer-text', class: 'timer-center-text', text: '00:00' })
                ]),
                el('div', { class: 'hud-mini-tools' }, [
                    el('button', { type: 'button', class: 'hdr-btn is-icon', title: I18n.t('cameraReset'), 'aria-label': I18n.t('cameraReset'), onClick: () => { AudioEngine.click(); Scene3D?.resetCamera(); } }, [htmlNode(UIIcons.camera)]),
                    el('button', { type: 'button', class: 'hdr-btn is-icon', title: I18n.t('chronicleBtn'), 'aria-label': I18n.t('chronicleBtn'), onClick: () => { AudioEngine.click(); this.chronicleOpen = !this.chronicleOpen; this.renderCurrent(); } }, [htmlNode(UIIcons.scroll)])
                ])
            ])
        ]);

        // Verdict Live Meter (shown cleanly over center bottom during VERDICT)
        let verdictStrip = null;
        if (phase === 'VERDICT') {
            let ex = 0, pa = 0;
            Object.values(room.verdictVotes || {}).forEach(v => { if (v === 'execute') ex++; else if (v === 'pardon') pa++; });
            const pct = (ex + pa) > 0 ? Math.round((ex / (ex + pa)) * 100) : 50;
            const acc = room.publicPlayers.find(p => p.uid === room.accusedUid);
            verdictStrip = el('div', { class: 'verdict-hud hud-glass' }, [
                el('span', { class: 'badge-pill is-crimson', text: `${I18n.t('btnExecute')}: ${ex}` }),
                el('div', { class: 'verdict-center-col' }, [
                    acc ? el('div', { class: 'verdict-accused-name', text: acc.name }) : null,
                    el('div', { class: 'verdict-meter' }, [el('div', { class: 'verdict-meter-fill', style: `width:${pct}%` })])
                ]),
                el('span', { class: 'badge-pill is-emerald', text: `${I18n.t('btnPardon')}: ${pa}` })
            ]);
        }

        // Interactive Player Cards Strip (2-way synced with 3D pedestals!)
        const players = room.publicPlayers;
        const playerCards = players.map(p => {
            let eligible = canSelect && p.alive;
            if (phase === 'NIGHT_MAFIA' && (p.uid === me?.uid || (priv?.teammates || []).includes(p.uid))) eligible = false;
            if (phase === 'NIGHT_DOCTOR' && !room.publicSettings.docSelf && p.uid === me?.uid) eligible = false;
            if ((phase === 'NIGHT_DETECTIVE' || phase === 'VOTING') && p.uid === me?.uid) eligible = false;

            const isSel = AppState.selectedTarget === p.uid;
            const isAccused = (phase === 'DEFENSE' || phase === 'VERDICT') && p.uid === room.accusedUid;
            const isProtected = AppState.protectedTargetUid === p.uid && priv?.role === 'doctor';
            const isSuspect = suspectSet.has(p.uid) || mafiaTargetSet.has(p.uid);
            const vCount = voteCounts[p.uid] || 0;

            let statusTag = p.alive ? I18n.t('alive') : (p.revealedRole ? I18n.role(p.revealedRole).name : I18n.t('eliminated'));
            let statusCls = p.alive ? '' : 'is-crimson';
            if (isAccused) { statusTag = I18n.t('accusedTag'); statusCls = 'is-crimson'; }
            else if (isProtected) { statusTag = I18n.t('protectedTag'); statusCls = 'is-blue'; }
            else if (isSuspect && p.alive) { statusTag = I18n.t('suspectTag'); statusCls = 'is-crimson'; }
            else if (p.uid === me?.uid && p.alive) { statusTag = I18n.t('you'); statusCls = 'is-gold'; }

            return el('button', {
                type: 'button',
                disabled: !eligible,
                class: `hud-player-chip ${p.alive ? '' : 'is-dead'} ${eligible ? 'is-selectable' : ''} ${isSel ? 'is-selected' : ''} ${isAccused ? 'is-accused' : ''}`,
                onClick: () => {
                    if (!eligible) return;
                    AudioEngine.click();
                    AppState.selectedTarget = (AppState.selectedTarget === p.uid) ? null : p.uid;
                    this.syncSceneAndAtmosphere(false);
                    this.renderCurrent();
                }
            }, [
                htmlNode(avatarHTML(p.avatarId, p.alive, 40, p.uid === me?.uid)),
                el('div', { class: 'chip-info' }, [
                    el('div', { class: 'chip-name', text: p.name }),
                    el('span', { class: `badge-pill ${statusCls}`, text: statusTag })
                ]),
                vCount > 0 ? el('span', { class: 'chip-vote-count', text: vCount }) : null
            ]);
        });

        // Bottom Contextual Action Dock
        const selP = AppState.selectedTarget ? players.find(p => p.uid === AppState.selectedTarget) : null;
        const suffix = selP ? `: ${selP.name}` : '';
        const acts = [];

        if (isNight && canSelect) {
            acts.push(el('button', { type: 'button', disabled: !AppState.selectedTarget, class: 'btn btn-primary', text: `${I18n.t('confirmAction')}${suffix}`, onClick: () => AppState.submitNightAction(AppState.selectedTarget) }));
            acts.push(el('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: I18n.t('skipAction'), onClick: () => AppState.submitNightAction('skip') }));
        } else if (phase === 'NIGHT_DETECTIVE' && me?.alive && priv?.role === 'detective' && room.round === 1) {
            acts.push(el('span', { class: 'badge-pill is-gold', text: I18n.t('detectiveFirstNightBlocked') }));
        } else if (phase === 'DISCUSSION') {
            if (me?.alive) {
                const rl = Array.isArray(room.readyToVoteUids) ? room.readyToVoteUids : [];
                const needed = Math.floor(players.filter(p => p.alive && !p.isBot).length / 2) + 1;
                acts.push(el('button', { type: 'button', disabled: rl.includes(me.uid), class: 'btn btn-gold btn-sm', text: `${I18n.t('readyToVote')} (${rl.length}/${needed})`, onClick: () => AppState.toggleReadyToVote() }));
            }
            if (AppState.isHost()) {
                acts.push(el('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: I18n.t('extendTime'), onClick: () => AppState.extendDiscussion() }));
                acts.push(el('button', { type: 'button', class: 'btn btn-primary btn-sm', text: I18n.t('goToVote'), onClick: () => AppState.startVoting() }));
            }
        } else if (phase === 'VOTING' && me?.alive) {
            acts.push(el('button', { type: 'button', disabled: !AppState.selectedTarget, class: 'btn btn-primary', text: `${I18n.t('confirmVote')}${suffix}`, onClick: () => AppState.submitVote(AppState.selectedTarget) }));
            acts.push(el('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: I18n.t('skipVote'), onClick: () => AppState.submitVote('skip') }));
        } else if (phase === 'DEFENSE' && AppState.isHost()) {
            acts.push(el('button', { type: 'button', class: 'btn btn-primary btn-sm', text: I18n.t('skipToVerdict'), onClick: () => AppState.skipDefenseToVerdict() }));
        } else if (phase === 'VERDICT' && me?.alive) {
            if (me.uid === room.accusedUid) {
                acts.push(el('span', { class: 'badge-pill is-crimson', text: I18n.t('onTrialWait') }));
            } else {
                const mv = (room.verdictVotes || {})[me.uid];
                acts.push(el('button', { type: 'button', class: `btn btn-primary ${mv === 'execute' ? 'is-picked' : ''}`, text: I18n.t('btnExecute'), onClick: () => AppState.submitVerdict('execute') }));
                acts.push(el('button', { type: 'button', class: `btn btn-emerald ${mv === 'pardon' ? 'is-picked' : ''}`, text: I18n.t('btnPardon'), onClick: () => AppState.submitVerdict('pardon') }));
            }
        }

        if (AppState.isHost() && ['DISCUSSION', 'VOTING', 'DEFENSE', 'VERDICT'].includes(phase)) {
            acts.push(el('button', { type: 'button', disabled: (room.gavelRound || 0) === room.round, class: 'btn btn-ghost btn-sm', text: I18n.t('gavelBtn'), onClick: () => AppState.ringGavel() }));
        }
        if (priv?.role) acts.push(el('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: `${I18n.t('myRoleBtn')}: ${I18n.role(priv.role).name}`, onClick: () => this.openPrivateRoleModal() }));
        if (priv?.role === 'detective' && (priv.detectiveHistory || []).length > 0) {
            acts.push(el('button', { type: 'button', class: 'btn btn-gold btn-sm', text: I18n.t('detectiveLog'), onClick: () => this.openDetectiveLogModal() }));
        }

        // Collapsible Chronicle Drawer
        const events = room.publicEvents || [];
        const chronicleDrawer = el('aside', { class: `chronicle-drawer hud-glass-solid ${this.chronicleOpen ? 'is-open' : ''}`, 'aria-label': I18n.t('timeline') }, [
            el('div', { class: 'card-head-row' }, [
                el('h3', { class: 'hud-heading', text: I18n.t('timeline') }),
                el('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: '×', 'aria-label': I18n.t('close'), onClick: () => { this.chronicleOpen = false; this.renderCurrent(); } })
            ]),
            events.length
                ? el('div', { class: 'timeline-list' }, events.slice().reverse().map(ev => el('div', { class: 'timeline-item', text: `[${I18n.t('roundLabel')} ${ev.round}] ${ev.text}` })))
                : el('p', { class: 'hud-sub', text: I18n.t('noEventsYet') })
        ]);

        const wrap = el('div', { class: 'spatial-hud-shell' }, [
            topHud,
            (me && !me.alive) ? el('div', { class: 'spectator-strip hud-glass', text: I18n.t('spectatorBanner') }) : null,
            el('div', { class: 'hud-open-viewport-spacer' }), // Keeps center 3D village wide open for dragging & clicking!
            verdictStrip,
            el('div', { class: 'hud-bottom-stack' }, [
                el('div', { class: 'hud-players-strip', role: 'list', 'aria-label': I18n.t('players') }, playerCards),
                el('div', { class: 'hud-action-dock hud-glass' }, acts)
            ]),
            chronicleDrawer
        ]);
        root.replaceChildren(wrap);
    },

    /* --- 5. VICTORY SCREEN (OVER 3D VICTORY CINEMATIC) --- */
    renderGameOver(root) {
        const room = AppState.room, isMafia = room.winner === 'mafia';
        const mins = room.startedAt ? Math.max(1, Math.round((Date.now() - room.startedAt) / 60000)) : 1;
        const survivors = (room.publicPlayers || []).filter(p => p.alive).length;
        const roleBadge = { mafia: 'is-crimson', doctor: 'is-blue', detective: 'is-gold', citizen: '' };

        const wrap = el('div', { class: 'gameover-wrap fade-up' }, [
            el('div', { class: `hud-glass is-gilded victory-banner ${isMafia ? 'is-mafia-win' : 'is-town-win'}` }, [
                htmlNode(createBrandEmblemSVG({ variant: 'dark', size: 78, animated: true })),
                el('span', { class: `badge-pill ${isMafia ? 'is-crimson' : 'is-gold'}`, text: isMafia ? 'MAFIA VICTORY' : 'VILLAGE VICTORY' }),
                el('h2', { class: `victory-title ${isMafia ? 'is-mafia' : 'is-town'}`, text: isMafia ? I18n.t('mafiaWins') : I18n.t('citizensWins') }),
                el('p', { class: 'hud-sub', text: isMafia ? I18n.t('mafiaWinsSub') : I18n.t('citizensWinsSub') }),
                el('div', { class: 'stats-row' }, [
                    el('span', { class: 'badge-pill is-gold', text: `${I18n.t('rounds')}: ${room.round}` }),
                    el('span', { class: 'badge-pill is-gold', text: `${I18n.t('duration')}: ${mins}m` }),
                    el('span', { class: 'badge-pill is-emerald', text: `${I18n.t('alive')}: ${survivors}/${room.publicPlayers.length}` })
                ])
            ]),
            el('div', { class: 'hud-glass lobby-panel' }, [
                el('div', { class: 'cast-grid' }, room.publicPlayers.map(p => el('div', { class: 'cast-card' }, [
                    el('div', { class: 'cast-left' }, [
                        htmlNode(avatarHTML(p.avatarId, p.alive, 46, false)),
                        el('div', { class: 'chip-info' }, [
                            el('div', { class: `chip-name ${p.alive ? '' : 'is-struck'}`, text: p.name }),
                            el('div', { class: 'cast-badges' }, [
                                p.revealedRole ? el('span', { class: `badge-pill ${roleBadge[p.revealedRole] || ''}`, text: I18n.role(p.revealedRole).name }) : null,
                                p.killedByName ? el('span', { class: 'slain-note', text: `${I18n.t('slainBy')}: ${p.killedByName}` }) : null
                            ])
                        ])
                    ]),
                    el('span', { class: `badge-pill ${p.alive ? 'is-emerald' : 'is-crimson'}`, text: p.alive ? I18n.t('alive') : I18n.t('eliminated') })
                ])))
            ]),
            room.publicEvents.length ? el('div', { class: 'hud-glass lobby-panel' }, [
                el('h3', { class: 'hud-heading', text: I18n.t('timeline') }),
                el('div', { class: 'timeline-list' }, room.publicEvents.map(ev => el('div', { class: 'timeline-item', text: `[${I18n.t('roundLabel')} ${ev.round}] ${ev.text}` })))
            ]) : null,
            el('div', { class: 'gameover-actions' }, [
                AppState.isHost() ? el('button', { type: 'button', class: 'btn btn-primary', text: I18n.t('playAgain'), onClick: () => AppState.startMatch() }) : null,
                AppState.isHost() ? el('button', { type: 'button', class: 'btn btn-gold', text: I18n.t('returnLobby'), onClick: () => AppState.returnToLobby() }) : null,
                el('button', { type: 'button', class: 'btn btn-ghost', text: I18n.t('leaveRoom'), onClick: () => AppState.leaveRoom() })
            ])
        ]);
        root.replaceChildren(wrap);
    },

    /* --- MODALS --- */
    openModal(title, bodyNodes) {
        const root = document.getElementById('modal-root');
        const box = el('div', { class: 'hud-glass-solid modal-box' }, [
            el('div', { class: 'modal-head' }, [
                el('h3', { class: 'modal-title', text: title }),
                el('button', { type: 'button', class: 'btn btn-ghost btn-sm', text: I18n.t('close'), onClick: () => this.closeModal() })
            ]),
            ...bodyNodes
        ]);
        root.replaceChildren(box);
        root.classList.remove('hidden');
        root.onclick = (e) => { if (e.target === root) this.closeModal(); };
    },
    closeModal() { document.getElementById('modal-root').classList.add('hidden'); },

    async openHostRolesModal() {
        if (!AppState.isHost() || !AppState.room || AppState.room.phase === 'LOBBY') return;
        const title = I18n.lang === 'ar' ? 'أدوار اللاعبين (للمضيف)' : 'All Player Roles (Host)';
        this.openModal(title, [el('p', { class: 'hud-sub', text: '...' })]);
        const players = AppState.room.publicPlayers || [], roleMap = {};
        await Promise.all(players.map(async p => {
            try { const ps = await FirebaseService.getPrivatePlayer(AppState.roomId, p.uid); if (ps.exists()) roleMap[p.uid] = ps.data().role; } catch (_) {}
        }));
        const bCls = { mafia: 'is-crimson', doctor: 'is-blue', detective: 'is-gold', citizen: '' };
        this.openModal(title, players.map(p => el('div', { class: 'cast-card' }, [
            el('span', { class: `chip-name ${p.alive ? '' : 'is-struck'}`, text: p.name }),
            el('span', { class: `badge-pill ${bCls[roleMap[p.uid]] || ''}`, text: roleMap[p.uid] ? I18n.role(roleMap[p.uid]).name : '—' })
        ])));
    },

    openPrivateRoleModal() {
        const priv = AppState.myPrivate; if (!priv) return;
        const r = I18n.role(priv.role);
        this.openModal(I18n.t('myRoleBtn'), [
            el('div', { class: 'modal-role-view' }, [
                el('img', { src: `assets/role-${priv.role}.jpg`, alt: r.name, class: 'modal-role-img' }),
                el('div', { class: 'hud-title', text: r.name }),
                el('p', { class: 'hud-sub', text: r.obj }),
                el('p', { class: 'role-ability-line', text: r.ability })
            ])
        ]);
    },

    openDetectiveLogModal() {
        const hist = AppState.myPrivate?.detectiveHistory || [];
        this.openModal(I18n.t('detectiveLog'), hist.map(h => el('div', { class: 'cast-card' }, [
            el('span', { class: 'chip-name', text: `${h.targetName} (${I18n.t('roundLabel')} ${h.round})` }),
            el('span', { class: `badge-pill ${h.isMafia ? 'is-crimson' : 'is-emerald'}`, text: h.isMafia ? I18n.t('isMafia') : I18n.t('isInnocent') })
        ])));
    },

    openHowToPlay() {
        const steps = I18n.lang === 'ar'
            ? [
                '1. حرّك المشهد ثلاثي الأبعاد للقرية الملعونة بالماوس أو اللمس، واختر شخصيتك ثم أنشئ غرفة أو ادخل برمز.',
                '2. افتح بطاقة دورك السرية واضغط «جاهز» — تبدأ الليلة تلقائياً فور استعداد الجميع.',
                '3. ليلاً تنطفئ الأضواء وتتحرك المافيا وسط الضباب؛ انقر مباشرة على اللاعب في الساحة ثلاثية الأبعاد أو في شريط اللاعبين.',
                '4. عند الفجر يجتمع السكان للنقاش ثم التصويت، ويوضع المتهم في القفص الحديدي وسط الساحة للحكم النهائي.'
            ]
            : [
                '1. Orbit the live 3D village by mouse or touch, choose a character, and open or join a room.',
                '2. Reveal your secret role card and click Ready — night starts automatically once all are ready.',
                '3. At night, click any eligible player directly in the 3D plaza or HUD roster to act.',
                '4. At dawn debate in the plaza, vote a suspect into the 3D iron cage, and decide Execute or Pardon.'
            ];
        this.openModal(I18n.t('howToPlay'), steps.map(s => el('p', { class: 'timeline-item', style: 'margin:0;', text: s })));
    },

    openSettings() {
        const toggleRow = (label, checked, onChange) => el('label', { class: 'rule-row', style: 'cursor:pointer;' }, [
            el('span', { text: label }),
            el('input', { type: 'checkbox', checked, style: 'accent-color:var(--brass);width:18px;height:18px;', onChange: (e) => { onChange(e.target.checked); FirebaseService.saveUserPrefs(); } })
        ]);
        const sliderRow = (label, val, onChange) => {
            const pct = el('span', { class: 'step-val', text: `${Math.round(val * 100)}%` });
            return el('div', { style: 'display:flex;flex-direction:column;gap:0.3rem;' }, [
                el('div', { class: 'rule-row' }, [el('span', { text: label }), pct]),
                el('input', { type: 'range', min: 0, max: 1, step: 0.05, value: val, onInput: (e) => { const v = parseFloat(e.target.value); pct.textContent = `${Math.round(v * 100)}%`; onChange(v); FirebaseService.saveUserPrefs(); } })
            ]);
        };
        const qualTabs = el('div', { class: 'preset-tabs' }, [
            ['low', I18n.t('qualityLow')],
            ['medium', I18n.t('qualityMed')],
            ['high', I18n.t('qualityHigh')]
        ].map(([q, lbl]) => el('button', {
            type: 'button', class: `preset-btn ${Prefs.graphicsQuality === q ? 'is-active' : ''}`, text: lbl,
            onClick: () => {
                AudioEngine.click();
                Prefs.graphicsQuality = q;
                Scene3D?.setQuality(q);
                FirebaseService.saveUserPrefs();
                this.openSettings();
            }
        })));

        this.openModal(I18n.t('settings'), [
            el('div', { class: 'rules-title', text: I18n.t('graphicsQuality') }),
            qualTabs,
            toggleRow(I18n.t('enableFx3d'), Prefs.fx3dEnabled, v => { Prefs.fx3dEnabled = v; Scene3D?.setFxEnabled(v); }),
            toggleRow(I18n.t('reducedMotion'), Prefs.reducedMotion, v => { Prefs.reducedMotion = v; document.body.classList.toggle('reduced-motion', v); Scene3D?.setReducedMotion(v); }),
            el('div', { class: 'rules-title', text: I18n.t('personalPrefs') }),
            sliderRow(I18n.t('masterVol'), Prefs.masterVol, v => { Prefs.masterVol = v; AudioEngine.syncVolumes(); }),
            sliderRow(I18n.t('musicVol'), Prefs.musicVol, v => { Prefs.musicVol = v; AudioEngine.syncVolumes(); }),
            sliderRow(I18n.t('sfxVol'), Prefs.sfxVol, v => { Prefs.sfxVol = v; AudioEngine.syncVolumes(); }),
            sliderRow(I18n.t('ambienceVol'), Prefs.ambienceVol, v => { Prefs.ambienceVol = v; AudioEngine.syncVolumes(); }),
            sliderRow(I18n.t('narratorVol'), Prefs.narratorVol, v => { Prefs.narratorVol = v; }),
            el('button', { type: 'button', class: 'btn btn-ghost btn-sm btn-full', text: I18n.t('testHorrorSting'), onClick: () => AudioEngine.testSting() }),
            toggleRow(I18n.t('enableNarrator'), Prefs.narratorEnabled, v => { Prefs.narratorEnabled = v; }),
            toggleRow(I18n.t('haptics'), Prefs.haptics, v => { Prefs.haptics = v; })
        ]);
    }
};

/* ==========================================================================
   BOOTSTRAP — WIRE 3D ENGINE + FIREBASE GAME ENGINE + HUD + 2.5D FALLBACK
   ========================================================================== */
function activate25DFallback() {
    document.body.classList.add('fallback-25d');
    const fb = document.getElementById('fallback-25d-layer');
    if (fb) fb.classList.remove('hidden');
}

function bindHeader() {
    document.getElementById('brand-logo-slot').innerHTML = createBrandEmblemSVG({ variant: 'dark', size: 36, animated: false });
    document.getElementById('splash-logo-slot').innerHTML = createBrandLockupHTML({ variant: 'dark', size: 112, subtitle: 'MAFIA · 3D' });
    document.getElementById('sleep-logo-slot').innerHTML = createBrandEmblemSVG({ variant: 'dark', size: 70, animated: true });
    document.getElementById('btn-settings').innerHTML = UIIcons.settings;
    document.getElementById('btn-leave').innerHTML = UIIcons.leave;

    const soundBtn = document.getElementById('btn-sound');
    window.updateSoundButtonUI = () => {
        if (Prefs.muted || !AudioEngine.unlocked) {
            soundBtn.classList.remove('is-audio-active');
            soundBtn.replaceChildren(htmlNode(Prefs.muted ? UIIcons.soundOff : UIIcons.soundOn), el('span', { class: 'hdr-label', text: I18n.t('enableAudioCta') }));
        } else {
            soundBtn.classList.add('is-audio-active');
            soundBtn.replaceChildren(el('span', { class: 'eq-bars' }, [el('span', { class: 'eq-bar' }), el('span', { class: 'eq-bar' }), el('span', { class: 'eq-bar' })]), el('span', { class: 'hdr-label', text: I18n.t('audioActiveLabel') }));
        }
    };
    window.updateSoundButtonUI();

    window.addEventListener('pointerdown', () => {
        if (!AudioEngine.unlocked && !Prefs.muted) {
            AudioEngine.init();
            AudioEngine.setPhaseMusic(AppState.room ? AppState.room.phase.toLowerCase() : 'home');
            window.updateSoundButtonUI();
        }
    }, { once: true });

    soundBtn.addEventListener('click', () => {
        if (!AudioEngine.unlocked) { Prefs.muted = false; AudioEngine.init(); AudioEngine.setPhaseMusic(AppState.room ? AppState.room.phase.toLowerCase() : 'home'); }
        else { Prefs.muted = !Prefs.muted; if (Prefs.muted) AudioEngine.stopHeartbeat(); AudioEngine.syncVolumes(); }
        window.updateSoundButtonUI();
        FirebaseService.saveUserPrefs();
    });

    I18n._onChange = () => {
        document.getElementById('btn-lang').textContent = I18n.lang === 'ar' ? 'EN' : 'عربي';
        document.getElementById('brand-title').textContent = I18n.t('brand');
        document.getElementById('sleep-title').textContent = I18n.t('sleepTitle');
        window.updateSoundButtonUI();
        HUD.renderCurrent();
    };
    document.getElementById('btn-lang').addEventListener('click', () => I18n.setLang(I18n.lang === 'ar' ? 'en' : 'ar'));
    document.getElementById('btn-settings').addEventListener('click', () => HUD.openSettings());
    document.getElementById('btn-leave').addEventListener('click', () => AppState.leaveRoom());
    document.getElementById('btn-room-code').addEventListener('click', () => HUD.copyText(AppState.roomId, I18n.t('codeCopied')));

    window.addEventListener('online', () => HUD.setConnStatus('connected'));
    window.addEventListener('offline', () => HUD.setConnStatus('offline'));
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') { HUD.closeModal(); if (HUD.chronicleOpen) { HUD.chronicleOpen = false; HUD.renderCurrent(); } return; }
        if (e.code !== 'KeyY' && e.key !== 'y' && e.key !== 'Y') return;
        const tag = (e.target && e.target.tagName) ? e.target.tagName.toUpperCase() : '';
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (!AppState.isHost() || !AppState.room || AppState.room.phase === 'LOBBY') return;
        const modal = document.getElementById('modal-root');
        if (modal && !modal.classList.contains('hidden')) HUD.closeModal();
        else HUD.openHostRolesModal();
    });
}

async function boot() {
    bindHeader();

    // 1. Initialize Three.js 3D Cursed Village (with automatic 2.5D fallback)
    const canvasHost = document.getElementById('scene-3d-root');
    Scene3D = new CursedVillage3D(canvasHost, {
        onSelectPlayer: (uid) => {
            if (!AppState?.room) return;
            AudioEngine.click();
            AppState.selectedTarget = (AppState.selectedTarget === uid) ? null : uid;
            HUD.syncSceneAndAtmosphere(false);
            HUD.renderCurrent();
        },
        onFallback: () => activate25DFallback()
    });
    Scene3D.setQuality(Prefs.graphicsQuality || 'medium');
    Scene3D.setFxEnabled(Prefs.fx3dEnabled !== false);
    Scene3D.setReducedMotion(!!Prefs.reducedMotion);

    // 2. Initialize Decoupled Multiplayer Engine
    AppState = createGameEngine({
        audio: AudioEngine,
        narrator: Narrator,
        callbacks: {
            onToast: (m, t) => HUD.toast(m, t),
            onConnStatus: (s) => HUD.setConnStatus(s),
            onTimerTick: (rem, ratio) => HUD.updateTimerUI(rem, ratio),
            onGavel: () => { triggerFlash(); HUD.toast(I18n.t('gavelToast'), 'info'); },
            onRoomJoined: (code) => {
                const rc = document.getElementById('btn-room-code');
                rc.classList.remove('hidden');
                rc.replaceChildren(el('span', { text: code }), htmlNode(UIIcons.copy));
                document.getElementById('btn-leave').classList.remove('hidden');
            },
            onRoomLeft: () => {
                Eyelids.set(false);
                document.getElementById('btn-room-code').classList.add('hidden');
                document.getElementById('btn-leave').classList.add('hidden');
                HUD.chronicleOpen = false;
                HUD.syncSceneAndAtmosphere(false);
                HUD.renderCurrent();
            },
            onStateChanged: (isNew) => {
                HUD.syncSceneAndAtmosphere(isNew);
                HUD.renderCurrent();
            }
        }
    });

    // Expose read-only test handle for automated/visual verification
    window.__MAFIA_3D__ = { Scene3D, AppState, HUD, I18n, Prefs };

    // 3. Authenticate Firebase & Launch UI
    try {
        await FirebaseService.init(() => {
            AudioEngine.syncVolumes();
            Scene3D.setQuality(Prefs.graphicsQuality || 'medium');
            Scene3D.setFxEnabled(Prefs.fx3dEnabled !== false);
            Scene3D.setReducedMotion(!!Prefs.reducedMotion);
            window.updateSoundButtonUI();
        });
        document.getElementById('loading-view').classList.add('hidden');
        document.getElementById('screen-root').classList.remove('hidden');
        HUD.syncSceneAndAtmosphere(false);
        HUD.renderCurrent();
    } catch (err) {
        const sp = document.getElementById('loading-spinner');
        const txt = document.getElementById('loading-text');
        if (sp) sp.classList.add('hidden');
        if (txt) txt.textContent = err?.message || 'Connection error';
    }
}

window.addEventListener('DOMContentLoaded', boot);
