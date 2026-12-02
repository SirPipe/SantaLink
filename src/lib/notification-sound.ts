let context: AudioContext | null = null;

/** A short synthesized bell motif. It avoids shipping an audio asset and only plays after opt-in. */
export async function playChristmasNotificationSound() {
  if (typeof window === "undefined") return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;

  context ??= new AudioContextClass();
  if (context.state === "suspended") await context.resume();

  const startAt = context.currentTime;
  [783.99, 987.77, 1174.66].forEach((frequency, index) => {
    const oscillator = context!.createOscillator();
    const gain = context!.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, startAt + index * 0.13);
    gain.gain.exponentialRampToValueAtTime(
      0.11,
      startAt + index * 0.13 + 0.015,
    );
    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      startAt + index * 0.13 + 0.3,
    );
    oscillator.connect(gain).connect(context!.destination);
    oscillator.start(startAt + index * 0.13);
    oscillator.stop(startAt + index * 0.13 + 0.32);
  });
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext;
  }
}
