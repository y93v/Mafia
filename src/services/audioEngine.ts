import type { Lang, RoleType, UserPrefs } from '../types/game';
import { DICT } from '../data/i18n';

type AudioListener = () => void;

class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  public unlocked = false;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private reverbGain: GainNode | null = null;
  private droneStarted = false;
  private musicBoxTimer: number | null = null;
  private musicBoxStep = 0;
  private heartbeatTimer: number | null = null;
  private heartbeatIntervalMs = 1850;
  private nightStingTimer: number | null = null;
  private votingPulseTimer: number | null = null;
  private detectiveTickTimer: number | null = null;
  private currentPhase = 'home';
  private listeners = new Set<AudioListener>();
  private prefs: UserPrefs = {
    masterVol: 0.8,
    musicVol: 0.65,
    ambienceVol: 0.6,
    narratorVol: 0.85,
    sfxVol: 0.85,
    muted: false,
    narratorEnabled: true,
    reducedMotion: false,
    lowPerf: false,
    haptics: true,
    wakeLock: false,
    avatarId: 'plague',
    playerName: '',
    lastRoomId: null,
  };

  subscribe(fn: AudioListener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    this.listeners.forEach((fn) => fn());
  }

  setPrefs(next: UserPrefs) {
    this.prefs = next;
    this.syncVolumes();
    if (next.muted) this.stopHeartbeat();
    this.emit();
  }

  init() {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();

      this.reverbNode = this.ctx.createConvolver();
      this.reverbNode.buffer = this.createDarkImpulse(3.0, 2.6);
      this.reverbGain = this.ctx.createGain();
      this.reverbGain.gain.value = 0.42;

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
      this.ctx
        .resume()
        .then(() => {
          this.unlocked = true;
          this.setPhaseMusic(this.currentPhase);
          this.emit();
        })
        .catch(() => {});
    } else if (this.ctx && this.ctx.state === 'running') {
      if (!this.unlocked) {
        this.unlocked = true;
        this.emit();
      }
    }
  }

  private createDarkImpulse(seconds: number, decay: number): AudioBuffer {
    const ctx = this.ctx!;
    const rate = ctx.sampleRate;
    const length = Math.floor(rate * seconds);
    const impulse = ctx.createBuffer(2, length, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < length; i++) {
        const env = Math.pow(1 - i / length, decay);
        const white = (Math.random() * 2 - 1) * env;
        last = last * 0.72 + white * 0.28;
        data[i] = last;
      }
    }
    return impulse;
  }

  syncVolumes() {
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain || !this.ambienceGain) return;
    const now = this.ctx.currentTime;
    const isSilent = this.prefs.muted || document.hidden;
    this.masterGain.gain.setTargetAtTime(isSilent ? 0.0001 : this.prefs.masterVol, now, 0.08);
    this.musicGain.gain.setTargetAtTime(this.prefs.musicVol, now, 0.1);
    this.sfxGain.gain.setTargetAtTime(this.prefs.sfxVol, now, 0.05);
    this.ambienceGain.gain.setTargetAtTime(this.prefs.ambienceVol, now, 0.12);
  }

  private startDroneAndWind() {
    if (!this.ctx || !this.ambienceGain || this.droneStarted) return;
    this.droneStarted = true;
    const now = this.ctx.currentTime;

    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 140;
    const droneGain = this.ctx.createGain();
    droneGain.gain.value = 0.16;

    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    const o3 = this.ctx.createOscillator();
    o1.type = 'sawtooth';
    o1.frequency.value = 38;
    o2.type = 'triangle';
    o2.frequency.value = 41.2;
    o3.type = 'sine';
    o3.frequency.value = 110;

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 0.14;
    lfoGain.gain.value = 45;
    lfo.connect(lfoGain);
    lfoGain.connect(droneFilter.frequency);

    o1.connect(droneFilter);
    o2.connect(droneFilter);
    o3.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(this.ambienceGain);
    o1.start(now);
    o2.start(now);
    o3.start(now);
    lfo.start(now);

    const noiseBuf = this.ctx.createBuffer(1, this.ctx.sampleRate * 3, this.ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = noiseBuf;
    noiseSrc.loop = true;

    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 360;
    windFilter.Q.value = 3.2;

    const windLfo = this.ctx.createOscillator();
    const windLfoGain = this.ctx.createGain();
    windLfo.frequency.value = 0.09;
    windLfoGain.gain.value = 180;
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);

    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.08;

    noiseSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(this.ambienceGain);
    noiseSrc.start(now);
    windLfo.start(now);
  }

  playMusicBoxNote(freq: number, vol = 0.11) {
    if (!this.ctx || !this.musicGain || this.prefs.muted || document.hidden) return;
    const now = this.ctx.currentTime;
    const carrier = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    const detune = (Math.random() - 0.5) * 14;
    carrier.type = 'sine';
    carrier.frequency.setValueAtTime(freq, now);
    carrier.detune.setValueAtTime(detune, now);
    carrier.detune.linearRampToValueAtTime(detune - 9, now + 1.8);

    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 2.756, now);
    modGain.gain.setValueAtTime(freq * 0.45, now);
    modGain.gain.exponentialRampToValueAtTime(1, now + 0.55);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(gain);
    gain.connect(this.musicGain);

    carrier.start(now);
    mod.start(now);
    carrier.stop(now + 2.15);
    mod.stop(now + 2.15);
  }

  private startMusicBox(soft = false) {
    if (this.musicBoxTimer !== null) return;
    const melody = [587.33, 698.46, 830.61, 880.0, 0, 554.37, 1174.66, 830.61, 698.46, 659.25, 0, 587.33];
    const stepFn = () => {
      const f = melody[this.musicBoxStep % melody.length];
      this.musicBoxStep++;
      if (f > 0) this.playMusicBoxNote(f, soft ? 0.055 : 0.11);
    };
    stepFn();
    this.musicBoxTimer = window.setInterval(stepFn, soft ? 980 : 720);
  }

  private stopMusicBox() {
    if (this.musicBoxTimer !== null) {
      window.clearInterval(this.musicBoxTimer);
      this.musicBoxTimer = null;
    }
  }

  private stopPhaseLoops() {
    this.stopMusicBox();
    if (this.nightStingTimer !== null) {
      window.clearInterval(this.nightStingTimer);
      this.nightStingTimer = null;
    }
    if (this.votingPulseTimer !== null) {
      window.clearInterval(this.votingPulseTimer);
      this.votingPulseTimer = null;
    }
    if (this.detectiveTickTimer !== null) {
      window.clearInterval(this.detectiveTickTimer);
      this.detectiveTickTimer = null;
    }
  }

  setPhaseMusic(phase: string) {
    this.currentPhase = phase;
    if (!this.ctx || !this.unlocked) return;
    this.stopPhaseLoops();

    if (phase === 'home' || phase === 'lobby' || phase === 'role_reveal') {
      this.startMusicBox(false);
    } else if (phase === 'night') {
      this.startMusicBox(true);
      this.nightStingTimer = window.setInterval(() => {
        if (Math.random() < 0.55) this.randomCreepySting();
      }, 6500);
    } else if (phase === 'mafia') {
      this.violinScreech();
      this.bladeUnsheathe();
      this.votingPulseTimer = window.setInterval(() => this.warDrum(52, 0.16), 1100);
    } else if (phase === 'doctor') {
      this.glassHarp();
    } else if (phase === 'detective') {
      this.detectiveTickTimer = window.setInterval(() => this.clockTick(), 850);
    } else if (phase === 'voting') {
      this.votingPulseTimer = window.setInterval(() => {
        this.warDrum(62, 0.18);
        window.setTimeout(() => this.clockTick(0.06), 320);
      }, 950);
    }
  }

  tone(freq: number, dur: number, type: OscillatorType = 'sine', vol = 0.12, delay = 0) {
    if (this.prefs.muted || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  click() {
    this.init();
    this.tone(320, 0.045, 'triangle', 0.09);
    this.tone(180, 0.06, 'sine', 0.07, 0.01);
    if (this.prefs.haptics && navigator.vibrate) navigator.vibrate(10);
  }

  heavyThud() {
    this.init();
    this.warDrum(48, 0.24);
    if (this.prefs.haptics && navigator.vibrate) navigator.vibrate(20);
  }

  confirm() {
    this.init();
    this.warDrum(68, 0.2);
    this.tone(220, 0.18, 'triangle', 0.1, 0.06);
    if (this.prefs.haptics && navigator.vibrate) navigator.vibrate(18);
  }

  warDrum(freq = 58, vol = 0.22) {
    if (!this.ctx || !this.sfxGain || this.prefs.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.9, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.65, now + 0.28);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  violinScreech() {
    if (!this.ctx || !this.sfxGain || this.prefs.muted) return;
    [1480, 1568, 2217].forEach((f, idx) => {
      const now = this.ctx!.currentTime + idx * 0.03;
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.07, now + 0.45);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.7);
    });
  }

  bladeUnsheathe() {
    if (!this.ctx || !this.sfxGain || this.prefs.muted) return;
    const now = this.ctx.currentTime;
    const buf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * 0.45), this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(1800, now);
    filt.frequency.exponentialRampToValueAtTime(5200, now + 0.35);
    filt.Q.value = 9;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  glassHarp() {
    [523.25, 622.25, 783.99].forEach((f, i) => this.tone(f, 1.3, 'sine', 0.08, i * 0.16));
  }

  clockTick(vol = 0.09) {
    this.tone(1150, 0.03, 'square', vol);
    this.tone(820, 0.025, 'triangle', vol * 0.7, 0.02);
  }

  doorCreak() {
    if (!this.ctx || !this.sfxGain || this.prefs.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.linearRampToValueAtTime(280, now + 0.25);
    osc.frequency.linearRampToValueAtTime(160, now + 0.55);
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 540;
    filt.Q.value = 5;
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    osc.connect(filt);
    filt.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.65);
  }

  thunder() {
    if (!this.ctx || !this.ambienceGain || this.prefs.muted || document.hidden) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 2.4);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, 1.9);
      d[i] = (Math.random() * 2 - 1) * env;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(950, now);
    lp.frequency.exponentialRampToValueAtTime(95, now + 2.1);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 2.35);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.ambienceGain);
    src.start(now);
  }

  churchBell(freq = 146.83, vol = 0.2) {
    if (!this.ctx || this.prefs.muted) return;
    [1, 2.0, 2.42, 3.01, 4.18].forEach((ratio, idx) => {
      this.tone(freq * ratio, 2.8 - idx * 0.35, 'sine', vol / (idx + 1), 0);
    });
  }

  drumHit() {
    if (!this.ctx || this.prefs.muted) return;
    this.tone(92, 0.18, 'sine', 0.22, 0);
    this.tone(62, 0.22, 'triangle', 0.16, 0.02);
  }

  gavelSlam() {
    if (!this.ctx || this.prefs.muted) return;
    this.tone(58, 0.55, 'sine', 0.45, 0);
    this.tone(125, 0.18, 'square', 0.18, 0);
    this.tone(420, 0.28, 'triangle', 0.12, 0.02);
    this.tone(860, 0.45, 'sine', 0.08, 0.03);
  }

  private randomCreepySting() {
    if (Math.random() < 0.5) this.doorCreak();
    else this.playMusicBoxNote(830.61, 0.08);
  }

  heartbeat() {
    this.warDrum(54, 0.18);
    window.setTimeout(() => this.warDrum(42, 0.13), 210);
  }

  startHeartbeat(fast = false) {
    const targetMs = fast ? 820 : 1850;
    if (this.heartbeatTimer !== null && this.heartbeatIntervalMs === targetMs) return;
    this.stopHeartbeat();
    this.heartbeatIntervalMs = targetMs;
    this.heartbeat();
    this.heartbeatTimer = window.setInterval(() => this.heartbeat(), targetMs);
  }

  stopHeartbeat() {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  roleCue(role: RoleType) {
    this.init();
    if (role === 'mafia') {
      this.violinScreech();
      this.warDrum(46, 0.22);
    } else if (role === 'doctor') {
      this.glassHarp();
    } else if (role === 'detective') {
      this.clockTick(0.14);
      this.tone(293.66, 0.7, 'triangle', 0.11, 0.08);
    } else {
      this.churchBell(196, 0.14);
    }
  }

  elimination() {
    this.violinScreech();
    this.warDrum(44, 0.28);
    window.setTimeout(() => this.churchBell(130.81, 0.22), 350);
  }

  victory(isMafia: boolean) {
    if (isMafia) {
      [110, 130.81, 164.81, 220].forEach((f) => this.tone(f, 2.6, 'sawtooth', 0.09, 0));
      this.violinScreech();
    } else {
      this.churchBell(196, 0.2);
      window.setTimeout(() => this.churchBell(246.94, 0.18), 650);
      window.setTimeout(() => this.churchBell(293.66, 0.2), 1300);
    }
  }

  testSting() {
    this.init();
    this.violinScreech();
    this.thunder();
    this.churchBell(146.83, 0.18);
  }

  speak(key: string, lang: Lang) {
    if (
      this.prefs.muted ||
      !this.prefs.narratorEnabled ||
      this.prefs.narratorVol <= 0 ||
      !('speechSynthesis' in window)
    ) {
      return;
    }
    const text = DICT[lang].narratorLines[key];
    if (!text) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang === 'ar' ? 'ar-SA' : 'en-US';
      u.volume = Math.min(1, this.prefs.masterVol * this.prefs.narratorVol);
      u.rate = 0.82;
      u.pitch = 0.65;
      window.speechSynthesis.speak(u);
    } catch {
      // Ignore browser speech synthesis failures
    }
  }
}

export const audioEngine = new HorrorAudioEngine();
