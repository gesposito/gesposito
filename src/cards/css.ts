// ui-sdk's stylesheet styles every component it ships. A card is an image that
// carries its own styles, so each one takes only the rules of the parts it
// renders, and the tokens those rules use.

interface Rule {
  prelude: string;
  block: string;
}

/** Where the string or comment that starts at `i` ends, or `i` when none starts there. */
function skip(css: string, i: number): number {
  const char = css[i];
  if (char === "/" && css[i + 1] === "*") {
    const end = css.indexOf("*/", i + 2);
    return end < 0 ? css.length : end + 2;
  }
  if (char === '"' || char === "'") {
    let j = i + 1;
    while (j < css.length && css[j] !== char) j += css[j] === "\\" ? 2 : 1;
    return j + 1;
  }
  return i;
}

/** The rules at the top of a block: what comes before each `{`, and what is inside. */
export function topLevelRules(css: string): Rule[] {
  const rules: Rule[] = [];
  let depth = 0;
  let start = 0;
  let open = 0;
  for (let i = 0; i < css.length; i++) {
    const after = skip(css, i);
    if (after !== i) {
      // A comment between two rules belongs to neither.
      if (depth === 0 && css[i] === "/") start = after;
      i = after - 1;
      continue;
    }
    if (css[i] === "{") {
      if (depth === 0) open = i;
      depth++;
    } else if (css[i] === "}") {
      depth--;
      if (depth === 0) {
        rules.push({
          prelude: css.slice(start, open).trim(),
          block: css.slice(open + 1, i),
        });
        start = i + 1;
      }
    }
  }
  return rules;
}

/** The declarations of a block without nested rules, split where a `;` ends one. */
function declarations(block: string): string[] {
  const list: string[] = [];
  let start = 0;
  for (let i = 0; i < block.length; i++) {
    const after = skip(block, i);
    if (after !== i) {
      i = after - 1;
    } else if (block[i] === ";") {
      list.push(block.slice(start, i).trim());
      start = i + 1;
    }
  }
  return list.filter(Boolean);
}

const classesIn = (text: string) =>
  new Set(
    [...text.matchAll(/\.(-?[a-zA-Z_][\w-]*)/g)].map((m) => m[1] as string),
  );

/**
 * The rules of the cards' own CSS that `html` can match: a selector stays when
 * the markup has every class and every `data-slot` it names.
 */
export function prune(css: string, html: string): string {
  const classes = new Set(
    [...html.matchAll(/class="([^"]*)"/g)].flatMap((m) =>
      (m[1] as string).split(/\s+/),
    ),
  );
  const slots = slotsIn(html);
  const live = (selector: string) =>
    [...classesIn(selector.replace(/"[^"]*"/g, ""))].every((name) =>
      classes.has(name),
    ) && [...slotsIn(selector)].every((slot) => slots.has(slot));
  return topLevelRules(css)
    .filter((rule) => rule.prelude.split(",").some(live))
    .map((rule) => `${rule.prelude} {${rule.block.replace(/\s+/g, " ")}}`)
    .join("\n");
}

const slotsIn = (text: string) =>
  new Set(
    [...text.matchAll(/data-slot="([^"]+)"/g)].map((m) => m[1] as string),
  );

const tokensIn = (text: string) =>
  [...text.matchAll(/var\((--[\w-]+)/g)].map((m) => m[1] as string);

/**
 * The part of ui-sdk's stylesheet that `html` needs: the rules that name one of
 * its `data-slot`s, and the tokens they use. `own` is the card's own CSS, whose
 * tokens are kept too.
 */
export function shake(css: string, html: string, own = ""): string {
  const layer = topLevelRules(css).find((rule) =>
    rule.prelude.startsWith("@layer"),
  );
  if (!layer)
    throw new Error("ui-sdk's stylesheet is not the one layer it used to be");
  const used = slotsIn(html);
  const rules = topLevelRules(layer.block);
  const root = rules.find((rule) => rule.prelude.startsWith(":where(:root"));
  const kept = rules.filter(
    (rule) =>
      !rule.prelude.startsWith("@") &&
      [...slotsIn(rule.prelude)].some((s) => used.has(s)),
  );

  // Tokens refer to other tokens: follow them until nothing new turns up.
  const tokens = new Map<string, string>();
  for (const declaration of root ? declarations(root.block) : []) {
    const colon = declaration.indexOf(":");
    const name = declaration.slice(0, colon).trim();
    if (name.startsWith("--"))
      tokens.set(name, declaration.slice(colon + 1).trim());
  }
  const needed = new Set<string>();
  const queue = tokensIn(kept.map((rule) => rule.block).join("\n") + own);
  for (let name = queue.pop(); name; name = queue.pop()) {
    const value = tokens.get(name);
    if (value === undefined || needed.has(name)) continue;
    needed.add(name);
    queue.push(...tokensIn(value));
  }

  const squeeze = (text: string) => text.replace(/\s+/g, " ").trim();
  const lines = [...tokens]
    .filter(([name]) => needed.has(name))
    .map(([name, value]) => `${name}: ${squeeze(value)};`);
  const out = lines.length ? [`${root?.prelude} { ${lines.join(" ")} }`] : [];
  for (const rule of kept)
    out.push(`${squeeze(rule.prelude)} { ${squeeze(rule.block)} }`);
  return `@layer ui-sdk {\n${out.join("\n")}\n}`;
}
