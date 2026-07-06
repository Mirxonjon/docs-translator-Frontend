import Link from "next/link";
import { Languages } from "lucide-react";
import { cn } from "@/lib/utils";

interface LogoProps {
  className?: string;
  href?: string;
  size?: "sm" | "md" | "lg";
}

export function Logo({ className, href = "/", size = "md" }: LogoProps) {
  const sizes = {
    sm: { icon: "h-6 w-6", text: "text-base" },
    md: { icon: "h-8 w-8", text: "text-lg" },
    lg: { icon: "h-10 w-10", text: "text-xl" },
  } as const;

  return (
    <Link href={href} className={cn("flex items-center gap-2.5 group", className)}>
      <div className="relative">
        <div className="absolute inset-0 bg-gradient-to-br from-violet-500 to-fuchsia-500 blur-md opacity-40 group-hover:opacity-60 transition-opacity rounded-xl" />
        <div className="relative flex items-center justify-center rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-500 p-1.5">
          <Languages className={cn("text-white", sizes[size].icon)} />
        </div>
      </div>
      <span className={cn("font-bold tracking-tight", sizes[size].text)}>
        Docs<span className="gradient-text">Translator</span>
      </span>
    </Link>
  );
}
