import { useEffect, useState } from 'react';

// The bell for a new order. It plays through an <audio> element and not through Web Audio, because an
// iPhone with the silent switch on mutes the latter. The sound is computed here, so there is no file to load.
const RATE = 22_050;
const SECONDS = 3; // a double chime, then silence; the element loops until somebody reacts

function bell(): string {
  const samples = RATE * SECONDS;
  const view = new DataView(new ArrayBuffer(44 + samples * 2));
  const text = (at: number, value: string) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + samples * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, samples * 2, true);
  const strikes: [start: number, pitch: number][] = [[0, 880], [0.22, 1318.5], [0.75, 880], [0.97, 1318.5]];
  for (let i = 0; i < samples; i++) {
    const t = i / RATE;
    let value = 0;
    for (const [start, pitch] of strikes) {
      const age = t - start;
      if (age < 0 || age > 1.2) continue;
      const swing = 2 * Math.PI * pitch * age;
      value += (Math.sin(swing) + 0.4 * Math.sin(2 * swing) + 0.2 * Math.sin(3 * swing)) * Math.exp(-5 * age);
    }
    view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, value * 0.55)) * 32_767, true);
  }
  return URL.createObjectURL(new Blob([view.buffer], { type: 'audio/wav' }));
}

let audio: HTMLAudioElement | undefined;
let ready = false;
/** Browsers only play sound on a page somebody has touched, so the first touch anywhere unlocks the bell. */
async function unlock() {
  audio ??= new Audio(bell());
  if (!audio.paused) return;
  audio.muted = true;
  try {
    await audio.play();
    audio.pause();
    audio.currentTime = 0;
    ready = true;
  } catch {
    ready = false;
  }
  audio.muted = false;
}

const KEY = 'order-bell';
const stored = () => {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
};

/** Rings while `ringing` is true. `blocked` means the browser still waits for the first touch. */
export function useBell(ringing: boolean) {
  const [on, setOn] = useState(stored);
  const [unlocked, setUnlocked] = useState(ready);

  useEffect(() => {
    if (unlocked) return;
    const touch = () => void unlock().then(() => setUnlocked(ready));
    window.addEventListener('pointerup', touch);
    window.addEventListener('keydown', touch);
    return () => {
      window.removeEventListener('pointerup', touch);
      window.removeEventListener('keydown', touch);
    };
  }, [unlocked]);

  const active = ringing && on && unlocked;
  useEffect(() => {
    if (!active || !audio) return;
    audio.loop = true;
    audio.play().catch(() => setUnlocked((ready = false)));
    const shake = () => navigator.vibrate?.([250, 120, 250]);
    shake();
    const timer = setInterval(shake, SECONDS * 1000);
    return () => {
      clearInterval(timer);
      navigator.vibrate?.(0);
      audio?.pause();
      if (audio) audio.currentTime = 0;
    };
  }, [active]);

  const toggle = () => {
    setOn(!on);
    try {
      localStorage.setItem(KEY, on ? 'off' : 'on');
    } catch {
      /* private mode: the choice lasts until the page closes */
    }
  };
  return { on, toggle, blocked: on && !unlocked };
}

/** Keeps the screen on, where the browser allows it: a dark phone shows no tickets. */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    let live = true;
    const hold = async () => {
      if (document.hidden) return;
      try {
        const next = await navigator.wakeLock?.request('screen');
        if (live) lock = next;
        else void next?.release();
      } catch {
        /* battery saver, or not supported */
      }
    };
    void hold();
    document.addEventListener('visibilitychange', hold);
    return () => {
      live = false;
      document.removeEventListener('visibilitychange', hold);
      void lock?.release();
    };
  }, []);
}
