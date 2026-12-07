// Synthesised sound: every effect is built with WebAudio oscillators, so the game
// ships no audio files and makes no network request. Created lazily on the first
// user gesture, so browsers' autoplay rules never block the game.
export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AudioCtx = window.AudioContext ?? window.webkitAudioContext;
      ctx = new AudioCtx();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, gain, slideTo) {
    if (muted) return;
    const audio = ensure();
    if (!audio) return;
    try {
      const osc = audio.createOscillator();
      const amp = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audio.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, audio.currentTime + dur);
      amp.gain.setValueAtTime(gain, audio.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + dur);
      osc.connect(amp);
      amp.connect(audio.destination);
      osc.start();
      osc.stop(audio.currentTime + dur);
    } catch {
      // Sound is garnish: a failure here must never break the game.
    }
  }

  return {
    /** Call from any user gesture so later tones are allowed to play. */
    unlock() {
      const audio = ensure();
      if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    blip() {
      tone(660, 0.08, 'sine', 0.12);
    },
    scanTick() {
      tone(880, 0.05, 'square', 0.05);
    },
    scanDone() {
      tone(523, 0.12, 'sine', 0.16);
      setTimeout(() => tone(784, 0.18, 'sine', 0.16), 110);
      setTimeout(() => tone(1047, 0.24, 'sine', 0.14), 230);
    },
    hit() {
      tone(140, 0.25, 'sawtooth', 0.2, 60);
    },
    refuel() {
      tone(440, 0.1, 'triangle', 0.1, 660);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'sine', 0.16), i * 160));
    },
    fail() {
      [392, 311, 233].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.14), i * 200));
    },
  };
}
