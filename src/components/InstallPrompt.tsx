"use client";

import { useState, useEffect } from "react";
import { Download, X, Share } from "lucide-react";

export default function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    // Check if app is already installed in standalone mode
    const isStandalone = 
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone;

    if (isStandalone) return;

    // Detect iOS
    const userAgent = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(ios);

    const handleBeforeInstallPrompt = (e: Event) => {
      // Prevent default browser prompt
      e.preventDefault();
      setDeferredPrompt(e);
      setIsVisible(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    // If iOS Safari, show prompt instructions
    if (ios && !isStandalone) {
      // Show iOS help after a short delay
      const timer = setTimeout(() => setIsVisible(true), 4000);
      return () => clearTimeout(timer);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!deferredPrompt) return;

    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`PWA install choice: ${outcome}`);

    setDeferredPrompt(null);
    setIsVisible(false);
  };

  if (!isVisible) return null;

  return (
    <div className="fixed bottom-6 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-50 p-4 rounded-2xl glass-panel border border-blue-500/20 bg-slate-950/90 text-slate-100 shadow-2xl flex gap-3.5 items-start">
      <div className="p-2.5 bg-blue-500/10 border border-blue-500/20 rounded-xl text-blue-400">
        <Download className="w-5 h-5" />
      </div>

      <div className="flex-1">
        <h4 className="font-bold text-sm">Install AeroQuest PWA</h4>
        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
          {isIOS ? (
            <span className="flex items-center gap-1 flex-wrap">
              Tap the share button <Share className="w-3.5 h-3.5 inline text-blue-400" /> and choose{" "}
              <strong className="text-white">"Add to Home Screen"</strong> to install on your device.
            </span>
          ) : (
            "Add to your home screen for real-time offline flight schedules and instant booking."
          )}
        </p>
        
        {!isIOS && (
          <div className="flex gap-2.5 mt-3">
            <button
              onClick={handleInstallClick}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-lg text-xs transition"
            >
              Install Now
            </button>
            <button
              onClick={() => setIsVisible(false)}
              className="px-3 py-1.5 bg-white/5 hover:bg-white/10 text-slate-400 hover:text-slate-200 rounded-lg text-xs transition"
            >
              Not Now
            </button>
          </div>
        )}
      </div>

      <button
        onClick={() => setIsVisible(false)}
        className="p-1 rounded-full text-slate-500 hover:text-slate-300 hover:bg-white/5 transition"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
