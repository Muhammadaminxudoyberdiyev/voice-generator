import type { Voice } from "@/types/api";

const NEURAL_SUFFIX = /(?:Multilingual)?Neural$/i;

/**
 * Ovoz nomini ko'rinadigan ko'rinishga keltiradi:
 * "uz-UZ-MadinaNeural" -> "Madina".
 */
export function voiceDisplayName(voice: Pick<Voice, "name" | "locale">): string {
  let name = voice.name;
  if (name.startsWith(`${voice.locale}-`)) {
    name = name.slice(voice.locale.length + 1);
  }
  name = name.replace(NEURAL_SUFFIX, "");
  name = name.replace(/([a-z])([A-Z])/g, "$1 $2");
  return name || voice.name;
}

export function genderLabel(gender: string): string {
  if (gender === "Female") return "ayol";
  if (gender === "Male") return "erkak";
  return gender.toLowerCase();
}
