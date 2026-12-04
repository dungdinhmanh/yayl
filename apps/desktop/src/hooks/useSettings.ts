import { useCallback, useEffect, useState } from "react";
import { defaultSettings, isTauri, loadSettings, type Settings } from "../lib/ipc";
import { queryLang } from "../query";
import type { Lang } from "../types";

export interface SettingsApi {
  settings: Settings;
  lang: Lang;
  /** Settings loaded from the backend (or the lab's in-memory store). */
  ready: boolean;
  /** Ready to paint: the lab skips the boot screen. */
  booted: boolean;
  setSettings: (update: Settings | ((current: Settings) => Settings)) => void;
  setLang: (next: Lang) => void;
  applySettings: (next: Settings) => void;
}

/* Loads persisted settings once and keeps the language in sync. */
export function useSettings(): SettingsApi {
  const [settings, setSettings] = useState<Settings>(defaultSettings);
  const [lang, setLang] = useState<Lang>(queryLang);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;

    void (async () => {
      let loaded: Settings;
      try {
        loaded = await loadSettings();
      } catch (error) {
        console.error("[YAYL] cannot load settings", error);
        loaded = defaultSettings();
      }
      if (!active) return;

      setSettings(loaded);
      if (loaded.language === "vi" || loaded.language === "en") {
        setLang(loaded.language);
      }
      setReady(true);
    })();

    return () => {
      active = false;
    };
  }, []);

  const applySettings = useCallback((next: Settings) => {
    setSettings(next);
    if (next.language === "vi" || next.language === "en") setLang(next.language);
  }, []);

  return {
    settings,
    lang,
    ready,
    booted: ready || !isTauri(),
    setSettings,
    setLang,
    applySettings,
  };
}
