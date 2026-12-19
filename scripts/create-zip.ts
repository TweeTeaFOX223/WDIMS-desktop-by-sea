import { readdirSync, readFileSync, statSync, writeFileSync } from 'fs';
import path from 'path';
import { crc32, deflateRawSync } from 'zlib';

const VERSION = 20;
const FLAG_UTF8 = 0x0800;
const METHOD_DEFLATE = 8;
const HOST_UNIX = 3;

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(fullPath) : [fullPath];
  });
}

function toDosDateTime(date: Date): { time: number; day: number } {
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    day: ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

/**
 * フォルダをzipに圧縮する。ファイル名は常にUTF-8で記録する。
 * Windows標準のtar.exeは、OSの文字コードで表せないファイル名（英語環境での日本語など）が
 * あると異常終了し、途中で切れたzipを残すため使用しない。
 */
export function createZip(sourceDir: string, outputFile: string): void {
  const parent = path.dirname(path.resolve(sourceDir));
  const chunks: Buffer[] = [];
  const centralDirectory: Buffer[] = [];
  let offset = 0;

  const files = listFiles(path.resolve(sourceDir));
  for (const file of files) {
    const name = Buffer.from(path.relative(parent, file).split(path.sep).join('/'), 'utf8');
    const content = readFileSync(file);
    const compressed = deflateRawSync(content);
    const stats = statSync(file);
    const { time, day } = toDosDateTime(stats.mtime);

    // ローカルヘッダーと中央ディレクトリで共通の26バイト
    const common = Buffer.alloc(26);
    common.writeUInt16LE(VERSION, 0);
    common.writeUInt16LE(FLAG_UTF8, 2);
    common.writeUInt16LE(METHOD_DEFLATE, 4);
    common.writeUInt16LE(time, 6);
    common.writeUInt16LE(day, 8);
    common.writeUInt32LE(crc32(content), 10);
    common.writeUInt32LE(compressed.length, 14);
    common.writeUInt32LE(content.length, 18);
    common.writeUInt16LE(name.length, 22);

    const localSignature = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
    chunks.push(localSignature, common, name, compressed);

    const centralSignature = Buffer.from([0x50, 0x4b, 0x01, 0x02, VERSION, HOST_UNIX]);
    const centralTail = Buffer.alloc(14);
    // Mac/Linuxで実行権限を保つため、ファイルの種類と権限を記録する
    centralTail.writeUInt16LE(stats.mode & 0xffff, 8);
    centralTail.writeUInt32LE(offset, 10);
    centralDirectory.push(centralSignature, common, centralTail, name);

    offset += localSignature.length + common.length + name.length + compressed.length;
  }

  const directory = Buffer.concat(centralDirectory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  writeFileSync(outputFile, Buffer.concat([...chunks, directory, end]));
}
