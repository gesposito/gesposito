/** A glob where `*` matches any run of characters, case ignored. */
export function globToRegex(pattern: string): RegExp {
  const source = pattern
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*");
  return new RegExp(`^${source}$`, "i");
}

/** Escapes text for inline markdown, leaving `code spans` as they are. */
export function esc(text: string | null | undefined): string {
  return (text ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .split(/(`[^`]*`)/)
    .map((part, i) =>
      i % 2 ? part : part.replace(/</g, "&lt;").replace(/[[\]|*]/g, "\\$&"),
    )
    .join("");
}

/** Cuts at a word boundary and adds an ellipsis. A max of 0 means no limit. */
export function truncate(text: string | null | undefined, max: number): string {
  const clean = (text ?? "").replace(/\s+/g, " ").trim();
  if (!max || clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const at = cut.lastIndexOf(" ");
  return `${(at > max * 0.6 ? cut.slice(0, at) : cut).replace(/[\s.,;:(-]+$/, "")}…`;
}

/** 950, 1.2k, 28k: rounded so that a few new stars do not change the page. */
export function count(n: number): string {
  if (n >= 10000) return `${Math.round(n / 1000)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

export const stars = (n: number) => `★ ${count(n)}`;

/**
 * As `count` writes it, in words, for a label: "28 thousand stars". The exact
 * number would change the image every day while the card shows the same.
 */
export const counted = (n: number, one: string, many = `${one}s`) =>
  n >= 1000
    ? `${count(n).slice(0, -1)} thousand ${many}`
    : plural(n, one, many);

export const number = (n: number) => n.toLocaleString("en-US");

export const plural = (n: number, one: string, many = `${one}s`) =>
  `${number(n)} ${n === 1 ? one : many}`;

/** "Dec 7", with the year added when it is not the current one. */
export function date(iso: string, now: Date): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: d.getUTCFullYear() === now.getUTCFullYear() ? undefined : "numeric",
    timeZone: "UTC",
  });
}

export const daysBefore = (now: Date, days: number) =>
  new Date(now.getTime() - days * 86400000);

/** Small print after a line: language, stars, a date. */
export const sub = (parts: string[]) =>
  parts.length ? ` <sub>${parts.join(" · ")}</sub>` : "";

const entities = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Escapes text for an HTML block, where markdown is not read: `code` becomes <code>. */
export function html(text: string | null | undefined): string {
  return (text ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .split(/(`[^`]*`)/)
    .map((part, i) =>
      i % 2 ? `<code>${entities(part.slice(1, -1))}</code>` : entities(part),
    )
    .join("");
}

/** Escapes a value for a double-quoted attribute. */
export const attr = (text: string) => entities(text).replace(/"/g, "&quot;");

/** A file name for a language: "Objective-C" gives "objective-c", "C++" gives "cpp". */
export const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/\+/g, "p")
    .replace(/#/g, "sharp")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
