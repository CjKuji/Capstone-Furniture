"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileText,
  Hammer,
  HelpCircle,
  Layers,
  MessageSquare,
  PackageCheck,
  Ruler,
  Sparkles,
  Truck,
  X,
  type LucideIcon,
} from "lucide-react";

type GuideType = "order" | "inquiry";

type GuideStep = {
  title: string;
  description: string;
  icon: LucideIcon;
};

type GuidePath = {
  title: string;
  description: string;
  icon: LucideIcon;
  steps: GuideStep[];
};

const GUIDE_PATHS: Record<GuideType, GuidePath> = {
  order: {
    title: "Order from the catalog",
    description: "Choose a listed design, then personalize it for your space.",
    icon: Layers,
    steps: [
      {
        title: "Choose a design",
        description:
          "Browse the catalog and open the product that fits your needs. Its listed price is a starting estimate, not the confirmed order total.",
        icon: Layers,
      },
      {
        title: "Customize and request a quote",
        description:
          "Choose a finish and quantity, describe any custom dimensions or options, and select pickup or delivery. After you submit, the status is Under review while the workshop checks your request.",
        icon: Sparkles,
      },
      {
        title: "Review the confirmed price",
        description:
          "The status is Price being confirmed while the workshop prepares your quote. Use the Message workshop chat on your order to share reference pictures and confirm the design, dimensions, and finish. When the quote is ready, check that those details and the total are correct. If anything needs changing, discuss it with the workshop before approving.",
        icon: FileText,
      },
      {
        title: "Approve the quote and pay the deposit",
        description:
          "Approve the quote only after you and the workshop agree on the design and total price, then pay the deposit. The status shows Payment needed, then Checking payment if verification is pending. Production starts after payment is confirmed.",
        icon: CheckCircle2,
      },
      {
        title: "Follow production",
        description:
          "The status Being made means production has started. Check your order for updates and message the workshop if you have a question.",
        icon: Hammer,
      },
      {
        title: "Arrange pickup or delivery",
        description:
          "Your status changes to Ready for pickup or Ready to ship. Pay any remaining balance before handoff; shipped orders show On the way until delivery, then Completed.",
        icon: Truck,
      },
    ],
  },
  inquiry: {
    title: "Request a custom build",
    description: "Start here for a new design or requirements not covered by a catalog listing.",
    icon: MessageSquare,
    steps: [
      {
        title: "Describe what you need",
        description:
          "Start a custom inquiry for a design or specification that is not available in the catalog. After you submit, its status is Waiting for review.",
        icon: MessageSquare,
      },
      {
        title: "Share your specifications",
        description:
          "Add the dimensions, material, finish, and options you have in mind, plus notes or reference images. As the workshop reviews your submitted details, the status shows In review.",
        icon: Ruler,
      },
      {
        title: "Work through the details",
        description:
          "Use the Message workshop chat on your inquiry to answer questions, share reference pictures, and confirm the design and specifications. The status stays In review while the workshop works through the details.",
        icon: Sparkles,
      },
      {
        title: "Review or revise the quote",
        description:
          "When the status is Quote ready, check that the design, specifications, and proposed price are all correct. Approve only when you agree; otherwise, discuss changes in the inquiry chat and request a revision.",
        icon: FileText,
      },
      {
        title: "Pay the deposit to begin",
        description:
          "After approving the quote, pay the deposit. The status shows Payment needed, then Checking payment during verification. Production starts when payment is confirmed.",
        icon: CheckCircle2,
      },
      {
        title: "Follow production and handoff",
        description:
          "Follow statuses from Being made to Ready for pickup or Ready to ship. Pay any remaining balance before handoff; shipped pieces show In Transit until delivery, then Completed.",
        icon: PackageCheck,
      },
    ],
  },
};

export default function TutorialWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [activeGuide, setActiveGuide] = useState<GuideType | null>(null);
  const [activeStep, setActiveStep] = useState(0);
  const [mounted, setMounted] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const firstGuideButtonRef = useRef<HTMLButtonElement>(null);
  const activeStepHeadingRef = useRef<HTMLHeadingElement>(null);
  const previousGuideRef = useRef<GuideType | null>(null);

  const selectedGuide = activeGuide ? GUIDE_PATHS[activeGuide] : null;
  const selectedStep = selectedGuide?.steps[activeStep];
  const ActiveStepIcon = selectedStep?.icon;

  const closeWidget = useCallback(() => {
    setIsOpen(false);
    setActiveGuide(null);
    setActiveStep(0);
    previousGuideRef.current = null;
    triggerRef.current?.focus();
  }, []);

  const openWidget = useCallback(() => {
    window.dispatchEvent(new Event("woodforge:close-chat"));
    setActiveGuide(null);
    setActiveStep(0);
    setIsOpen(true);
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (isOpen) titleRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    if (activeGuide) {
      activeStepHeadingRef.current?.focus();
    } else if (previousGuideRef.current) {
      firstGuideButtonRef.current?.focus();
    }

    previousGuideRef.current = activeGuide;
  }, [activeGuide, isOpen]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeWidget();
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, closeWidget]);

  const startGuide = (guide: GuideType) => {
    setActiveGuide(guide);
    setActiveStep(0);
  };

  const showGuideSelector = () => {
    setActiveGuide(null);
    setActiveStep(0);
  };

  const handleNext = () => {
    if (!selectedGuide) return;
    if (activeStep < selectedGuide.steps.length - 1) {
      setActiveStep((step) => step + 1);
      return;
    }
    closeWidget();
  };

  if (!mounted) return null;

  return createPortal(
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={() => {
          if (isOpen) {
            closeWidget();
            return;
          }
          openWidget();
        }}
        aria-expanded={isOpen}
        aria-controls="ordering-help-panel"
        aria-label={isOpen ? "Close help menu" : "Open help guides or chat with us"}
        className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-full bg-[var(--primary)] px-4 py-3 text-xs font-semibold text-[var(--primary-foreground)] shadow-[0_8px_24px_rgba(59,40,27,0.18)] transition hover:bg-[var(--primary-hover)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 sm:left-6"
      >
        <HelpCircle className="h-4 w-4" aria-hidden="true" />
        <span>Help &amp; chat</span>
      </button>

      <section
        id="ordering-help-panel"
        role="dialog"
        aria-modal="false"
        aria-hidden={!isOpen}
        aria-labelledby="ordering-help-title"
        className={`${isOpen ? "flex" : "hidden"} fixed bottom-40 left-4 z-50 max-h-[calc(100dvh-11rem)] w-[calc(100vw-2rem)] max-w-[420px] flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-[0_16px_48px_rgba(59,40,27,0.2)] sm:left-6`}
      >
          <header className="flex items-start justify-between gap-4 border-b border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3.5 sm:px-5">
            <div className="flex min-w-0 items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--surface)] text-[var(--primary)]">
                <HelpCircle className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2
                  id="ordering-help-title"
                  ref={titleRef}
                  tabIndex={-1}
                  className="text-sm font-bold focus:outline-none"
                >
                  How can we help?
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-[var(--text-muted)]">
                  {activeGuide
                    ? "Follow the steps for your order or custom inquiry."
                    : "Choose an ordering guide or chat with our assistant."}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={closeWidget}
              aria-label="Close help panel"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] transition hover:bg-[var(--surface)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </header>

          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
            {activeGuide === null ? (
              <div className="space-y-3">
                <article className="rounded-xl border border-[var(--primary)] bg-[var(--surface-alt)] p-3.5 sm:p-4">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--surface)] text-[var(--primary)]">
                      <MessageSquare className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm font-semibold">Ask our AI assistant</h3>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                        Ask general questions about furniture, materials, or pricing. To share photos or discuss a specific order or inquiry, use its Message workshop chat.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      closeWidget();
                      window.dispatchEvent(new Event("woodforge:open-chat"));
                    }}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-3 py-2.5 text-xs font-semibold text-[var(--primary-foreground)] transition hover:bg-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
                  >
                    <span>Ask the assistant</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </article>

                <p className="px-1 text-xs font-semibold text-[var(--text-muted)]">
                  Or follow a step-by-step guide
                </p>
                {(Object.entries(GUIDE_PATHS) as [GuideType, GuidePath][]).map(
                  ([guideType, guide]) => {
                    const Icon = guide.icon;
                    return (
                      <article
                        key={guideType}
                        className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 transition hover:border-[var(--accent)] sm:p-4"
                      >
                        <div className="flex items-start gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-alt)] text-[var(--primary)]">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <h3 className="text-sm font-semibold">{guide.title}</h3>
                            <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                              {guide.description}
                            </p>
                          </div>
                        </div>
                        <button
                          ref={guideType === "order" ? firstGuideButtonRef : undefined}
                          type="button"
                          onClick={() => startGuide(guideType)}
                          aria-label={`View ${guide.title.toLowerCase()} steps`}
                          className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--primary)] px-3 py-2.5 text-xs font-semibold text-[var(--primary-foreground)] transition hover:bg-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
                        >
                          <span>View steps</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </article>
                    );
                  }
                )}

                <p className="rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] p-3 text-xs leading-relaxed text-[var(--text-muted)]">
                  Product prices are starting estimates. The workshop confirms the full
                  price before you pay a deposit, and production begins after payment is
                  confirmed. Track updates on your Orders or Inquiries page.
                </p>
              </div>
            ) : selectedGuide && selectedStep ? (
              <div>
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={showGuideSelector}
                    className="text-xs font-semibold text-[var(--primary)] underline decoration-[var(--border)] underline-offset-4 hover:decoration-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    Choose a different path
                  </button>
                  <span
                    className="shrink-0 rounded-full bg-[var(--surface-alt)] px-2.5 py-1 text-[10px] font-semibold text-[var(--text-muted)]"
                    aria-live="polite"
                  >
                    Step {activeStep + 1} of {selectedGuide.steps.length}
                  </span>
                </div>

                <div
                  className="mt-3 flex gap-1.5"
                  aria-hidden="true"
                >
                  {selectedGuide.steps.map((step, index) => (
                    <span
                      key={step.title}
                      className={`h-1.5 flex-1 rounded-full ${
                        index <= activeStep
                          ? "bg-[var(--primary)]"
                          : "bg-[var(--border)]"
                      }`}
                    />
                  ))}
                </div>

                <nav
                  aria-label={`${selectedGuide.title} steps`}
                  className="mt-3 flex items-center justify-between gap-1"
                >
                  {selectedGuide.steps.map((step, index) => (
                    <button
                      key={step.title}
                      type="button"
                      onClick={() => setActiveStep(index)}
                      aria-label={`Step ${index + 1}: ${step.title}`}
                      aria-current={index === activeStep ? "step" : undefined}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                        index === activeStep
                          ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                          : index < activeStep
                            ? "border-[var(--primary)]/30 bg-[var(--surface-alt)] text-[var(--primary)]"
                            : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--accent)]"
                      }`}
                    >
                      {index + 1}
                    </button>
                  ))}
                </nav>

                <section
                  className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-4"
                  aria-live="polite"
                  aria-atomic="true"
                >
                  <div className="flex items-start gap-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--surface)] text-[var(--primary)]">
                      {ActiveStepIcon && (
                        <ActiveStepIcon className="h-5 w-5" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--primary)]">
                        {selectedGuide.title}
                      </p>
                      <h3
                        ref={activeStepHeadingRef}
                        tabIndex={-1}
                        className="mt-1 text-sm font-bold leading-snug focus:outline-none"
                      >
                        {selectedStep.title}
                      </h3>
                    </div>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-[var(--text-muted)]">
                    {selectedStep.description}
                  </p>
                </section>

                <div className="mt-4 flex items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
                  <button
                    type="button"
                    onClick={() => setActiveStep((step) => Math.max(step - 1, 0))}
                    disabled={activeStep === 0}
                    className="flex items-center gap-1 rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-semibold text-[var(--text-muted)] transition hover:bg-[var(--surface-alt)] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    className="flex items-center gap-1 rounded-lg bg-[var(--primary)] px-3.5 py-2 text-xs font-semibold text-[var(--primary-foreground)] transition hover:bg-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
                  >
                    {activeStep === selectedGuide.steps.length - 1 ? "Done" : "Next"}
                    {activeStep !== selectedGuide.steps.length - 1 && (
                      <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            ) : null}
          </div>
      </section>
    </>,
    document.body
  );
}
