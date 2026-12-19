import { Hono } from "hono";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Server as SocketIOServer } from "socket.io";
import { readFileSync } from "fs";
import path from "path";
import { isSea } from "node:sea";
import {
  launchBrowsers,
  loadBrowsersConfig,
  setListeningPort,
} from "./utils/browserLauncher.js";
import {
  createAccessPolicy,
  fromNodeHeaders,
  isApiRequestAllowed,
  isPageRequestAllowed,
  type AccessPolicy,
} from "./security.js";
import { setupWebSocket } from "./websocket.js";
import api from "./routes.js";

// SEA環境では、実行ファイルのディレクトリを基準にする
const BASE_DIR = process.cwd();

// LAN内の他の端末から接続できないように、IPv4のループバックだけで待ち受ける。
// localhostが::1に解決される環境でも、ブラウザは127.0.0.1へ接続し直す。
const LISTEN_HOST = "127.0.0.1";

const createApp = (policy: AccessPolicy) => new Hono()
  // このアプリ自身の画面以外からのアクセスを拒否（セキュリティ対策）
  .use("*", async (c, next) => {
    const headers = {
      host: c.req.header("host"),
      origin: c.req.header("origin"),
      secFetchSite: c.req.header("sec-fetch-site"),
    };
    const isApi = c.req.path === "/api" || c.req.path.startsWith("/api/");
    const allowed = isApi
      ? isApiRequestAllowed(headers, policy)
      : isPageRequestAllowed(headers, policy);
    if (!allowed) {
      return c.text("Forbidden", 403);
    }
    await next();
  })
  // APIルートをマウント
  .route("/api", api)
  // 静的ファイル配信
  .use("/*", serveStatic({ root: "./dist" }))
  // SPAのフォールバック
  .get("*", (c) => {
    return c.html(
      readFileSync(path.join(BASE_DIR, "dist/index.html"), "utf8")
    );
  });

let io: SocketIOServer | undefined;

// 待ち受けポートの優先順位: 環境変数PORT → ブラウザ設定のdefaultPort → 3000
async function resolvePort(): Promise<number> {
  const candidates = [
    process.env.PORT,
    (await loadBrowsersConfig()).defaultPort,
  ];
  for (const candidate of candidates) {
    const port = Number(candidate);
    if (Number.isInteger(port) && port >= 1 && port <= 65535) return port;
  }
  return 3000;
}

// サーバー起動
async function start(): Promise<void> {
  const PORT = await resolvePort();
  setListeningPort(PORT);

  // 配布用の実行ファイルでは、Vite開発サーバーからのアクセスを許可しない
  const policy = createAccessPolicy(PORT, { allowDevOrigins: !isSea() });

  const server = serve(
    { fetch: createApp(policy).fetch, port: PORT, hostname: LISTEN_HOST },
    () => {
      console.log(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║     World Dev Info Meta Searcher - Local Server Version     ║
║                      Powered by Hono.js                      ║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝

🚀 Server running at: http://localhost:${PORT}

📁 Config directory: ${path.join(BASE_DIR, "config")}
📦 Profiles: ${path.join(BASE_DIR, "config/profiles")}

✓ Server started successfully
✓ WebSocket enabled for real-time sync
✓ API endpoints available at /api/*

Press Ctrl+C to stop the server
`);

      // ブラウザ自動起動
      setTimeout(() => {
        launchBrowsers().catch((err) => {
          console.error("Failed to launch browsers:", err);
        });
      }, 1000);
    }
  );

  server.on("error", (error: NodeJS.ErrnoException) => {
    if (error.code === "EADDRINUSE") {
      console.error(
        `\nポート${PORT}は既に使用されています。\n` +
          `WDIMSが既に起動している場合は http://localhost:${PORT} を開いてください。\n` +
          "別のアプリが使用している場合は、config/browsers.json の defaultPort を変更してください。\n"
      );
    } else {
      console.error("Failed to start server:", error);
    }
    process.exit(1);
  });

  // Socket.io設定
  // corsの設定だけではWebSocket接続を防げないため、接続要求ごとに送信元を確認する
  io = new SocketIOServer(server, {
    allowRequest: (req, callback) => {
      callback(null, isApiRequestAllowed(fromNodeHeaders(req.headers), policy));
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  setupWebSocket(io);
}

start().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});

// グレースフルシャットダウン
process.on("SIGTERM", () => {
  console.log("\nReceived SIGTERM signal, shutting down gracefully...");
  io?.close();
  process.exit(0);
});

process.on("SIGINT", () => {
  console.log("\nReceived SIGINT signal, shutting down gracefully...");
  io?.close();
  process.exit(0);
});

// エラーハンドリング
process.on("uncaughtException", (error) => {
  console.error("Uncaught Exception:", error);
});

process.on("unhandledRejection", (reason, promise) => {
  console.error("Unhandled Rejection at:", promise, "reason:", reason);
});

// Hono RPC用に型をエクスポート
export type AppType = ReturnType<typeof createApp>;
