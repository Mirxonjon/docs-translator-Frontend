"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  FileText,
  Files,
  LayoutDashboard,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { Logo } from "./Logo";
import { cn } from "@/lib/utils";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

const NAV: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/documents", label: "Documents", icon: Files },
  { href: "/jobs", label: "Translations", icon: Sparkles },
  { href: "/pdf", label: "PDF translator", icon: FileText },
  { href: "/book", label: "Book translator", icon: BookOpen },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden lg:flex w-64 flex-col border-r bg-card/40 backdrop-blur-sm sticky top-0 h-screen self-start z-10">
      <div className="h-16 border-b flex items-center px-6">
        <Logo size="md" href="/dashboard" />
      </div>
      <nav className="flex-1 p-3 space-y-1">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active =
            pathname === href || (href !== "/dashboard" && pathname?.startsWith(href));
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all relative group",
                active
                  ? "text-foreground bg-gradient-to-r from-violet-500/10 to-fuchsia-500/10"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/50",
              )}
            >
              {active && (
                <span className="absolute left-0 top-1/2 -translate-y-1/2 h-6 w-1 rounded-r-full bg-gradient-to-b from-violet-500 to-fuchsia-500" />
              )}
              <Icon className="h-4 w-4" />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="p-4 border-t">
        <div className="rounded-xl border bg-gradient-to-br from-violet-500/10 via-fuchsia-500/5 to-transparent p-4">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="h-4 w-4 text-violet-500" />
            <span className="text-xs font-semibold">Powered by Claude</span>
          </div>
          <p className="text-xs text-muted-foreground">
            High-quality translations using your local Claude CLI — no API keys
            required.
          </p>
        </div>
      </div>
    </aside>
  );
}
