export class AudioFeedback {
  enabled = false;
  context = null;
  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      try {
        this.context ||= new AudioContext();
        this.context.resume().catch(() => {});
        this.play('hit');
      } catch { this.enabled = false; }
    }
    return this.enabled;
  }
  play(kind) {
    if (!this.enabled || this.context?.state !== 'running') return;
    const now = this.context.currentTime;
    const cues = { start: [220, 329, 440], hit: [510, 770], block: [131, 82], end: [261, 329, 392] };
    const notes = cues[kind];
    if (!notes) return;
    notes.forEach((note, i) => {
      const when = now + i * 0.064;
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = kind === 'block' ? 'triangle' : 'sine';
      osc.frequency.value = note;
      gain.gain.setValueAtTime(0.001, when);
      gain.gain.exponentialRampToValueAtTime(0.095, when + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, when + 0.13);
      osc.connect(gain).connect(this.context.destination);
      osc.start(when); osc.stop(when + 0.14);
    });
  }
}
