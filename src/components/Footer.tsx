import { Shield } from "lucide-react";

export default function Footer() {
  return (
    <footer className="w-full mt-auto py-8 border-t border-white/5 bg-slate-950/20 text-slate-500 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="text-center md:text-left">
          <p>© {new Date().getFullYear()} AeroQuest PWA. Built with Next.js & Supabase.</p>
          <p className="mt-1 text-slate-600">Designed for ultimate reliability, offline operation, and concurrency safety.</p>
        </div>

        <div className="flex items-center gap-4 text-slate-400 font-medium">
          <span className="flex items-center gap-1">
            <Shield className="w-3.5 h-3.5 text-blue-500" />
            Row Level Security (RLS) Enabled
          </span>
          <span>•</span>
          <span className="text-emerald-500">All Systems Operational</span>
        </div>
      </div>
    </footer>
  );
}
