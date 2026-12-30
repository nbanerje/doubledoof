/**
 * Original DoubleDoof theme. Starts after the first tap or key press,
 * loops through the menus and matches, and can be muted in Settings.
 */
(function themeMusic() {
  const STORAGE_KEY = "doubledoofMusicMuted";
  const BPM = 132;
  const STEPS_PER_BAR = 16;
  const BARS = 16;
  const TOTAL_STEPS = STEPS_PER_BAR * BARS;
  const STEP_SEC = 60 / BPM / 4;

  const NOTE = {
    A1: 33, C2: 36, D2: 38, E2: 40, F2: 41, G2: 43, A2: 45, Bb2: 46, C3: 48, D3: 50,
    E3: 52, F3: 53, G3: 55, A3: 57, Bb3: 58, C4: 60, D4: 62, E4: 64, F4: 65, G4: 67,
    A4: 69, Bb4: 70, C5: 72, D5: 74, E5: 76, F5: 77, G5: 79, A5: 81,
  };

  // Chord roots for each bar: Dm Dm Bb C | Dm F Bb A | Dm C Bb A | Dm Bb C Dm
  const ROOTS = [
    NOTE.D2, NOTE.D2, NOTE.Bb2, NOTE.C2,
    NOTE.D2, NOTE.F2, NOTE.Bb2, NOTE.A1,
    NOTE.D2, NOTE.C2, NOTE.Bb2, NOTE.A1,
    NOTE.D2, NOTE.Bb2, NOTE.C2, NOTE.D2,
  ];
  const FIFTHS = [
    NOTE.A2, NOTE.A2, NOTE.F2, NOTE.G2,
    NOTE.A2, NOTE.C3, NOTE.F2, NOTE.E2,
    NOTE.A2, NOTE.G2, NOTE.F2, NOTE.E2,
    NOTE.A2, NOTE.F2, NOTE.G2, NOTE.A2,
  ];
  const ARP = [
    [NOTE.D4, NOTE.F4, NOTE.A4, NOTE.D5],
    [NOTE.D4, NOTE.F4, NOTE.A4, NOTE.D5],
    [NOTE.Bb3, NOTE.D4, NOTE.F4, NOTE.Bb4],
    [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.C5],
    [NOTE.D4, NOTE.F4, NOTE.A4, NOTE.D5],
    [NOTE.F4, NOTE.A4, NOTE.C5, NOTE.F5],
    [NOTE.Bb3, NOTE.D4, NOTE.F4, NOTE.Bb4],
    [NOTE.A3, NOTE.C4, NOTE.E4, NOTE.A4],
    [NOTE.D4, NOTE.F4, NOTE.A4, NOTE.D5],
    [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.C5],
    [NOTE.Bb3, NOTE.D4, NOTE.F4, NOTE.Bb4],
    [NOTE.A3, NOTE.C4, NOTE.E4, NOTE.A4],
    [NOTE.D4, NOTE.F4, NOTE.A4, NOTE.D5],
    [NOTE.Bb3, NOTE.D4, NOTE.F4, NOTE.Bb4],
    [NOTE.C4, NOTE.E4, NOTE.G4, NOTE.C5],
    [NOTE.D4, NOTE.F4, NOTE.A4, NOTE.D5],
  ];

  // 16th-note lead. 0 is a rest.
  const LEAD = [
    NOTE.D5, 0, NOTE.A4, 0, NOTE.D5, 0, NOTE.F5, NOTE.E5, NOTE.D5, 0, NOTE.A4, 0, NOTE.F4, 0, NOTE.A4, 0,
    NOTE.C5, 0, NOTE.A4, 0, NOTE.D5, 0, NOTE.F5, 0, NOTE.E5, NOTE.D5, NOTE.C5, 0, NOTE.A4, 0, 0, 0,
    NOTE.Bb4, 0, NOTE.F4, 0, NOTE.Bb4, 0, NOTE.D5, NOTE.C5, NOTE.Bb4, 0, NOTE.F4, 0, NOTE.D4, 0, NOTE.F4, 0,
    NOTE.C5, 0, NOTE.G4, 0, NOTE.C5, 0, NOTE.E5, 0, NOTE.D5, NOTE.C5, NOTE.A4, 0, NOTE.G4, 0, NOTE.E4, 0,
    NOTE.D5, NOTE.F5, NOTE.A5, 0, NOTE.F5, 0, NOTE.D5, 0, NOTE.A4, 0, NOTE.D5, 0, NOTE.F5, NOTE.E5, NOTE.D5, 0,
    NOTE.F5, 0, NOTE.C5, 0, NOTE.F5, 0, NOTE.A5, 0, NOTE.G5, NOTE.F5, NOTE.C5, 0, NOTE.A4, 0, NOTE.C5, 0,
    NOTE.D5, 0, NOTE.Bb4, 0, NOTE.F5, 0, NOTE.D5, 0, NOTE.Bb4, 0, NOTE.F4, 0, NOTE.Bb4, NOTE.C5, NOTE.D5, 0,
    NOTE.E5, 0, NOTE.C5, 0, NOTE.A4, 0, NOTE.E5, 0, NOTE.D5, 0, NOTE.C5, NOTE.A4, NOTE.G4, 0, NOTE.E4, 0,
    NOTE.A4, 0, NOTE.D5, 0, NOTE.F5, 0, NOTE.A5, NOTE.G5, NOTE.F5, 0, NOTE.D5, 0, NOTE.A4, 0, NOTE.F5, 0,
    NOTE.E5, 0, NOTE.G5, 0, NOTE.E5, 0, NOTE.C5, 0, NOTE.G4, 0, NOTE.C5, 0, NOTE.E5, NOTE.D5, NOTE.C5, 0,
    NOTE.D5, 0, NOTE.F5, 0, NOTE.Bb4, 0, NOTE.D5, 0, NOTE.F5, 0, NOTE.D5, NOTE.C5, NOTE.Bb4, 0, NOTE.F4, 0,
    NOTE.A4, 0, NOTE.C5, 0, NOTE.E5, 0, NOTE.A5, 0, NOTE.G5, NOTE.E5, NOTE.C5, 0, NOTE.A4, 0, 0, 0,
    NOTE.D5, 0, 0, NOTE.A4, NOTE.D5, 0, NOTE.F5, 0, NOTE.E5, 0, NOTE.D5, 0, NOTE.A4, NOTE.D5, NOTE.F5, 0,
    NOTE.Bb4, 0, NOTE.D5, 0, NOTE.F5, 0, NOTE.D5, 0, NOTE.Bb4, NOTE.A4, NOTE.F4, 0, NOTE.D5, 0, 0, 0,
    NOTE.C5, NOTE.D5, NOTE.E5, 0, NOTE.G5, 0, NOTE.E5, 0, NOTE.C5, 0, NOTE.G4, 0, NOTE.E5, NOTE.D5, NOTE.C5, 0,
    NOTE.D5, 0, NOTE.F5, 0, NOTE.A5, 0, NOTE.F5, NOTE.E5, NOTE.D5, 0, NOTE.A4, 0, NOTE.D5, 0, 0, 0,
  ];

  let ctx = null;
  let master = null;
  let noiseBuf = null;
  let timer = 0;
  let step = 0;
  let nextTime = 0;
  let started = false;
  let muted = false;

  try {
    muted = localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    muted = false;
  }

  function midiHz(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function ensureContext() {
    if (ctx) return ctx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
    master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(ctx.destination);
    const frames = Math.floor(ctx.sampleRate * 0.2);
    noiseBuf = ctx.createBuffer(1, frames, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < frames; i += 1) data[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function envTone(time, freq, dur, type, peak, dest) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(peak, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + dur + 0.03);
  }

  function kick(time) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.12);
    gain.gain.setValueAtTime(0.9, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
    osc.connect(gain);
    gain.connect(master);
    osc.start(time);
    osc.stop(time + 0.18);
  }

  function noiseHit(time, dur, peak, highpassHz) {
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    src.buffer = noiseBuf;
    filter.type = "highpass";
    filter.frequency.value = highpassHz;
    gain.gain.setValueAtTime(peak, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(time);
    src.stop(time + dur + 0.02);
  }

  function scheduleStep(index, time) {
    const bar = Math.floor(index / STEPS_PER_BAR);
    const beat = index % STEPS_PER_BAR;
    const lead = LEAD[index];
    if (lead) envTone(time, midiHz(lead), STEP_SEC * 1.7, "square", 0.07, master);
    if (beat % 2 === 0) {
      const bassNote = beat % 4 === 0 ? ROOTS[bar] : FIFTHS[bar];
      envTone(time, midiHz(bassNote), STEP_SEC * 1.8, "triangle", 0.16, master);
    }
    if (beat % 2 === 1) {
      const chord = ARP[bar];
      envTone(time, midiHz(chord[beat % 4]), STEP_SEC * 0.9, "triangle", 0.035, master);
    }
    if (beat === 0 || beat === 8 || beat === 10) kick(time);
    if (beat === 4 || beat === 12) noiseHit(time, 0.12, 0.28, 900);
    if (beat % 2 === 0) noiseHit(time, 0.04, beat % 4 === 0 ? 0.08 : 0.045, 5000);
  }

  function tick() {
    if (!ctx || muted) return;
    while (nextTime < ctx.currentTime + 0.14) {
      scheduleStep(step, nextTime);
      nextTime += STEP_SEC;
      step = (step + 1) % TOTAL_STEPS;
    }
  }

  function startClock() {
    if (!ctx || muted || timer) return;
    if (nextTime < ctx.currentTime + 0.05) nextTime = ctx.currentTime + 0.05;
    timer = window.setInterval(tick, 25);
    tick();
  }

  function stopClock() {
    if (timer) window.clearInterval(timer);
    timer = 0;
  }

  function syncButton() {
    const btn = document.getElementById("musicToggleBtn");
    if (!btn) return;
    btn.textContent = muted ? "Music: Off" : "Music: On";
    btn.setAttribute("aria-pressed", muted ? "false" : "true");
  }

  async function unlock() {
    const audio = ensureContext();
    if (!audio) return;
    if (audio.state === "suspended") {
      try {
        await audio.resume();
      } catch {
        return;
      }
    }
    started = true;
    if (!muted) startClock();
  }

  function setMuted(next) {
    muted = !!next;
    try {
      localStorage.setItem(STORAGE_KEY, muted ? "1" : "0");
    } catch {
      /* private mode can block storage */
    }
    if (muted) stopClock();
    else if (started) unlock();
    syncButton();
  }

  function bind() {
    syncButton();
    const btn = document.getElementById("musicToggleBtn");
    if (btn) {
      btn.addEventListener("click", (event) => {
        event.preventDefault();
        unlock();
        setMuted(!muted);
      });
    }
    const wake = () => {
      unlock();
    };
    window.addEventListener("pointerdown", wake, { passive: true });
    window.addEventListener("keydown", wake);
    document.addEventListener("visibilitychange", () => {
      if (!ctx || !started) return;
      if (document.hidden) {
        stopClock();
        ctx.suspend().catch(() => {});
      } else if (!muted) {
        unlock();
      }
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bind);
  else bind();

  window.DoubleDoofMusic = { unlock, setMuted, isMuted: () => muted };
})();
