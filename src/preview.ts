// Renders a markdown file the way GitHub does and writes it to .preview/.
//
//   bun preview                     README.md, opened in the browser
//   bun preview reviews/2026.md     any other file
//   bun src/preview.ts              write the file without opening it
//
// A link to a file of this repository on GitHub leads to the preview of the
// file here, so that the page can be followed before any of it is published.

import { existsSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const args = Bun.argv.slice(2);
const file = args.find((arg) => !arg.startsWith("--")) ?? "README.md";

const name = (path: string) => `${basename(path, ".md")}.html`;

async function markdown(path: string): Promise<string> {
  const text = await Bun.file(resolve(root, path)).text();
  const proc = Bun.spawn(["gh", "api", "markdown", "--input", "-"], {
    stdin: Buffer.from(JSON.stringify({ text, mode: "gfm" })),
    stdout: "pipe",
    stderr: "inherit",
  });
  const html = await new Response(proc.stdout).text();
  if ((await proc.exited) !== 0)
    throw new Error(`gh api markdown exited with ${proc.exitCode}`);
  return html;
}

const page = (path: string, body: string) => `<!doctype html>
<meta charset="utf-8">
<title>${path}</title>
<base href="${join("..", dirname(path))}/">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/github-markdown-css@5/github-markdown.min.css">
<style>
  body { margin: 0; padding: 32px 16px; background: #f6f8fa; }
  .frame { max-width: 894px; margin: 0 auto; border: 1px solid #d1d9e0; border-radius: 6px; background: #fff; }
  /* On the profile page the README has a column of 296px and a gap beside it. */
  @media (min-width: 1012px) { .frame.profile { max-width: min(894px, calc(100vw - 386px)); } }
  .path { padding: 16px 24px 0; font: 12px ui-monospace, SFMono-Regular, Menlo, monospace; color: #59636e; }
  .markdown-body { padding: 16px 24px 24px; background: transparent; }
  @media (prefers-color-scheme: dark) {
    body { background: #010409; }
    .frame { border-color: #3d444d; background: #0d1117; }
    .path { color: #9198a1; }
  }
</style>
<div class="frame${path === "README.md" ? " profile" : ""}">
  <div class="path">${path}</div>
  <article class="markdown-body">${body}</article>
</div>
`;

/** The files of this repository that the page links to on GitHub, and that are here. */
const LINK =
  /href="https:\/\/github\.com\/[^/"]+\/[^/"]+\/blob\/HEAD\/([^"#?]+\.md)"/g;

async function write(path: string, follow: boolean): Promise<string> {
  let body = await markdown(path);
  const linked = [
    ...new Set([...body.matchAll(LINK)].map((m) => m[1] as string)),
  ].filter((target) => existsSync(resolve(root, target)));
  // Addresses are read from the folder of the file, as GitHub reads them.
  const here = relative(dirname(path), join(".preview"));
  body = body.replace(LINK, (whole, target: string) =>
    linked.includes(target) ? `href="${join(here, name(target))}"` : whole,
  );
  if (follow) await Promise.all(linked.map((target) => write(target, false)));
  const out = join(root, ".preview", name(path));
  await Bun.write(out, page(path, body));
  return out;
}

const out = await write(file, true);
console.log(out);

if (args.includes("--open")) {
  Bun.spawnSync([process.platform === "darwin" ? "open" : "xdg-open", out]);
}
