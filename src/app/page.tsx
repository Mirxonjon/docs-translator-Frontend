"use client";

import Link from "next/link";
import {
  ArrowRight,
  FileText,
  Globe,
  Languages,
  Lock,
  Sparkles,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Logo } from "@/components/layout/Logo";
import { ThemeToggle } from "@/components/layout/ThemeToggle";

const FEATURES = [
  {
    icon: FileText,
    title: "PDF, DOCX, TXT, MD",
    desc: "Upload any document — we extract the text, chunk it intelligently and translate while preserving formatting.",
  },
  {
    icon: Sparkles,
    title: "Powered by Claude",
    desc: "Uses your local Claude CLI for high-quality translations. No OpenAI key, no separate billing.",
  },
  {
    icon: Globe,
    title: "12+ languages",
    desc: "Uzbek, Russian, English, Turkish, Arabic, Spanish, French, German, Chinese, Japanese and more.",
  },
  {
    icon: Zap,
    title: "Async job queue",
    desc: "Celery + Redis worker pipeline. Translate huge documents in the background with real-time progress.",
  },
  {
    icon: Lock,
    title: "Self-hosted",
    desc: "Your data never leaves your machine. PostgreSQL + Redis run locally in Docker.",
  },
  {
    icon: Languages,
    title: "Chunk-by-chunk",
    desc: "Paragraph-aware splitting and idempotent retries keep large translations reliable.",
  },
];

export default function LandingPage() {
  return (
    <div className="relative min-h-screen overflow-x-hidden">
      {/* Background */}
      <div className="fixed inset-0 -z-10">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 h-[600px] w-[800px] bg-gradient-to-r from-violet-500/20 via-fuchsia-500/20 to-indigo-500/20 blur-3xl rounded-full" />
        <div className="absolute inset-0 bg-grid-pattern bg-[size:48px_48px] opacity-30 [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
      </div>

      {/* Nav */}
      <header className="sticky top-0 z-30 backdrop-blur-xl bg-background/60 border-b">
        <div className="container flex h-16 items-center justify-between">
          <Logo />
          <nav className="flex items-center gap-2">
            <ThemeToggle />
            <Button variant="ghost" asChild>
              <Link href="/login">Sign in</Link>
            </Button>
            <Button variant="gradient" asChild>
              <Link href="/register">
                Get started <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="container py-20 lg:py-32">
        <div className="mx-auto max-w-4xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border bg-card/60 backdrop-blur px-4 py-1.5 text-xs font-medium mb-6 animate-fade-in">
            <Sparkles className="h-3 w-3 text-violet-500" />
            <span>Self-hosted • Claude-powered • No API key</span>
          </div>
          <h1 className="text-5xl md:text-7xl font-bold tracking-tight leading-tight animate-fade-in">
            Translate documents <br />
            <span className="gradient-text">in any language</span>
          </h1>
          <p className="mt-6 text-lg text-muted-foreground max-w-2xl mx-auto animate-fade-in">
            Drag a PDF, DOCX or Markdown file — get a high-quality translation in
            seconds. Powered by your local Claude CLI, no external API keys
            required.
          </p>
          <div className="mt-10 flex flex-col sm:flex-row gap-3 justify-center animate-fade-in">
            <Button size="lg" variant="gradient" asChild>
              <Link href="/register">
                Start translating <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button size="lg" variant="outline" asChild>
              <Link href="/login">I already have an account</Link>
            </Button>
          </div>
        </div>

        {/* Demo card */}
        <div className="mt-20 mx-auto max-w-3xl">
          <div className="relative">
            <div className="absolute -inset-1 bg-gradient-to-r from-violet-500 to-fuchsia-500 rounded-2xl opacity-30 blur-xl" />
            <Card className="relative glass shadow-2xl">
              <CardContent className="p-0">
                <div className="grid grid-cols-1 md:grid-cols-2">
                  <div className="p-6 border-b md:border-b-0 md:border-r">
                    <div className="flex items-center gap-2 mb-3 text-xs text-muted-foreground">
                      <FileText className="h-3 w-3" />
                      english · pdf
                    </div>
                    <p className="text-sm leading-relaxed">
                      Football is the most popular sport in the world. Players run on
                      the field with a ball. The goalkeeper protects the goal while
                      strikers try to score.
                    </p>
                  </div>
                  <div className="p-6">
                    <div className="flex items-center gap-2 mb-3 text-xs text-muted-foreground">
                      <Languages className="h-3 w-3 text-violet-500" />
                      o&apos;zbek · translated
                    </div>
                    <p className="text-sm leading-relaxed">
                      Football dunyodagi eng mashhur sport turidir. O&apos;yinchilar
                      maydonda to&apos;p bilan yugurishadi. Darvozabon darvozani himoya
                      qiladi, hujumchilar esa gol urishga harakat qilishadi.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="container py-20 lg:py-32">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <h2 className="text-4xl font-bold tracking-tight">
            Everything you need to <span className="gradient-text">translate at scale</span>
          </h2>
          <p className="mt-4 text-muted-foreground">
            Built for engineers who want a self-hosted translation pipeline they can
            trust.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map(({ icon: Icon, title, desc }) => (
            <Card
              key={title}
              className="gradient-border hover:shadow-lg hover:-translate-y-1 transition-all"
            >
              <CardContent className="p-6">
                <div className="h-10 w-10 rounded-lg bg-gradient-to-br from-violet-500/20 to-fuchsia-500/20 flex items-center justify-center mb-4">
                  <Icon className="h-5 w-5 text-violet-500" />
                </div>
                <h3 className="font-semibold text-lg mb-2">{title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="container py-20">
        <Card className="relative overflow-hidden border-0">
          <div className="absolute inset-0 bg-gradient-to-br from-violet-600 to-fuchsia-500" />
          <CardContent className="relative p-12 lg:p-20 text-center text-white">
            <h2 className="text-3xl md:text-5xl font-bold tracking-tight">
              Ready to translate your first document?
            </h2>
            <p className="mt-4 text-white/90 max-w-xl mx-auto">
              Create a free account and translate your first document in under 30
              seconds.
            </p>
            <Button size="lg" variant="secondary" asChild className="mt-8">
              <Link href="/register">
                Get started for free <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </section>

      {/* Footer */}
      <footer className="container py-10 border-t mt-10">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <Logo size="sm" />
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} DocsTranslator • Built with FastAPI · Next.js · Claude
          </p>
        </div>
      </footer>
    </div>
  );
}
