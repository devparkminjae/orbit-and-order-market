export function countryFlag(country: string | null | undefined): string {
  const code = country?.toUpperCase();
  if (!code || !/^[A-Z]{2}$/.test(code) || code === "XX") return "🌐";
  return Array.from(code, (letter) => String.fromCodePoint(127397 + letter.charCodeAt(0))).join("");
}