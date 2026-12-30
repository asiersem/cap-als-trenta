let ctx;

function getCtx() {
  if (!ctx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    ctx = new AudioCtx();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone({ freq, duration = 0.12, type = "square", gain = 0.05, slide = 0 }) {
  const audio = getCtx();
  if (!audio) return;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  const now = audio.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), now + duration);
  amp.gain.setValueAtTime(gain, now);
  amp.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(amp);
  amp.connect(audio.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function unlockAudio() {
  getCtx();
}

export const sfx = {
  tap() {
    tone({ freq: 420, duration: 0.06, gain: 0.03 });
  },
  found() {
    tone({ freq: 620, duration: 0.1, gain: 0.05 });
    setTimeout(() => tone({ freq: 880, duration: 0.12, gain: 0.05 }), 80);
  },
  miss() {
    tone({ freq: 180, duration: 0.16, type: "sawtooth", gain: 0.04, slide: -80 });
  },
  pellet() {
    tone({ freq: 740 + Math.random() * 80, duration: 0.05, gain: 0.035 });
  },
  death() {
    tone({ freq: 320, duration: 0.28, type: "sawtooth", gain: 0.05, slide: -220 });
  },
  win() {
    [523, 659, 784, 1046].forEach((freq, i) => {
      setTimeout(() => tone({ freq, duration: 0.14, gain: 0.05 }), i * 110);
    });
  },
};
