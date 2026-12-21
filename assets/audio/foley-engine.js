/**
 * Procedural Gothic Foley & Atmospheric Audio Engine (Zero External Dependencies)
 * Synthesizes wind, thunder, footsteps, distant gunshot, whispers, church bells,
 * music box, heartbeat, detective lens hum, doctor healing pulse, and gavel slam.
 */
export function createAudioEngine(Prefs) {
    return {
        ctx: null,
        unlocked: false,
        masterGain: null,
        musicGain: null,
        sfxGain: null,
        ambienceGain: null,
        reverbNode: null,
        reverbGain: null,
        droneNodes: null,
        windNodes: null,
        musicBoxTimer: null,
        musicBoxStep: 0,
        heartbeatTimer: null,
        heartbeatIntervalMs: 1850,
        nightStingTimer: null,
        votingPulseTimer: null,
        detectiveTickTimer: null,
        currentPhase: 'home',

        init() {
            if (!this.ctx) {
                const AC = window.AudioContext || window.webkitAudioContext;
                if (!AC) return;
                this.ctx = new AC();
                this.masterGain = this.ctx.createGain();
                this.musicGain = this.ctx.createGain();
                this.sfxGain = this.ctx.createGain();
                this.ambienceGain = this.ctx.createGain();
                this.reverbNode = this.ctx.createConvolver();
                this.reverbNode.buffer = this.createDarkImpulse(2.8, 2.5);
                this.reverbGain = this.ctx.createGain();
                this.reverbGain.gain.value = 0.36;

                this.musicGain.connect(this.masterGain);
                this.musicGain.connect(this.reverbNode);
                this.sfxGain.connect(this.masterGain);
                this.sfxGain.connect(this.reverbNode);
                this.ambienceGain.connect(this.masterGain);
                this.reverbNode.connect(this.reverbGain);
                this.reverbGain.connect(this.masterGain);
                this.masterGain.connect(this.ctx.destination);

                this.syncVolumes();
                this.startDroneAndWind();
            }
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume().then(() => {
                    this.unlocked = true;
                    this.setPhaseMusic(this.currentPhase);
                    if (window.updateSoundButtonUI) window.updateSoundButtonUI();
                }).catch(() => {});
            } else if (this.ctx && this.ctx.state === 'running') {
                this.unlocked = true;
            }
        },

        createDarkImpulse(seconds, decay) {
            const rate = this.ctx.sampleRate;
            const length = Math.floor(rate * seconds);
            const impulse = this.ctx.createBuffer(2, length, rate);
            for (let ch = 0; ch < 2; ch++) {
                const data = impulse.getChannelData(ch);
                let last = 0;
                for (let i = 0; i < length; i++) {
                    const env = Math.pow(1 - i / length, decay);
                    last = last * 0.72 + (Math.random() * 2 - 1) * env * 0.28;
                    data[i] = last;
                }
            }
            return impulse;
        },

        syncVolumes() {
            if (!this.ctx || !this.masterGain) return;
            const now = this.ctx.currentTime;
            const silent = Prefs.muted || document.hidden;
            this.masterGain.gain.setTargetAtTime(silent ? 0.0001 : Prefs.masterVol, now, 0.08);
            this.musicGain.gain.setTargetAtTime(Prefs.musicVol, now, 0.1);
            this.sfxGain.gain.setTargetAtTime(Prefs.sfxVol, now, 0.05);
            this.ambienceGain.gain.setTargetAtTime(Prefs.ambienceVol, now, 0.12);
        },

        startDroneAndWind() {
            if (!this.ctx || this.droneNodes) return;
            const now = this.ctx.currentTime;
            const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 135;
            const g = this.ctx.createGain(); g.gain.value = 0.13;
            const o1 = this.ctx.createOscillator(), o2 = this.ctx.createOscillator(), o3 = this.ctx.createOscillator();
            o1.type = 'sawtooth'; o1.frequency.value = 38;
            o2.type = 'triangle'; o2.frequency.value = 41.2;
            o3.type = 'sine'; o3.frequency.value = 110;
            const lfo = this.ctx.createOscillator(), lg = this.ctx.createGain();
            lfo.frequency.value = 0.14; lg.gain.value = 40;
            lfo.connect(lg); lg.connect(f.frequency);
            o1.connect(f); o2.connect(f); o3.connect(f); f.connect(g); g.connect(this.ambienceGain);
            o1.start(now); o2.start(now); o3.start(now); lfo.start(now);
            this.droneNodes = { o1, o2, o3, lfo };

            const nb = this.ctx.createBuffer(1, this.ctx.sampleRate * 3, this.ctx.sampleRate);
            const d = nb.getChannelData(0);
            for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
            const ns = this.ctx.createBufferSource(); ns.buffer = nb; ns.loop = true;
            const wf = this.ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 330; wf.Q.value = 3.2;
            const wlfo = this.ctx.createOscillator(), wlg = this.ctx.createGain();
            wlfo.frequency.value = 0.08; wlg.gain.value = 160;
            wlfo.connect(wlg); wlg.connect(wf.frequency);
            const wg = this.ctx.createGain(); wg.gain.value = 0.07;
            ns.connect(wf); wf.connect(wg); wg.connect(this.ambienceGain);
            ns.start(now); wlfo.start(now);
            this.windNodes = { ns, wlfo };
        },

        playMusicBoxNote(freq, vol = 0.09) {
            if (!this.ctx || Prefs.muted || document.hidden) return;
            const now = this.ctx.currentTime;
            const c = this.ctx.createOscillator(), m = this.ctx.createOscillator(), mg = this.ctx.createGain(), g = this.ctx.createGain();
            const dt = (Math.random() - 0.5) * 11;
            c.type = 'sine'; c.frequency.setValueAtTime(freq, now); c.detune.setValueAtTime(dt, now);
            m.type = 'sine'; m.frequency.setValueAtTime(freq * 2.756, now);
            mg.gain.setValueAtTime(freq * 0.38, now); mg.gain.exponentialRampToValueAtTime(1, now + 0.5);
            g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(vol, now + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, now + 2.0);
            m.connect(mg); mg.connect(c.frequency); c.connect(g); g.connect(this.musicGain);
            c.start(now); m.start(now); c.stop(now + 2.05); m.stop(now + 2.05);
        },

        startMusicBox(soft = false) {
            if (this.musicBoxTimer) return;
            const melody = [587.33, 698.46, 830.61, 880.0, 0, 554.37, 1174.66, 830.61, 698.46, 659.25, 0, 587.33];
            const step = () => {
                const f = melody[this.musicBoxStep % melody.length];
                this.musicBoxStep++;
                if (f > 0) this.playMusicBoxNote(f, soft ? 0.045 : 0.088);
            };
            step();
            this.musicBoxTimer = setInterval(step, soft ? 1020 : 780);
        },

        stopPhaseLoops() {
            if (this.musicBoxTimer) { clearInterval(this.musicBoxTimer); this.musicBoxTimer = null; }
            if (this.nightStingTimer) { clearInterval(this.nightStingTimer); this.nightStingTimer = null; }
            if (this.votingPulseTimer) { clearInterval(this.votingPulseTimer); this.votingPulseTimer = null; }
            if (this.detectiveTickTimer) { clearInterval(this.detectiveTickTimer); this.detectiveTickTimer = null; }
        },

        setPhaseMusic(phase) {
            this.currentPhase = phase;
            if (!this.ctx || !this.unlocked) return;
            this.stopPhaseLoops();
            if (phase === 'home' || phase === 'lobby' || phase === 'role_reveal') {
                this.startMusicBox(false);
            } else if (phase === 'night') {
                this.startMusicBox(true);
                this.nightStingTimer = setInterval(() => {
                    const r = Math.random();
                    if (r < 0.35) this.footsteps();
                    else if (r < 0.65) this.whisperBurst();
                    else this.playMusicBoxNote(830.61, 0.06);
                }, 6200);
            } else if (phase === 'mafia') {
                this.lowOminousHorn();
                this.bladeUnsheathe();
                this.votingPulseTimer = setInterval(() => { this.warDrum(48, 0.14); if (Math.random() < 0.4) this.footsteps(); }, 1300);
            } else if (phase === 'doctor') {
                this.glassHarp();
            } else if (phase === 'detective') {
                this.detectiveTickTimer = setInterval(() => this.clockTick(0.065), 880);
            } else if (phase === 'voting') {
                this.votingPulseTimer = setInterval(() => { this.warDrum(60, 0.15); setTimeout(() => this.clockTick(0.05), 340); }, 1000);
            }
        },

        tone(freq, dur, type = 'sine', vol = 0.1, delay = 0) {
            if (Prefs.muted || !this.ctx) return;
            const now = this.ctx.currentTime + delay;
            const osc = this.ctx.createOscillator(), gain = this.ctx.createGain();
            osc.type = type; osc.frequency.setValueAtTime(freq, now);
            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), now + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
            osc.connect(gain); gain.connect(this.sfxGain);
            osc.start(now); osc.stop(now + dur + 0.04);
        },

        click() { this.init(); this.tone(320, 0.042, 'triangle', 0.075); if (Prefs.haptics && navigator.vibrate) navigator.vibrate(10); },
        heavyThud() { this.init(); this.warDrum(46, 0.22); if (Prefs.haptics && navigator.vibrate) navigator.vibrate(18); },
        confirm() { this.init(); this.warDrum(66, 0.17); this.tone(220, 0.16, 'triangle', 0.085, 0.05); if (Prefs.haptics && navigator.vibrate) navigator.vibrate(14); },

        warDrum(freq = 56, vol = 0.19) {
            if (!this.ctx || Prefs.muted) return;
            const now = this.ctx.currentTime;
            const o = this.ctx.createOscillator(), g = this.ctx.createGain();
            o.type = 'sine'; o.frequency.setValueAtTime(freq * 1.9, now); o.frequency.exponentialRampToValueAtTime(freq * 0.65, now + 0.26);
            g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(vol, now + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
            o.connect(g); g.connect(this.sfxGain); o.start(now); o.stop(now + 0.44);
        },

        lowOminousHorn() {
            if (!this.ctx || Prefs.muted) return;
            [55, 82.4, 110].forEach((f, i) => this.tone(f, 1.4, 'sawtooth', 0.045 / (i + 1), i * 0.04));
        },

        footsteps() {
            if (!this.ctx || Prefs.muted || document.hidden) return;
            [0, 0.36, 0.72].forEach((d, idx) => {
                this.tone(95 - idx * 6, 0.06, 'triangle', 0.065, d);
                this.tone(260, 0.03, 'square', 0.02, d + 0.01);
            });
        },

        whisperBurst() {
            if (!this.ctx || Prefs.muted || document.hidden) return;
            const now = this.ctx.currentTime;
            const len = Math.floor(this.ctx.sampleRate * 0.75);
            const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
            const ch = b.getChannelData(0);
            for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.sin((i / len) * Math.PI);
            const s = this.ctx.createBufferSource(); s.buffer = b;
            const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1850; bp.Q.value = 6.5;
            const g = this.ctx.createGain(); g.gain.value = 0.055;
            s.connect(bp); bp.connect(g); g.connect(this.ambienceGain);
            s.start(now);
        },

        distantGunshot() {
            if (!this.ctx || Prefs.muted) return;
            const now = this.ctx.currentTime;
            const len = Math.floor(this.ctx.sampleRate * 0.85);
            const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
            const ch = b.getChannelData(0);
            for (let i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
            const s = this.ctx.createBufferSource(); s.buffer = b;
            const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(1600, now); lp.frequency.exponentialRampToValueAtTime(180, now + 0.7);
            const g = this.ctx.createGain(); g.gain.setValueAtTime(0.28, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
            s.connect(lp); lp.connect(g); g.connect(this.sfxGain);
            s.start(now);
        },

        violinScreech() {
            if (!this.ctx || Prefs.muted) return;
            [1174, 1244, 1760].forEach((f, idx) => {
                const now = this.ctx.currentTime + idx * 0.03;
                const o = this.ctx.createOscillator(), g = this.ctx.createGain();
                o.type = 'sawtooth'; o.frequency.setValueAtTime(f, now); o.frequency.exponentialRampToValueAtTime(f * 1.05, now + 0.38);
                g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(0.055, now + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
                o.connect(g); g.connect(this.sfxGain); o.start(now); o.stop(now + 0.56);
            });
        },

        bladeUnsheathe() {
            if (!this.ctx || Prefs.muted) return;
            const now = this.ctx.currentTime;
            const b = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.38, this.ctx.sampleRate);
            const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
            const s = this.ctx.createBufferSource(); s.buffer = b;
            const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(1700, now); f.frequency.exponentialRampToValueAtTime(4800, now + 0.32); f.Q.value = 9;
            const g = this.ctx.createGain(); g.gain.setValueAtTime(0.13, now); g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
            s.connect(f); f.connect(g); g.connect(this.sfxGain); s.start(now);
        },

        glassHarp() { [523.25, 622.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 1.25, 'sine', 0.068, i * 0.14)); },
        clockTick(vol = 0.075) { this.tone(1120, 0.028, 'square', vol); this.tone(800, 0.022, 'triangle', vol * 0.7, 0.02); },
        doorCreak() { this.tone(210, 0.35, 'sawtooth', 0.055); },

        thunder() {
            if (!this.ctx || Prefs.muted || document.hidden) return;
            const now = this.ctx.currentTime, len = Math.floor(this.ctx.sampleRate * 2.2);
            const b = this.ctx.createBuffer(1, len, this.ctx.sampleRate), d = b.getChannelData(0);
            for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.9);
            const s = this.ctx.createBufferSource(); s.buffer = b;
            const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, now); lp.frequency.exponentialRampToValueAtTime(95, now + 2.0);
            const g = this.ctx.createGain(); g.gain.setValueAtTime(0.25, now); g.gain.exponentialRampToValueAtTime(0.001, now + 2.15);
            s.connect(lp); lp.connect(g); g.connect(this.ambienceGain); s.start(now);
        },

        churchBell(freq = 146.83, vol = 0.17) { [1, 2.0, 2.42, 3.01].forEach((r, i) => this.tone(freq * r, 2.4 - i * 0.3, 'sine', vol / (i + 1), 0)); },
        drumHit() { this.tone(90, 0.17, 'sine', 0.19, 0); this.tone(60, 0.21, 'triangle', 0.13, 0.02); },
        gavelSlam() { this.tone(56, 0.48, 'sine', 0.38, 0); this.tone(122, 0.16, 'square', 0.14, 0); this.tone(420, 0.24, 'triangle', 0.09, 0.02); },
        heartbeat() { this.warDrum(52, 0.15); setTimeout(() => this.warDrum(40, 0.11), 210); },
        startHeartbeat(fast = false) {
            const ms = fast ? 850 : 1850;
            if (this.heartbeatTimer && this.heartbeatIntervalMs === ms) return;
            this.stopHeartbeat();
            this.heartbeatIntervalMs = ms;
            this.heartbeat();
            this.heartbeatTimer = setInterval(() => this.heartbeat(), ms);
        },
        stopHeartbeat() { if (this.heartbeatTimer) { clearInterval(this.heartbeatTimer); this.heartbeatTimer = null; } },
        roleCue(role) {
            this.init();
            if (role === 'mafia') { this.lowOminousHorn(); this.warDrum(46, 0.18); }
            else if (role === 'doctor') this.glassHarp();
            else if (role === 'detective') { this.clockTick(0.11); this.tone(293.66, 0.65, 'triangle', 0.09, 0.07); }
            else this.churchBell(196, 0.13);
        },
        elimination() { this.distantGunshot(); this.warDrum(44, 0.22); setTimeout(() => this.churchBell(130.81, 0.18), 380); },
        victory(isMafia) {
            if (isMafia) { [110, 130.81, 164.81, 220].forEach(f => this.tone(f, 2.4, 'sawtooth', 0.07, 0)); this.lowOminousHorn(); }
            else { this.churchBell(196, 0.18); setTimeout(() => this.churchBell(246.94, 0.16), 580); setTimeout(() => this.churchBell(293.66, 0.18), 1160); }
        },
        testSting() { this.init(); this.distantGunshot(); this.thunder(); this.churchBell(146.83, 0.16); },
        screech() { this.lowOminousHorn(); this.violinScreech(); },
        startDrone() { this.init(); },
        stopDrone() {}
    };
}
