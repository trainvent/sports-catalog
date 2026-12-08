import { Inflate, strFromU8 } from "fflate";
export const XLSX_LIMITS = {
  compressed: 16 * 1024 * 1024,
  expanded: 64 * 1024 * 1024,
  part: 24 * 1024 * 1024,
  parts: 2000,
  cells: 500000,
  rows: 50002,
  columns: 256,
} as const;
function crc32(data: Uint8Array): number {
  let c = -1;
  for (const b of data) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (-(c & 1) & 0xedb88320);
  }
  return (c ^ -1) >>> 0;
}

/** Validate sizes before inflating, and bound actual output even if ZIP sizes lie. */
export function unpack(bytes: Uint8Array): Record<string, Uint8Array> {
  if (bytes.length > XLSX_LIMITS.compressed || bytes.length < 22)
    throw new Error("Workbook exceeds package limits or is not XLSX.");
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = bytes.length - 22;
  while (
    end >= Math.max(0, bytes.length - 65557) &&
    v.getUint32(end, true) !== 0x06054b50
  )
    end--;
  if (
    end < 0 ||
    end < bytes.length - 65557 ||
    end + 22 + v.getUint16(end + 20, true) !== bytes.length
  )
    throw new Error("Invalid ZIP directory.");
  const count = v.getUint16(end + 10, true),
    start = v.getUint32(end + 16, true),
    size = v.getUint32(end + 12, true);
  if (
    v.getUint16(end + 4, true) ||
    v.getUint16(end + 6, true) ||
    v.getUint16(end + 8, true) !== count ||
    count > XLSX_LIMITS.parts ||
    start + size !== end
  )
    throw new Error("Unsupported ZIP directory.");
  const out: Record<string, Uint8Array> = Object.create(null),
    intervals: [number, number][] = [];
  let offset = start,
    total = 0;
  for (let i = 0; i < count; i++) {
    if (offset + 46 > end || v.getUint32(offset, true) !== 0x02014b50)
      throw new Error("Invalid ZIP entry.");
    const flags = v.getUint16(offset + 8, true),
      method = v.getUint16(offset + 10, true),
      crc = v.getUint32(offset + 16, true),
      compressed = v.getUint32(offset + 20, true),
      expanded = v.getUint32(offset + 24, true),
      nameLength = v.getUint16(offset + 28, true),
      extra = v.getUint16(offset + 30, true),
      comment = v.getUint16(offset + 32, true),
      local = v.getUint32(offset + 42, true);
    if (offset + 46 + nameLength + extra + comment > end)
      throw new Error("Invalid ZIP entry bounds.");
    const name = strFromU8(
      bytes.subarray(offset + 46, offset + 46 + nameLength),
    );
    if (
      flags & 1 ||
      ![0, 8].includes(method) ||
      compressed === 0xffffffff ||
      expanded > XLSX_LIMITS.part ||
      (total += expanded) > XLSX_LIMITS.expanded ||
      !name ||
      name.startsWith("/") ||
      name.includes("\\") ||
      name.split("/").some((p) => p === ".." || p === ".") ||
      Object.hasOwn(out, name)
    )
      throw new Error("Unsupported or oversized ZIP entry.");
    if (
      local + 30 > start ||
      v.getUint32(local, true) !== 0x04034b50 ||
      v.getUint16(local + 8, true) !== method ||
      v.getUint16(local + 6, true) !== flags
    )
      throw new Error("Invalid ZIP local entry.");
    const localName = v.getUint16(local + 26, true),
      data = local + 30 + localName + v.getUint16(local + 28, true),
      stop = data + compressed;
    if (
      stop > start ||
      strFromU8(bytes.subarray(local + 30, local + 30 + localName)) !== name ||
      intervals.some(([a, b]) => local < b && stop > a)
    )
      throw new Error("Invalid ZIP entry overlap.");
    intervals.push([local, stop]);
    let actual = 0;
    const chunks: Uint8Array[] = [];
    if (method === 0) {
      chunks.push(bytes.slice(data, stop));
      actual = compressed;
    } else {
      const inflater = new Inflate((chunk) => {
        actual += chunk.length;
        if (actual > expanded)
          throw new Error("Expanded ZIP entry exceeds its declared size.");
        chunks.push(chunk);
      });
      for (let p = data; p < stop; p += 512)
        inflater.push(
          bytes.subarray(p, Math.min(p + 512, stop)),
          p + 512 >= stop,
        );
    }
    if (actual !== expanded) throw new Error("Invalid expanded ZIP size.");
    const result = new Uint8Array(actual);
    let cursor = 0;
    for (const chunk of chunks) {
      result.set(chunk, cursor);
      cursor += chunk.length;
    }
    if (crc32(result) !== crc) throw new Error("Invalid ZIP checksum.");
    out[name] = result;
    offset += 46 + nameLength + extra + comment;
  }
  if (offset !== end) throw new Error("Invalid ZIP directory size.");
  return out;
}
