// Build the same Vite frontend for a single-module Worker deployment.
// Only files from Vite's public build enter the asset table.
import { build } from "esbuild";
import {
  readdir,
  readFile,
  mkdir,
  rename,
  rm,
  copyFile,
} from "node:fs/promises";
import { extname } from "node:path";
const mime = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html",
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".txt": "text/plain",
};
const files = {};
for (const f of await readdir("dist", {
  recursive: true,
  withFileTypes: true,
})) {
  if (!f.isFile()) continue;
  const path = (f.parentPath + "/" + f.name).replaceAll("\\", "/");
  const type = mime[extname(path)];
  if (!type) throw Error(path);
  const data = await readFile(path);
  files[path.slice(4)] = [type, data.toString("base64")];
}
if (!files["/index.html"]) throw Error("Missing Vite output");
await rm("dist", { recursive: true });
await mkdir("dist/.openai", { recursive: true });
await copyFile(".openai/hosting.json", "dist/.openai/hosting.json");
await build({
  entryPoints: ["worker/index.ts"],
  bundle: true,
  minify: true,
  format: "esm",
  target: "es2022",
  outfile: "dist/server/index.js",
  banner: { js: "const files=" + JSON.stringify(files) + ";" },
});
