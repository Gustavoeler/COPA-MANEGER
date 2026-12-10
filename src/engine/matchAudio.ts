export type MatchSoundType = 'whistle' | 'fulltime_whistle' | 'goal' | 'kick' | 'post' | 'net';

class MatchAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private crowdGain: GainNode | null = null;
  private crowdFilter: BiquadFilterNode | null = null;
  private crowdStarted = false;
  private muted = false;
  private volume = 0.65;
  private voiceEnabled = false;
  private targetExcitement = 0.25; // 0.2 = calm, 0.55 = attack, 1.0 = goal roar

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.muted ? 0 : this.volume;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public startCrowd() {
    if (this.crowdStarted || this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    try {
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        output[i] = (lastOut + 0.04 * white) / 1.04;
        lastOut = output[i];
        output[i] *= 2.4;
      }

      const source = ctx.createBufferSource();
      source.buffer = noiseBuffer;
      source.loop = true;

      this.crowdFilter = ctx.createBiquadFilter();
      this.crowdFilter.type = 'bandpass';
      this.crowdFilter.frequency.value = 650;
      this.crowdFilter.Q.value = 0.7;

      this.crowdGain = ctx.createGain();
      this.crowdGain.gain.value = 0.045;

      source.connect(this.crowdFilter);
      this.crowdFilter.connect(this.crowdGain);
      this.crowdGain.connect(this.masterGain);
      source.start();
      this.crowdStarted = true;
    } catch {
      // Ignore autoplay blocks
    }
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.volume, this.ctx.currentTime, 0.05);
    }
    if (!muted && !this.crowdStarted) {
      this.startCrowd();
    }
  }

  public setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.05);
    }
  }

  public setVoiceEnabled(enabled: boolean) {
    this.voiceEnabled = enabled;
    if (!enabled && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  public setCrowdExcitement(level: number) {
    this.targetExcitement = Math.max(0.15, Math.min(1, level));
    if (this.crowdGain && this.crowdFilter && this.ctx && !this.muted) {
      const targetVol = 0.03 + this.targetExcitement * 0.14;
      const targetFreq = 520 + this.targetExcitement * 680;
      this.crowdGain.gain.setTargetAtTime(targetVol, this.ctx.currentTime, 0.25);
      this.crowdFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.25);
    }
  }

  public playSound(kind: MatchSoundType) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (!this.crowdStarted) this.startCrowd();

    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(this.masterGain);

      if (kind === 'whistle' || kind === 'fulltime_whistle') {
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2550, now);
        osc.frequency.linearRampToValueAtTime(2880, now + 0.12);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        osc.start(now);
        osc.stop(now + 0.25);

        if (kind === 'fulltime_whistle') {
          const osc2 = ctx.createOscillator();
          const g2 = ctx.createGain();
          osc2.connect(g2);
          g2.connect(this.masterGain);
          osc2.type = 'sine';
          osc2.frequency.setValueAtTime(2600, now + 0.3);
          osc2.frequency.linearRampToValueAtTime(2950, now + 0.65);
          g2.gain.setValueAtTime(0.06, now + 0.3);
          g2.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
          osc2.start(now + 0.3);
          osc2.stop(now + 0.75);
        }
      } else if (kind === 'goal') {
        // Stadium roar spike + celebratory chord
        this.setCrowdExcitement(1.0);
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(523.25, now);
        osc.frequency.setValueAtTime(659.25, now + 0.11);
        osc.frequency.setValueAtTime(783.99, now + 0.22);
        gain.gain.setValueAtTime(0.085, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        osc.start(now);
        osc.stop(now + 0.56);
        this.playNetSwish(ctx, now);
      } else if (kind === 'post') {
        osc.type = 'square';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(145, now + 0.2);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.start(now);
        osc.stop(now + 0.23);
      } else if (kind === 'net') {
        this.playNetSwish(ctx, now);
      } else {
        // Punchy leather ball kick
        osc.type = 'sine';
        osc.frequency.setValueAtTime(160, now);
        osc.frequency.exponentialRampToValueAtTime(58, now + 0.06);
        gain.gain.setValueAtTime(0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
        osc.start(now);
        osc.stop(now + 0.07);
      }
    } catch {
      // ignore
    }
  }

  private playNetSwish(ctx: AudioContext, now: number) {
    if (!this.masterGain) return;
    try {
      const len = Math.floor(ctx.sampleRate * 0.22);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const flt = ctx.createBiquadFilter();
      flt.type = 'highpass';
      flt.frequency.value = 1800;
      const gn = ctx.createGain();
      gn.gain.setValueAtTime(0.05, now);
      gn.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      src.connect(flt);
      flt.connect(gn);
      gn.connect(this.masterGain);
      src.start(now);
    } catch {
      // ignore
    }
  }

  public speakNarrator(text: string) {
    if (this.muted || !this.voiceEnabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      if (window.speechSynthesis.speaking) return;
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'pt-BR';
      utter.rate = 1.12;
      utter.volume = Math.min(1, this.volume);
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore
    }
  }

  public dispose() {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close();
      }
    } catch {
      // ignore
    }
    this.ctx = null;
    this.masterGain = null;
    this.crowdGain = null;
    this.crowdFilter = null;
    this.crowdStarted = false;
  }
}

export function createMatchAudio(): MatchAudioEngine {
  return new MatchAudioEngine();
}
