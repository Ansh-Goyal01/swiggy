import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "esbuild";
const chunks = ".next/static/chunks";
const css = readdirSync(chunks)
  .filter((f) => f.endsWith(".css"))
  .map((f) => readFileSync(chunks + "/" + f, "utf8"))
  .sort((a, b) => Number(a.includes(".stage{")) - Number(b.includes(".stage{")))
  .join("\n")
  .replace(
    /url\(\.\.\/media\/([\w.-]+\.woff2)\)/g,
    (_, f) =>
      "url(data:font/woff2;base64," +
      readFileSync(".next/static/media/" + f).toString("base64") +
      ")",
  );
const fonts = [...css.matchAll(/\.([\w]+_variable)\{/g)]
  .map((x) => x[1])
  .join(" ");
if (!fonts || !css.includes(".stage{"))
  throw Error("Run pnpm build before bundling the demo.");
const result = await build({
  entryPoints: ["scripts/offline/main.tsx"],
  bundle: true,
  write: false,
  format: "iife",
  jsx: "automatic",
  minify: true,
  target: "es2022",
  define: { "process.env.NODE_ENV": '"production"' },
  alias: { "@/lib/platform": resolve("scripts/offline/platform.ts") },
  loader: {
    ".css": "empty",
    ".webp": "dataurl",
    ".jpg": "dataurl",
    ".png": "dataurl",
  },
  plugins: [
    {
      name: "portable-react",
      setup(api) {
        api.onResolve({ filter: /^next\/(dynamic|image)$/ }, (args) => ({
          path: args.path,
          namespace: "portable",
        }));
        api.onLoad({ filter: /.*/, namespace: "portable" }, ({ path }) => ({
          loader: "jsx",
          resolveDir: process.cwd(),
          contents:
            path === "next/image"
              ? 'import art from "./public/evening.webp";export default function Image(props){return <img {...props} src={props.src==="/evening.webp"?art:props.src}/>}'
              : 'import {lazy,Suspense} from "react";export default function dynamic(load){const Component=lazy(async()=>{const m=await load();return {default:m.default??m}});return props=><Suspense fallback={null}><Component {...props}/></Suspense>}',
        }));
      },
    },
  ],
});
const js = result.outputFiles[0].text.replaceAll("</script", "<\\/script");
mkdirSync("dist", { recursive: true });
writeFileSync(
  "dist/Swiggy-Batch-Offline.html",
  `<!doctype html><html lang="en" class="${fonts}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="referrer" content="no-referrer"><title>Batch · Offline Replay</title>
<style>${css}</style></head><body><div id="app">Download this file and open it in Chrome, Edge or Safari to start the interactive demo.</div><script>${js}</script></body></html>`,
);
