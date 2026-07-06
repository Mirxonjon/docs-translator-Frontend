"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FileText, LayoutDashboard, Sparkles } from "lucide-react";
import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";
import { UserMenu } from "./UserMenu";
import { cn } from "@/lib/utils";

const MOBILE_NAV = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard },
  { href: "/documents", label: "Docs", icon: FileText },
  { href: "/jobs", label: "Jobs", icon: Sparkles },
];

export function Topbar() {
  const pathname = usePathname();

  return (
    <>
      <header className="h-16 border-b bg-background/80 backdrop-blur-xl sticky top-0 z-30 flex items-center justify-between px-4 lg:px-8">
        <div className="lg:hidden">
          <Logo size="sm" href="/dashboard" />
        </div>
        <div className="hidden lg:block" />
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <UserMenu />
        </div>
      </header>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t bg-background/95 backdrop-blur-xl">
        <div className="grid grid-cols-3">
          {MOBILE_NAV.map(({ href, label, icon: Icon }) => {
            const active =
              pathname === href || (href !== "/dashboard" && pathname?.startsWith(href));
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex flex-col items-center justify-center gap-1 py-3 text-xs",
                  active ? "text-primary" : "text-muted-foreground",
                )}
              >
                <Icon className="h-5 w-5" />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
