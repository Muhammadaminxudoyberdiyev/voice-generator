// Oxirgi audio sessionStorage'da saqlanadi.
// Sahifa yangilansa ham qoladi, tab yopilsa o'chadi.

const STORAGE_KEY = "ovoz:audio";

export function loadStoredAudio(): string | null {
  try {
    const value = window.sessionStorage.getItem(STORAGE_KEY);
    return value && value.startsWith("data:audio/") ? value : null;
  } catch {
    return null;
  }
}

export function saveStoredAudio(dataUrl: string): void {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, dataUrl);
  } catch {
    // Xotira to'lgan bo'lsa, audio faqat joriy sahifada ishlaydi.
  }
}

export function clearStoredAudio(): void {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY);
  } catch {
    // e'tiborsiz qoldiramiz
  }
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Audio o'qilmadi"));
    reader.readAsDataURL(blob);
  });
}
