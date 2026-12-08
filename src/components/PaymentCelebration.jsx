import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Volume2, X } from "lucide-react";
import "../styles/PaymentCelebration.css";

const FLOWERS = ["🌸", "🌺", "🌼", "🌷", "✨", "💮"];
const CHIME_MS = 1200;
let audioContext = null;
let resumeRequest = null;
let soundUntil = 0;

// Only create or resume audio from an actual user gesture.
function unlockAudio() {
  try {
    if (audioContext?.state === "running") return Promise.resolve(true);
    if (navigator.userActivation?.isActive === false) {
      return Promise.resolve(false);
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return Promise.resolve(false);
    if (!audioContext || audioContext.state === "closed") {
      audioContext = new AudioContext();
      resumeRequest = null;
    }
    const context = audioContext;
    if (!resumeRequest) {
      const request = context.resume().then(
        () => context.state === "running",
        () => false
      );
      resumeRequest = request;
      void request.then(() => {
        if (resumeRequest === request) resumeRequest = null;
      });
    }
    return resumeRequest;
  } catch {
    return Promise.resolve(false);
  }
}

async function prepareManualAudio() {
  let timer;
  try {
    return await Promise.race([
      unlockAudio(),
      new Promise((resolve) => {
        timer = window.setTimeout(() => resolve(false), 900);
      }),
    ]);
  } finally {
    window.clearTimeout(timer);
  }
}

// Original ReserveDine chime: soft bell attack and bright resolving chord.
function playSuccessSound() {
  const context = audioContext;
  if (!context || context.state !== "running") return false;
  if (context.currentTime < soundUntil) return true;

  const master = context.createGain();
  const nodes = [];
  try {
    const start = context.currentTime + 0.025;
    master.gain.value = 0.65;
    master.connect(context.destination);
    const notes = [
      { frequency: 659.25, offset: 0, length: 0.28, volume: 0.23 },
      { frequency: 880, offset: 0.12, length: 0.32, volume: 0.23 },
      { frequency: 1108.73, offset: 0.27, length: 0.65, volume: 0.20 },
      { frequency: 1318.51, offset: 0.27, length: 0.68, volume: 0.13 },
    ];
    for (const note of notes) {
      for (const [ratio, strength] of [[1, 1], [2, 0.16]]) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const time = start + note.offset;
        const end = time + note.length;
        nodes.push({ oscillator, gain });
        oscillator.type = "sine";
        oscillator.frequency.value = note.frequency * ratio;
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.exponentialRampToValueAtTime(note.volume * strength, time + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, end);
        oscillator.connect(gain);
        gain.connect(master);
        oscillator.onended = () => {
          oscillator.disconnect();
          gain.disconnect();
          if (nodes.every((node) => node.ended || node.oscillator === oscillator)) {
            master.disconnect();
          }
          const node = nodes.find((node) => node.oscillator === oscillator);
          if (node) node.ended = true;
        };
        oscillator.start(time);
        oscillator.stop(end + 0.01);
      }
    }
    soundUntil = start + 1;
    return true;
  } catch {
    for (const { oscillator, gain } of nodes) {
      try { oscillator.stop(); } catch { /* Not started. */ }
      oscillator.disconnect();
      gain.disconnect();
    }
    master.disconnect();
    return false;
  }
}

function createFlowers() {
  return Array.from({ length: 36 }, (_, index) => ({
    id: index,
    symbol: FLOWERS[index % FLOWERS.length],
    left: `${Math.random() * 100}%`,
    delay: `${Math.random() * 0.8}s`,
    duration: `${2 + Math.random() * 1.5}s`,
    size: `${16 + Math.random() * 16}px`,
    rotation: `${Math.random() * 720 - 360}deg`,
    drift: `${Math.random() * 160 - 80}px`,
  }));
}

export default function PaymentCelebration({
  active = false,
  celebrationId,
  amount,
  title = "Payment Successful!",
  message = "Thank you for choosing ReserveDine.",
  duration = 4500,
}) {
  const [visible, setVisible] = useState(false);
  const [flowers, setFlowers] = useState([]);
  const [soundBlocked, setSoundBlocked] = useState(false);
  const [soundPlaying, setSoundPlaying] = useState(false);
  const seen = useRef(new Set());
  const generation = useRef(0);
  const soundTimer = useRef(null);
  const soundLock = useRef(false);

  useEffect(() => {
    const handleInteraction = (event) => {
      if (event.isTrusted) void unlockAudio();
    };
    const events = ["pointerdown", "pointerup", "touchend", "keydown", "click"];
    events.forEach((event) => window.addEventListener(event, handleInteraction, true));
    return () => events.forEach((event) => window.removeEventListener(event, handleInteraction, true));
  }, []);

  function resetSound() {
    generation.current += 1;
    window.clearTimeout(soundTimer.current);
    soundLock.current = false;
  }

  function finishSound(played, token) {
    if (generation.current !== token) return;
    setSoundBlocked(!played);
    if (played) {
      soundTimer.current = window.setTimeout(() => {
        if (generation.current !== token) return;
        soundLock.current = false;
        setSoundPlaying(false);
      }, CHIME_MS);
    } else {
      soundLock.current = false;
      setSoundPlaying(false);
    }
  }

  useEffect(() => {
    resetSound();
    setVisible(false);
    setSoundPlaying(false);
    setSoundBlocked(false);
    if (!active || !celebrationId) return;
    const key = `reservedine.celebration.${celebrationId}`;
    let alreadyCelebrated = seen.current.has(key);
    try {
      alreadyCelebrated ||= sessionStorage.getItem(key) === "true";
    } catch { /* Storage unavailable. */ }
    if (alreadyCelebrated) return;

    const token = generation.current;
    const timer = window.setTimeout(() => {
      seen.current.add(key);
      try { sessionStorage.setItem(key, "true"); } catch { /* Storage unavailable. */ }
      setFlowers(createFlowers());
      setVisible(true);
      soundLock.current = true;
      setSoundPlaying(true);
      // Never attempt to resume a suspended context automatically.
      finishSound(playSuccessSound(), token);
    }, 0);
    return () => {
      window.clearTimeout(timer);
      resetSound();
    };
  }, [active, celebrationId]);

  useEffect(() => {
    if (!visible) return;
    const delay = soundBlocked ? Math.max(duration, 8000) : duration;
    const timer = window.setTimeout(() => {
      resetSound();
      setVisible(false);
      setSoundPlaying(false);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [visible, duration, soundBlocked]);

  async function handlePlaySound() {
    if (soundLock.current) return;
    soundLock.current = true;
    setSoundPlaying(true);
    const token = generation.current;
    const ready = await prepareManualAudio();
    if (generation.current !== token) return;
    finishSound(ready && playSuccessSound(), token);
  }

  function dismiss() {
    resetSound();
    setVisible(false);
    setSoundPlaying(false);
  }

  if (!active || !visible) return null;
  const formattedAmount = typeof amount === "number" && Number.isFinite(amount)
    ? new Intl.NumberFormat("en-IN", {
        style: "currency", currency: "INR", minimumFractionDigits: 2,
      }).format(amount)
    : null;

  return (
    <div className="pc-overlay">
      <div className="pc-flowers" aria-hidden="true">
        {flowers.map((flower) => (
          <span key={flower.id} className="pc-flower" style={{
            left: flower.left,
            fontSize: flower.size,
            animationDelay: flower.delay,
            animationDuration: flower.duration,
            "--pc-rotation": flower.rotation,
            "--pc-drift": flower.drift,
          }}>{flower.symbol}</span>
        ))}
      </div>
      <div className="pc-card">
        <button type="button" className="pc-close" aria-label="Dismiss payment celebration" onClick={dismiss}>
          <X size={20} />
        </button>
        <div className="pc-success-icon">
          <CheckCircle2 size={58} strokeWidth={1.8} />
        </div>
        <div role="status" aria-live="polite">
          <span className="pc-eyebrow">PAYMENT CONFIRMED</span>
          <h2>{title}</h2>
          {formattedAmount && <div className="pc-amount">{formattedAmount}</div>}
          <p>{message}</p>
        </div>
        <button type="button" className="pc-sound-button" disabled={soundPlaying} onClick={handlePlaySound}>
          <Volume2 size={17} />
          {soundPlaying ? "Playing sound..." : "Play success sound"}
        </button>
        {soundBlocked && (
          <p role="status" style={{ fontSize: "12px", margin: "10px 0 0" }}>
            Tap Play success sound to hear the chime.
          </p>
        )}
      </div>
    </div>
  );
}
