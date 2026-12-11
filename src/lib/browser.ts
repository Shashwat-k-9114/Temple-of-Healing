"use client";
/** Small browser helpers kept outside components so render logic stays pure. */
export function setClientCookie(name: string, value: string, maxAgeSec = 31_536_000) {
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAgeSec}; samesite=lax`;
}
export function setDocumentLang(lang: string) {
  document.documentElement.lang = lang;
}
const noopSubscribe = () => () => {};
export { noopSubscribe };
export const supportsSpeechSynthesis = () => typeof window !== "undefined" && "speechSynthesis" in window;
export const supportsSpeechRecognition = () => typeof window !== "undefined" && Boolean((window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition || (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition);
export const supportsMediaRecorder = () => typeof window !== "undefined" && "MediaRecorder" in window && Boolean(navigator.mediaDevices?.getUserMedia);
