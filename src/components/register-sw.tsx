"use client";

import * as React from "react";

/**
 * Registers the service worker for offline support.
 * Mounted once in the root layout.
 */
export function ServiceWorkerRegister() {
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    if (!("serviceWorker" in navigator)) return;
    // Only register in production-like contexts; dev is fine too but SW
    // caching can be aggressive during development. We still register so the
    // app is genuinely installable + offline-capable from the dev server.
    const onLoad = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch((err) => {
          // Silent: offline support is best-effort
          console.warn("[sw] registration failed", err);
        });
    };
    if (document.readyState === "complete") onLoad();
    else window.addEventListener("load", onLoad);
    return () => window.removeEventListener("load", onLoad);
  }, []);

  return null;
}
