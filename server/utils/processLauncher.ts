import { spawn } from "child_process";
import { promises as fs } from "fs";
import os from "os";
import path from "path";

const SYSTEM_ROOT = process.env.SystemRoot || "C:\\Windows";

/**
 * シェルを介さずに外部プログラムを起動する。
 * ブラウザは終了するまで動き続けるため、終了ではなく起動の成否を返す。
 */
export function spawnDetached(file: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    // 作業フォルダを引き継ぐと、ブラウザの起動中はアプリのフォルダを移動・削除できなくなる。
    // open / xdg-openはPATHから探すため、区切り文字を含む場合だけ絶対パスにする
    const command = /[\\/]/.test(file) ? path.resolve(file) : file;
    const child = spawn(command, args, {
      cwd: os.homedir(),
      detached: true,
      stdio: "ignore",
      shell: false,
    });
    child.once("error", reject);
    child.once("spawn", () => {
      child.unref();
      resolve();
    });
  });
}

// OSの既定ブラウザでURLを開く
export async function openUrlInDefaultBrowser(url: string): Promise<void> {
  const parsed = new URL(url);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only http and https URLs can be opened");
  }

  if (process.platform === "win32") {
    await spawnDetached(path.join(SYSTEM_ROOT, "System32", "rundll32.exe"), [
      "url.dll,FileProtocolHandler",
      parsed.href,
    ]);
  } else {
    await spawnDetached(
      process.platform === "darwin" ? "open" : "xdg-open",
      [parsed.href]
    );
  }
}

// 既存のフォルダをファイルマネージャーで開く
export async function openFolder(folderPath: string): Promise<void> {
  // \\server\share 形式は、確認するだけで外部サーバーへ認証情報を送る恐れがある
  if (/^[\\/]{2}/.test(folderPath)) {
    throw new Error("Network paths are not supported");
  }

  const resolved = path.resolve(process.cwd(), folderPath);
  const stats = await fs.stat(resolved).catch(() => null);
  if (!stats?.isDirectory()) {
    throw new Error("Folder does not exist");
  }

  // explorer.exeは成功時も終了コード1を返すことがあるため、起動の成否だけを見る
  const command =
    process.platform === "win32"
      ? path.join(SYSTEM_ROOT, "explorer.exe")
      : process.platform === "darwin"
        ? "open"
        : "xdg-open";
  await spawnDetached(command, [resolved]);
}

/**
 * 設定に保存された引数を、プログラムへ渡す引数の配列に変換する。
 * 以前は空白で連結してシェルに渡していたため、1項目に複数の引数を書いた設定や、
 * 引用符で囲んだ設定（--profile-directory="Profile 1"）も同じ意味になるように分割する。
 */
export function parseBrowserArgs(args: string[]): string[] {
  const result: string[] = [];
  for (const arg of args) {
    for (const token of arg.match(/(?:[^\s"]|"[^"]*"?)+/g) ?? []) {
      const unquoted = token.replace(/"/g, "");
      if (unquoted) result.push(unquoted);
    }
  }
  return result;
}
