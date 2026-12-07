const ZIP = { local: 0x04034b50, directory: 0x02014b50, end: 0x06054b50, version: 20, utf8: 0x0800, date: 0x0021 } as const;
const encoder = new TextEncoder();
const CRC_POLYNOMIAL = 0xedb88320;
const crcTable = Uint32Array.from({ length: 256 }, (_, value) => {
  for (let bit = 0; bit < 8; bit++) value = value & 1 ? CRC_POLYNOMIAL ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let value = 0xffffffff;
  for (const byte of bytes) value = crcTable[(value ^ byte) & 255]! ^ (value >>> 8);
  return (value ^ 0xffffffff) >>> 0;
}

/** ZIP STORE keeps generation deterministic and browser-local without a compression dependency. */
export function zipFiles(files: Record<string, string>): Uint8Array {
  const entries = Object.entries(files).map(([name, text]) => ({ name: encoder.encode(name), bytes: encoder.encode(text), offset: 0, crc: 0 }));
  const payloadSize = entries.reduce((sum, entry) => sum + 30 + entry.name.length + entry.bytes.length, 0);
  const directorySize = entries.reduce((sum, entry) => sum + 46 + entry.name.length, 0);
  const output = new Uint8Array(payloadSize + directorySize + 22);
  const view = new DataView(output.buffer);
  let offset = 0;
  for (const entry of entries) {
    entry.offset = offset;
    entry.crc = crc32(entry.bytes);
    view.setUint32(offset, ZIP.local, true);
    view.setUint16(offset + 4, ZIP.version, true);
    view.setUint16(offset + 6, ZIP.utf8, true);
    view.setUint16(offset + 12, ZIP.date, true);
    view.setUint32(offset + 14, entry.crc, true);
    view.setUint32(offset + 18, entry.bytes.length, true);
    view.setUint32(offset + 22, entry.bytes.length, true);
    view.setUint16(offset + 26, entry.name.length, true);
    output.set(entry.name, offset + 30);
    output.set(entry.bytes, offset + 30 + entry.name.length);
    offset += 30 + entry.name.length + entry.bytes.length;
  }
  for (const entry of entries) {
    view.setUint32(offset, ZIP.directory, true);
    view.setUint16(offset + 4, ZIP.version, true);
    view.setUint16(offset + 6, ZIP.version, true);
    view.setUint16(offset + 8, ZIP.utf8, true);
    view.setUint16(offset + 14, ZIP.date, true);
    view.setUint32(offset + 16, entry.crc, true);
    view.setUint32(offset + 20, entry.bytes.length, true);
    view.setUint32(offset + 24, entry.bytes.length, true);
    view.setUint16(offset + 28, entry.name.length, true);
    view.setUint32(offset + 42, entry.offset, true);
    output.set(entry.name, offset + 46);
    offset += 46 + entry.name.length;
  }
  view.setUint32(offset, ZIP.end, true);
  view.setUint16(offset + 8, entries.length, true);
  view.setUint16(offset + 10, entries.length, true);
  view.setUint32(offset + 12, directorySize, true);
  view.setUint32(offset + 16, payloadSize, true);
  return output;
}
