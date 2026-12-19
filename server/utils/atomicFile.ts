import { promises as fs } from "fs";
import path from "path";

let sequence = 0;
const pendingWrites = new Map<string, Promise<void>>();

async function replaceFile(from: string, to: string): Promise<void> {
  for (let attempt = 0; ; attempt++) {
    try {
      await fs.rename(from, to);
      return;
    } catch (error) {
      // Windowsではウイルス対策ソフト等が対象ファイルを開いている間、一時的に失敗する
      const code = (error as NodeJS.ErrnoException).code;
      const retryable =
        code === "EPERM" || code === "EACCES" || code === "EBUSY";
      if (!retryable || attempt >= 5) throw error;
      await new Promise((resolve) => setTimeout(resolve, 20 * 2 ** attempt));
    }
  }
}

async function writeAndReplace(target: string, data: string): Promise<void> {
  const temporary = path.join(
    path.dirname(target),
    `.${path.basename(target)}.${process.pid}.${++sequence}.tmp`
  );
  try {
    await fs.writeFile(temporary, data);
    await replaceFile(temporary, target);
  } catch (error) {
    await fs.rm(temporary, { force: true }).catch(() => {});
    throw error;
  }
}

/**
 * 一時ファイルに書き込んでから置き換える。途中で終了しても元のファイルは壊れない。
 * 同じファイルへの書き込みは、呼び出し順に1件ずつ実行する。
 */
export function writeFileAtomic(filePath: string, data: string): Promise<void> {
  const target = path.resolve(filePath);
  const previous = pendingWrites.get(target) ?? Promise.resolve();
  const current = previous
    .catch(() => {})
    .then(() => writeAndReplace(target, data));
  pendingWrites.set(target, current);
  const cleanup = () => {
    if (pendingWrites.get(target) === current) pendingWrites.delete(target);
  };
  current.then(cleanup, cleanup);
  return current;
}
