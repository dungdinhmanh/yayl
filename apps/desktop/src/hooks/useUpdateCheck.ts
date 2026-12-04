import { useCallback } from "react";
import { type GameVersion, gameVersion } from "../lib/ipc";
import type { Notice } from "../types";

type Translate = (key: string, vars?: Record<string, string | number>) => string;

/* Manual "check for updates" from the home menu. */
export function useUpdateCheck(
  serverId: string,
  t: Translate,
  onVersion: (id: string, info: GameVersion) => void,
  notify: (notice: Notice) => void,
) {
  return useCallback(() => {
    void gameVersion(serverId)
      .then((info) => {
        onVersion(serverId, info);
        if (info.updateAvailable) {
          notify({
            title: t("home.toast.update.available.title"),
            text: t("home.toast.update.available.text", { version: info.latest ?? "" }),
          });
        } else {
          notify({
            title: t("home.toast.update.current.title"),
            text: t("home.toast.update.current.text"),
          });
        }
      })
      .catch(() => {
        notify({
          title: t("home.toast.update.failed.title"),
          text: t("home.toast.update.failed.text"),
          error: true,
        });
      });
  }, [serverId, t, onVersion, notify]);
}
