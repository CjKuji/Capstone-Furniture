import {
  CheckCircle2,
  FileText,
  Hammer,
  Layers,
  PackageCheck,
  Sparkles,
  type LucideIcon,
} from "lucide-react";

export const PURCHASE_JOURNEY_STEPS: {
  key: string;
  title: string;
  progressLabel: string;
  description: string;
  icon: LucideIcon;
}[] = [
  {
    key: "design",
    title: "Choose a design",
    progressLabel: "Choose",
    description: "Browse the catalog and select the piece you want.",
    icon: Layers,
  },
  {
    key: "customize",
    title: "Customize & request",
    progressLabel: "Customize",
    description: "Choose finishes and quantity, add any custom details, select pickup or delivery, and submit your request.",
    icon: Sparkles,
  },
  {
    key: "quote",
    title: "Review quote & pay deposit",
    progressLabel: "Quote & pay",
    description: "The workshop reviews your request and sends a confirmed quote. Approve it and pay the deposit before production.",
    icon: FileText,
  },
  {
    key: "production",
    title: "Production",
    progressLabel: "Production",
    description: "The workshop starts making your piece after your quote and deposit are confirmed.",
    icon: Hammer,
  },
  {
    key: "ready",
    title: "Ready for handoff",
    progressLabel: "Ready",
    description: "Your piece is ready for pickup or shipment. Pay any remaining balance before handoff.",
    icon: PackageCheck,
  },
  {
    key: "handoff",
    title: "Pickup or delivery",
    progressLabel: "Handoff",
    description: "Collect your furniture or receive delivery. The order is complete after fulfillment.",
    icon: CheckCircle2,
  },
];

export default function PurchaseJourney() {
  return (
    <ol
      aria-label="Purchase journey"
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 sm:gap-6"
    >
      {PURCHASE_JOURNEY_STEPS.map((step, index) => {
        const Icon = step.icon;

        return (
          <li
            key={step.key}
            className="group relative h-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[0_6px_20px_rgba(59,40,27,0.10)] transition hover:-translate-y-1 hover:border-[var(--accent)] hover:bg-[var(--surface-alt)] sm:p-6"
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--surface-alt)] text-[var(--primary)] sm:h-12 sm:w-12">
                <Icon className="h-5 w-5 sm:h-6 sm:w-6" aria-hidden="true" />
              </span>
              <span className="text-3xl font-bold text-[var(--primary)] sm:text-4xl">
                {String(index + 1).padStart(2, "0")}
              </span>
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[var(--text)] sm:text-base">{step.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
                {step.description}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
