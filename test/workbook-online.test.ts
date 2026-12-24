import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import { readWorkbookCatalog } from "../lib/workbook/online.ts";
import { API_BASE, API_VERSION, SCHEMA_VERSION } from "../lib/config.ts";

const messages = {invalidSnapshot: "invalid", fetchFailed: "offline"};
const release = "9.8.7";
const catalog = JSON.stringify({release, apiVersion: API_VERSION, schemaVersion: SCHEMA_VERSION,
  exercises: [], setups: [], variants: [], sportsAssumptions: {}});
const file = {path: API_BASE + "/catalog.json", bytes: catalog.length,
  sha256: createHash("sha256").update(catalog).digest("hex")};
const manifest = {release, schemaVersion: SCHEMA_VERSION, files: [file]};
it("uses the current manifest on every invocation and requests only public assets", async () => {
  const paths: string[] = [];
  const get = async (path: string) => {
    paths.push(path);
    return path === file.path ? new Response(catalog) : Response.json(manifest);
  };
  for (let i=0; i<2; i++)
    expect((await readWorkbookCatalog(get, messages)).catalog.release).toBe(release);
  const pair = [API_BASE + "/manifest.json", file.path];
  expect(paths).toEqual([...pair, ...pair]);
});
it("rejects mismatched or oversized content without falling back to cached data", async () => {
  for (const body of [catalog.replace(release,"1.2.3"),catalog+" "]) {
    const get = async (path: string) => path === file.path ? new Response(body) : Response.json(manifest);
    await expect(readWorkbookCatalog(get, messages)).rejects.toThrow("invalid");
  }
  await expect(readWorkbookCatalog(async () => new Response(null,{status:503}), messages)).rejects.toThrow("offline");
});
