// Bundle the local Blender export as a shared athlete and individually cacheable movements.
import { readFile, mkdir, writeFile, copyFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AnimationClip } from 'three';

const library = new URL('../../sports-animations/', import.meta.url);
const assets = new URL('../site/public/models/athlete/', import.meta.url);
const helpers = new URL('../site/src/scripts/athlete/', import.meta.url);
const raw = await readFile(new URL('build/push-up.glb', library));
const { animations } = await new GLTFLoader().parseAsync(
  raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length),
  '',
);
const { exercises } = await import(new URL('preview/variants.js', library));
const expected = new Set([
  'Burpee',
  ...Object.values(exercises).flatMap((e) => e.clips.map((c) => c.motion ?? c.id)),
]);
for (const clip of animations) expected.delete(clip.name);
if (expected.size) throw new Error('Missing animations: ' + [...expected].join(', '));

function chunk(bytes, tag, pad) {
  const size = (bytes.length + 3) & ~3;
  const data = Buffer.alloc(size + 8, pad);
  data.writeUInt32LE(size);
  data.write(tag, 4);
  bytes.copy(data, 8);
  return data;
}

function athlete() {
  const length = raw.readUInt32LE(12);
  const gltf = JSON.parse(raw.subarray(20, 20 + length));
  const binary = raw.subarray(28 + length);
  const accessors = [],
    views = [],
    parts = [];
  let offset = 0;
  const used = new Map(),
    copied = new Map();
  function view(index) {
    if (copied.has(index)) return copied.get(index);
    const item = gltf.bufferViews[index];
    const start = item.byteOffset ?? 0;
    copied.set(index, views.length);
    views.push({ ...item, byteOffset: offset });
    const data = Buffer.alloc((item.byteLength + 3) & ~3);
    binary.copy(data, 0, start, start + item.byteLength);
    parts.push(data);
    offset += data.length;
    return copied.get(index);
  }
  function keep(index) {
    if (used.has(index)) return used.get(index);
    const item = gltf.accessors[index];
    if (item.bufferView !== undefined) item.bufferView = view(item.bufferView);
    if (item.sparse)
      for (const part of [item.sparse.indices, item.sparse.values]) part.bufferView = view(part.bufferView);
    used.set(index, accessors.length);
    accessors.push(item);
    return used.get(index);
  }
  for (const mesh of gltf.meshes)
    for (const part of mesh.primitives) {
      if (part.indices !== undefined) part.indices = keep(part.indices);
      for (const map of [part.attributes, ...(part.targets ?? [])])
        for (const key of Object.keys(map)) map[key] = keep(map[key]);
    }
  for (const skin of gltf.skins) skin.inverseBindMatrices = keep(skin.inverseBindMatrices);
  for (const image of gltf.images ?? [])
    if (image.bufferView !== undefined) image.bufferView = view(image.bufferView);
  delete gltf.animations;
  gltf.accessors = accessors;
  gltf.bufferViews = views;
  gltf.buffers = [{ byteLength: offset }];
  const header = Buffer.from(raw.subarray(0, 12));
  const metadata = chunk(Buffer.from(JSON.stringify(gltf)), 'JSON', 32);
  const body = chunk(Buffer.concat(parts), 'BIN\0', 0);
  header.writeUInt32LE(header.length + metadata.length + body.length, 8);
  return Buffer.concat([header, metadata, body]);
}

await mkdir(assets, { recursive: true });
await mkdir(helpers, { recursive: true });
for (const file of ['anatomy.js', 'contacts.js', 'squat-gear.js', 'squat-knee.js', 'squats.js']) {
  await copyFile(new URL('preview/' + file, library), new URL(file, helpers));
}
await writeFile(new URL('model.glb.gz', assets), gzipSync(athlete()));
for (const clip of animations) {
  const data = AnimationClip.toJSON(clip.optimize());
  delete data.uuid;
  await writeFile(new URL(clip.name + '.json.gz', assets), gzipSync(JSON.stringify(data)));
}
console.log('Exported one athlete and', animations.length, 'motions.');
