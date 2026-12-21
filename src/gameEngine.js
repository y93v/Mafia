import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth, signInAnonymously, signInWithCustomToken, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getFirestore, doc, getDoc, setDoc, updateDoc, onSnapshot, collection, getDocs, getDocsFromServer, runTransaction, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { I18n } from './i18n.js';

/**
 * 9 Cohesive Oil-Painted Character Portraits
 */
export const HORROR_AVATARS = [
    { id: 'plague',   ar: 'طبيب الطاعون',    en: 'Plague Doctor',   loreAr: 'حارس الأسرار في أزقة الضباب',     loreEn: 'Keeper of remedies in the mist' },
    { id: 'butcher',  ar: 'السفاح المقنّع',  en: 'Masked Butcher',  loreAr: 'لا أحد يسمع خطواته في الليل',      loreEn: 'Silent footsteps before dawn' },
    { id: 'vampire',  ar: 'كونتيسة الدم',    en: 'Blood Countess',  loreAr: 'ابتسامة تخفي نصلاً بارداً',        loreEn: 'Velvet grace with a cold edge' },
    { id: 'nun',      ar: 'الراهبة الملعونة', en: 'Cursed Nun',     loreAr: 'تشهد كل اعتراف ولا تنسى',          loreEn: 'Hears every confession in silence' },
    { id: 'ghost',    ar: 'الشبح الباكي',    en: 'Weeping Spirit',  loreAr: 'عائد من ليلة لم تُغفر بعد',        loreEn: 'Echo of an unforgotten night' },
    { id: 'doll',     ar: 'الدمية المخيطة',  en: 'Stitched Doll',   loreAr: 'تراقب الطاولة بلا رمشة عين',       loreEn: 'Watches the table without blinking' },
    { id: 'skull',    ar: 'الجمجمة الجوفاء', en: 'Hollow Skull',    loreAr: 'شاهد صامت على حكم القرية',         loreEn: 'Silent witness to the trial' },
    { id: 'clown',    ar: 'المهرج المسكون',  en: 'Possessed Clown', loreAr: 'ضحكة متوترة تسبق العاصفة',         loreEn: 'A nervous laugh before the storm' },
    { id: 'woodsman', ar: 'الحطاب الملعون',  en: 'Cursed Woodsman', loreAr: 'قادم من أطراف الغابة المحظورة',    loreEn: 'Arrived from the forbidden woods' }
];
const VALID_AVATAR_IDS = new Set(HORROR_AVATARS.map(a => a.id));
export const safeAvatarId = (id) => VALID_AVATAR_IDS.has(id) ? id : 'plague';

export const PRESETS = {
    classic:  { mafiaCount: 1, enableDoctor: true, enableDetective: true, nightDuration: 20, discussionDuration: 90, votingDuration: 45, defenseDuration: 20, verdictDuration: 15, revealOnElim: false, docSelf: true },
    quick:    { mafiaCount: 1, enableDoctor: true, enableDetective: true, nightDuration: 14, discussionDuration: 45, votingDuration: 25, defenseDuration: 15, verdictDuration: 10, revealOnElim: true,  docSelf: true },
    massacre: { mafiaCount: 2, enableDoctor: true, enableDetective: true, nightDuration: 22, discussionDuration: 110, votingDuration: 40, defenseDuration: 25, verdictDuration: 15, revealOnElim: false, docSelf: false }
};

export const RulesEngine = {
    validateLobby(players, s) {
        const n = players.length;
        if (n < 4) return { ok: false, reason: I18n.t('needMinPlayers') };
        if (s.mafiaCount < 1 || s.mafiaCount >= Math.ceil(n / 2)) return { ok: false, reason: I18n.t('tooManyMafia') };
        if (s.mafiaCount + (s.enableDoctor ? 1 : 0) + (s.enableDetective ? 1 : 0) > n) return { ok: false, reason: I18n.t('tooManyRoles') };
        return { ok: true, reason: '' };
    },
    checkWinner(publicPlayers, roleMap) {
        let mafia = 0, town = 0;
        for (const p of publicPlayers) {
            if (!p.alive) continue;
            if (roleMap[p.uid] === 'mafia') mafia++; else town++;
        }
        if (mafia === 0) return 'citizens';
        if (mafia >= town) return 'mafia';
        return null;
    }
};

export const Prefs = {
    masterVol: 0.78, musicVol: 0.58, ambienceVol: 0.55, narratorVol: 0.85, sfxVol: 0.82,
    muted: false, narratorEnabled: true,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    graphicsQuality: 'medium',
    fx3dEnabled: true,
    haptics: true,
    avatarId: 'plague',
    playerName: '',
    lastRoomId: null
};
try {
    const cached = localStorage.getItem('mafia_cursed_prefs_v1');
    if (cached) Object.assign(Prefs, JSON.parse(cached));
} catch (_) {}
Prefs.avatarId = safeAvatarId(Prefs.avatarId);

const FIREBASE_CONFIG = {
    apiKey: "AIzaSyBkTRR4idjw-vd7_JdaS9CAxZYFZM9bb7s",
    authDomain: "mafia-5c5ba.firebaseapp.com",
    projectId: "mafia-5c5ba",
    storageBucket: "mafia-5c5ba.firebasestorage.app",
    messagingSenderId: "87754393874",
    appId: "1:87754393874:web:022184758ffa7f8e264bcb",
    measurementId: "G-S4ZHBKDV07"
};

const appId = typeof __app_id !== 'undefined' ? __app_id : 'mafia-cursed-v5';
const activeFirebaseConfig = (typeof __firebase_config !== 'undefined' && __firebase_config)
    ? JSON.parse(__firebase_config)
    : FIREBASE_CONFIG;

export const FirebaseService = {
    app: null, auth: null, db: null, user: null,
    roomUnsub: null, privUnsub: null, actionsUnsub: null, presenceTimer: null,

    isPlaceholderConfig() {
        return !activeFirebaseConfig || !activeFirebaseConfig.apiKey || activeFirebaseConfig.apiKey === 'YOUR_API_KEY' || activeFirebaseConfig.projectId === 'YOUR_PROJECT_ID';
    },
    async init(onPrefsLoaded) {
        if (this.isPlaceholderConfig()) throw new Error('FIREBASE_SETUP_REQUIRED');
        this.app = initializeApp(activeFirebaseConfig);
        this.auth = getAuth(this.app);
        this.db = getFirestore(this.app);
        if (typeof __initial_auth_token !== 'undefined' && __initial_auth_token) await signInWithCustomToken(this.auth, __initial_auth_token);
        else await signInAnonymously(this.auth);
        return new Promise((resolve) => {
            onAuthStateChanged(this.auth, async (u) => {
                if (u) {
                    this.user = u;
                    await this.loadUserPrefs(onPrefsLoaded);
                    resolve(u);
                }
            });
        });
    },
    prefsRef() { return doc(this.db, 'artifacts', appId, 'users', this.user.uid, 'profile', 'prefs'); },
    roomRef(roomId) { return doc(this.db, 'artifacts', appId, 'public', 'data', 'mafia_rooms', roomId.toUpperCase()); },
    privatePlayerRef(roomId, uid) { return doc(this.db, 'artifacts', appId, 'public', 'data', 'mafia_rooms', roomId.toUpperCase(), 'privatePlayers', uid); },
    async getPrivatePlayer(roomId, uid) { return getDoc(this.privatePlayerRef(roomId, uid)); },
    privateActionsCol(roomId) { return collection(this.db, 'artifacts', appId, 'public', 'data', 'mafia_rooms', roomId.toUpperCase(), 'privateActions'); },
    privateActionRef(roomId, key) { return doc(this.db, 'artifacts', appId, 'public', 'data', 'mafia_rooms', roomId.toUpperCase(), 'privateActions', key); },

    async loadUserPrefs(onLoaded) {
        if (!this.user) return;
        try {
            const snap = await getDoc(this.prefsRef());
            if (snap.exists()) {
                Object.assign(Prefs, snap.data());
                Prefs.avatarId = safeAvatarId(Prefs.avatarId);
                localStorage.setItem('mafia_cursed_prefs_v1', JSON.stringify(Prefs));
                if (onLoaded) onLoaded();
            }
        } catch (_) {}
    },
    async saveUserPrefs() {
        Prefs.avatarId = safeAvatarId(Prefs.avatarId);
        try { localStorage.setItem('mafia_cursed_prefs_v1', JSON.stringify(Prefs)); } catch (_) {}
        if (!this.user) return;
        try { await setDoc(this.prefsRef(), { ...Prefs }, { merge: true }); } catch (_) {}
    }
};

const BOT_NAMES_AR = ['الجلاد', 'الدمية', 'الراهبة', 'الكونتيسة', 'سارة', 'عمر', 'ليلى', 'طارق', 'نورة', 'فيصل'];
const BOT_NAMES_EN = ['Butcher', 'Doll', 'Sister', 'Countess', 'Sara', 'Omar', 'Layla', 'Tariq', 'Noura', 'Faisal'];

export function createGameEngine({ audio, narrator, callbacks }) {
    const engine = {
        roomId: null, room: null, myPrivate: null, privateActions: {}, mafiaActions: {},
        selectedTarget: null, protectedTargetUid: null, roleCardFlipped: false,
        lastPhaseKey: '', _lastRenderSig: '', tickTimer: null, _advancingKey: null,
        _earlyTimer: null, _earlyKey: '', _mafiaUnsub: null, _mafiaSubKey: '',
        _hostNightUnsub: null, _hostNightSubKey: '', _hostRoleCache: {}, _hostRoleMatchId: '',
        _lastGavelNonce: 0, _revealedVoteCount: 0, _phaseTotalSec: 30,

        isHost() { return this.room && FirebaseService.user && this.room.hostUid === FirebaseService.user.uid; },
        me() { return this.room?.publicPlayers?.find(p => p.uid === FirebaseService.user?.uid) || null; },

        async createRoom(playerName) {
            if (!FirebaseService.user) return;
            const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
            let code = '';
            for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
            const now = Date.now();
            const uid = FirebaseService.user.uid;
            await setDoc(FirebaseService.roomRef(code), {
                roomId: code, matchId: 'm_' + now, hostUid: uid,
                phase: 'LOBBY', round: 1, preset: 'classic',
                publicSettings: { ...PRESETS.classic },
                publicPlayers: [{
                    uid, name: playerName.slice(0, 18), avatarId: safeAvatarId(Prefs.avatarId),
                    seat: 1, isBot: false, alive: true, ready: false, revealedRole: null
                }],
                presence: { [uid]: serverTimestamp() },
                publicEvents: [], phaseEndsAt: null, morningAnnouncement: null,
                eliminatedThisPhase: null, publicVotes: {}, accusedUid: null, verdictVotes: {},
                revote: false, winner: null, startedAt: null, resolvedKeys: {}, createdAt: now
            });
            Prefs.playerName = playerName; Prefs.lastRoomId = code; FirebaseService.saveUserPrefs();
            this.subscribeRoom(code);
            callbacks.onToast(`${I18n.t('codeCopied')}: ${code}`, 'success');
        },

        async joinRoom(roomId, playerName) {
            if (!FirebaseService.user) return;
            const code = roomId.trim().toUpperCase();
            const ref = FirebaseService.roomRef(code);
            const uid = FirebaseService.user.uid;
            const status = await runTransaction(FirebaseService.db, async (tx) => {
                const snap = await tx.get(ref);
                if (!snap.exists()) return 'NOT_FOUND';
                const data = snap.data();
                const players = Array.isArray(data.publicPlayers) ? data.publicPlayers : [];
                if (players.find(p => p.uid === uid)) {
                    tx.update(ref, { [`presence.${uid}`]: serverTimestamp() });
                    return 'OK';
                }
                if (data.phase !== 'LOBBY') return 'STARTED';
                if (players.length >= 12) return 'FULL';
                const nextSeat = Math.max(0, ...players.map(p => p.seat || 0)) + 1;
                tx.update(ref, {
                    publicPlayers: [...players, {
                        uid, name: playerName.slice(0, 18), avatarId: safeAvatarId(Prefs.avatarId),
                        seat: nextSeat, isBot: false, alive: true, ready: false, revealedRole: null
                    }],
                    [`presence.${uid}`]: serverTimestamp()
                });
                return 'OK';
            });
            if (status === 'NOT_FOUND') { callbacks.onToast(I18n.lang === 'ar' ? 'الغرفة غير موجودة' : 'Room not found', 'error'); return; }
            if (status === 'STARTED') { callbacks.onToast(I18n.lang === 'ar' ? 'الجولة بدأت بالفعل' : 'Match already started', 'error'); return; }
            if (status === 'FULL') { callbacks.onToast(I18n.lang === 'ar' ? 'الغرفة ممتلئة' : 'Room is full', 'error'); return; }
            Prefs.playerName = playerName; Prefs.lastRoomId = code; FirebaseService.saveUserPrefs();
            this.subscribeRoom(code);
        },

        subscribeRoom(code) {
            this.cleanupListeners();
            this.roomId = code.toUpperCase();
            callbacks.onRoomJoined(this.roomId);

            FirebaseService.roomUnsub = onSnapshot(FirebaseService.roomRef(this.roomId), (snap) => {
                if (!snap.exists()) { this.leaveRoom(false); return; }
                this.room = snap.data();
                this.onRoomUpdate();
            }, () => callbacks.onConnStatus('reconnecting'));

            FirebaseService.privUnsub = onSnapshot(FirebaseService.privatePlayerRef(this.roomId, FirebaseService.user.uid), (snap) => {
                this.myPrivate = snap.exists() ? snap.data() : null;
                if (this.room) this.onRoomUpdate(); else callbacks.onStateChanged(false);
            }, () => {});

            const myActionsQuery = query(FirebaseService.privateActionsCol(this.roomId), where('uid', '==', FirebaseService.user.uid));
            FirebaseService.actionsUnsub = onSnapshot(myActionsQuery, (qs) => {
                const map = {};
                qs.forEach(d => { map[d.id] = d.data(); });
                this.privateActions = map;
                if (this.room && (this.room.phase.startsWith('NIGHT_') || this.room.phase === 'VOTING')) this.onRoomUpdate();
            }, () => {});

            this.heartbeat();
            FirebaseService.presenceTimer = setInterval(() => this.heartbeat(), 15000);
            this.tickTimer = setInterval(() => this.onTick(), 400);
        },

        async heartbeat() {
            if (!this.roomId || !FirebaseService.user || !navigator.onLine) return;
            const uid = FirebaseService.user.uid;
            const ref = FirebaseService.roomRef(this.roomId);
            try { await updateDoc(ref, { [`presence.${uid}`]: serverTimestamp() }); } catch (_) { return; }

            if (!this.room || this.room.hostUid === uid) return;
            const pres = this.room.presence || {};
            const myMs = pres[uid]?.toMillis ? pres[uid].toMillis() : null;
            const hostExists = (this.room.publicPlayers || []).some(p => p.uid === this.room.hostUid && !p.isBot);
            const hostMs = pres[this.room.hostUid]?.toMillis ? pres[this.room.hostUid].toMillis() : null;
            if (hostExists && !(myMs !== null && hostMs !== null && (myMs - hostMs) > 60000)) return;

            try {
                await runTransaction(FirebaseService.db, async (tx) => {
                    const snap = await tx.get(ref);
                    if (!snap.exists()) return;
                    const d = snap.data();
                    if (d.hostUid === uid) return;
                    const pMap = d.presence || {};
                    const curMyMs = pMap[uid]?.toMillis ? pMap[uid].toMillis() : null;
                    const curHostExists = (d.publicPlayers || []).some(p => p.uid === d.hostUid && !p.isBot);
                    const curHostMs = pMap[d.hostUid]?.toMillis ? pMap[d.hostUid].toMillis() : null;
                    if (curHostExists && !(curMyMs !== null && curHostMs !== null && (curMyMs - curHostMs) > 60000)) return;
                    const active = (d.publicPlayers || []).filter(p => {
                        if (p.isBot) return false;
                        const pMs = pMap[p.uid]?.toMillis ? pMap[p.uid].toMillis() : null;
                        return curMyMs !== null && pMs !== null && (curMyMs - pMs) < 35000;
                    });
                    if (active.length > 0 && active[0].uid === uid) tx.update(ref, { hostUid: uid });
                });
            } catch (_) {}
        },

        cleanupListeners() {
            if (FirebaseService.roomUnsub) { FirebaseService.roomUnsub(); FirebaseService.roomUnsub = null; }
            if (FirebaseService.privUnsub) { FirebaseService.privUnsub(); FirebaseService.privUnsub = null; }
            if (FirebaseService.actionsUnsub) { FirebaseService.actionsUnsub(); FirebaseService.actionsUnsub = null; }
            if (FirebaseService.presenceTimer) { clearInterval(FirebaseService.presenceTimer); FirebaseService.presenceTimer = null; }
            if (this.tickTimer) { clearInterval(this.tickTimer); this.tickTimer = null; }
            if (this._mafiaUnsub) { this._mafiaUnsub(); this._mafiaUnsub = null; }
            if (this._hostNightUnsub) { this._hostNightUnsub(); this._hostNightUnsub = null; }
            if (this._earlyTimer) { clearTimeout(this._earlyTimer); this._earlyTimer = null; }
            this._mafiaSubKey = ''; this._hostNightSubKey = ''; this._earlyKey = '';
            this.mafiaActions = {}; this._hostRoleCache = {}; this._hostRoleMatchId = '';
        },

        async leaveRoom(notifyServer = true) {
            const oldRoomId = this.roomId, oldPhase = this.room?.phase, uid = FirebaseService.user?.uid;
            this.cleanupListeners();
            audio.stopHeartbeat();
            audio.setPhaseMusic('home');
            this.roomId = null; this.room = null; this.myPrivate = null; this.privateActions = {};
            this.mafiaActions = {}; this.selectedTarget = null; this.protectedTargetUid = null;
            this._advancingKey = null; this._lastRenderSig = ''; this._lastGavelNonce = 0; this._revealedVoteCount = 0;
            Prefs.lastRoomId = null; FirebaseService.saveUserPrefs();
            callbacks.onRoomLeft();

            if (notifyServer && oldRoomId && uid && oldPhase === 'LOBBY') {
                const ref = FirebaseService.roomRef(oldRoomId);
                try {
                    await runTransaction(FirebaseService.db, async (tx) => {
                        const snap = await tx.get(ref);
                        if (!snap.exists()) return;
                        const d = snap.data();
                        if (d.phase !== 'LOBBY') return;
                        const remaining = (d.publicPlayers || []).filter(p => p.uid !== uid);
                        let nextHost = d.hostUid;
                        if (d.hostUid === uid) nextHost = remaining.find(p => !p.isBot)?.uid || d.hostUid;
                        tx.update(ref, { publicPlayers: remaining, hostUid: nextHost });
                    });
                } catch (_) {}
            }
        },

        async updateSettings(patch, preset = 'custom') {
            if (!this.isHost()) return;
            await updateDoc(FirebaseService.roomRef(this.roomId), { preset, publicSettings: { ...this.room.publicSettings, ...patch } });
        },

        async addBot() {
            if (!this.isHost() || !this.roomId) return;
            const ref = FirebaseService.roomRef(this.roomId);
            const added = await runTransaction(FirebaseService.db, async (tx) => {
                const snap = await tx.get(ref);
                if (!snap.exists()) return false;
                const d = snap.data();
                if (d.hostUid !== FirebaseService.user?.uid || d.phase !== 'LOBBY') return false;
                const players = d.publicPlayers || [];
                if (players.length >= 12) return false;
                const names = I18n.lang === 'ar' ? BOT_NAMES_AR : BOT_NAMES_EN;
                const usedNames = new Set(players.map(p => p.name));
                const usedAvs = new Set(players.map(p => p.avatarId));
                const pickName = names.find(n => !usedNames.has(n)) || `Bot ${players.length + 1}`;
                const pickAv = (HORROR_AVATARS.find(a => !usedAvs.has(a.id)) || HORROR_AVATARS[players.length % HORROR_AVATARS.length]).id;
                const nextSeat = Math.max(0, ...players.map(p => p.seat || 0)) + 1;
                tx.update(ref, {
                    publicPlayers: [...players, {
                        uid: 'bot_' + Date.now() + '_' + Math.floor(Math.random() * 999),
                        name: pickName, avatarId: pickAv, seat: nextSeat, isBot: true, alive: true, ready: true, revealedRole: null
                    }]
                });
                return true;
            });
            if (added) audio.doorCreak();
        },

        async removePlayer(uid) {
            if (!this.isHost() || uid === FirebaseService.user?.uid || !this.roomId) return;
            const ref = FirebaseService.roomRef(this.roomId);
            await runTransaction(FirebaseService.db, async (tx) => {
                const snap = await tx.get(ref);
                if (!snap.exists()) return;
                const d = snap.data();
                if (d.hostUid !== FirebaseService.user?.uid) return;
                tx.update(ref, { publicPlayers: (d.publicPlayers || []).filter(p => p.uid !== uid) });
            });
        },

        async transferHost(uid) {
            if (!this.isHost() || uid === FirebaseService.user?.uid) return;
            await updateDoc(FirebaseService.roomRef(this.roomId), { hostUid: uid });
        },

        async startMatch() {
            if (!this.isHost() || !this.roomId) return;
            const ref = FirebaseService.roomRef(this.roomId);
            const prep = await runTransaction(FirebaseService.db, async (tx) => {
                const snap = await tx.get(ref);
                if (!snap.exists()) return { ok: false, reason: 'Room not found' };
                const d = snap.data();
                if (d.hostUid !== FirebaseService.user?.uid || (d.phase !== 'LOBBY' && d.phase !== 'GAME_OVER')) return { ok: false, reason: '' };
                const s = d.publicSettings || this.room.publicSettings;
                const rawPlayers = Array.isArray(d.publicPlayers) ? d.publicPlayers : [];
                const check = RulesEngine.validateLobby(rawPlayers, s);
                if (!check.ok) return { ok: false, reason: check.reason };

                const players = rawPlayers.map((p, i) => ({ ...p, seat: i + 1, alive: true, ready: p.isBot, revealedRole: null }));
                const pool = [];
                for (let i = 0; i < s.mafiaCount; i++) pool.push('mafia');
                if (s.enableDoctor) pool.push('doctor');
                if (s.enableDetective) pool.push('detective');
                while (pool.length < players.length) pool.push('citizen');
                for (let i = pool.length - 1; i > 0; i--) {
                    const j = Math.floor(Math.random() * (i + 1));
                    [pool[i], pool[j]] = [pool[j], pool[i]];
                }

                const matchId = 'm_' + Date.now();
                const mafiaUids = players.filter((_, idx) => pool[idx] === 'mafia').map(p => p.uid);
                tx.update(ref, {
                    matchId, phase: 'ROLE_REVEAL', round: 1, publicPlayers: players, publicEvents: [], publicVotes: {},
                    accusedUid: null, verdictVotes: {}, revote: false,
                    morningAnnouncement: null, eliminatedThisPhase: null, winner: null, startedAt: Date.now(), phaseEndsAt: null, resolvedKeys: {}
                });
                return { ok: true, players, pool, matchId, mafiaUids };
            });
            if (!prep.ok) { if (prep.reason) callbacks.onToast(prep.reason, 'error'); return; }

            const { players, pool, matchId, mafiaUids } = prep;
            this.privateActions = {};
            this.protectedTargetUid = null;
            this._hostRoleCache = {};
            this._hostRoleMatchId = matchId;
            players.forEach((p, idx) => { this._hostRoleCache[p.uid] = pool[idx]; });
            await Promise.all(players.map((p, idx) => setDoc(FirebaseService.privatePlayerRef(this.roomId, p.uid), {
                matchId, role: pool[idx], teammates: pool[idx] === 'mafia' ? mafiaUids.filter(id => id !== p.uid) : [], detectiveHistory: []
            })));
        },

        async ensureHostRoleCache() {
            if (!this.isHost() || !this.room) return {};
            if (this._hostRoleMatchId === this.room.matchId && Object.keys(this._hostRoleCache).length) return this._hostRoleCache;
            const map = {};
            await Promise.all((this.room.publicPlayers || []).map(async p => {
                try {
                    const ps = await getDoc(FirebaseService.privatePlayerRef(this.roomId, p.uid));
                    if (ps.exists()) map[p.uid] = ps.data().role;
                } catch (_) {}
            }));
            this._hostRoleCache = map;
            this._hostRoleMatchId = this.room.matchId;
            return map;
        },

        scheduleEarlyAdvance(key, delayMs, actionFn) {
            if (!this.isHost() || this._earlyKey === key) return;
            if (this._earlyTimer) clearTimeout(this._earlyTimer);
            this._earlyKey = key;
            this._earlyTimer = setTimeout(() => {
                this._earlyTimer = null;
                if (this._earlyKey === key) actionFn();
            }, delayMs);
        },

        syncHostNightFastAdvance() {
            const r = this.room;
            const isHostNight = this.isHost() && r && (r.phase === 'NIGHT_MAFIA' || r.phase === 'NIGHT_DOCTOR' || r.phase === 'NIGHT_DETECTIVE');
            const key = isHostNight ? `${this.roomId}_${r.matchId}_${r.round}_${r.phase}` : '';
            if (key === this._hostNightSubKey) return;
            if (this._hostNightUnsub) { this._hostNightUnsub(); this._hostNightUnsub = null; }
            this._hostNightSubKey = key;
            if (!isHostNight) return;

            const neededRole = r.phase === 'NIGHT_MAFIA' ? 'mafia' : (r.phase === 'NIGHT_DOCTOR' ? 'doctor' : 'detective');
            const q = query(FirebaseService.privateActionsCol(this.roomId), where('matchId', '==', r.matchId), where('round', '==', r.round), where('phase', '==', r.phase));
            this._hostNightUnsub = onSnapshot(q, async (qs) => {
                if (!this.isHost() || !this.room || this.room.phase !== r.phase || this.room.round !== r.round) return;
                const roles = await this.ensureHostRoleCache();
                const aliveForRole = (this.room.publicPlayers || []).filter(p => p.alive && roles[p.uid] === neededRole);
                const actedUids = new Set();
                qs.forEach(d => { const a = d.data(); if (a?.uid) actedUids.add(a.uid); });
                if (r.phase === 'NIGHT_DETECTIVE' && r.round === 1) {
                    this.scheduleEarlyAdvance(key, 3500, () => this.advancePhaseIfExpired());
                    return;
                }
                if (aliveForRole.length > 0 && aliveForRole.every(p => actedUids.has(p.uid))) {
                    this.scheduleEarlyAdvance(key, 1400, () => this.advancePhaseIfExpired());
                } else if (aliveForRole.length === 0) {
                    this.scheduleEarlyAdvance(key, 4500, () => this.advancePhaseIfExpired());
                }
            }, () => {});
        },

        checkSmartAutoAdvance() {
            if (!this.isHost() || !this.room) return;
            const r = this.room;
            const players = r.publicPlayers || [];
            const alive = players.filter(p => p.alive);
            if (r.phase === 'ROLE_REVEAL') {
                if (players.length > 0 && players.every(p => p.ready)) {
                    this.scheduleEarlyAdvance(`${r.matchId}_ROLE_REVEAL_READY`, 1400, () => this.startNightPhase());
                }
            } else if (r.phase === 'VOTING') {
                const votes = r.publicVotes || {};
                if (alive.length > 0 && alive.every(p => Boolean(votes[p.uid]))) {
                    this.scheduleEarlyAdvance(`${r.matchId}_${r.round}_VOTING_${r.revote ? 'r' : 'n'}`, 1200, () => this.advancePhaseIfExpired());
                }
            } else if (r.phase === 'VERDICT') {
                const eligible = alive.filter(p => p.uid !== r.accusedUid);
                const vv = r.verdictVotes || {};
                if (eligible.length > 0 && eligible.every(p => Boolean(vv[p.uid]))) {
                    this.scheduleEarlyAdvance(`${r.matchId}_${r.round}_VERDICT`, 1200, () => this.advancePhaseIfExpired());
                }
            }
        },

        async markReady() {
            if (!this.roomId || !FirebaseService.user) return;
            const uid = FirebaseService.user.uid;
            const ref = FirebaseService.roomRef(this.roomId);
            await runTransaction(FirebaseService.db, async (tx) => {
                const snap = await tx.get(ref);
                if (!snap.exists()) return;
                const d = snap.data();
                tx.update(ref, { publicPlayers: (d.publicPlayers || []).map(p => p.uid === uid ? { ...p, ready: true } : p) });
            });
        },

        async startNightPhase() {
            if (!this.isHost() || this.room?.phase !== 'ROLE_REVEAL') return;
            await updateDoc(FirebaseService.roomRef(this.roomId), { phase: 'NIGHT_START', phaseEndsAt: Date.now() + 3000 });
        },

        async submitNightAction(targetUid) {
            const me = this.me();
            if (!me || !me.alive || !this.myPrivate) return;
            const { matchId, round, phase } = this.room;
            const role = this.myPrivate.role;
            if ((phase === 'NIGHT_MAFIA' && role !== 'mafia') || (phase === 'NIGHT_DOCTOR' && role !== 'doctor') || (phase === 'NIGHT_DETECTIVE' && role !== 'detective')) return;
            if (phase === 'NIGHT_DETECTIVE' && round === 1 && targetUid !== 'skip') {
                callbacks.onToast(I18n.t('detectiveFirstNightBlocked'), 'error');
                return;
            }
            const key = `${matchId}_${round}_${phase}_${me.uid}`;
            if (this.privateActions[key]) return;
            this.privateActions[key] = { matchId, round, phase, uid: me.uid, targetUid };
            try {
                await setDoc(FirebaseService.privateActionRef(this.roomId, key), { matchId, round, phase, uid: me.uid, targetUid, createdAt: Date.now() });
            } catch (_) {
                delete this.privateActions[key];
                callbacks.onToast(I18n.lang === 'ar' ? 'تعذر حفظ القرار' : 'Failed to save action', 'error');
                return;
            }
            if (phase === 'NIGHT_DOCTOR' && role === 'doctor' && targetUid !== 'skip') {
                this.protectedTargetUid = targetUid;
            }
            if (phase === 'NIGHT_DETECTIVE' && role === 'detective' && targetUid !== 'skip') {
                const targetPriv = await getDoc(FirebaseService.privatePlayerRef(this.roomId, targetUid));
                const isMafia = targetPriv.exists() && targetPriv.data().role === 'mafia';
                const tp = this.room.publicPlayers.find(p => p.uid === targetUid);
                const history = [...(this.myPrivate.detectiveHistory || []), { round, targetUid, targetName: tp?.name || '', isMafia }];
                await updateDoc(FirebaseService.privatePlayerRef(this.roomId, me.uid), { detectiveHistory: history });
                callbacks.onToast(`${tp?.name || ''}: ${isMafia ? I18n.t('isMafia') : I18n.t('isInnocent')}`, isMafia ? 'error' : 'success');
            } else {
                callbacks.onToast(I18n.t('actionLocked'), 'success');
            }
            audio.confirm();
            this.selectedTarget = null;
        },

        async submitVote(targetUid) {
            const me = this.me();
            if (!me || !me.alive) return;
            const { matchId, round, phase } = this.room;
            const isRevote = !!this.room.revote;
            const key = `${matchId}_${round}_${phase}_${isRevote ? 'revote_' : ''}${me.uid}`;
            await setDoc(FirebaseService.privateActionRef(this.roomId, key), { matchId, round, phase, isRevote, uid: me.uid, targetUid, createdAt: Date.now() });
            await updateDoc(FirebaseService.roomRef(this.roomId), { [`publicVotes.${me.uid}`]: targetUid });
            audio.confirm();
            this.selectedTarget = null;
            callbacks.onToast(I18n.t('voteSubmitted'), 'success');
        },

        async submitVerdict(choice) {
            const me = this.me();
            if (!me || !me.alive || this.room?.phase !== 'VERDICT' || me.uid === this.room.accusedUid) return;
            await updateDoc(FirebaseService.roomRef(this.roomId), { [`verdictVotes.${me.uid}`]: choice });
            if (choice === 'execute') audio.heavyThud(); else audio.confirm();
            callbacks.onToast(I18n.t('verdictSubmitted'), 'success');
        },

        async skipDefenseToVerdict() {
            if (!this.isHost() || this.room?.phase !== 'DEFENSE') return;
            await this.advancePhaseIfExpired();
        },

        async toggleReadyToVote() {
            const me = this.me();
            if (!me || !me.alive || this.room?.phase !== 'DISCUSSION' || !this.roomId) return;
            const uid = me.uid;
            const ref = FirebaseService.roomRef(this.roomId);
            await runTransaction(FirebaseService.db, async (tx) => {
                const snap = await tx.get(ref);
                if (!snap.exists()) return;
                const d = snap.data();
                if (d.phase !== 'DISCUSSION') return;
                const list = Array.isArray(d.readyToVoteUids) ? d.readyToVoteUids : [];
                if (list.includes(uid)) return;
                const next = [...list, uid];
                const aliveHumans = (d.publicPlayers || []).filter(p => p.alive && !p.isBot).length;
                const needed = Math.floor(aliveHumans / 2) + 1;
                const patch = { readyToVoteUids: next };
                if (next.length >= needed) patch.phaseEndsAt = Date.now();
                tx.update(ref, patch);
            });
            audio.confirm();
        },

        async ringGavel() {
            if (!this.isHost() || !this.room || !this.roomId || this.room.gavelRound === this.room.round) return;
            await updateDoc(FirebaseService.roomRef(this.roomId), { gavelRound: this.room.round, gavelNonce: Date.now() });
        },

        syncMafiaSub() {
            const isMafiaNight = this.room && this.room.phase === 'NIGHT_MAFIA' && this.myPrivate?.role === 'mafia';
            const key = isMafiaNight ? `${this.roomId}_${this.room.matchId}_${this.room.round}` : '';
            if (key === this._mafiaSubKey) return;
            if (this._mafiaUnsub) { this._mafiaUnsub(); this._mafiaUnsub = null; }
            this._mafiaSubKey = key;
            this.mafiaActions = {};
            if (!isMafiaNight) return;
            const q = query(FirebaseService.privateActionsCol(this.roomId), where('matchId', '==', this.room.matchId), where('round', '==', this.room.round), where('phase', '==', 'NIGHT_MAFIA'));
            this._mafiaUnsub = onSnapshot(q, (qs) => {
                const m = {};
                qs.forEach(d => { const a = d.data(); if (a && a.uid) m[a.uid] = a.targetUid; });
                this.mafiaActions = m;
                this.onRoomUpdate();
            }, () => {});
        },

        async buildGameOverPlayers(updatedPlayers, roleMap) {
            const { matchId } = this.room;
            const actionsCol = FirebaseService.privateActionsCol(this.roomId);
            let actionsSnap;
            try { actionsSnap = await getDocsFromServer(actionsCol); } catch (_) { actionsSnap = await getDocs(actionsCol); }
            const mafiaByRound = {}, docByRound = {};
            actionsSnap.forEach(d => {
                const a = d.data();
                if (!a || a.matchId !== matchId) return;
                if (a.phase === 'NIGHT_MAFIA' && a.targetUid !== 'skip') {
                    if (!mafiaByRound[a.round]) mafiaByRound[a.round] = {};
                    if (!mafiaByRound[a.round][a.targetUid]) mafiaByRound[a.round][a.targetUid] = [];
                    const kp = updatedPlayers.find(p => p.uid === a.uid);
                    if (kp) mafiaByRound[a.round][a.targetUid].push(kp.name);
                }
                if (a.phase === 'NIGHT_DOCTOR' && a.targetUid !== 'skip') docByRound[a.round] = a.targetUid;
            });
            return updatedPlayers.map(p => {
                let killedByName = null;
                if (!p.alive) {
                    for (const [r, targets] of Object.entries(mafiaByRound)) {
                        if (targets[p.uid]?.length && docByRound[r] !== p.uid) { killedByName = targets[p.uid].join('، '); break; }
                    }
                }
                return { ...p, revealedRole: roleMap[p.uid], killedByName };
            });
        },

        onTick() {
            if (!this.room) return;
            const rem = this.room.phaseEndsAt ? Math.max(0, Math.ceil((this.room.phaseEndsAt - Date.now()) / 1000)) : 0;
            const ratio = this._phaseTotalSec > 0 ? Math.min(1, Math.max(0, rem / this._phaseTotalSec)) : 0;
            callbacks.onTimerTick(rem, ratio);

            if (this.room.phase === 'VOTE_REVEAL') {
                const list = this.room.voteRevealList || [];
                const started = this.room.voteRevealStartedAt || Date.now();
                const step = Math.min(list.length, Math.floor((Date.now() - started) / 750) + 1);
                if (step > this._revealedVoteCount) {
                    this._revealedVoteCount = step;
                    audio.drumHit();
                    callbacks.onStateChanged(false);
                }
            }
            if (this.isHost() && this.room.phaseEndsAt && Date.now() >= this.room.phaseEndsAt) this.advancePhaseIfExpired();
        },

        async advancePhaseIfExpired() {
            if (!this.isHost() || !this.room) return;
            const { matchId, round, phase } = this.room;
            const revTag = this.room.revote ? '_revote' : '';
            const idempKey = `${matchId}_${round}_${phase}${revTag}`;
            if (this._advancingKey === idempKey || (this.room.resolvedKeys && this.room.resolvedKeys[idempKey])) return;
            this._advancingKey = idempKey;

            const ref = FirebaseService.roomRef(this.roomId);
            try {
                const claimed = await runTransaction(FirebaseService.db, async (tx) => {
                    const snap = await tx.get(ref);
                    if (!snap.exists()) return false;
                    const d = snap.data();
                    if (d.phase !== phase || d.round !== round || Boolean(d.revote) !== Boolean(this.room.revote) || (d.resolvedKeys && d.resolvedKeys[idempKey])) return false;
                    tx.update(ref, { [`resolvedKeys.${idempKey}`]: true });
                    return true;
                });
                if (!claimed) { this._advancingKey = null; return; }
            } catch (_) { this._advancingKey = null; return; }

            const s = this.room.publicSettings;
            const nightMs = (s.nightDuration || 20) * 1000;
            try {
                if (phase === 'NIGHT_START') {
                    await this.runBotNightActions('NIGHT_MAFIA');
                    await updateDoc(ref, { phase: 'NIGHT_MAFIA', phaseEndsAt: Date.now() + nightMs });
                } else if (phase === 'NIGHT_MAFIA') {
                    if (s.enableDoctor) {
                        await this.runBotNightActions('NIGHT_DOCTOR');
                        await updateDoc(ref, { phase: 'NIGHT_DOCTOR', phaseEndsAt: Date.now() + nightMs });
                    } else if (s.enableDetective) {
                        await this.runBotNightActions('NIGHT_DETECTIVE');
                        await updateDoc(ref, { phase: 'NIGHT_DETECTIVE', phaseEndsAt: Date.now() + nightMs });
                    } else await this.resolveNight();
                } else if (phase === 'NIGHT_DOCTOR') {
                    if (s.enableDetective) {
                        await this.runBotNightActions('NIGHT_DETECTIVE');
                        await updateDoc(ref, { phase: 'NIGHT_DETECTIVE', phaseEndsAt: Date.now() + nightMs });
                    } else await this.resolveNight();
                } else if (phase === 'NIGHT_DETECTIVE') await this.resolveNight();
                else if (phase === 'DISCUSSION') await this.startVoting();
                else if (phase === 'VOTING') await this.resolveVoting();
                else if (phase === 'VOTE_REVEAL') await this.finalizeVotingAfterReveal();
                else if (phase === 'DEFENSE') await this.startVerdict();
                else if (phase === 'VERDICT') await this.resolveVerdict();
            } catch (_) {
                await updateDoc(ref, { [`resolvedKeys.${idempKey}`]: false }).catch(() => {});
            } finally {
                this._advancingKey = null;
            }
        },

        async runBotNightActions(targetPhase) {
            const { matchId, round, publicPlayers } = this.room;
            const alive = publicPlayers.filter(p => p.alive);
            for (const p of alive) {
                if (!p.isBot) continue;
                const ps = await getDoc(FirebaseService.privatePlayerRef(this.roomId, p.uid));
                if (!ps.exists()) continue;
                const role = ps.data().role;
                if (targetPhase === 'NIGHT_MAFIA' && role === 'mafia') {
                    const targets = alive.filter(t => t.uid !== p.uid);
                    if (targets.length) {
                        const pick = targets[Math.floor(Math.random() * targets.length)].uid;
                        await setDoc(FirebaseService.privateActionRef(this.roomId, `${matchId}_${round}_${targetPhase}_${p.uid}`), { matchId, round, phase: targetPhase, uid: p.uid, targetUid: pick, createdAt: Date.now() });
                    }
                } else if (targetPhase === 'NIGHT_DOCTOR' && role === 'doctor') {
                    const pick = alive[Math.floor(Math.random() * alive.length)].uid;
                    await setDoc(FirebaseService.privateActionRef(this.roomId, `${matchId}_${round}_${targetPhase}_${p.uid}`), { matchId, round, phase: targetPhase, uid: p.uid, targetUid: pick, createdAt: Date.now() });
                } else if (targetPhase === 'NIGHT_DETECTIVE' && role === 'detective') {
                    await setDoc(FirebaseService.privateActionRef(this.roomId, `${matchId}_${round}_${targetPhase}_${p.uid}`), { matchId, round, phase: targetPhase, uid: p.uid, targetUid: 'skip', createdAt: Date.now() });
                }
            }
        },

        async runBotVotes(isRevote = false) {
            const { matchId, round, publicPlayers } = this.room;
            const alive = publicPlayers.filter(p => p.alive);
            for (const p of alive) {
                if (!p.isBot) continue;
                const others = alive.filter(t => t.uid !== p.uid);
                const pick = (Math.random() < 0.2 || !others.length) ? 'skip' : others[Math.floor(Math.random() * others.length)].uid;
                const key = `${matchId}_${round}_VOTING_${isRevote ? 'revote_' : ''}${p.uid}`;
                await setDoc(FirebaseService.privateActionRef(this.roomId, key), { matchId, round, phase: 'VOTING', isRevote, uid: p.uid, targetUid: pick, createdAt: Date.now() });
                await updateDoc(FirebaseService.roomRef(this.roomId), { [`publicVotes.${p.uid}`]: pick });
            }
        },

        async runBotVerdictVotes(accusedUid) {
            const alive = this.room.publicPlayers.filter(p => p.alive && p.uid !== accusedUid);
            for (const p of alive) {
                if (!p.isBot) continue;
                const pick = Math.random() < 0.62 ? 'execute' : 'pardon';
                await updateDoc(FirebaseService.roomRef(this.roomId), { [`verdictVotes.${p.uid}`]: pick });
            }
        },

        async resolveNight() {
            const { matchId, round, publicPlayers, publicSettings, publicEvents } = this.room;
            const actionsCol = FirebaseService.privateActionsCol(this.roomId);
            let actionsSnap;
            try { actionsSnap = await getDocsFromServer(actionsCol); } catch (_) { actionsSnap = await getDocs(actionsCol); }
            const mafiaVotes = {};
            let doctorTarget = null;
            actionsSnap.forEach(d => {
                const a = d.data();
                if (a.matchId !== matchId || a.round !== round) return;
                if (a.phase === 'NIGHT_MAFIA' && a.targetUid !== 'skip') mafiaVotes[a.uid] = a.targetUid;
                if (a.phase === 'NIGHT_DOCTOR' && a.targetUid !== 'skip') doctorTarget = a.targetUid;
            });

            const counts = {};
            Object.values(mafiaVotes).forEach(tid => { counts[tid] = (counts[tid] || 0) + 1; });
            let victimUid = null, maxV = 0;
            for (const [tid, c] of Object.entries(counts)) { if (c > maxV) { maxV = c; victimUid = tid; } }

            const roleMap = {};
            await Promise.all(publicPlayers.map(async p => {
                const ps = await getDoc(FirebaseService.privatePlayerRef(this.roomId, p.uid));
                if (ps.exists()) roleMap[p.uid] = ps.data().role;
            }));

            let killedUid = null;
            let announcement = I18n.lang === 'ar' ? 'مرّت الليلة بهدوء غريب... لم يُقتل أحد.' : 'The night passed quietly... nobody died.';
            if (victimUid) {
                const v = publicPlayers.find(p => p.uid === victimUid);
                if (doctorTarget === victimUid) {
                    announcement = I18n.lang === 'ar' ? 'حاولت المافيا الاغتيال، لكن الطبيب أنقذ الضحية في اللحظة الأخيرة!' : 'Mafia struck, but the Doctor saved the target!';
                } else if (v) {
                    killedUid = victimUid;
                    announcement = I18n.lang === 'ar' ? `عُثر على "${v.name}" مقتولاً في الساحة عند الفجر!` : `"${v.name}" was found slain in the plaza at dawn!`;
                }
            }

            const updatedPlayers = publicPlayers.map(p => p.uid === killedUid ? { ...p, alive: false, revealedRole: publicSettings.revealOnElim ? roleMap[p.uid] : null } : p);
            const newEvents = [...publicEvents, { round, type: 'dawn', text: announcement }];
            const winner = RulesEngine.checkWinner(updatedPlayers, roleMap);
            if (winner) {
                const allRevealed = await this.buildGameOverPlayers(updatedPlayers, roleMap);
                await updateDoc(FirebaseService.roomRef(this.roomId), { publicPlayers: allRevealed, publicEvents: newEvents, morningAnnouncement: announcement, eliminatedThisPhase: killedUid, phase: 'GAME_OVER', winner, phaseEndsAt: null });
            } else {
                await updateDoc(FirebaseService.roomRef(this.roomId), { publicPlayers: updatedPlayers, publicEvents: newEvents, morningAnnouncement: announcement, eliminatedThisPhase: killedUid, readyToVoteUids: [], phase: 'DISCUSSION', phaseEndsAt: Date.now() + (publicSettings.discussionDuration || 90) * 1000 });
            }
        },

        async extendDiscussion() {
            if (!this.isHost() || this.room.phase !== 'DISCUSSION') return;
            await updateDoc(FirebaseService.roomRef(this.roomId), { phaseEndsAt: (this.room.phaseEndsAt || Date.now()) + 30000 });
        },

        async startVoting() {
            if (!this.isHost()) return;
            await updateDoc(FirebaseService.roomRef(this.roomId), { phase: 'VOTING', revote: false, publicVotes: {}, phaseEndsAt: Date.now() + (this.room.publicSettings.votingDuration || 45) * 1000 });
            await this.runBotVotes(false);
        },

        async resolveVoting() {
            const { matchId, round } = this.room;
            const isRevote = !!this.room.revote;
            const actionsCol = FirebaseService.privateActionsCol(this.roomId);
            let actionsSnap;
            try { actionsSnap = await getDocsFromServer(actionsCol); } catch (_) { actionsSnap = await getDocs(actionsCol); }
            const votes = {};
            actionsSnap.forEach(d => {
                const a = d.data();
                if (a.matchId === matchId && a.round === round && a.phase === 'VOTING' && Boolean(a.isRevote) === isRevote) votes[a.uid] = a.targetUid;
            });
            const voteRevealList = Object.entries(votes).map(([voterUid, targetUid]) => ({ voterUid, targetUid }));
            const revealMs = Math.max(2800, voteRevealList.length * 750 + 1000);
            await updateDoc(FirebaseService.roomRef(this.roomId), { publicVotes: votes, voteRevealList, voteRevealStartedAt: Date.now(), phase: 'VOTE_REVEAL', phaseEndsAt: Date.now() + revealMs });
        },

        async finalizeVotingAfterReveal() {
            const { round, publicPlayers, publicSettings, publicEvents, publicVotes } = this.room;
            const isRevote = !!this.room.revote;
            const votes = publicVotes || {};
            const counts = {};
            Object.values(votes).forEach(tid => { counts[tid] = (counts[tid] || 0) + 1; });
            let topUid = null, topC = 0, tie = false;
            for (const [tid, c] of Object.entries(counts)) {
                if (c > topC) { topC = c; topUid = tid; tie = false; }
                else if (c === topC) tie = true;
            }

            if (topUid && topUid !== 'skip' && !tie) {
                if (isRevote) {
                    const roleMap = {};
                    await Promise.all(publicPlayers.map(async p => {
                        const ps = await getDoc(FirebaseService.privatePlayerRef(this.roomId, p.uid));
                        if (ps.exists()) roleMap[p.uid] = ps.data().role;
                    }));
                    const victim = publicPlayers.find(p => p.uid === topUid);
                    const msg = I18n.lang === 'ar' ? `الحكم النهائي: أعدمت القرية "${victim?.name || ''}"!` : `Final Judgment: "${victim?.name || ''}" was executed!`;
                    const updatedPlayers = publicPlayers.map(p => p.uid === topUid ? { ...p, alive: false, revealedRole: publicSettings.revealOnElim ? roleMap[p.uid] : null } : p);
                    const newEvents = [...publicEvents, { round, type: 'vote', text: msg }];
                    const winner = RulesEngine.checkWinner(updatedPlayers, roleMap);
                    if (winner) {
                        const allRevealed = await this.buildGameOverPlayers(updatedPlayers, roleMap);
                        await updateDoc(FirebaseService.roomRef(this.roomId), { publicPlayers: allRevealed, publicEvents: newEvents, publicVotes: votes, accusedUid: null, verdictVotes: {}, revote: false, eliminatedThisPhase: topUid, phase: 'GAME_OVER', winner, phaseEndsAt: null });
                    } else {
                        await updateDoc(FirebaseService.roomRef(this.roomId), { publicPlayers: updatedPlayers, publicEvents: newEvents, publicVotes: votes, accusedUid: null, verdictVotes: {}, revote: false, eliminatedThisPhase: topUid, phase: 'NIGHT_START', round: round + 1, phaseEndsAt: Date.now() + 3000 });
                    }
                } else {
                    await updateDoc(FirebaseService.roomRef(this.roomId), { publicVotes: votes, accusedUid: topUid, verdictVotes: {}, phase: 'DEFENSE', phaseEndsAt: Date.now() + (publicSettings.defenseDuration || 20) * 1000 });
                }
            } else {
                const msg = I18n.lang === 'ar' ? 'تعادلت الأصوات — لم يُعدم أحد.' : 'Votes tied — nobody was executed.';
                await updateDoc(FirebaseService.roomRef(this.roomId), { publicEvents: [...publicEvents, { round, type: 'vote', text: msg }], publicVotes: votes, accusedUid: null, verdictVotes: {}, revote: false, eliminatedThisPhase: null, phase: 'NIGHT_START', round: round + 1, phaseEndsAt: Date.now() + 3000 });
            }
        },

        async startVerdict() {
            if (!this.isHost() || !this.room) return;
            const accusedUid = this.room.accusedUid;
            await updateDoc(FirebaseService.roomRef(this.roomId), { phase: 'VERDICT', verdictVotes: {}, phaseEndsAt: Date.now() + (this.room.publicSettings.verdictDuration || 15) * 1000 });
            await this.runBotVerdictVotes(accusedUid);
        },

        async resolveVerdict() {
            const { round, publicPlayers, publicSettings, publicEvents, accusedUid } = this.room;
            const latestSnap = await getDoc(FirebaseService.roomRef(this.roomId));
            const vVotes = latestSnap.exists() ? (latestSnap.data().verdictVotes || {}) : (this.room.verdictVotes || {});
            let execCount = 0, pardonCount = 0;
            Object.values(vVotes).forEach(v => { if (v === 'execute') execCount++; else if (v === 'pardon') pardonCount++; });

            const roleMap = {};
            await Promise.all(publicPlayers.map(async p => {
                const ps = await getDoc(FirebaseService.privatePlayerRef(this.roomId, p.uid));
                if (ps.exists()) roleMap[p.uid] = ps.data().role;
            }));

            const accused = publicPlayers.find(p => p.uid === accusedUid);
            let elimUid = null;
            let msg = I18n.lang === 'ar'
                ? `نال "${accused?.name || ''}" العفو (${pardonCount} مقابل ${execCount}) — إعادة التصويت بنصف المدة!`
                : `"${accused?.name || ''}" was pardoned (${pardonCount} vs ${execCount}) — half-time revote!`;
            if (accused && execCount > pardonCount) {
                elimUid = accused.uid;
                msg = I18n.lang === 'ar'
                    ? `أُعدم "${accused.name}" بحكم الساحة (${execCount} إعدام مقابل ${pardonCount} عفو)!`
                    : `"${accused.name}" was executed (${execCount} vs ${pardonCount})!`;
            }
            const newEvents = [...publicEvents, { round, type: 'vote', text: msg }];

            if (!elimUid) {
                const halfSec = Math.max(10, Math.ceil((publicSettings.votingDuration || 45) / 2));
                await updateDoc(FirebaseService.roomRef(this.roomId), { publicEvents: newEvents, accusedUid: null, verdictVotes: {}, publicVotes: {}, revote: true, eliminatedThisPhase: null, phase: 'VOTING', phaseEndsAt: Date.now() + halfSec * 1000 });
                await this.runBotVotes(true);
                return;
            }

            const updatedPlayers = publicPlayers.map(p => p.uid === elimUid ? { ...p, alive: false, revealedRole: publicSettings.revealOnElim ? roleMap[p.uid] : null } : p);
            const winner = RulesEngine.checkWinner(updatedPlayers, roleMap);
            if (winner) {
                const allRevealed = await this.buildGameOverPlayers(updatedPlayers, roleMap);
                await updateDoc(FirebaseService.roomRef(this.roomId), { publicPlayers: allRevealed, publicEvents: newEvents, accusedUid: null, verdictVotes: {}, revote: false, eliminatedThisPhase: elimUid, phase: 'GAME_OVER', winner, phaseEndsAt: null });
            } else {
                await updateDoc(FirebaseService.roomRef(this.roomId), { publicPlayers: updatedPlayers, publicEvents: newEvents, accusedUid: null, verdictVotes: {}, revote: false, eliminatedThisPhase: elimUid, phase: 'NIGHT_START', round: round + 1, phaseEndsAt: Date.now() + 3000 });
            }
        },

        async returnToLobby() {
            if (!this.isHost()) return;
            const reset = this.room.publicPlayers.map(p => ({ ...p, alive: true, ready: p.isBot, revealedRole: null }));
            await updateDoc(FirebaseService.roomRef(this.roomId), { phase: 'LOBBY', round: 1, publicPlayers: reset, publicEvents: [], publicVotes: {}, accusedUid: null, verdictVotes: {}, revote: false, winner: null, morningAnnouncement: null, eliminatedThisPhase: null, phaseEndsAt: null });
        },

        onRoomUpdate() {
            if (!this.room) return;
            this.syncMafiaSub();
            this.syncHostNightFastAdvance();
            this.checkSmartAutoAdvance();

            const { matchId, phase, round } = this.room;
            if (this.room.gavelNonce && this.room.gavelNonce !== this._lastGavelNonce) {
                this._lastGavelNonce = this.room.gavelNonce;
                audio.gavelSlam();
                callbacks.onGavel();
            }

            const phaseKey = `${matchId || ''}_${phase}_${round}_${this.room.revote ? 'r' : 'n'}`;
            const isNew = phaseKey !== this.lastPhaseKey;
            if (isNew) {
                this.lastPhaseKey = phaseKey;
                this.selectedTarget = null;
                this.roleCardFlipped = false;
                this._revealedVoteCount = 0;
                if (phase === 'NIGHT_START') this.protectedTargetUid = null;
                if (this._earlyTimer) { clearTimeout(this._earlyTimer); this._earlyTimer = null; this._earlyKey = ''; }
                this._phaseTotalSec = this.room.phaseEndsAt ? Math.max(3, Math.ceil((this.room.phaseEndsAt - Date.now()) / 1000)) : 20;
            }

            const renderSig = JSON.stringify({
                matchId: this.room.matchId, phase, round, revote: !!this.room.revote,
                hostUid: this.room.hostUid, accusedUid: this.room.accusedUid, winner: this.room.winner,
                morningAnnouncement: this.room.morningAnnouncement, eliminatedThisPhase: this.room.eliminatedThisPhase,
                publicPlayers: this.room.publicPlayers, publicSettings: this.room.publicSettings,
                publicVotes: this.room.publicVotes, verdictVotes: this.room.verdictVotes,
                readyToVoteUids: this.room.readyToVoteUids || [], gavelRound: this.room.gavelRound || 0,
                mafiaActions: this.mafiaActions, eventsLen: (this.room.publicEvents || []).length,
                myRole: this.myPrivate?.role, myMatch: this.myPrivate?.matchId,
                myHistLen: (this.myPrivate?.detectiveHistory || []).length,
                actionKeys: Object.keys(this.privateActions).sort()
            });
            if (!isNew && renderSig === this._lastRenderSig) return;
            this._lastRenderSig = renderSig;

            callbacks.onStateChanged(isNew);
        }
    };
    return engine;
}
