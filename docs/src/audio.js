/**
 * Audio Engine - Procedural Audio Synthesis for Balloon Climb
 * Uses Web Audio API with procedural synthesis (no external audio files)
 */

export class AudioEngine {
  constructor(scaledConfig) {
    this.config = scaledConfig;
    this.audioContext = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.initialized = false;
    this.enabled = true;

    // Audio nodes cache
    this.noiseBuffer = null;
    this.brownNoiseBuffer = null;

    // Ambient timers
    this.ambientTimers = {
      birdChirp: 0,
      breeze: 0,
      nextBirdChirp: 0,
      nextBreeze: 0,
    };
  }

  async init() {
    if (this.initialized) return;

    try {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      this.masterGain = this.audioContext.createGain();
      this.sfxGain = this.audioContext.createGain();
      this.musicGain = this.audioContext.createGain();

      this.masterGain.gain.value = this.config.audio.masterVolume;
      this.sfxGain.gain.value = this.config.audio.sfxVolume;
      this.musicGain.gain.value = this.config.audio.musicVolume;

      this.sfxGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.audioContext.destination);

      // Generate noise buffers
      this.generateNoiseBuffers();

      this.initialized = true;
      console.log('Audio engine initialized');
    } catch (e) {
      console.warn('Audio initialization failed:', e);
      this.enabled = false;
    }
  }

  generateNoiseBuffers() {
    if (!this.audioContext) return;

    // White noise buffer
    const noiseLength = this.audioContext.sampleRate * 0.5;
    this.noiseBuffer = this.audioContext.createBuffer(1, noiseLength, this.audioContext.sampleRate);
    const noiseData = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseLength; i++) {
      noiseData[i] = Math.random() * 2 - 1;
    }

    // Brown noise (red noise) buffer - more low frequency
    this.brownNoiseBuffer = this.audioContext.createBuffer(1, noiseLength, this.audioContext.sampleRate);
    const brownData = this.brownNoiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < noiseLength; i++) {
      const white = Math.random() * 2 - 1;
      brownData[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = brownData[i];
    }
    // Normalize
    const max = Math.max(...brownData.map(Math.abs));
    for (let i = 0; i < noiseLength; i++) {
      brownData[i] /= max;
    }
  }

  // Ensure audio context is resumed (required for mobile)
  resume() {
    if (this.audioContext && this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }
  }

  // ─── Sound Effects ───

  playPop(collisionX, collisionY) {
    if (!this.enabled || !this.audioContext) return;
    const cfg = this.config.audio.pop;

    const now = this.audioContext.currentTime;
    const duration = cfg.duration;

    // Noise burst for pop
    const noiseSource = this.audioContext.createBufferSource();
    noiseSource.buffer = this.noiseBuffer;
    noiseSource.loop = false;

    // Bandpass filter for pop character
    const filter = this.audioContext.createBiquadFilter();
    filter.type = cfg.filter.type;
    filter.frequency.value = cfg.filter.frequency;
    filter.Q.value = cfg.filter.Q;

    // Gain envelope
    const gain = this.audioContext.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.4, now + cfg.envelope.attack);
    gain.gain.exponentialRampToValueAtTime(0.01, now + cfg.envelope.attack + cfg.envelope.decay);

    noiseSource.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    noiseSource.start(now);
    noiseSource.stop(now + duration);

    // Add a quick sine "thwip" for the rubber snap
    const thwipOsc = this.audioContext.createOscillator();
    thwipOsc.type = 'sine';
    thwipOsc.frequency.setValueAtTime(200, now);
    thwipOsc.frequency.exponentialRampToValueAtTime(50, now + 0.08);

    const thwipGain = this.audioContext.createGain();
    thwipGain.gain.setValueAtTime(0, now);
    thwipGain.gain.linearRampToValueAtTime(0.3, now + 0.005);
    thwipGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    thwipOsc.connect(thwipGain);
    thwipGain.connect(this.sfxGain);

    thwipOsc.start(now);
    thwipOsc.stop(now + 0.15);
  }

  playCoin(isBonus = false) {
    if (!this.enabled || !this.audioContext) return;
    const cfg = this.config.audio.coin;

    const now = this.audioContext.currentTime;
    const baseFreq = isBonus ? cfg.frequency * 1.25 : cfg.frequency;

    // Main tone
    const osc = this.audioContext.createOscillator();
    osc.type = cfg.type;
    osc.frequency.setValueAtTime(baseFreq, now);

    const gain = this.audioContext.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.3, now + cfg.envelope.attack);
    gain.gain.exponentialRampToValueAtTime(0.01, now + cfg.envelope.attack + cfg.envelope.decay);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + cfg.duration);

    // Harmony notes for richer sound
    cfg.harmony.forEach((ratio, i) => {
      const harmOsc = this.audioContext.createOscillator();
      harmOsc.type = 'sine';
      harmOsc.frequency.setValueAtTime(baseFreq * ratio, now);

      const harmGain = this.audioContext.createGain();
      harmGain.gain.setValueAtTime(0, now);
      harmGain.gain.linearRampToValueAtTime(0.15 / (i + 1), now + cfg.envelope.attack);
      harmGain.gain.exponentialRampToValueAtTime(0.001, now + cfg.envelope.attack + cfg.envelope.decay);

      harmOsc.connect(harmGain);
      harmGain.connect(this.sfxGain);

      harmOsc.start(now + 0.01 * i);
      harmOsc.stop(now + cfg.duration);
    });
  }

  playLevelComplete() {
    if (!this.enabled || !this.audioContext) return;

    const now = this.audioContext.currentTime;
    // Major chord: C5 (523.25), E5 (659.25), G5 (783.99), C6 (1046.5)
    const baseFreq = 523.25; // C5
    const chordNotes = [1, 5/4, 3/2, 2]; // Major chord ratios: 1, 1.25, 1.5, 2
    const arpeggioDelay = 0.1; // Time between notes
    const noteDuration = 0.5;

    chordNotes.forEach((ratio, i) => {
      const freq = baseFreq * ratio;
      const startTime = now + i * arpeggioDelay;

      // Main oscillator
      const osc = this.audioContext.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      const gain = this.audioContext.createGain();
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.25, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.01, startTime + noteDuration);

      osc.connect(gain);
      gain.connect(this.musicGain);

      osc.start(startTime);
      osc.stop(startTime + noteDuration + 0.1);

      // Add subtle harmonic
      const harmOsc = this.audioContext.createOscillator();
      harmOsc.type = 'sine';
      harmOsc.frequency.setValueAtTime(freq * 2, startTime);

      const harmGain = this.audioContext.createGain();
      harmGain.gain.setValueAtTime(0, startTime);
      harmGain.gain.linearRampToValueAtTime(0.08, startTime + 0.02);
      harmGain.gain.exponentialRampToValueAtTime(0.001, startTime + noteDuration);

      harmOsc.connect(harmGain);
      harmGain.connect(this.musicGain);

      harmOsc.start(startTime);
      harmOsc.stop(startTime + noteDuration + 0.1);
    });

    // Final resolving chord (all notes together)
    const chordTime = now + chordNotes.length * arpeggioDelay;
    chordNotes.forEach((ratio, i) => {
      const freq = baseFreq * ratio;
      const osc = this.audioContext.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, chordTime);

      const gain = this.audioContext.createGain();
      gain.gain.setValueAtTime(0, chordTime);
      gain.gain.linearRampToValueAtTime(0.15 / (i + 1), chordTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, chordTime + 1.5);

      osc.connect(gain);
      gain.connect(this.musicGain);

      osc.start(chordTime);
      osc.stop(chordTime + 1.5);
    });
  }

  playBirdChirp(x, y) {
    if (!this.enabled || !this.audioContext) return;
    const cfg = this.config.audio.birdChirp;

    const now = this.audioContext.currentTime;
    const duration = cfg.duration;

    const osc = this.audioContext.createOscillator();
    osc.type = cfg.type;
    osc.frequency.setValueAtTime(cfg.frequency, now);

    // Warble modulation
    const modOsc = this.audioContext.createOscillator();
    modOsc.type = 'sine';
    modOsc.frequency.value = cfg.frequencyMod.rate;

    const modGain = this.audioContext.createGain();
    modGain.gain.value = cfg.frequencyMod.depth * 100; // cents

    modOsc.connect(modGain);
    modGain.connect(osc.frequency);

    const gain = this.audioContext.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.15, now + cfg.envelope.attack);
    gain.gain.exponentialRampToValueAtTime(0.001, now + cfg.envelope.attack + cfg.envelope.decay);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(now);
    osc.stop(now + duration);
    modOsc.start(now);
    modOsc.stop(now + duration);

    // Quick second chirp
    setTimeout(() => {
      if (!this.enabled || !this.audioContext) return;
      const t = this.audioContext.currentTime;
      const osc2 = this.audioContext.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(cfg.frequency * 1.3, t);
      const gain2 = this.audioContext.createGain();
      gain2.gain.setValueAtTime(0, t);
      gain2.gain.linearRampToValueAtTime(0.1, t + 0.01);
      gain2.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc2.connect(gain2);
      gain2.connect(this.sfxGain);
      osc2.start(t);
      osc2.stop(t + 0.1);
    }, 120);
  }

  playWindAmbient(strength) {
    if (!this.enabled || !this.audioContext || !this.windGain) return;

    const cfg = this.config.audio.wind;
    const targetVolume = this.lerp(cfg.baseVolume, cfg.maxVolume, Math.abs(strength));

    this.windGain.gain.linearRampToValueAtTime(targetVolume, this.audioContext.currentTime + 0.5);

    // Adjust filter frequency based on wind strength
    if (this.windFilter) {
      this.windFilter.frequency.linearRampToValueAtTime(
        cfg.filterFrequency * (0.5 + Math.abs(strength) * 2),
        this.audioContext.currentTime + 0.5
      );
    }
  }

  startWindAmbient() {
    if (!this.enabled || !this.audioContext) return;

    const cfg = this.config.audio.wind;

    // Create brown noise source for wind
    const noiseSource = this.audioContext.createBufferSource();
    noiseSource.buffer = this.brownNoiseBuffer;
    noiseSource.loop = true;

    this.windFilter = this.audioContext.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.value = cfg.filterFrequency;

    this.windGain = this.audioContext.createGain();
    this.windGain.gain.value = cfg.baseVolume;

    noiseSource.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.sfxGain);

    noiseSource.start();
    this.windSource = noiseSource;
  }

  stopWindAmbient() {
    if (this.windSource) {
      this.windSource.stop();
      this.windSource = null;
      this.windGain = null;
      this.windFilter = null;
    }
  }

  // ─── Ambient System ───
  updateAmbient(deltaTime, cameraY) {
    if (!this.enabled || !this.config.audio.ambient.enabled) return;

    const cfg = this.config.audio.ambient;
    const now = Date.now();

    // Bird chirps
    this.ambientTimers.birdChirp += deltaTime;
    if (this.ambientTimers.birdChirp >= this.ambientTimers.nextBirdChirp) {
      this.ambientTimers.birdChirp = 0;
      this.ambientTimers.nextBirdChirp = cfg.birdChirpInterval[0] +
        Math.random() * (cfg.birdChirpInterval[1] - cfg.birdChirpInterval[0]);
      // Play chirp at random horizontal position
      const x = Math.random() * this.config.viewport.designWidth;
      const y = cameraY - Math.random() * this.config.viewport.designHeight * 0.5;
      this.playBirdChirp(x, y);
    }

    // Breeze sounds
    this.ambientTimers.breeze += deltaTime;
    if (this.ambientTimers.breeze >= this.ambientTimers.nextBreeze) {
      this.ambientTimers.breeze = 0;
      this.ambientTimers.nextBreeze = cfg.breezeInterval[0] +
        Math.random() * (cfg.breezeInterval[1] - cfg.breezeInterval[0]);
      // Could add a subtle breeze whoosh here
    }
  }

  // ─── Volume Controls ───
  setMasterVolume(volume) {
    if (this.masterGain) {
      this.masterGain.gain.value = Math.max(0, Math.min(1, volume));
      this.config.audio.masterVolume = volume;
    }
  }

  setSfxVolume(volume) {
    if (this.sfxGain) {
      this.sfxGain.gain.value = Math.max(0, Math.min(1, volume));
      this.config.audio.sfxVolume = volume;
    }
  }

  setMusicVolume(volume) {
    if (this.musicGain) {
      this.musicGain.gain.value = Math.max(0, Math.min(1, volume));
      this.config.audio.musicVolume = volume;
    }
  }

  // ─── Helpers ───
  lerp(a, b, t) {
    return a + (b - a) * t;
  }

  // ─── Cleanup ───
  destroy() {
    this.stopWindAmbient();
    if (this.audioContext) {
      this.audioContext.close();
      this.audioContext = null;
    }
    this.initialized = false;
  }
}

export default AudioEngine;