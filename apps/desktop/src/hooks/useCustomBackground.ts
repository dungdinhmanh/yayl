import { useCallback, useEffect, useRef, useState } from "react";
import {
  backgroundCacheBytes,
  backgroundIsVideo,
  backgroundSrc,
  isTauri,
  saveBackgroundCache,
  type Settings,
} from "../lib/ipc";

/* Custom media uses the picked file first; the downscaled cache copy is the
   fallback when the original moved or was deleted. */
export function useCustomBackground(
  settings: Settings,
  applySettings: (next: Settings) => void
) {
  const [customSrc, setCustomSrc] = useState<string | null>(null);
  const [failedSource, setFailedSource] = useState<string | null>(null);

  const customSource = settings.backgroundSource ?? settings.backgroundPath;
  const customFallback = customSource !== null && failedSource === customSource;
  const customActive = customFallback ? settings.backgroundPath : customSource;
  const custom = settings.background === "custom" && customSrc !== null;

  const customFailed = useCallback(() => {
    setCustomSrc(null);
    if (settings.backgroundPath && settings.backgroundPath !== customActive) {
      setFailedSource(customSource);
    }
  }, [settings.backgroundPath, customActive, customSource]);

  useEffect(() => {
    if (!customActive) {
      setCustomSrc(null);
      return;
    }
    let active = true;
    void backgroundSrc(customActive)
      .then((src) => {
        if (!active) return;
        if (backgroundIsVideo(customActive)) {
          setCustomSrc(src);
          return;
        }
        // Probe images so a missing source falls back before it paints.
        const probe = new Image();
        probe.onload = () => {
          if (active) setCustomSrc(src);
        };
        probe.onerror = () => {
          if (active) customFailed();
        };
        probe.src = src;
      })
      .catch((error: unknown) => {
        console.error("[YAYL] cannot load custom background", error);
        if (active) customFailed();
      });
    return () => {
      active = false;
    };
  }, [customActive, customFallback, customSource, settings.backgroundPath, customFailed]);

  /* The fallback copy is a downscaled JPEG. Rebuild it when it is missing
     (this also replaces the full-size copies older builds wrote), using the
     file the window is already showing. Lab runs skip the whole path. */
  const sourceRef = useRef<string | null>(null);
  sourceRef.current = settings.backgroundSource;
  const cacheBuilt = useRef<string | null>(null);
  const applyRef = useRef(applySettings);
  applyRef.current = applySettings;

  useEffect(() => {
    if (!isTauri() || settings.background !== "custom") return;
    const source = settings.backgroundSource;
    if (!source || cacheBuilt.current === source) return;
    cacheBuilt.current = source;
    void (async () => {
      const cached = await backgroundCacheBytes();
      // Mirrors `background::MAX_LIGHT_BYTES`; anything bigger is a legacy copy.
      if (cached > 0 && cached <= 4 * 1024 * 1024) return;
      const { renderLightBackdrop } = await import("../lib/backdrop");
      const bytes = await renderLightBackdrop(source, backgroundIsVideo(source));
      if (!bytes || sourceRef.current !== source) return;
      const next = await saveBackgroundCache(bytes);
      if (sourceRef.current === source) applyRef.current(next);
    })().catch((error: unknown) => {
      console.error("[YAYL] cannot store the backdrop cache", error);
    });
  }, [settings.background, settings.backgroundSource]);

  return { customSrc, customActive, custom, customFallback, customFailed };
}
