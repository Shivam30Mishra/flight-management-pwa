"use client";

import { useState, useEffect } from "react";
import { PlaneTakeoff, User, LogOut, Wifi, WifiOff, CalendarDays } from "lucide-react";
import { useUserStore } from "@/store/useUserStore";
import { createClient } from "@/utils/supabase/client";
import AuthModal from "./AuthModal";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function Header() {
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const { session, user, setSession, resetUserStore } = useUserStore();
  const supabase = createClient();
  const pathname = usePathname();

  useEffect(() => {
    // Monitor offline status
    const updateOnlineStatus = () => {
      setIsOffline(!navigator.onLine);
    };

    window.addEventListener("online", updateOnlineStatus);
    window.addEventListener("offline", updateOnlineStatus);
    updateOnlineStatus();

    // Monitor Supabase auth session
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event: any, currentSession: any) => {
      if (currentSession) {
        setSession(currentSession);
      } else {
        resetUserStore();
      }
    });

    return () => {
      window.removeEventListener("online", updateOnlineStatus);
      window.removeEventListener("offline", updateOnlineStatus);
      subscription.unsubscribe();
    };
  }, [supabase.auth, setSession, resetUserStore]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    resetUserStore();
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full glass-panel border-b border-white/5 bg-slate-950/70">
        {/* Connection status notification */}
        {isOffline && (
          <div className="bg-amber-600/90 text-white text-xs font-semibold py-1.5 px-4 flex items-center justify-center gap-1.5 backdrop-blur">
            <WifiOff className="w-3.5 h-3.5" />
            <span>You are currently offline. Showing last-cached bookings data.</span>
          </div>
        )}

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5 group">
            <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl shadow-md shadow-blue-500/20 group-hover:scale-105 transition duration-300">
              <PlaneTakeoff className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-xl tracking-wider bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent group-hover:from-white group-hover:to-slate-100 transition">
              AERO<span className="text-blue-500 font-extrabold">QUEST</span>
            </span>
          </Link>

          <nav className="hidden sm:flex items-center gap-1">
            <Link
              href="/"
              className={`px-4 py-2 rounded-xl text-sm font-medium transition ${
                pathname === "/"
                  ? "bg-white/5 text-blue-400"
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
              }`}
            >
              Search Flights
            </Link>
            <Link
              href="/bookings"
              className={`px-4 py-2 rounded-xl text-sm font-medium transition ${
                pathname === "/bookings"
                  ? "bg-white/5 text-blue-400"
                  : "text-slate-400 hover:text-slate-200 hover:bg-white/5"
              }`}
            >
              My Bookings
            </Link>
          </nav>

          <div className="flex items-center gap-3">
            {!isOffline && (
              <span className="hidden md:flex items-center gap-1 px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold rounded-full">
                <Wifi className="w-3.5 h-3.5" />
                Live Sync
              </span>
            )}

            {user ? (
              <div className="flex items-center gap-3">
                <span className="hidden lg:block text-slate-400 text-xs truncate max-w-[150px]">
                  {user.email}
                </span>
                <button
                  onClick={handleSignOut}
                  className="flex items-center gap-1.5 px-3 py-2 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white rounded-xl text-sm transition"
                >
                  <LogOut className="w-4 h-4" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                onClick={() => setIsAuthOpen(true)}
                className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white rounded-xl text-sm font-medium transition shadow-lg shadow-blue-500/10 hover:shadow-blue-500/25 glow-btn"
              >
                <User className="w-4 h-4" />
                <span>Sign In</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile menu navigation */}
        <div className="sm:hidden flex border-t border-white/5 bg-slate-950/20 divide-x divide-white/5">
          <Link
            href="/"
            className={`flex-1 py-3 text-center text-xs font-semibold ${
              pathname === "/" ? "text-blue-400 bg-white/5" : "text-slate-400"
            }`}
          >
            Search Flights
          </Link>
          <Link
            href="/bookings"
            className={`flex-1 py-3 text-center text-xs font-semibold ${
              pathname === "/bookings" ? "text-blue-400 bg-white/5" : "text-slate-400"
            }`}
          >
            My Bookings
          </Link>
        </div>
      </header>

      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
    </>
  );
}
