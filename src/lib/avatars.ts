export const AVATARS = [
  { id: "fox", emoji: "🦊", color: "#FAD7B5", label: "Räv" },
  { id: "pig", emoji: "🐷", color: "#F5C4D5", label: "Gris" },
  { id: "frog", emoji: "🐸", color: "#C9E7B5", label: "Groda" },
  { id: "chick", emoji: "🐥", color: "#F8E9A0", label: "Kyckling" },
  { id: "octopus", emoji: "🐙", color: "#DCC6ED", label: "Bläckfisk" },
  { id: "dolphin", emoji: "🐬", color: "#B8DFF4", label: "Delfin" },
  { id: "owl", emoji: "🦉", color: "#DCC9B5", label: "Uggla" },
  { id: "unicorn", emoji: "🦄", color: "#E8C9EF", label: "Enhörning" },
] as const;

export type AvatarId = (typeof AVATARS)[number]["id"];

export function findAvatar(id: string | null | undefined) {
  return AVATARS.find((avatar) => avatar.id === id);
}
