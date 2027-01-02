// A card is HTML and CSS, rendered once to a string and put in an SVG so that a
// README can show it as an image. Nothing runs in it: what ui-sdk's parts would
// do in a page (keys, focus) is gone, their markup and their looks remain.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { attr } from "../format.ts";
import { prune, shake } from "./css.ts";
import { STYLES } from "./styles.ts";
import type { Theme } from "./theme.ts";

let webCss: string | undefined;
const uiSdkCss = () =>
  (webCss ??= readFileSync(fileURLToPath(import.meta.resolve("@ui-sdk/core/web.css")), "utf8"));

let figuresFace: string | undefined;
// A browser takes the large numbers from whatever serif the system has, and the
// digits of Georgia, which is what Windows has, are uneven. So a card that has
// such numbers carries the digits of Charis SIL, and looks the same everywhere.
const figures = () =>
  (figuresFace ??= `@font-face { font-family: "Card Figures"; font-weight: 400; src: url(data:font/woff2;base64,${readFileSync(
    fileURLToPath(new URL("./fonts/figures.woff2", import.meta.url)),
  ).toString("base64")}) format("woff2"); }`);

export interface CardOptions {
  /** The class its styles hang from. */
  className: string;
  width: number;
  height: number;
  theme: Theme;
  /** What the card says, for whoever cannot see it. */
  label: string;
}

/** ui-sdk's tokens, set to the colours of the theme. */
function tokens(theme: Theme, css: string): string {
  const values: Record<string, string> = {
    "color-scheme": theme.name,
    "--ui-background": theme.surface,
    "--ui-foreground": theme.text,
    "--ui-muted": theme.track,
    "--ui-muted-foreground": theme.muted,
    "--ui-border": theme.line,
    "--ui-primary": theme.public,
    "--ui-radius": "6px",
    "--edge": theme.edge,
    "--public": theme.public,
    "--private": theme.private,
    ...Object.fromEntries(theme.ramp.map((colour, i) => [`--heat-${i + 1}`, colour])),
    // Only in the cards that use them.
    ...Object.fromEntries(
      theme.series
        .map((colour, i) => [`--series-${i + 1}`, colour] as const)
        .filter(([name]) => css.includes(`var(${name})`)),
    ),
  };
  const body = Object.entries(values).map(([name, value]) => `${name}: ${value};`);
  return `.card { ${body.join(" ")} }`;
}

const xml = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");

export function renderCard(node: ReactNode, options: CardOptions): string {
  const { className, width, height, theme, label } = options;
  const html = renderToStaticMarkup(node);
  // The root is not in the markup of the node, and its classes count.
  const own = prune(STYLES, `<div class="card ${className}">${html}`);
  const faces = own.includes("var(--serif)") ? [figures()] : [];
  const css = [...faces, shake(uiSdkCss(), html, own), tokens(theme, own), own].join("\n");
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${attr(label)}">`,
    `<title>${xml(label)}</title>`,
    `<foreignObject x="0" y="0" width="${width}" height="${height}">`,
    `<div xmlns="http://www.w3.org/1999/xhtml" class="card ${className}" style="width:${width}px;height:${height}px">`,
    `<style><![CDATA[\n${css}\n]]></style>`,
    html,
    "</div>",
    "</foreignObject>",
    "</svg>",
    "",
  ].join("\n");
}
