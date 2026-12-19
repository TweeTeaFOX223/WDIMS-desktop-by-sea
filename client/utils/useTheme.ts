import { useEffect } from "preact/hooks";
import type { AppSettings } from "../types";

/**
 * テーマを適用。"system"の場合はOSの設定変更にも追従する
 */
export function useTheme(theme: AppSettings["theme"]): void {
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const resolved =
        theme === "system" ? (media.matches ? "dark" : "light") : theme;
      document.documentElement.setAttribute("data-theme", resolved);
    };

    apply();
    if (theme !== "system") return;
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);
}
