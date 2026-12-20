import { describe, expect, test } from "bun:test";

import { prune, shake, topLevelRules } from "../src/cards/css.ts";

const sheet = `@layer ui-sdk {
  :where(:root, :host) {
    --ui-muted: light-dark(#eee, #222);
    --ui-primary: var(--ui-foreground);
    --ui-foreground: black;
    --ui-icon: url("data:image/svg+xml,%3Csvg%3E;{}%3C/svg%3E");
    --ui-unused: red;
  }

  /* A comment with a { brace. */
  :is([data-slot="progress-track"], [data-slot="meter-track"]) {
    background: var(--ui-muted);

    &[data-wide] { height: 1rem; }
  }

  [data-slot="meter-indicator"] { background: var(--ui-primary); }

  [data-slot="button"] { background-image: var(--ui-icon); }

  a { color: red; }

  @media (pointer: coarse) {
    [data-slot="meter-track"] { height: 2rem; }
  }
}`;

describe("topLevelRules", () => {
  test("braces in strings and comments do not count", () => {
    const rules = topLevelRules(
      `a { content: "}"; } /* { */ b { c { d: e; } }`,
    );
    expect(rules.map((rule) => rule.prelude)).toEqual(["a", "b"]);
    expect(rules[1]?.block.trim()).toBe("c { d: e; }");
  });
});

describe("shake", () => {
  const html =
    '<div data-slot="meter-track"><div data-slot="meter-indicator"></div></div>';
  const out = shake(sheet, html);

  test("keeps the rules of the parts in the markup, nested ones included", () => {
    expect(out).toContain(
      '[data-slot="meter-track"]) { background: var(--ui-muted);',
    );
    expect(out).toContain("&[data-wide] { height: 1rem; }");
    expect(out).toContain(
      '[data-slot="meter-indicator"] { background: var(--ui-primary); }',
    );
  });

  test("drops the rules of other parts, of plain elements, and of media queries", () => {
    expect(out).not.toContain("button");
    expect(out).not.toContain("a { color");
    expect(out).not.toContain("@media");
  });

  test("keeps the tokens in use, and the tokens those refer to", () => {
    expect(out).toContain("--ui-muted: light-dark(#eee, #222);");
    expect(out).toContain("--ui-primary: var(--ui-foreground);");
    expect(out).toContain("--ui-foreground: black;");
    expect(out).not.toContain("--ui-unused");
    expect(out).not.toContain("--ui-icon");
  });

  test("keeps the tokens the card's own CSS uses", () => {
    expect(shake(sheet, "", ".x { color: var(--ui-unused); }")).toContain(
      "--ui-unused: red;",
    );
  });

  test("stays in its layer, so that the card's own CSS wins", () => {
    expect(out.startsWith("@layer ui-sdk {")).toBe(true);
  });

  test("says so when the stylesheet is no longer one layer", () => {
    expect(() => shake("a { color: red; }", html)).toThrow("not the one layer");
  });
});

describe("prune", () => {
  const own = `
.card { color: black; }
b { font-weight: 600; }
.year .figure { margin: 0; }
.heat .h1, .scale .h1 { background: blue; }
.split [data-slot="meter-track"] { height: 8px; }
[data-slot="avatar"] { position: static; }
`;

  test("a rule stays when the markup has every class and part it names", () => {
    const out = prune(
      own,
      '<div class="card year"><p class="figure">1</p><i class="scale h1"></i>',
    );
    expect(out).toContain(".card {");
    expect(out).toContain("b {");
    expect(out).toContain(".year .figure {");
    expect(out).toContain(".heat .h1, .scale .h1 {");
    expect(out).not.toContain("meter-track");
    expect(out).not.toContain("avatar");
  });

  test("parts count like classes", () => {
    const out = prune(own, '<div class="split"><div data-slot="meter-track">');
    expect(out).toContain('.split [data-slot="meter-track"]');
  });
});
