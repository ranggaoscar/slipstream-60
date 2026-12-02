export class AudioFeedback {
  enabled = false;
  context = null;
  motor = null;
  flying = false;
  throttle = -1;
  drive(active,level=0){
    this.flying=active;
    if(!this.context)return;
    if(!this.motor && active && this.enabled){
      const core=this.context.createOscillator(),overtone=this.context.createOscillator(),filter=this.context.createBiquadFilter(),amp=this.context.createGain();
      core.type='triangle';overtone.type='sine';filter.type='lowpass';amp.gain.value=0;
      core.connect(filter);overtone.connect(filter);filter.connect(amp).connect(this.context.destination);core.start();overtone.start();this.motor={core,overtone,filter,amp};
    }
    const power=active&&this.enabled?Math.round(level*20)/20:-1;if(!this.motor||power===this.throttle)return;this.throttle=power;
    const now=this.context.currentTime,{core,overtone,filter,amp}=this.motor;
    amp.gain.setTargetAtTime(power<0?.00001:.027,now,.09);
    if(power>=0){core.frequency.setTargetAtTime(56+power*32,now,.22);overtone.frequency.setTargetAtTime(112+power*70,now,.19);filter.frequency.setTargetAtTime(220+power*210,now,.22);}
  }
  toggle() {
    this.enabled = !this.enabled;
    if (this.enabled) {
      try {
        this.context ||= new AudioContext();
        this.context.resume().catch(() => {});
        this.play('hit');
      } catch { this.enabled = false; }
    }
    this.drive(this.flying);return this.enabled;
  }
  play(kind) {
    if (!this.enabled || this.context?.state !== 'running') return;
    const now = this.context.currentTime;
    const cues = { start: [220, 329, 440], charge: [392, 523], hit: [659, 831, 988], block: [131, 82], end: [261, 329, 392] };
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
