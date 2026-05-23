"use client";

import { WifiOff, Calendar, RefreshCw } from "lucide-react";
import Link from "next/link";

export default function OfflinePage() {
  const handleRetry = () => {
    window.location.reload();
  };

  return (
    <div className="flex-grow flex flex-col items-center justify-center text-center px-6 py-12 max-w-md mx-auto">
      <div className="p-5 bg-amber-500/10 border border-amber-500/20 rounded-full text-amber-500 mb-6 animate-pulse">
        <WifiOff className="w-12 h-12" />
      </div>

      <h1 className="text-2xl font-black bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent">
        Connection Lost
      </h1>
      
      <p className="text-slate-400 text-sm mt-3 leading-relaxed">
        It seems you are currently offline. Check your internet connection or browse your previously loaded bookings below.
      </p>

      <div className="grid grid-cols-1 gap-3.5 w-full mt-8">
        <Link
          href="/bookings"
          className="w-full py-3 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2 transition"
        >
          <Calendar className="w-4 h-4" />
          <span>View Saved Bookings</span>
        </Link>

        <button
          onClick={handleRetry}
          className="w-full py-3 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 transition border border-white/5"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Retry Connection</span>
        </button>
      </div>

      <p className="text-[10px] text-slate-500 mt-12">
        AeroQuest uses advanced service worker caching to preserve offline data.
      </p>
    </div>
  );
}
