const STORAGE_KEY = "ml-msg-sound-muted";
const EVENT_NAME = "ml-msg-sound-change";
const SOUND_URL = "/sounds/message-notification.mp3";

let cachedAudio: HTMLAudioElement | null = null;

export function isMessageSoundMuted(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setMessageSoundMuted(muted: boolean) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, muted ? "1" : "0");
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: { muted } }));
  } catch {}
}

export function subscribeMessageSoundChange(cb: (muted: boolean) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (ev: Event) => {
    const custom = ev as CustomEvent<{ muted?: boolean }>;
    cb(typeof custom.detail?.muted === "boolean" ? custom.detail.muted : isMessageSoundMuted());
  };
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}

export function playMessageNotificationSound(opts?: { force?: boolean }) {
  if (typeof window === "undefined") return;
  if (!opts?.force && isMessageSoundMuted()) return;
  try {
    if (!cachedAudio) {
      cachedAudio = new Audio(SOUND_URL);
      cachedAudio.preload = "auto";
    }
    cachedAudio.volume = 0.75;
    cachedAudio.currentTime = 0;
    const p = cachedAudio.play();
    if (p && typeof p.catch === "function") {
      p.catch(() => {});
    }
  } catch {}
}
