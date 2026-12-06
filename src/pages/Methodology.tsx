import { motion, AnimatePresence } from "framer-motion";
import ValueTempoLogo from "@/assets/ValueTempo_Logo_main.png";
import { Footer } from "@/components/Footer";
import { ArrowLeft, ChevronDown, Layers, Target, DollarSign, Shield, Users, BookOpen, BarChart3, Lightbulb, List, X } from "lucide-react";
import { Link } from "react-router-dom";
import { ResourcesDropdown } from "@/components/ResourcesDropdown";
import { SEOHead } from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import { useState, useEffect, useRef } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { trackBookingClick } from "@/utils/analytics";

const tocSections = [
  { id: "why-trust", label: "Why Trust Infrastructure Matters" },
  { id: "trust-stack", label: "The Trust Stack" },
  { id: "dimensions", label: "The Eight Dimensions" },
  { id: "how-it-works", label: "How It Works" },
  { id: "scoring", label: "The 0–2 Scoring System" },
  { id: "confidence", label: "Confidence Labels" },
  { id: "analytics-miss", label: "What Analytics Miss" },
  { id: "why-ai", label: "Why This Matters for AI" },
];

const Methodology = () => {
  const [activeSection, setActiveSection] = useState("");
  const [showScrolled, setShowScrolled] = useState(false);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting);
        if (visible.length > 0) {
          setActiveSection(visible[0].target.id);
        }
      },
      { rootMargin: "-80px 0px -60% 0px", threshold: 0.1 }
    );
    tocSections.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const handleScroll = () => setShowScrolled(window.scrollY > 300);
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
    setMobileTocOpen(false);
  };

  return (
    <div className="min-h-screen bg-background">
      <SEOHead
        title="AVS Rubric Methodology — How We Score Trust Infrastructure"
        description="The AVS Rubric evaluates AI products across 8 trust dimensions using a four-layer Trust Stack hierarchy. Learn about our scoring system, confidence labels, and evidence-based methodology."
        canonicalUrl="https://valuetempo.lovable.app/methodology"
        publishedDate="2026-01-15"
        tags={["methodology", "AVS Rubric", "trust stack", "scoring system", "AI evaluation"]}
      />

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-white/75 backdrop-blur-md">
        <div className="container mx-auto px-5 md:px-10 h-[72px] flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/">
              <img alt="ValueTempo" className="h-8" src={ValueTempoLogo} />
            </Link>
          </div>
          <nav className="hidden md:flex items-center gap-6">
            <Link to="/methodology" className="text-sm font-medium text-primary">Methodology</Link>
            <ResourcesDropdown />
            <Button
              size="sm"
              className="bg-vt-midnight text-white hover:bg-vt-midnight/90 rounded-[20px] px-5 h-9"
              asChild
            >
              <Link to="/#url-input">Analyze</Link>
            </Button>
          </nav>
        </div>
      </header>

      {/* Mobile floating TOC */}
      <AnimatePresence>
        {showScrolled && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="lg:hidden fixed bottom-6 right-6 z-50"
          >
            {mobileTocOpen ? (
              <div className="bg-card/95 backdrop-blur-xl border border-border rounded-xl shadow-2xl p-4 w-64">
                <div className="flex items-center justify-between mb-3">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">On this page</p>
                  <button onClick={() => setMobileTocOpen(false)} className="text-muted-foreground hover:text-foreground">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-1 max-h-64 overflow-y-auto">
                  {tocSections.map(({ id, label }) => (
                    <button
                      key={id}
                      onClick={() => scrollTo(id)}
                      className={`block w-full text-left text-sm py-1.5 px-3 rounded-md transition-colors ${
                        activeSection === id
                          ? "text-primary bg-primary/10 font-medium"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <button
                onClick={() => setMobileTocOpen(true)}
                className="p-3 rounded-full bg-primary text-primary-foreground shadow-2xl hover:scale-105 transition-transform"
              >
                <List className="w-5 h-5" />
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="container mx-auto px-4 py-12">
        <div className="flex gap-10 max-w-6xl mx-auto">

          {/* Sticky TOC — desktop only */}
          <aside className="hidden lg:block w-56 shrink-0">
            <div className="sticky top-24 space-y-1">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">On this page</p>
              {tocSections.map(({ id, label }) => (
                <button
                  key={id}
                  onClick={() => scrollTo(id)}
                  className={`block w-full text-left text-sm py-1.5 px-3 rounded-md transition-colors ${
                    activeSection === id
                      ? "text-primary bg-primary/10 font-medium"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </aside>

          {/* Main content */}
          <main className="flex-1 max-w-3xl">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
              <Link to="/" className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-8 text-sm">
                <ArrowLeft className="w-4 h-4" />
                Back to Home
              </Link>

              <h1 className="text-4xl font-bold mb-3 tracking-tight">The AVS Rubric: Methodology</h1>
              <p className="text-lg text-muted-foreground mb-12 leading-relaxed">
                How we measure whether your trust infrastructure is strong enough to enable buyability — so AI product growth can compound.
              </p>

              {/* ─── Why Trust Infrastructure ─── */}
              <section id="why-trust" className="scroll-mt-24 mb-16">
                <SectionHeading icon={<Lightbulb className="w-5 h-5" />} title="Why Trust Infrastructure Determines AI Product Growth" />
                <p className="text-muted-foreground mb-4 leading-relaxed">
                  AI-native products face a unique market constraint: buyers can't predict how your product will behave before purchasing.
                </p>
                <p className="text-muted-foreground mb-4 leading-relaxed">
                  Unlike traditional SaaS where workflows are deterministic ("click here, get this result"), AI outputs vary based on context, model versions, and user inputs. This unpredictability creates a <strong className="text-foreground">trust gap</strong> that breaks traditional growth loops before they can compound.
                </p>
                <Callout>
                  The Adaptive Value System (AVS) Rubric measures the trust infrastructure that enables buyability: the degree to which a buyer can independently understand, evaluate, budget for, and justify a product without engaging sales. When that infrastructure is strong, buyability follows.
                </Callout>
              </section>

              {/* ─── The Trust Stack ─── */}
              <section id="trust-stack" className="scroll-mt-24 mb-16">
                <SectionHeading icon={<Layers className="w-5 h-5" />} title="The Trust Stack" />
                <p className="text-muted-foreground mb-6 leading-relaxed">
                  The rubric assesses eight trust dimensions organized in a hierarchical stack. Gaps in lower layers cascade upward, making upper layers unstable.
                </p>

                <div className="space-y-2 mb-4">
                  {[
                    { layer: 4, name: "Enterprise Readiness", question: "Can buyers verify your security, compliance, and governance posture?", opacity: "bg-primary/15 border-primary/40" },
                    { layer: 3, name: "Operational Controls", question: "Can customers forecast spend, control limits & avoid surprises?", opacity: "bg-primary/5 border-primary/20" },
                    { layer: 2, name: "Pricing Architecture", question: "Do pricing tiers and units match how buyers actually purchase?", opacity: "bg-primary/15 border-primary/40" },
                    { layer: 1, name: "Product-ICP Clarity", question: "Do you know who you serve & what success looks like?", opacity: "bg-primary/5 border-primary/20" },
                  ].map((l, i) => (
                    <div key={l.layer}>
                      <div className={`p-4 rounded-lg border ${l.opacity}`}>
                        <div className="text-xs font-semibold text-muted-foreground mb-0.5 uppercase tracking-wider">Layer {l.layer}: {l.name}</div>
                        <div className="text-foreground font-medium text-sm">{l.question}</div>
                      </div>
                      {i < 3 && <div className="text-center text-muted-foreground/60 text-xs py-0.5">↑</div>}
                    </div>
                  ))}
                </div>
              </section>

              {/* ─── The Eight Dimensions ─── */}
              <section id="dimensions" className="scroll-mt-24 mb-16">
                <SectionHeading icon={<BarChart3 className="w-5 h-5" />} title="The Eight Dimensions" />
                <p className="text-muted-foreground mb-6 leading-relaxed">
                  Click any dimension to expand its details.
                </p>

                <Accordion type="multiple" className="space-y-3">
                  <LayerGroup label="Layer 1: Product-ICP Clarity" color="text-primary">
                    <DimensionAccordion
                      value="d1"
                      num={1}
                      title="Product North Star"
                      question="Do you have a clearly stated, measurable outcome metric that defines success for your customers?"
                      evaluate="Whether your primary outcome metric is explicitly stated and operationally defined. Not your company vision, but the quantifiable result customers should track (e.g., &quot;minutes of production-ready audio generated&quot; or &quot;support tickets resolved by AI agent&quot;)."
                      matters="Without a clear North Star, customers can't quantify the value they receive, and you can't align product development and pricing around a single, impactful metric."
                    />
                    <DimensionAccordion
                      value="d2"
                      num={2}
                      title="ICP & Job Clarity"
                      question="Is your target user and their workflow problem crystal clear?"
                      evaluate="Whether your ideal customer profile is explicitly named and their job-to-be-done is anchored in a specific workflow context."
                      matters='Generic positioning ("for everyone") means your pricing, packaging, and trust signals can&apos;t be optimized for anyone. Specificity enables predictability.'
                    />
                  </LayerGroup>

                  <LayerGroup label="Layer 2: Pricing Architecture" color="text-primary">
                    <DimensionAccordion
                      value="d3"
                      num={3}
                      title="Buyer & Budget Alignment"
                      question="Do your pricing plans map to who buys and how they approve?"
                      evaluate="Whether tiers target distinct buyer segments (individual, team, enterprise) with matching payment methods (card vs. invoice/PO), commercial terms (overage and cancellation policies), and a clear upgrade path from self-serve to enterprise."
                      matters="A user might love your product, but if the pricing doesn't match their approval authority, payment method, or procurement process, the sale stalls. This dimension measures whether the right buyer can find the right plan and get it approved."
                    />
                    <DimensionAccordion
                      value="d4"
                      num={4}
                      title="Value Unit"
                      question="Is your billable unit predictable and auditable?"
                      evaluate="Whether customers can track, verify, and forecast consumption of the unit you charge for (credits, characters, API calls, minutes, etc.)."
                      matters="If customers can't independently verify what they've consumed, every bill feels like a black box. Trust erodes with each invoice."
                    />
                  </LayerGroup>

                  <LayerGroup label="Layer 3: Operational Controls" color="text-primary">
                    <DimensionAccordion
                      value="d5"
                      num={5}
                      title="Cost Driver Mapping"
                      question="Can customers forecast their spend based on usage patterns?"
                      evaluate="Whether the relationship between customer actions (generate audio, make API call, process document) and costs is explicitly documented with examples."
                      matters='Opaque cost drivers lead to "surprise bills." When customers can&apos;t map their workflows to costs, they either under-consume (leaving value on table) or over-consume (creating churn-inducing billing surprises).'
                    />
                    <DimensionAccordion
                      value="d6"
                      num={6}
                      title="Pools & Packaging"
                      question="Are included units, pool mechanics, and add-on paths clearly defined?"
                      evaluate="Whether each tier documents its included units, reset cadence (daily/monthly/annual), rollover rules, top-up options, and how usage pools are scoped (per-user vs. shared). Whether a free tier or trial separates exploration from production commitment."
                      matters="Buyers need to forecast real spend from a pricing page. Without documented pool mechanics — what resets when, what rolls over, what happens if you need more mid-cycle — the plan looks simple but the bill is unpredictable."
                    />
                    <DimensionAccordion
                      value="d7"
                      num={7}
                      title="Overages & Risk Allocation"
                      question="What happens when usage exceeds the plan?"
                      evaluate="Whether overage pricing, limit behavior (hard stop, soft limit, auto top-up), grace buffers, spike protection, and dispute/refund processes are documented before the customer hits a limit."
                      matters="Surprise overages are the #1 trust destroyer for usage-based pricing. Buyers need to know the rules at the edges — what triggers an overage, what it costs, and what recourse they have — before committing, not after."
                    />
                  </LayerGroup>

                  <LayerGroup label="Layer 4: Enterprise Readiness" color="text-primary">
                    <DimensionAccordion
                      value="d8"
                      num={8}
                      title="Safety Rails & Trust Surfaces"
                      question="Is trust infrastructure — controls, visibility, and governance — published and verifiable?"
                      evaluate="Whether budget caps, usage dashboards, audit logs, admin controls (RBAC, SCIM), compliance certifications (SOC 2, ISO 27001), and trust center documentation are available, configurable, and published."
                      matters="Enterprise buyers require governance infrastructure before they can approve a purchase. Without published trust surfaces — admin controls, audit trails, compliance certifications, usage visibility — deals stall at procurement regardless of product quality."
                    />
                  </LayerGroup>
                </Accordion>
              </section>

              {/* ─── How It Works ─── */}
              <section id="how-it-works" className="scroll-mt-24 mb-16">
                <SectionHeading icon={<BookOpen className="w-5 h-5" />} title="How It Works" />

                <h3 className="text-lg font-semibold mb-3 mt-6">Input: Publicly Observable Signals</h3>
                <p className="text-muted-foreground mb-4 leading-relaxed">
                  You enter your company URL. The AVS Rubric Agent crawls up to 25 pages across your public digital presence, prioritizing high-intent surfaces using a weighted scoring engine:
                </p>
                <div className="grid sm:grid-cols-2 gap-3 mb-6">
                  {[
                    ["Homepage", "Primary positioning, outcome claims, ICP signals"],
                    ["Pricing page", "Tier structure, unit definitions, overage behavior, billing options"],
                    ["Documentation & API reference", "Cost calculators, usage examples, metering details, quickstarts"],
                    ["Blog & changelog", "Product updates, case studies with quantified outcomes"],
                    ["Trust center", "Security controls, compliance certifications, audit surfaces"],
                    ["Use cases & case studies", "Workflow specificity, customer outcomes, proof artifacts"],
                    ["Help center / Knowledge base", "Overage policies, limit behaviors, cancellation/refund terms, billing FAQs"],
                    ["Billing & plan documentation", "Plan comparison, billing mechanics, seat/credit management, upgrade/downgrade behavior"],
                  ].map(([title, desc]) => (
                    <div key={title} className="p-3 rounded-lg bg-muted/40 border border-border/40">
                      <p className="text-sm font-medium text-foreground">{title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{desc}</p>
                    </div>
                  ))}
                </div>

                <h4 className="text-sm font-semibold mb-3 text-foreground">Evidence Quality Rules</h4>
                <p className="text-muted-foreground mb-3 text-sm leading-relaxed">
                  Not all public content counts as evidence. The rubric enforces strict quality filters:
                </p>
                <ul className="space-y-1.5 text-sm text-muted-foreground mb-4 pl-4">
                  <li>• <strong className="text-foreground">Rejected as evidence:</strong> copyright footers, cookie banners, navigation menus, social media links, generic legal boilerplate, partner logos without context, job postings, and auto-generated content.</li>
                  <li>• <strong className="text-foreground">Marketing slogans rejected</strong> unless accompanied by specific, concrete details (metrics, features, workflows, pricing numbers).</li>
                  <li>• <strong className="text-foreground">Every citation must be specific:</strong> page + concrete fact (e.g., "Pricing page lists 3 tiers: Free, Pro ($49/mo), Enterprise (custom)").</li>
                  <li>• <strong className="text-foreground">Duplicate evidence is counted once</strong> — the same fact on multiple pages does not inflate confidence.</li>
                </ul>
                <Callout>
                  The report reflects what your prospects can actually see — not what you believe you're communicating. When trust infrastructure gaps exist, buyability suffers.
                </Callout>

                <h3 className="text-lg font-semibold mb-3 mt-8">Output</h3>
                <p className="text-muted-foreground mb-4 leading-relaxed">
                  You receive a buyability report with a total score (0–16, mapped to a maturity band) that shows how strong your trust infrastructure is across all eight dimensions:
                </p>
                <ul className="space-y-2 text-sm text-muted-foreground mb-4">
                  {[
                    ["Overall AVS Score", "Sum of 8 dimension scores (each 0–2), categorized as Developing, Credible, Trusted, or Exemplary"],
                    ["Dimension breakdown", "Individual 0–2 scores with subtest-level detail for each of the 8 dimensions"],
                    ["Strengths & weaknesses", "What's working, what's missing, and what it enables or blocks"],
                    ["Trust breakpoints", "Specific gaps that are actively blocking trust and growth"],
                    ["Confidence labels", "How certain each assessment is, based on evidence quality"],
                    ["90-day focus", "Prioritized actions with measurable outcomes to close trust gaps"],
                  ].map(([b, d]) => (
                    <li key={b}><strong className="text-foreground">{b}</strong> — {d}</li>
                  ))}
                </ul>
              </section>

              {/* ─── The 0–2 Scoring System ─── */}
              <section id="scoring" className="scroll-mt-24 mb-16">
                <SectionHeading icon={<BarChart3 className="w-5 h-5" />} title="The 0–2 Scoring System" />
                <p className="text-muted-foreground mb-6 leading-relaxed">
                  Each dimension is scored on a <strong className="text-foreground">0–2 scale</strong> using a deterministic, subtest-based methodology. Scores are not subjective ratings — they are computed from evidence.
                </p>

                <h3 className="text-lg font-semibold mb-3">Score Definitions</h3>
                <div className="space-y-3 mb-8">
                  {[
                    { score: "0", label: "Not Present", color: "border-red-500/40 bg-red-500/5", meaning: "The trust signal is absent or too vague to be actionable. Fewer than 3 of 6 subtests pass.", action: "This is a critical gap — prospects cannot evaluate this aspect of your product." },
                    { score: "1", label: "Partial", color: "border-yellow-500/40 bg-yellow-500/5", meaning: "Partial evidence exists but key elements are missing. 3–4 of 6 subtests pass, or a hard gate caps the score.", action: "Foundation exists but isn't complete enough to build trust at scale." },
                    { score: "2", label: "Strong", color: "border-green-500/40 bg-green-500/5", meaning: "Clear, specific, and verifiable evidence across the dimension. 5–6 of 6 subtests pass with no gate failures.", action: "This dimension is actively building trust and enabling growth." },
                  ].map((s) => (
                    <div key={s.score} className={`p-4 rounded-lg border ${s.color}`}>
                      <div className="flex items-baseline gap-3 mb-1">
                        <span className="font-mono font-bold text-foreground text-lg">{s.score}</span>
                        <span className="font-semibold text-foreground text-sm">{s.label}</span>
                      </div>
                      <p className="text-sm text-muted-foreground">{s.meaning}</p>
                      <p className="text-sm text-foreground font-medium mt-1">{s.action}</p>
                    </div>
                  ))}
                </div>

                <h3 className="text-lg font-semibold mb-3">How Scores Are Computed</h3>
                <p className="text-muted-foreground mb-4 leading-relaxed">
                  Each dimension uses <strong className="text-foreground">6 subtests</strong> (5 for Buyer & Budget Alignment). Each subtest is binary: pass (1) or fail (0). The subtests evaluate specific, observable criteria — not subjective impressions.
                </p>

                <div className="p-4 rounded-lg bg-muted/40 border border-border/40 mb-6">
                  <p className="text-sm font-semibold text-foreground mb-2">Points → Score Mapping</p>
                  <div className="grid grid-cols-3 gap-3 text-sm">
                    <div className="p-2 rounded bg-red-500/10 text-center">
                      <p className="font-mono font-bold text-foreground">0–2 pts</p>
                      <p className="text-muted-foreground text-xs">Score = 0</p>
                    </div>
                    <div className="p-2 rounded bg-yellow-500/10 text-center">
                      <p className="font-mono font-bold text-foreground">3–4 pts</p>
                      <p className="text-muted-foreground text-xs">Score = 1</p>
                    </div>
                    <div className="p-2 rounded bg-green-500/10 text-center">
                      <p className="font-mono font-bold text-foreground">5–6 pts</p>
                      <p className="text-muted-foreground text-xs">Score = 2</p>
                    </div>
                  </div>
                </div>

                <h3 className="text-lg font-semibold mb-3">Hard Gates</h3>
                <p className="text-muted-foreground mb-4 leading-relaxed">
                  Certain subtests act as <strong className="text-foreground">hard gates</strong> — if they fail, the dimension score is capped regardless of how many other subtests pass. Gates enforce that critical capabilities (like auditability, measurability, or stated outcomes) cannot be bypassed.
                </p>
                <div className="p-4 rounded-lg bg-muted/40 border border-border/40 mb-6">
                  <p className="text-sm text-muted-foreground leading-relaxed">
                    <strong className="text-foreground">Example:</strong> In the "Value Unit" dimension, if the unit definition lacks auditability (no dashboard breakdown or export logs), the score is capped at 1 — even if all other subtests pass. A billable unit that customers can't verify isn't production-grade.
                  </p>
                </div>

                <h3 className="text-lg font-semibold mb-3">Overall Score & Maturity Bands</h3>
                <p className="text-muted-foreground mb-4 leading-relaxed">
                  The total AVS score is the sum of all 8 dimension scores (max 16). This maps to a maturity band:
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
                  {[
                    { band: "Developing", range: "0–4", color: "bg-red-500/10 border-red-500/30" },
                    { band: "Credible", range: "5–8", color: "bg-yellow-500/10 border-yellow-500/30" },
                    { band: "Trusted", range: "9–12", color: "bg-blue-500/10 border-blue-500/30" },
                    { band: "Exemplary", range: "13–16", color: "bg-green-500/10 border-green-500/30" },
                  ].map((b) => (
                    <div key={b.band} className={`p-3 rounded-lg border text-center ${b.color}`}>
                      <p className="font-semibold text-foreground text-sm">{b.band}</p>
                      <p className="font-mono text-xs text-muted-foreground">{b.range}</p>
                    </div>
                  ))}
                </div>

                <Callout>
                  Scores are computed from an evidence ledger — every fact is tracked with its source, reliability, and page reference. This makes scores reproducible and auditable.
                </Callout>
              </section>

              {/* ─── Confidence Labels ─── */}
              <section id="confidence" className="scroll-mt-24 mb-16">
                <SectionHeading icon={<Target className="w-5 h-5" />} title="Confidence Labels" />
                <p className="text-muted-foreground mb-6 leading-relaxed">
                  Each dimension includes a confidence score indicating assessment certainty:
                </p>

                <div className="space-y-3 mb-8">
                  {[
                    { level: "High", range: "≥ 75%", color: "border-green-500/40 bg-green-500/5", meaning: "Clear, unambiguous evidence found. This is a confirmed finding.", action: "Act on this immediately." },
                    { level: "Medium", range: "45–74%", color: "border-yellow-500/40 bg-yellow-500/5", meaning: "Partial evidence with some ambiguity. May indicate inconsistent messaging.", action: "Investigate further — needs human validation." },
                    { level: "Low", range: "< 45%", color: "border-red-500/40 bg-red-500/5", meaning: "Minimal or conflicting evidence. Automated assessment may be missing context.", action: "Don't act alone — signal is weak." },
                  ].map((c) => (
                    <div key={c.level} className={`p-4 rounded-lg border ${c.color}`}>
                      <div className="flex items-baseline gap-3 mb-1">
                        <span className="font-semibold text-foreground text-sm">{c.level} Confidence</span>
                        <span className="text-xs text-muted-foreground font-mono">{c.range}</span>
                      </div>
                      <p className="text-sm text-muted-foreground">{c.meaning}</p>
                      <p className="text-sm text-foreground font-medium mt-1">{c.action}</p>
                    </div>
                  ))}
                </div>

                <h4 className="text-sm font-semibold mb-3 text-foreground">Example interpretations</h4>
                <div className="space-y-2 mb-6 text-sm">
                  <div className="p-3 rounded-lg bg-muted/40 border border-border/40">
                    <span className="font-medium text-foreground">Product North Star (0.82)</span>
                    <span className="text-muted-foreground"> — "Your primary outcome metric is not stated on your pricing page, documentation, or product marketing. This is a definitive gap."</span>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/40 border border-border/40">
                    <span className="font-medium text-foreground">Cost Driver Mapping (0.58)</span>
                    <span className="text-muted-foreground"> — "Some cost information is visible, but the relationship between customer workflows and billing is unclear."</span>
                  </div>
                  <div className="p-3 rounded-lg bg-muted/40 border border-border/40">
                    <span className="font-medium text-foreground">Safety Rails (0.38)</span>
                    <span className="text-muted-foreground"> — "Limited public information available on budget controls. May require reviewing the logged-in dashboard."</span>
                  </div>
                </div>

                <Callout>
                  A High Confidence gap should trigger immediate action — it's blocking trust. A Low Confidence finding might just mean the AI couldn't access the right information.
                </Callout>
              </section>

              {/* ─── What Traditional Analytics Miss ─── */}
              <section id="analytics-miss" className="scroll-mt-24 mb-16">
                <SectionHeading icon={<BarChart3 className="w-5 h-5" />} title="What Traditional Analytics Miss" />
                <p className="text-muted-foreground mb-4 leading-relaxed">
                  Funnels and product analytics tell you what users <em>do</em>. They don't tell you whether users can <em>predict what will happen</em> before they commit.
                </p>

                <div className="grid sm:grid-cols-2 gap-3 mb-6">
                  {[
                    "Can buyers forecast cost before purchasing?",
                    "Can they predict product behavior in their context?",
                    "Can they verify they're getting value for their spend?",
                    "Can they control risk (caps, limits, fallbacks)?",
                  ].map((q) => (
                    <div key={q} className="p-3 rounded-lg bg-muted/40 border border-border/40 text-sm text-muted-foreground">
                      {q}
                    </div>
                  ))}
                </div>

                <p className="text-muted-foreground mb-4 leading-relaxed">When the answer is "no," growth loops leak:</p>
                <ul className="space-y-1.5 text-sm text-muted-foreground mb-6 pl-4">
                  <li>• Sign up but won't invite teammates — uncertainty about cost allocation</li>
                  <li>• Activate but won't share outputs — can't predict if it works for recipient</li>
                  <li>• Renew once but won't expand — fear of surprise bills</li>
                  <li>• First success but won't scale — no confidence in consistency</li>
                </ul>

                <Callout>
                  The AVS Rubric identifies these gaps before they show up in your retention curve — by measuring whether trust infrastructure exists in your public signals. When it does, buyability is the outcome.
                </Callout>
              </section>

              {/* ─── Why This Matters for AI ─── */}
              <section id="why-ai" className="scroll-mt-24 mb-16">
                <SectionHeading icon={<Shield className="w-5 h-5" />} title="Why This Matters for AI Products" />
                <p className="text-muted-foreground mb-6 leading-relaxed">
                  Traditional SaaS could rely on free trials and generous freemium tiers to build trust through experience. AI products break this model:
                </p>

                <div className="space-y-4 mb-6">
                  <div className="p-5 rounded-lg bg-secondary/30 border border-border/50">
                    <h4 className="font-semibold mb-2 text-foreground text-sm">1. Free trials are expensive</h4>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      LLM inference costs, GPU time, and API call expenses make generous free tiers economically unsustainable. Trust must exist <em>before</em> trial, not during it.
                    </p>
                  </div>
                  <div className="p-5 rounded-lg bg-secondary/30 border border-border/50">
                    <h4 className="font-semibold mb-2 text-foreground text-sm">2. One good output doesn't guarantee the next</h4>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      AI output quality varies by input, context, model version, and even time of day. A single successful trial doesn't give buyers confidence the product will work reliably at scale.
                    </p>
                  </div>
                </div>

                <p className="text-muted-foreground mb-2 leading-relaxed">
                  Trust must be built through <strong className="text-foreground">signals</strong> — transparent pricing, clear constraints, explicit guardrails, documented failure modes — rather than just experience.
                </p>
                <p className="text-foreground font-semibold">AVS measures whether those signals exist.</p>
              </section>

              {/* CTA */}
              <section className="mt-16 py-10 px-8 rounded-2xl bg-gradient-to-br from-[hsl(var(--vt-violet))] to-[hsl(var(--vt-blue))] text-center shadow-vt-lg">
                <h3 className="text-xl md:text-2xl font-bold text-white mb-2">
                  Want to discuss your score?
                </h3>
                <p className="text-white/80 mb-6 max-w-md mx-auto">
                  Book a 30-min diagnostic session to walk through your AVS results and identify quick wins.
                </p>
                <a href="https://calendar.app.google/sEEJpjA2CLK3RrRz8" onClick={() => trackBookingClick('methodology')} target="_blank" rel="noopener noreferrer">
                  <Button size="lg" className="bg-white text-[hsl(var(--vt-violet))] hover:bg-white/90 font-semibold text-base px-8 py-3 shadow-md">
                    Talk through a GTM challenge →
                  </Button>
                </a>
              </section>

            </motion.div>
          </main>
        </div>
      </div>
      <Footer />
    </div>
  );
};

/* ─── Reusable sub-components ─── */

const SectionHeading = ({ icon, title }: { icon: React.ReactNode; title: string }) => (
  <div className="flex items-center gap-3 mb-4">
    <div className="p-2 rounded-lg bg-primary/10 text-primary">{icon}</div>
    <h2 className="text-2xl font-bold tracking-tight">{title}</h2>
  </div>
);

const Callout = ({ children }: { children: React.ReactNode }) => (
  <div className="p-4 rounded-lg bg-primary/5 border border-primary/20 mb-6">
    <p className="text-sm text-muted-foreground leading-relaxed">{children}</p>
  </div>
);

const LayerGroup = ({ label, color, children }: { label: string; color: string; children: React.ReactNode }) => (
  <div className="mb-2">
    <p className={`text-sm font-semibold ${color} mb-2 uppercase tracking-wider`}>{label}</p>
    {children}
  </div>
);

const DimensionAccordion = ({
  value, num, title, question, evaluate, matters,
}: {
  value: string; num: number; title: string; question: string; evaluate: string; matters: string;
}) => (
  <AccordionItem value={value} className="border border-border/50 rounded-lg px-4 mb-2 bg-card/50">
    <AccordionTrigger className="hover:no-underline text-left gap-3">
      <span className="flex items-baseline gap-2">
        <span className="text-xs font-mono text-muted-foreground">{num}.</span>
        <span className="font-medium text-foreground text-sm">{title}</span>
      </span>
    </AccordionTrigger>
    <AccordionContent>
      <p className="text-sm italic text-muted-foreground mb-3">{question}</p>
      <p className="text-sm text-muted-foreground mb-2">
        <strong className="text-foreground">What we evaluate:</strong> {evaluate}
      </p>
      <p className="text-sm text-muted-foreground">
        <strong className="text-foreground">Why it matters:</strong> {matters}
      </p>
    </AccordionContent>
  </AccordionItem>
);

export default Methodology;
