import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  HandCoins,
  Shield,
  Users,
  TrendingUp,
  Smartphone,
  Leaf,
  ChevronRight,
  CheckCircle2,
} from "lucide-react";

export default function HomePage() {
  const features = [
    {
      icon: Users,
      title: "Savings Groups",
      description:
        "Create and manage village banking groups, women's savings circles, youth groups, and more.",
    },
    {
      icon: HandCoins,
      title: "Contributions & Loans",
      description:
        "Track recurring savings contributions, manage group treasury, and issue/receive group-backed loans.",
    },
    {
      icon: Shield,
      title: "Secure Records",
      description:
        "Auditable financial records, transparent approvals, and role-based governance for every group.",
    },
    {
      icon: TrendingUp,
      title: "Real Reporting",
      description:
        "Clear reports in Zambian Kwacha on savings, loans outstanding, contributions, and group performance.",
    },
    {
      icon: Smartphone,
      title: "Mobile First",
      description:
        "Designed for phones and low bandwidth — simple interfaces that work in every Zambian community.",
    },
    {
      icon: Leaf,
      title: "Future Stellar Ready",
      description:
        "Built to integrate with the Stellar network and Soroban smart contracts for transparent settlement.",
    },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-50 w-full border-b bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-kwacha text-white">
              <HandCoins className="h-5 w-5" />
            </div>
            <span className="font-bold text-lg">BantuSave</span>
          </Link>
          <nav className="hidden md:flex items-center gap-6 text-sm">
            <Link href="#features" className="text-muted-foreground hover:text-foreground">
              Features
            </Link>
            <Link href="#how" className="text-muted-foreground hover:text-foreground">
              How it works
            </Link>
            <Link href="#community" className="text-muted-foreground hover:text-foreground">
              For Communities
            </Link>
          </nav>
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link href="/login">Log in</Link>
            </Button>
            <Button asChild size="sm" variant="success">
              <Link href="/register">
                Get started <ChevronRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="relative overflow-hidden">
          <div className="absolute inset-0 -z-10 bg-gradient-to-b from-brand-50 to-background" />
          <div className="container py-20 md:py-28">
            <div className="mx-auto max-w-3xl text-center">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-kwacha/30 bg-kwacha/10 px-4 py-1.5 text-sm font-medium text-kwacha-dark">
                <Leaf className="h-4 w-4" />
                Built for Zambia
              </div>
              <h1 className="text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl">
                Community savings.
                <br />
                <span className="text-kwacha">Digital finance.</span>
              </h1>
              <p className="mt-6 text-lg text-muted-foreground md:text-xl">
                BantuSave helps savings groups across Zambia manage contributions,
                loans, treasuries, and governance — transparently, in Kwacha, and
                on any mobile phone.
              </p>
              <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <Button asChild size="lg" variant="success">
                  <Link href="/register">
                    Create your free account
                    <ChevronRight className="ml-2 h-5 w-5" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline">
                  <Link href="/login">I already have an account</Link>
                </Button>
              </div>
              <div className="mt-10 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-kwacha" />
                  Designed for village banking
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-kwacha" />
                  No hidden fees
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-kwacha" />
                  Works offline-ready
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="container py-16 md:py-24">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
              Everything a savings group needs
            </h2>
            <p className="mt-4 text-muted-foreground">
              From weekly contributions to group-backed loans to transparent
              treasuries — BantuSave manages the full cycle in simple Kwacha terms.
            </p>
          </div>
          <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="rounded-xl border bg-card p-6 shadow-sm transition-colors hover:border-kwacha/30"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-lg bg-brand-50 text-kwacha">
                  <feature.icon className="h-6 w-6" />
                </div>
                <h3 className="font-semibold text-lg">{feature.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section id="how" className="bg-brand-50/40 py-16 md:py-24">
          <div className="container">
            <div className="mx-auto max-w-2xl text-center">
              <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
                How BantuSave works
              </h2>
              <p className="mt-4 text-muted-foreground">
                A simple 4-step flow that mirrors how Zambian savings groups already
                operate — just more organised and transparent.
              </p>
            </div>
            <div className="mt-14 grid gap-8 md:grid-cols-4">
              {[
                {
                  step: "1",
                  title: "Create or join a group",
                  desc: "Start a new savings circle or request to join an existing group in your community.",
                },
                {
                  step: "2",
                  title: "Set savings cycles",
                  desc: "Agree on weekly or monthly contributions — K200, K500, K1,000 or whatever fits your group.",
                },
                {
                  step: "3",
                  title: "Contribute & borrow",
                  desc: "Members make contributions and can apply for loans, approved by the group treasury.",
                },
                {
                  step: "4",
                  title: "Track & share-out",
                  desc: "View group savings, outstanding loans, and prepare for cycle-end share-outs with confidence.",
                },
              ].map((item) => (
                <div key={item.step} className="relative">
                  <div className="text-6xl font-bold text-kwacha/20">
                    0{item.step}
                  </div>
                  <h3 className="mt-2 font-semibold text-lg">{item.title}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="community" className="container py-16 md:py-24">
          <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <h2 className="text-3xl font-bold tracking-tight md:text-4xl">
                Built for Zambian communities
              </h2>
              <p className="mt-4 text-muted-foreground">
                BantuSave is not a generic fintech app. It is designed from the
                ground up for the savings behaviours that millions of Zambians
                already trust.
              </p>
              <ul className="mt-8 space-y-4 text-sm">
                {[
                  "Women's savings groups across all 10 provinces",
                  "Village banking cycles with clear rotation order",
                  "Church, youth, farmer, and market-trader groups",
                  "Employee cooperatives and community unions",
                  "Simple Kwacha language — no crypto jargon",
                ].map((line) => (
                  <li key={line} className="flex items-start gap-3">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 text-kwacha shrink-0" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-10">
                <Button asChild size="lg" variant="success">
                  <Link href="/register">
                    Start your group
                    <ChevronRight className="ml-2 h-5 w-5" />
                  </Link>
                </Button>
              </div>
            </div>
            <div className="rounded-2xl border bg-card p-8 shadow-sm">
              <div className="rounded-xl bg-brand-50 p-6">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <div className="text-sm text-muted-foreground">Example group</div>
                    <div className="font-semibold text-lg">Chipata Women&apos;s Savings Group</div>
                  </div>
                  <span className="rounded-full bg-kwacha/10 px-3 py-1 text-xs font-medium text-kwacha-dark">
                    Active
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-lg bg-white p-4">
                    <div className="text-xs text-muted-foreground">Members</div>
                    <div className="mt-1 text-2xl font-bold">18</div>
                  </div>
                  <div className="rounded-lg bg-white p-4">
                    <div className="text-xs text-muted-foreground">Cycle</div>
                    <div className="mt-1 text-2xl font-bold">3 / 12</div>
                  </div>
                  <div className="rounded-lg bg-white p-4">
                    <div className="text-xs text-muted-foreground">Group savings</div>
                    <div className="mt-1 text-2xl font-bold text-kwacha-dark">
                      K62,500
                    </div>
                  </div>
                  <div className="rounded-lg bg-white p-4">
                    <div className="text-xs text-muted-foreground">Contribution</div>
                    <div className="mt-1 text-2xl font-bold text-kwacha-dark">K500/wk</div>
                  </div>
                </div>
              </div>
              <div className="mt-6 space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Next contribution</span>
                  <span className="font-medium">Friday · K500 due</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Outstanding loans</span>
                  <span className="font-medium">K21,000 · 4 members</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Savings goal</span>
                  <span className="font-medium">K108,000 by Dec 2026</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="container pb-16 md:pb-24">
          <div className="rounded-2xl border bg-gradient-to-br from-kwacha to-kwacha-dark p-10 text-white shadow-lg md:p-14">
            <div className="grid gap-8 md:grid-cols-2 md:items-center">
              <div>
                <h2 className="text-3xl font-bold md:text-4xl">
                  Ready to build stronger community savings?
                </h2>
                <p className="mt-4 text-white/90">
                  Join BantuSave today. Free for groups during our early access
                  phase.
                </p>
              </div>
              <div className="flex flex-col gap-3 md:items-end">
                <Button
                  asChild
                  size="lg"
                  className="bg-white text-kwacha-dark hover:bg-white/90"
                >
                  <Link href="/register">Create free account</Link>
                </Button>
                <Button
                  asChild
                  size="lg"
                  variant="outline"
                  className="border-white/30 text-white hover:bg-white/10"
                >
                  <Link href="/login">Sign in to your account</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t bg-background">
        <div className="container flex flex-col gap-4 py-10 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <HandCoins className="h-4 w-4 text-kwacha" />
            <span>
              © {new Date().getFullYear()} BantuSave. Community savings. Digital
              finance. Built for Zambia.
            </span>
          </div>
          <div className="flex items-center gap-4 text-sm text-muted-foreground">
            <Link href="#" className="hover:text-foreground">Privacy</Link>
            <Link href="#" className="hover:text-foreground">Terms</Link>
            <Link href="#" className="hover:text-foreground">Support</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
