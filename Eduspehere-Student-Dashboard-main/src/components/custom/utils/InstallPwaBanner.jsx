import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { X, Download } from "lucide-react";

export default function InstallPWABanner() {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [visible, setVisible] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);

  useEffect(() => {
    const iOS = /iphone|ipad|ipod/.test(
      window.navigator.userAgent.toLowerCase()
    );
    const standalone = window.matchMedia("(display-mode: standalone)").matches;

    setIsIOS(iOS);
    setIsStandalone(standalone);
    if (iOS && !standalone) setVisible(true);

    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setVisible(true);
    };

    window.addEventListener("beforeinstallprompt", handler);
    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    setVisible(false);
  };

  // iOS instructions
  if (isIOS && !isStandalone && visible) {
    return (
      <Card className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[92%] max-w-md shadow-xl z-50 rounded-2xl border bg-white/80 backdrop-blur-md animate-in slide-in-from-bottom duration-300">
        <CardContent className="flex items-center gap-3 p-4">
          <div className="flex-1">
            <h2 className="text-sm font-semibold">Install EduSphere</h2>
            <p className="text-xs text-muted-foreground">
              Tap <span className="font-medium">Share</span> →{" "}
              <span className="font-medium">Add to Home Screen</span>
            </p>
          </div>
          <button
            type="button"
            onClick={() => setVisible(false)}
            className="p-1"
            aria-label="Dismiss install instructions"
          >
            <X className="w-5 h-5 text-muted-foreground" aria-hidden="true" />
          </button>
        </CardContent>
      </Card>
    );
  }

  // Android / Desktop
  if (visible && deferredPrompt) {
    return (
      <Card className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[92%] max-w-md shadow-xl z-50 rounded-2xl border bg-white/50 backdrop-blur-sm animate-in slide-in-from-bottom duration-300">
        <CardContent className="flex items-start flex-col gap-1 p-4">
          <div className="flex gap-2 items-center">
            <Download className="w-6 h-6 text-blue-600 shrink-0" />
            <h2 className="text-sm font-semibold">Install EduSphere</h2>
          </div>
          <div className="flex max-sm:flex-col justify-between items-center w-full gap-2">
            <p className="text-xs text-muted-foreground">
              Get quicker access and a better experience.
            </p>
            <div className="flex gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setVisible(false)}
              >
                Later
              </Button>
              <Button size="sm" onClick={handleInstall}>
                Install
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return null;
}
