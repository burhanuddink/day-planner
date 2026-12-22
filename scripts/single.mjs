// Builds dist/planner.html: the whole planner in one file that opens
// by double click. Run after `npm run build` (it reuses Next's compiled CSS).
//   node scripts/single.mjs
import { build } from "esbuild";
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const chunks = join(root, ".next/static/chunks");
const media = join(root, ".next/static/media");

// 1. CSS from the Next build, with the fonts inlined so it works offline
const cssFile = readdirSync(chunks).find((f) => f.endsWith(".css"));
let css = readFileSync(join(chunks, cssFile), "utf8");
css = css.replace(/url\(\.\.\/media\/([^)]+)\)/g, (_, f) => `url(data:font/woff2;base64,${readFileSync(join(media, f)).toString("base64")})`);
// next/font gives the body a hashed class that sets --font-dl and --font-dl-display; find those classes
const varClasses = [...css.matchAll(/\.([A-Za-z0-9_-]+)\{--font-dl(-display)?:/g)].map((m) => m[1]);

// 2. The app, bundled
const out = await build({
  entryPoints: [join(root, "src/single/entry.tsx")],
  bundle: true,
  minify: !process.env.DEBUG,
  format: "iife",
  target: "es2020",
  write: false,
  jsx: "automatic",
  alias: { "@": join(root, "src") },
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "error",
});
const js = out.outputFiles[0].text.replace(/<\/script/gi, "<\\/script");

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#3451e8">
<title>Day Planner</title>${process.env.PAGES ? '\n<link rel="manifest" href="manifest.webmanifest">\n<link rel="icon" href="icon.svg">\n<link rel="apple-touch-icon" href="apple-touch-icon.png">\n<meta name="apple-mobile-web-app-capable" content="yes">\n<meta name="mobile-web-app-capable" content="yes">\n<meta name="apple-mobile-web-app-title" content="Planner">\n<meta name="apple-mobile-web-app-status-bar-style" content="default">' : ""}
<style>${css}</style>
</head>
<body class="dl ${varClasses.join(" ")}">
<div id="root" class="fixed inset-0 overflow-hidden"></div>
<script>${js}</script>${process.env.PAGES ? `\n<script>if (location.protocol === "https:" && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");</script>` : ""}
</body>
</html>`;
mkdirSync(join(root, "dist"), { recursive: true });
if (process.env.PAGES) {
  // the GitHub Pages site: index.html plus the files that let it install and open offline
  mkdirSync(join(root, "_site"), { recursive: true });
  writeFileSync(join(root, "_site/index.html"), html);
  for (const f of ["manifest.webmanifest", "sw.js", "icon.svg", "apple-touch-icon.png", "icon-192.png", "icon-512.png"]) writeFileSync(join(root, "_site", f), readFileSync(join(root, "web", f)));
  writeFileSync(join(root, "_site/.nojekyll"), "");
}
writeFileSync(join(root, "dist/planner.html"), html);
console.log("dist/planner.html", Math.round(html.length / 1024), "KB; font classes:", varClasses.join(","));
