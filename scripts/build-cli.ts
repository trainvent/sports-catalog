import { SITE_ORIGIN } from "../lib/config.ts";
import { build } from "esbuild";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const dir = "cli-dist";
const file = "sports-plan.cjs";
const manifest = {
  name: "sports-plan",
  version: "0.1.0",
  description: "Build a training plan and diary from an XLSX workbook using the Sports Catalog.",
  homepage: SITE_ORIGIN + "/en/export/#plan",
  license: "MIT",
  engines: {node: ">=24"},
  bin: {"sports-plan": file},
  files: [file],
};
const licenses = await Promise.all([".", "node_modules/@xmldom/xmldom", "node_modules/fflate"]
  .map(async path => path + "\n" + await readFile(path + "/LICENSE", "utf8")));
const result = await build({
  entryPoints: ["scripts/sports-plan.ts"], platform: "node", target: "node24",
  bundle: true, minify: true, write: false, metafile: true, format: "cjs",
  banner: {js: "#!/usr/bin/env node\n/*\n" + licenses.join("\n") + "\n*/"},
});
const inputs = Object.values(result.metafile.outputs).flatMap(o => Object.entries(o.inputs));
for (const [path, info] of inputs) {
  if (info.bytesInOutput && /^(data|releases|dist)\//.test(path))
    throw new Error("Unexpected catalog data in CLI: " + path);
}
const bytes = result.outputFiles[0]!.contents;
await mkdir(dir, {recursive: true});
await writeFile(dir + "/" + file, bytes, {mode: 0o755});
await writeFile(dir + "/" + file + ".sha256", createHash("sha256").update(bytes).digest("hex") + "  " + file + "\n");
const guide = await readFile("docs/dev/sports-plan-cli.md", "utf8");
const boundary = guide.indexOf("\n## Prepare a release");
if (boundary < 0) throw new Error("Missing public CLI guide boundary.");
await writeFile(dir + "/package.json", JSON.stringify(manifest, null, 2) + "\n");
await writeFile(dir + "/README.md", guide.slice(0, boundary));
await writeFile(dir + "/LICENSE", await readFile("LICENSE"));
console.log(file, bytes.length, "bytes");
