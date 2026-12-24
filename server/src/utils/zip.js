import { Readable } from "node:stream";
import { crc32 } from "node:zlib";

// Архиви ZIP бе фишурдан: акс ва видео аллакай фишурдаанд. Ҳадди формат 4 ГБ аст, dataExport қисмҳоро хурдтар мекунад.
const UTF8 = 0x0800;
const VERSION = 20;

function dosTime(date) {
  const time =
    (date.getUTCHours() << 11) |
    (date.getUTCMinutes() << 5) |
    (date.getUTCSeconds() >> 1);
  const day =
    ((date.getUTCFullYear() - 1980) << 9) |
    ((date.getUTCMonth() + 1) << 5) |
    date.getUTCDate();
  return { time, day };
}

// Қисми якхелаи сарлавҳаи маҳаллӣ ва рӯйхати охир.
function fields({ name, size, crc }, { time, day }) {
  const data = Buffer.alloc(26);
  data.writeUInt16LE(VERSION, 0);
  data.writeUInt16LE(UTF8, 2);
  data.writeUInt16LE(0, 4);
  data.writeUInt16LE(time, 6);
  data.writeUInt16LE(day, 8);
  data.writeUInt32LE(crc, 10);
  data.writeUInt32LE(size, 14);
  data.writeUInt32LE(size, 18);
  data.writeUInt16LE(Buffer.byteLength(name), 22);
  return data;
}
const signature = (value) => {
  const data = Buffer.alloc(4);
  data.writeUInt32LE(value);
  return data;
};

// open() ҳар дафъа ҷараёни нав медиҳад: бори аввал барои CRC, баъд барои худи архив.
export async function fileEntry(name, open) {
  let crc = 0;
  let size = 0;
  for await (const chunk of await open()) {
    crc = crc32(chunk, crc);
    size += chunk.length;
  }
  return { name, size, crc, open };
}
export function bytesEntry(name, text) {
  const bytes = Buffer.from(text);
  return {
    name,
    size: bytes.length,
    crc: crc32(bytes),
    open: async () => [bytes],
  };
}

export function createZip(entries, date = new Date()) {
  const when = dosTime(date);
  const nameBytes = (entry) => Buffer.byteLength(entry.name);
  const size = entries.reduce(
    (sum, entry) => sum + 30 + 46 + 2 * nameBytes(entry) + entry.size,
    22,
  );
  async function* write() {
    const central = [];
    let offset = 0;
    for (const entry of entries) {
      const name = Buffer.from(entry.name);
      const common = fields(entry, when);
      yield Buffer.concat([signature(0x04034b50), common, name]);
      let sent = 0;
      for await (const chunk of await entry.open()) {
        sent += chunk.length;
        yield chunk;
      }
      if (sent !== entry.size) throw new Error("ZIP_FILE_CHANGED");
      const tail = Buffer.alloc(14);
      tail.writeUInt32LE(offset, 10);
      const made = Buffer.alloc(2);
      made.writeUInt16LE(VERSION);
      central.push(signature(0x02014b50), made, common, tail, name);
      offset += 30 + name.length + entry.size;
    }
    const list = Buffer.concat(central);
    const end = Buffer.alloc(18);
    end.writeUInt16LE(entries.length, 4);
    end.writeUInt16LE(entries.length, 6);
    end.writeUInt32LE(list.length, 8);
    end.writeUInt32LE(offset, 12);
    yield Buffer.concat([list, signature(0x06054b50), end]);
  }
  return { size, stream: Readable.from(write(), { objectMode: false }) };
}
