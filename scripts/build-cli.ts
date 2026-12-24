import { build } from "esbuild";
import { readFile, mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const dir = "cli-dist";
const file = "sports-plan.cjs";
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
console.log(file, bytes.length, "bytes");
