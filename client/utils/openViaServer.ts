import { openUrls } from "../services/api";
import type { OpenAllResult, OpenTarget } from "./openAll";

/** サーバーが1回のリクエストで受け付けるURLの上限 */
const MAX_URLS_PER_REQUEST = 40;

/**
 * サーバー側からブラウザを起動して複数サイトを開く
 * ポップアップブロックの影響を受けない
 */
export async function openTargetsViaServer(
  targets: OpenTarget[]
): Promise<OpenAllResult> {
  const openable = targets.filter(({ url }) => /^https?:\/\//i.test(url));
  const openedIds: string[] = [];

  for (let i = 0; i < openable.length; i += MAX_URLS_PER_REQUEST) {
    const batch = openable.slice(i, i + MAX_URLS_PER_REQUEST);
    try {
      // 件数が一致しない場合は、どのサイトが開いたか判別できないため記録しない
      if ((await openUrls(batch.map(({ url }) => url))) === batch.length) {
        openedIds.push(...batch.map(({ id }) => id));
      }
    } catch (error) {
      console.error("Failed to open URLs via server:", error);
    }
  }

  const failed = targets.length - openedIds.length;
  return {
    openedIds,
    message:
      failed > 0
        ? `${failed}件は開いたことを確認できませんでした。ブラウザ設定を確認するか、「次の未確認サイトを開く」を使用してください。`
        : `${openedIds.length}件を開きました。`,
  };
}
