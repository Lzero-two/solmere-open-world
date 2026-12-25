// Zero-asset procedural WebAudio synthesizer: ambient horizon wind, biome pentatonic chimes,
// footsteps, Zephyr Skiff hover turbine hum, windring rush, shard chime, cargo & victory chords.

export function createAudioSynth() {
  let ctx = null;
  let masterGain = null;
  let windGain = null;
  let skiffOsc = null;
  let skiffGain = null;
  let muted = false;
  let initialized = false;
  let stepAccum = 0;
  let noteAccum = 0;

  const SCALE_BY_BIOME = {
    village: [261.63, 293.66, 329.63, 392.0, 440.0, 523.25],
    forest: [220.0, 261.63, 293.66, 329.63, 392.0, 440.0],
    lake: [293.66, 329.63, 392.0, 440.0, 493.88, 587.33],
    canyon: [246.94, 293.66, 329.63, 369.99, 440.0, 493.88],
    peaks: [329.63, 392.0, 440.0, 493.88, 587.33, 659.25],
  };

  function unlock() {
    if (initialized) {
      if (ctx && ctx.state === 'suspended') ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      masterGain.gain.value = muted ? 0 : 0.24;
      masterGain.connect(ctx.destination);

      const bufSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < bufSize; i += 1) {
        last = (last + 0.03 * (Math.random() * 2 - 1)) / 1.03;
        data[i] = last * 2.2;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 340;
      filter.Q.value = 1.2;

      windGain = ctx.createGain();
      windGain.gain.value = 0.08;
      noiseSrc.connect(filter);
      filter.connect(windGain);
      windGain.connect(masterGain);
      noiseSrc.start();

      skiffOsc = ctx.createOscillator();
      skiffOsc.type = 'triangle';
      skiffOsc.frequency.value = 92;
      skiffGain = ctx.createGain();
      skiffGain.gain.value = 0.0;
      skiffOsc.connect(skiffGain);
      skiffGain.connect(masterGain);
      skiffOsc.start();
      initialized = true;
    } catch {
      initialized = false;
    }
  }

  function playTone(freq, duration = 0.22, type = 'sine', peak = 0.22, slideTo = null) {
    if (!initialized || muted || !ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(masterGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  function playSlash() { playTone(540, 0.14, 'sawtooth', 0.14, 140); }
  function playGather() {
    playTone(523.25, 0.16, 'triangle', 0.2);
    setTimeout(() => playTone(659.25, 0.22, 'triangle', 0.18), 75);
  }
  function playShard() {
    [587.33, 783.99, 1046.5].forEach((f, idx) => setTimeout(() => playTone(f, 0.26, 'sine', 0.19), idx * 65));
  }
  function playWindring() {
    playTone(330, 0.28, 'sine', 0.18, 880);
    [523.25, 659.25, 987.77].forEach((f, idx) => setTimeout(() => playTone(f, 0.28, 'triangle', 0.16), idx * 55));
  }
  function playChest() {
    [392, 493.88, 587.33, 783.99].forEach((f, idx) => setTimeout(() => playTone(f, 0.36, 'triangle', 0.22), idx * 90));
  }
  function playShrine() {
    [261.63, 329.63, 392.0, 523.25, 659.25].forEach((f, idx) => setTimeout(() => playTone(f, 0.85, 'sine', 0.2), idx * 105));
  }
  function playVictory() {
    [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => playTone(f, 1.1, 'triangle', 0.22), idx * 115);
    });
  }
  function playMount(mounted) {
    playTone(mounted ? 220 : 340, 0.2, 'sine', 0.18, mounted ? 440 : 180);
  }

  function update(dt, playerState, biomeId) {
    if (!initialized || muted || !ctx) return;
    const now = ctx.currentTime;
    windGain.gain.setTargetAtTime(0.06 + Math.min(0.18, playerState.speed * 0.0055), now, 0.15);

    if (playerState.inVehicle) {
      const targetFreq = 86 + playerState.speed * 3.8 + (playerState.boostActive ? 44 : 0);
      skiffOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
      skiffGain.gain.setTargetAtTime(0.08 + Math.min(0.1, playerState.speed * 0.003), now, 0.1);
    } else {
      skiffGain.gain.setTargetAtTime(0.0, now, 0.12);
      if (playerState.grounded && playerState.speed > 1.5) {
        stepAccum += dt * (1.2 + playerState.speed * 0.16);
        if (stepAccum > 1.0) {
          stepAccum = 0;
          playTone(115 + Math.random() * 25, 0.06, 'triangle', 0.05, 70);
        }
      }
    }

    noteAccum += dt;
    if (noteAccum > 3.6) {
      noteAccum = 0;
      const notes = SCALE_BY_BIOME[biomeId] || SCALE_BY_BIOME.village;
      playTone(notes[Math.floor(Math.random() * notes.length)], 1.35, 'sine', 0.055);
    }
  }

  function toggleMute() {
    muted = !muted;
    if (masterGain && ctx) masterGain.gain.setTargetAtTime(muted ? 0 : 0.24, ctx.currentTime, 0.06);
    return muted;
  }

  return {
    unlock,
    toggleMute,
    isMuted: () => muted,
    playSlash,
    playGather,
    playShard,
    playWindring,
    playChest,
    playShrine,
    playVictory,
    playMount,
    update,
  };
}
