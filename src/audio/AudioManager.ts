import { AudioSettings, TimeOfDayPreset, WeatherType } from '../store/SaveSystem';

/**
 * Procedural Web Audio synthesizer for Jangala — The Village Legend.
 * Generates zero-404 village ambience (birds, wind, crickets at night, rain),
 * South Indian folk percussion / menu groove, footsteps, motorcycle engine,
 * horns, comedy stingers, and mission fanfare. Starts strictly after user gesture.
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;

  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;

  private rainGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private ambientTimer = 0;
  private musicTimer = 0;
  private festivalBeatTimer = 0;

  private isUnlocked = false;
  private isMenuMusicActive = false;
  private isFestivalActive = false;
  private currentWeather: WeatherType = 'clear';
  private currentTime: TimeOfDayPreset = 'golden';
  private settings: AudioSettings = {
    master: 0.8,
    music: 0.55,
    dialogue: 0.9,
    sfx: 0.85,
    ambient: 0.5,
    speechEnabled: true,
  };

  public unlock(): void {
    if (this.isUnlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();

      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.ambientGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applySettings(this.settings);
      this.setupAmbientBeds();
      this.setupEngineSynth();
      this.startAmbientLoops();
      this.isUnlocked = true;
    } catch {
      // AudioContext blocked or unsupported
    }
  }

  public applySettings(settings: AudioSettings): void {
    this.settings = { ...settings };
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain || !this.ambientGain) {
      return;
    }
    const t = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(settings.master, t, 0.05);
    this.musicGain.gain.setTargetAtTime(settings.music, t, 0.05);
    this.sfxGain.gain.setTargetAtTime(settings.sfx, t, 0.05);
    this.ambientGain.gain.setTargetAtTime(settings.ambient, t, 0.05);
  }

  private createNoiseBuffer(seconds: number): AudioBuffer | null {
    if (!this.ctx) return null;
    const len = Math.floor(this.ctx.sampleRate * seconds);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  private setupAmbientBeds(): void {
    if (!this.ctx || !this.ambientGain) return;
    const noiseBuf = this.createNoiseBuffer(2.5);
    if (!noiseBuf) return;

    // Soft breeze
    const windSrc = this.ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 1.6;
    this.windGain = this.ctx.createGain();
    this.windGain.gain.value = 0.04;
    windSrc.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.ambientGain);
    windSrc.start();

    // Rain noise
    const rainSrc = this.ctx.createBufferSource();
    rainSrc.buffer = noiseBuf;
    rainSrc.loop = true;
    const rainFilter = this.ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 950;
    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.0;
    rainSrc.connect(rainFilter);
    rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.ambientGain);
    rainSrc.start();
  }

  private setupEngineSynth(): void {
    if (!this.ctx || !this.sfxGain) return;
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 54;

    this.engineSubOsc = this.ctx.createOscillator();
    this.engineSubOsc.type = 'triangle';
    this.engineSubOsc.frequency.value = 27;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;

    this.engineOsc.connect(filter);
    this.engineSubOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);

    this.engineOsc.start();
    this.engineSubOsc.start();
  }

  private startAmbientLoops(): void {
    if (this.ambientTimer) window.clearInterval(this.ambientTimer);
    this.ambientTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running') return;
      if (this.currentTime === 'night') {
        if (Math.random() < 0.7) this.playCricketChirp();
      } else {
        if (Math.random() < 0.55) this.playBirdChirp();
      }
    }, 2400);
  }

  public setEnvironment(time: TimeOfDayPreset, weather: WeatherType): void {
    this.currentTime = time;
    this.currentWeather = weather;
    if (!this.ctx || !this.rainGain || !this.windGain) return;
    const t = this.ctx.currentTime;
    const rainTarget =
      weather === 'heavy_rain' ? 0.24 : weather === 'light_rain' ? 0.11 : 0.0;
    const windTarget =
      weather === 'heavy_rain' ? 0.12 : weather === 'cloudy' ? 0.07 : 0.035;
    this.rainGain.gain.setTargetAtTime(rainTarget, t, 0.4);
    this.windGain.gain.setTargetAtTime(windTarget, t, 0.4);
  }

  public updateMotorcycleEngine(active: boolean, speedRatio: number): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc || !this.engineSubOsc) return;
    const t = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, t, 0.08);
      return;
    }
    const clamped = Math.max(0, Math.min(1.3, speedRatio));
    const freq = 48 + clamped * 115;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineSubOsc.frequency.setTargetAtTime(freq * 0.5, t, 0.06);
    this.engineGain.gain.setTargetAtTime(0.08 + clamped * 0.09, t, 0.06);
  }

  public setMenuMusic(enabled: boolean): void {
    if (this.isMenuMusicActive === enabled) return;
    this.isMenuMusicActive = enabled;
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = 0;
    }
    if (!enabled) return;

    // Warm pentatonic Telugu folk-inspired melodic motif (original procedural sequence)
    const notes = [293.66, 329.63, 392.0, 440.0, 523.25, 440.0, 392.0, 329.63];
    let step = 0;
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || !this.musicGain) return;
      const now = this.ctx.currentTime;
      const freq = notes[step % notes.length];
      // Plucked stringed tone
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(gain);
      gain.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.5);

      // Subtle dholak bass pulse on downbeats
      if (step % 2 === 0) {
        this.playDrumHit(step % 4 === 0 ? 105 : 145, 0.08, this.musicGain);
      }
      step++;
    }, 340);
  }

  public setFestivalPercussion(enabled: boolean): void {
    if (this.isFestivalActive === enabled) return;
    this.isFestivalActive = enabled;
    if (this.festivalBeatTimer) {
      window.clearInterval(this.festivalBeatTimer);
      this.festivalBeatTimer = 0;
    }
    if (!enabled) return;
    let beat = 0;
    this.festivalBeatTimer = window.setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || !this.musicGain) return;
      // Energetic teenmaar / dappu rhythm pattern
      const pattern = [1, 0, 1, 1, 0, 1, 1, 0];
      if (pattern[beat % pattern.length]) {
        this.playDrumHit(beat % 4 === 0 ? 92 : 175, 0.16, this.musicGain);
      }
      beat++;
    }, 170);
  }

  private playDrumHit(baseFreq: number, vol: number, dest: GainNode): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * 1.45, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.55, now + 0.14);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  private playBirdChirp(): void {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const base = 1900 + Math.random() * 1100;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.38, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(base * 0.92, now + 0.16);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.045, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  private playCricketChirp(): void {
    if (!this.ctx || !this.ambientGain) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.07;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(4200, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.025, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      osc.connect(g);
      g.connect(this.ambientGain);
      osc.start(t);
      osc.stop(t + 0.055);
    }
  }

  public playFootstep(isMud = false): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(isMud ? 105 : 155, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.06);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playJump(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(460, now + 0.14);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playHorn(type: 'bike' | 'auto' | 'bus' = 'bike'): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const freqs =
      type === 'bus' ? [220, 277] : type === 'auto' ? [380, 480] : [490, 620];
    freqs.forEach((f) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = f * 1.4;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.13, now + 0.02);
      g.gain.setValueAtTime(0.13, now + 0.22);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.35);
    });
  }

  public playComedyStinger(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    // Playful slide whistle / boing stinger
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.22);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.34);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  public playPickup(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.06;
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  public playMissionSuccess(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const fanfare = [392.0, 493.88, 587.33, 783.99, 987.77];
    fanfare.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const t = now + idx * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(t);
      osc.stop(t + 0.45);
    });
    this.playDrumHit(98, 0.22, this.sfxGain);
  }

  public playFireworkPop(): void {
    if (!this.ctx || !this.sfxGain) return;
    const buf = this.createNoiseBuffer(0.35);
    if (!buf) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900 + Math.random() * 1200, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(now);
  }

  public dispose(): void {
    if (this.ambientTimer) window.clearInterval(this.ambientTimer);
    if (this.musicTimer) window.clearInterval(this.musicTimer);
    if (this.festivalBeatTimer) window.clearInterval(this.festivalBeatTimer);
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.isUnlocked = false;
  }
}

export const audioManager = new AudioManager();
