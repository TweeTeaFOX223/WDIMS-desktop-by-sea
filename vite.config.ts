import { defineConfig } from "vite";
import preact from "@preact/preset-vite";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// サーバー側（server/index.ts）と同じ優先順位でポートを決める
function getServerPort(): number {
  if (process.env.PORT) return Number(process.env.PORT);
  try {
    const config = JSON.parse(
      readFileSync(resolve(__dirname, "config/browsers.json"), "utf8")
    );
    return config.defaultPort || 3000;
  } catch {
    return 3000;
  }
}

// サーバーは127.0.0.1だけで待ち受ける
const serverUrl = `http://127.0.0.1:${getServerPort()}`;

export default defineConfig({
  plugins: [preact()],
  root: resolve(__dirname, "client"),
  build: {
    outDir: resolve(__dirname, "dist"),
    emptyOutDir: true,
  },
  // ローカルサーバー版では常に "/" を使用
  base: "/",
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: serverUrl,
        changeOrigin: true,
      },
      '/socket.io': {
        target: serverUrl,
        changeOrigin: true,
        ws: true,
      },
    },
  },
});
