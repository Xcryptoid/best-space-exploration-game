// Synthesised sound: every blip is an oscillator, so the game ships no audio
// files at all. The context starts on the first user gesture; headless runs
// (screenshots) simply stay silent.

export function createAudio() {
  let context = null;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function blip(frequency, seconds, type, gainValue) {
    const audio = ensure();
    if (!audio) return;
    try {
      if (audio.state === 'suspended') void audio.resume();
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      oscillator.type = type;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(gainValue, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + seconds);
    } catch {
      // Sound is garnish: a failure here never stops the game.
    }
  }

  /** Two-note chime when a survey lands. */
  function surveyChime() {
    blip(660, 0.18, 'sine', 0.12);
    window.setTimeout(() => blip(990, 0.28, 'sine', 0.1), 120);
  }

  /** Soft tick while a scan lock is held. */
  function scanTick() {
    blip(1180, 0.05, 'square', 0.03);
  }

  /** Low warning when fuel or hull runs short. */
  function warningBeep() {
    blip(220, 0.16, 'sawtooth', 0.06);
  }

  /** Dull thud when the ship clips a rock. */
  function thud() {
    blip(90, 0.2, 'triangle', 0.14);
  }

  return { surveyChime, scanTick, warningBeep, thud };
}
