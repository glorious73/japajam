export type SoundName = 'light' | 'heavy' | 'special' | 'block' | 'parry' | 'ko' | 'ui' | 'round' | 'victory';

export class AudioEngine {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  muted = false;

  unlock() {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.musicBus = this.context.createGain();
      this.sfxBus = this.context.createGain();
      this.sfxBus.gain.value = 0.8;
      this.master.gain.value = this.muted ? 0 : 0.75;
      this.musicBus.gain.value = 0.16;
      this.master.connect(this.context.destination);
      this.musicBus.connect(this.master);
      this.sfxBus.connect(this.master);
      this.noiseBuffer = this.createNoiseBuffer();
      this.startMusic();
    }
    if (this.context.state === 'suspended') void this.context.resume();
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.context && this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.75, this.context.currentTime, 0.03);
    }
  }

  private createNoiseBuffer(): AudioBuffer {
    const context = this.context!;
    const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  private tone(
    frequency: number,
    duration: number,
    volume: number,
    type: OscillatorType = 'sine',
    endFrequency = frequency,
    delay = 0,
    bus: 'music' | 'sfx' = 'sfx',
  ) {
    if (!this.context || !this.master) return;
    const now = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    const gain = this.context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), now + duration);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(gain);
    gain.connect(bus === 'music' ? this.musicBus! : this.sfxBus!);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.02);
  }

  private noise(duration: number, volume: number, frequency: number, delay = 0) {
    if (!this.context || !this.noiseBuffer || !this.sfxBus) return;
    const now = this.context.currentTime + delay;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = this.noiseBuffer;
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(frequency, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxBus);
    source.start(now);
    source.stop(now + duration);
  }

  play(name: SoundName) {
    if (!this.context) return;
    switch (name) {
      case 'light':
        this.noise(0.09, 0.22, 1700);
        this.tone(150, 0.1, 0.16, 'square', 65);
        break;
      case 'heavy':
        this.noise(0.2, 0.35, 1100);
        this.tone(115, 0.24, 0.25, 'sawtooth', 38);
        break;
      case 'special':
        this.tone(180, 0.5, 0.18, 'sawtooth', 720);
        this.tone(90, 0.55, 0.2, 'square', 360, 0.08);
        this.noise(0.35, 0.16, 2400, 0.12);
        break;
      case 'block':
        this.tone(720, 0.11, 0.13, 'square', 420);
        this.noise(0.08, 0.12, 3000);
        break;
      case 'parry':
        this.tone(920, 0.25, 0.16, 'sine', 1450);
        this.tone(460, 0.3, 0.1, 'triangle', 920, 0.04);
        break;
      case 'ko':
        this.tone(160, 0.8, 0.25, 'sawtooth', 35);
        this.noise(0.55, 0.28, 900);
        break;
      case 'ui':
        this.tone(520, 0.07, 0.08, 'sine', 680);
        break;
      case 'round':
        this.tone(330, 0.16, 0.12, 'square', 330);
        this.tone(495, 0.28, 0.12, 'square', 495, 0.17);
        break;
      case 'victory':
        [262, 330, 392, 523].forEach((note, index) => this.tone(note, 0.35, 0.12, 'triangle', note, index * 0.12));
        break;
    }
  }

  private startMusic() {
    if (this.musicTimer !== null) return;
    const notes = [110, 130.81, 146.83, 164.81, 196, 164.81, 146.83, 130.81];
    this.musicTimer = window.setInterval(() => {
      if (!this.context || this.context.state !== 'running' || this.muted) return;
      const step = this.musicStep++;
      const note = notes[step % notes.length];
      if (step % 2 === 0) this.tone(note, 0.42, 0.055, 'triangle', note * 0.995, 0, 'music');
      if (step % 4 === 0) this.tone(note / 2, 0.7, 0.07, 'sine', note / 2, 0, 'music');
      if (step % 8 === 6) this.tone(note * 2, 0.25, 0.025, 'sine', note * 2.01, 0, 'music');
    }, 320);
  }
}
