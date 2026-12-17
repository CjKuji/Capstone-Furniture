"use client";

import React, { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, FileText, ImageIcon, Layers, MapPin, Maximize2, Package, Phone, Ruler, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import ImageLightbox from "@/app/components/ImageLightbox";

interface InquiryImage {
  id: string;
  inquiry_item_id: string;
  image_url: string;
  sort_order: number;
  created_at: string;
}

export interface InquiryItem {
  id: string;
  inquiry_id: string;
  title: string | null;
  description: string;
  furniture_type?: string | null;
  material_preference?: string | null;
  color_preference?: string | null;
  finish_preference?: string | null;
  intended_use?: string | null;
  quantity: number;
  dimension_length: number | null;
  dimension_width: number | null;
  dimension_height: number | null;
  dimension_unit: "cm" | "in" | null;
  dimensions_unknown: boolean;
  unit_price?: number;
  total_price?: number;
  created_at: string;
  updated_at: string;
  inquiry_images: InquiryImage[];
}

type InquirySummary = {
  inquiry_reference_code?: string | null;
  status?: string | null;
  created_at?: string | null;
  phone_number?: string | null;
  delivery_method?: string | null;
  delivery_address?: string | null;
  pickup_location?: string | null;
  budget_preference?: string | null;
  desired_completion_date?: string | null;
};

interface InquiryFullDetailModalProps {
  open: boolean;
  onClose: () => void;
  inquiry_items?: InquiryItem[];
  inquiry?: InquirySummary;
  adminTheme?: boolean;
}

function resolveImageUrl(imageUrl: string) {
  const path = imageUrl.trim();
  if (/^https?:\/\//i.test(path)) return path;
  return supabase.storage.from("inquiries").getPublicUrl(
    path.startsWith("inquiries/") ? path.slice("inquiries/".length) : path
  ).data.publicUrl;
}

export default function InquiryFullDetailModal({
  open,
  onClose,
  inquiry_items = [],
  inquiry,
  adminTheme = false,
}: InquiryFullDetailModalProps) {
  const [itemPage, setItemPage] = useState(0);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxImages, setLightboxImages] = useState<{ url: string; id?: string }[]>([]);
  const [lightboxTitle, setLightboxTitle] = useState("");

  const items = useMemo(
    () => [...inquiry_items].sort((a, b) => a.id.localeCompare(b.id)),
    [inquiry_items]
  );
  const page = Math.min(itemPage, Math.max(items.length - 1, 0));
  const item = items[page];
  const images = useMemo(
    () => [...(item?.inquiry_images ?? [])].sort((a, b) => a.sort_order - b.sort_order),
    [item]
  );
  const imageIndex = Math.min(activeImageIndex, Math.max(images.length - 1, 0));
  const activeImage = images[imageIndex];
  const activeImageUrl = activeImage ? resolveImageUrl(activeImage.image_url) : null;
  const totalQuantity = items.reduce((sum, inquiryItem) => sum + Number(inquiryItem.quantity ?? 0), 0);
  const isPickup = inquiry?.delivery_method?.toLowerCase().includes("pickup") ?? false;
  const fulfillmentAddress = isPickup
    ? inquiry?.pickup_location || "Workshop pickup location"
    : inquiry?.delivery_address || "No delivery address provided";

  const showLightbox = (selectedIndex: number) => {
    setLightboxImages(images.map((image) => ({
      url: resolveImageUrl(image.image_url),
      id: image.id,
    })));
    setLightboxTitle(item?.title || item?.furniture_type || `Custom piece ${page + 1}`);
    setActiveImageIndex(selectedIndex);
    setLightboxOpen(true);
  };

  if (!open) return null;

  return createPortal(
    <div
      className={`fixed inset-0 z-[99999] flex items-center justify-center overflow-hidden p-3 backdrop-blur-md sm:p-6 ${adminTheme ? "bg-[rgba(22,31,26,0.72)]" : "bg-[rgba(43,29,20,0.56)]"}`}
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="inquiry-detail-title"
        className={`${adminTheme ? "admin-inquiry-detail" : "customer-theme"} flex min-h-0 w-full flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[0_24px_60px_rgba(59,40,27,0.22)] sm:max-w-[54rem]`}
        style={{
          height: "min(94dvh, 960px)",
          maxHeight: "calc(100dvh - 2rem)",
          minHeight: 0,
          transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="h-[2px] w-full shrink-0 bg-gradient-to-r from-transparent via-[var(--accent)]/60 to-transparent" />

        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="mb-0.5 text-[9px] font-bold uppercase tracking-[0.25em] text-[var(--primary)]">Detailed Breakdown</p>
            <div className="flex min-w-0 items-baseline gap-2">
              <h2 id="inquiry-detail-title" className="truncate text-base font-bold tracking-tight text-[var(--text)] sm:text-lg">
                Inquiry #{inquiry?.inquiry_reference_code || "Pending"}
              </h2>
              <span className="hidden text-xs text-[var(--text-muted)] sm:inline">
                · {items.length} piece{items.length === 1 ? "" : "s"} configured
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {inquiry?.created_at && (
              <p className="mr-1 hidden text-right text-[11px] font-medium text-[var(--text-muted)] md:block">
                Submitted {new Date(inquiry.created_at).toLocaleDateString(undefined, { dateStyle: "medium" })}
              </p>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close inquiry details"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--border)] text-sm text-[var(--text-muted)] transition-all duration-200 hover:bg-[var(--surface-alt)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-[var(--bg)] p-2.5 focus:outline-none sm:space-y-4 sm:p-4">
          {items.length > 0 && (
            <nav aria-label="Inquiry piece pages" className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 sm:px-3">
              <button
                type="button"
                onClick={() => { setItemPage((current) => Math.max(0, current - 1)); setActiveImageIndex(0); }}
                disabled={page === 0}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-[var(--primary)] transition hover:bg-[var(--surface-alt)] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <ChevronLeft className="h-4 w-4" /><span className="hidden sm:inline">Previous</span>
              </button>
              <p aria-live="polite" className="text-center text-xs font-semibold text-[var(--text)]">
                Piece {page + 1} <span className="font-normal text-[var(--text-muted)]">of {items.length}</span>
              </p>
              <button
                type="button"
                onClick={() => { setItemPage((current) => Math.min(items.length - 1, current + 1)); setActiveImageIndex(0); }}
                disabled={page >= items.length - 1}
                className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-[var(--primary)] transition hover:bg-[var(--surface-alt)] disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
              >
                <span className="hidden sm:inline">Next</span><ChevronRight className="h-4 w-4" />
              </button>
            </nav>
          )}

          {item ? (
            <article className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm">
              <div className="flex items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-alt)] px-3 py-3 sm:px-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="h-4 w-1 shrink-0 rounded-full bg-[var(--accent)]" />
                  <h3 className="truncate text-xs font-semibold tracking-wide text-[var(--text)] sm:text-sm">
                    {item.title || item.furniture_type || `Custom piece ${page + 1}`} <span className="mx-1 text-[var(--text-muted)]">×</span>
                    <span className="text-[var(--primary)]">{item.quantity}</span>
                  </h3>
                </div>
                <span className="shrink-0 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--primary)]">
                  Piece {page + 1}
                </span>
              </div>

              <div className="grid grid-cols-1 items-start gap-3 p-3 sm:gap-4 sm:p-4 lg:grid-cols-12">
                <div className="w-full min-w-0 lg:col-span-5">
                  {activeImageUrl ? (
                    <button
                      type="button"
                      onClick={() => showLightbox(imageIndex)}
                      className="group relative block aspect-square w-full overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:aspect-video lg:aspect-square"
                      aria-label={`Open reference image ${imageIndex + 1} of ${images.length}`}
                    >
                      <img src={activeImageUrl} alt={item.title || item.furniture_type || "Custom furniture reference"} className="h-full w-full object-contain p-3 transition-transform group-hover:scale-[1.02]" />
                      <span className="absolute bottom-2 right-2 inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[var(--wood-dark)]/95 px-2.5 py-1.5 text-[10px] text-[var(--on-wood)] shadow-sm">
                        <Maximize2 className="h-3 w-3" />
                        {images.length > 1 ? `View image ${imageIndex + 1} of ${images.length}` : "Open image"}
                      </span>
                    </button>
                  ) : (
                    <div className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-alt)] sm:aspect-video lg:aspect-square">
                      <ImageIcon className="h-6 w-6 text-[var(--text-muted)]" />
                      <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--text-muted)]">No reference image</p>
                    </div>
                  )}
                </div>

                <div className="flex min-w-0 flex-col gap-3 lg:col-span-7">
                  <section className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] p-3 sm:p-4">
                    <div className="flex items-center gap-2">
                      <span className="rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2 text-[var(--primary)]"><Layers className="h-4 w-4" /></span>
                      <div className="min-w-0">
                        <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-[var(--text-muted)]">Custom specifications</p>
                        <p className="truncate text-sm font-semibold text-[var(--text)]">{item.title || item.furniture_type || `Custom piece ${page + 1}`}</p>
                      </div>
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed text-[var(--text)]">{item.description || "No description provided."}</p>
                    {(item.furniture_type || item.material_preference || item.color_preference || item.finish_preference || item.intended_use) && (
                      <dl className="grid grid-cols-2 gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                        {item.furniture_type && <InfoTile label="Furniture type" value={item.furniture_type} />}
                        {item.material_preference && <InfoTile label="Material" value={item.material_preference} />}
                        {item.color_preference && <InfoTile label="Color" value={item.color_preference} />}
                        {item.finish_preference && <InfoTile label="Surface finish" value={item.finish_preference} />}
                        {item.intended_use && <div className="col-span-2"><InfoTile label="Intended use / special requirements" value={item.intended_use} /></div>}
                      </dl>
                    )}
                    <div className="grid grid-cols-2 gap-2">
                      <InfoTile icon={<Package className="h-4 w-4" />} label="Quantity" value={`${item.quantity} unit${item.quantity === 1 ? "" : "s"}`} />
                      <InfoTile icon={<FileText className="h-4 w-4" />} label="Piece ID" value={item.id.slice(0, 8).toUpperCase()} />
                    </div>
                    <div className="flex items-start gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3">
                      <Ruler className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]" />
                      <div>
                        <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-[var(--text-muted)]">Dimensions (L × W × H)</p>
                        <p className="mt-1 text-xs font-semibold text-[var(--text)]">
                          {item.dimensions_unknown
                            ? "Not sure yet"
                            : item.dimension_length != null && item.dimension_width != null && item.dimension_height != null
                              ? `${item.dimension_length} × ${item.dimension_width} × ${item.dimension_height} ${item.dimension_unit ?? ""}`.trim()
                              : "Not provided"}
                        </p>
                      </div>
                    </div>
                  </section>

                  {images.length > 1 && (
                    <section className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
                      <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-[var(--text-muted)]">Reference images · {imageIndex + 1} of {images.length}</p>
                      <div className="flex gap-2 overflow-x-auto py-1">
                        {images.map((image, index) => (
                          <button
                            key={image.id || index}
                            type="button"
                            onClick={() => setActiveImageIndex(index)}
                            aria-label={`Show reference image ${index + 1}`}
                            aria-pressed={imageIndex === index}
                            className={`h-16 w-16 shrink-0 overflow-hidden rounded-lg border bg-[var(--surface-alt)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${imageIndex === index ? "border-[var(--primary)] ring-2 ring-[var(--accent)]/30" : "border-[var(--border)]"}`}
                            title={`Show reference image ${index + 1}`}
                          >
                            <img src={resolveImageUrl(image.image_url)} alt="" className="h-full w-full object-cover" />
                          </button>
                        ))}
                      </div>
                    </section>
                  )}

                  {(item.unit_price !== undefined || item.total_price !== undefined) && (
                    <section className="grid grid-cols-2 gap-2">
                      <InfoTile label="Price per unit" value={item.unit_price !== undefined ? `₱${Number(item.unit_price).toLocaleString()}` : "—"} />
                      <InfoTile label="Piece total" value={item.total_price !== undefined ? `₱${Number(item.total_price).toLocaleString()}` : "—"} highlight />
                    </section>
                  )}
                </div>
              </div>
            </article>
          ) : (
            <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center">
              <ImageIcon className="h-6 w-6 text-[var(--text-muted)]" />
              <p className="max-w-sm text-sm leading-relaxed text-[var(--text-muted)]">No custom piece details are attached to this inquiry.</p>
            </div>
          )}

          <section className="space-y-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_4px_18px_rgba(59,40,27,0.06)] sm:p-5">
            <div className="flex items-center gap-2.5"><span className="h-3.5 w-1 rounded-full bg-[var(--accent)]" /><h3 className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text)]">Inquiry summary</h3></div>
            <div className="grid gap-x-8 sm:grid-cols-2">
              {inquiry?.status && <SummaryRow label="Status" value={inquiry.status.replace(/_/g, " ")} />}
              <SummaryRow label="Total pieces" value={`${items.length}`} />
              <SummaryRow label="Total quantity" value={`${totalQuantity}`} />
              <SummaryRow label="Fulfillment" value={inquiry?.delivery_method || "Not specified"} />
              {inquiry?.budget_preference && <SummaryRow label="Approximate budget" value={inquiry.budget_preference} />}
              {inquiry?.desired_completion_date && <SummaryRow label="Desired completion" value={new Date(`${inquiry.desired_completion_date}T00:00:00`).toLocaleDateString(undefined, { dateStyle: "medium" })} />}
              <div className="flex items-start justify-between gap-4 border-b border-[var(--border)] py-2 sm:col-span-2">
                <span className="shrink-0 text-[9px] font-bold uppercase tracking-[0.15em] text-[var(--text-muted)]">{isPickup ? "Pickup location" : "Delivery address"}</span>
                <span className="text-right text-xs font-medium text-[var(--text)]">{fulfillmentAddress}</span>
              </div>
              {inquiry?.phone_number && (
                <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] py-2 sm:col-span-2">
                  <span className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[0.15em] text-[var(--text-muted)]"><Phone className="h-3 w-3" />Contact</span>
                  <span className="text-right text-xs font-medium text-[var(--text)]">{inquiry.phone_number}</span>
                </div>
              )}
            </div>
          </section>

          <button type="button" onClick={onClose} className="min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--primary)] transition hover:bg-[var(--surface-alt)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]">
            Close inquiry details
          </button>
        </div>
      </section>

      <ImageLightbox
        images={lightboxImages}
        initialIndex={activeImageIndex}
        isOpen={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        title={lightboxTitle}
      />
    </div>,
    document.body
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[var(--border)] py-2">
      <span className="shrink-0 text-[9px] font-bold uppercase tracking-[0.15em] text-[var(--text-muted)]">{label}</span>
      <span className="text-right text-xs font-medium capitalize text-[var(--text)]">{value}</span>
    </div>
  );
}

function InfoTile({
  icon,
  label,
  value,
  highlight = false,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
      {icon && <span className="shrink-0 text-[var(--primary)]">{icon}</span>}
      <div className="min-w-0">
        <p className="text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]">{label}</p>
        <p className={`mt-0.5 break-words whitespace-normal text-xs font-semibold ${highlight ? "text-[var(--primary)]" : "text-[var(--text)]"}`}>{value}</p>
      </div>
    </div>
  );
}
