"use client";

import * as React from "react";
import { Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "veilleurs-install-dismissed";

export function InstallPrompt() {
  const [deferred, setDeferred] =
    React.useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = React.useState(false);
  const [standalone, setStandalone] = React.useState(false);

  React.useEffect(() => {
    // Already installed (running as PWA)?
    const checkStandalone = () => {
      const standaloneQuery = window.matchMedia(
        "(display-mode: standalone)"
      ).matches;
      const iosStandalone = (window.navigator as unknown as { standalone?: boolean }).standalone === true;
      setStandalone(standaloneQuery || iosStandalone);
    };
    checkStandalone();

    const dismissed =
      typeof localStorage !== "undefined" &&
      localStorage.getItem(DISMISS_KEY) === "1";

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      if (!dismissed && !standalone) setVisible(true);
    };
    const onAppInstalled = () => {
      setVisible(false);
      setDeferred(null);
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, [standalone]);

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    const choice = await deferred.userChoice;
    if (choice.outcome === "accepted") {
      setVisible(false);
    }
    setDeferred(null);
  };

  const dismiss = () => {
    setVisible(false);
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* ignore */
    }
  };

  if (!visible || standalone) return null;

  return (
    <div className="fixed inset-x-0 bottom-4 z-50 mx-auto w-[calc(100%-2rem)] max-w-sm rounded-xl border bg-card p-3 shadow-lg">
      <div className="flex items-center gap-3">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-white"
          style={{ background: "var(--accent-warm)" }}
        >
          <Download className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">Installer Veilleurs</p>
          <p className="text-xs text-muted-foreground">
            Priez hors-ligne, comme une app native.
          </p>
        </div>
        <Button
          size="sm"
          onClick={install}
          className="bg-amber-600 text-white hover:bg-amber-700"
        >
          Installer
        </Button>
        <Button
          size="icon"
          variant="ghost"
          className="h-8 w-8 shrink-0"
          onClick={dismiss}
          aria-label="Fermer"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
