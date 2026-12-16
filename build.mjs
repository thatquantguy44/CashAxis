import { build } from "esbuild";
import fs from "node:fs";
fs.mkdirSync("dist", { recursive: true });
const wasm = fs
  .readFileSync("node_modules/highs/build/highs.wasm")
  .toString("base64");
const out = await build({
  entryPoints: ["app.jsx"],
  bundle: true,
  write: false,
  minify: true,
  platform: "browser",
  external: ["node:*"],
  define: {
    WASM: JSON.stringify(wasm),
    "process.env.NODE_ENV": '"production"',
  },
});
const html =
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CashAxis | Money market optimizer</title><style>' +
  fs.readFileSync("style.css", "utf8") +
  ["trades", "groups", "diagnostics", "scenarios"]
    .map((name) => fs.readFileSync(name + ".css", "utf8"))
    .join("\n") +
  '</style><div id="root"></div><script>' +
  out.outputFiles[0].text.replaceAll(/<\/script/gi, "<\\/script") +
  "</script></html>";
fs.writeFileSync("dist/index.html", html);
