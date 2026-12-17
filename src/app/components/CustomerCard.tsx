"use client";

import Link from "next/link";
import { useState } from "react";

import {
  ArrowRight,
  Box,
  Check,
  Clock,
  ImageIcon,
  Layers,
  Loader2,
  Ruler,
  ShoppingCart,
} from "lucide-react";

import type { FurniturePublicListItem } from "@/types/furniture-public";

import { useCart } from "@/hooks/useCart";
import { useUser } from "@/hooks/useUser";
import AuthRequiredModal from "@/app/components/AuthRequiredModal";
import { getFurniturePublicById } from "@/services/furniturePublic";
import { formatPhp } from "@/utils/currency";

interface Props {
  item: FurniturePublicListItem;
}

export default function CustomerFurnitureCard({ item }: Props) {
  const { authUser } = useUser();
  const { isInCart, toggleItem } = useCart();
  const [adding, setAdding] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);

  /* ========================
     IMAGE LOGIC (FROM SERVICE)
  ======================== */

  const primaryImage = item.thumbnail_url ?? null;
  const imagesCount = (item as any).imageCount ?? 0;

  /* ========================
     META
  ======================== */

  const categoryName = item.category?.name ?? "Uncategorized";
  const price = item.base_price ?? 0;

  const hasModel = Boolean((item as any).hasModel);

  const variantCount =
    (item as any).variantCount ?? (item as any)?.variants?.length ?? 0;

  const handleAddToCart = async () => {
    if (isInCart(item.id)) {
      // Remove from cart immediately
      toggleItem({
        id: item.id,
        name: item.name,
        base_price: item.base_price,
        variants: [],
        thumbnail_url: item.thumbnail_url,
        description: item.description,
        category: item.category,
        width_cm: item.width_cm,
        depth_cm: item.depth_cm,
        height_cm: item.height_cm,
        hasModel: item.hasModel,
        imageCount: item.imageCount,
      });
      return;
    }

    if (!authUser) {
      setShowAuthModal(true);
      return;
    }

    setAdding(true);
    try {
      // Fetch full detail to get variant data
      const detail = await getFurniturePublicById(item.id);
      toggleItem({
        id: detail.id,
        name: detail.name,
        base_price: detail.base_price,
        variants: detail.variants.map((v) => ({
          id: v.id,
          name: v.name,
          price_adjustment: v.price_adjustment,
        })),
        thumbnail_url: item.thumbnail_url,
        description: item.description,
        category: item.category,
        width_cm: item.width_cm,
        depth_cm: item.depth_cm,
        height_cm: item.height_cm,
        hasModel: item.hasModel,
        imageCount: item.imageCount,
      });
    } catch {
      // Fallback: add without variants
      toggleItem({
        id: item.id,
        name: item.name,
        base_price: item.base_price,
        variants: [],
        thumbnail_url: item.thumbnail_url,
        description: item.description,
        category: item.category,
        width_cm: item.width_cm,
        depth_cm: item.depth_cm,
        height_cm: item.height_cm,
        hasModel: item.hasModel,
        imageCount: item.imageCount,
      });
    } finally {
      setAdding(false);
    }
  };

  return (
    <>
      <article className="group relative flex h-full flex-col bg-[var(--surface)] hover:shadow-[0_12px_32px_rgba(59,40,27,0.12)] border border-[var(--border)] hover:border-[var(--accent)] rounded-2xl overflow-hidden transition-all duration-300">
        {/* ================= IMAGE ================= */}
      <div className="relative bg-[var(--surface-alt)] h-44 overflow-hidden">
        {primaryImage ? (
          <img
            src={primaryImage}
            alt={item.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
          />
        ) : (
          <div className="flex justify-center items-center w-full h-full">
            <Box className="w-10 h-10 text-[var(--text-muted)]/40" />
          </div>
        )}

        {/* gradient */}
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--wood-dark)]/70 via-transparent to-transparent" />

        {/* ================= CATEGORY ================= */}
        <div className="absolute top-3 left-3">
          <span className="bg-[var(--wood-dark)]/90 backdrop-blur-md border border-[var(--surface)]/40 px-3 py-1.5 rounded-full font-medium text-xs text-[var(--surface)] capitalize shadow-lg">
            {categoryName}
          </span>
        </div>

        {/* ================= BADGES ================= */}
        <div className="absolute top-3 right-3 flex flex-col items-end gap-1.5">
          {/* 3D */}
          {hasModel && (
            <span className="flex items-center gap-1.5 bg-[var(--wood-dark)]/90 backdrop-blur-md px-2.5 py-1 border border-[var(--surface)]/40 rounded-full font-medium text-[var(--surface-caramel)] text-xs shadow-sm">
              <Box className="w-3 h-3" aria-hidden="true" /> 3D preview
            </span>
          )}

          {/* FINISHES */}
          {variantCount > 0 && (
            <span className="flex items-center gap-1.5 bg-[var(--wood-dark)]/90 backdrop-blur-md border border-[var(--surface)]/40 px-2.5 py-1 rounded-full text-xs text-[var(--surface)] shadow-lg">
              <Layers className="w-3 h-3" aria-hidden="true" />
              {variantCount} finish{variantCount !== 1 ? "es" : ""}
            </span>
          )}

          {/* IMAGES */}
          {imagesCount > 0 && (
            <span className="flex items-center gap-1.5 bg-[var(--wood-dark)]/90 backdrop-blur-md border border-[var(--surface)]/40 px-2.5 py-1 rounded-full text-xs text-[var(--surface)] shadow-lg">
              <ImageIcon className="w-3 h-3" aria-hidden="true" />
              {imagesCount} image{imagesCount !== 1 ? "s" : ""}
            </span>
          )}
        </div>
      </div>

      {/* ================= CONTENT ================= */}
      <div className="flex flex-col flex-1 gap-3 p-4">
        {/* name + price */}
        <div className="flex justify-between items-start gap-3">
          <div className="min-w-0 flex-1">
            <h3 className="min-h-11 font-semibold text-[var(--text)] group-hover:text-[var(--primary)] text-base leading-snug line-clamp-2 transition-colors">
              {item.name}
            </h3>

            {item.description && (
              <p className="mt-1 h-10 text-[var(--text-muted)] text-sm line-clamp-2 leading-5">
                {item.description}
              </p>
            )}
          </div>

          <div className="shrink-0 text-right">
            <p className="font-medium text-[var(--text-muted)] text-xs">Base price</p>
            <p className="font-bold text-[var(--text)] text-lg leading-tight">
              {formatPhp(price)}
            </p>
          </div>
        </div>

        {(item.width_cm != null ||
          item.depth_cm != null ||
          item.height_cm != null ||
          item.production_days != null) && (
          <dl className="space-y-2 rounded-xl bg-[var(--surface-alt)] px-3 py-2.5">
            {(item.width_cm != null ||
              item.depth_cm != null ||
              item.height_cm != null) && (
              <div className="flex items-start gap-2.5">
                <Ruler
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
                  aria-hidden="true"
                />
                <div>
                  <dt className="text-xs font-medium text-[var(--text-muted)]">
                    Dimensions (W × D × H)
                  </dt>
                  <dd className="text-sm font-semibold text-[var(--text)]">
                    {item.width_cm ?? "–"} × {item.depth_cm ?? "–"} ×{" "}
                    {item.height_cm ?? "–"} cm
                  </dd>
                </div>
              </div>
            )}

            {item.production_days != null && (
              <div className="flex items-start gap-2.5">
                <Clock
                  className="mt-0.5 h-4 w-4 shrink-0 text-[var(--primary)]"
                  aria-hidden="true"
                />
                <div>
                  <dt className="text-xs font-medium text-[var(--text-muted)]">
                    Typical build time
                  </dt>
                  <dd className="text-sm font-semibold text-[var(--text)]">
                    {item.production_days} calendar day
                    {item.production_days === 1 ? "" : "s"}
                  </dd>
                </div>
              </div>
            )}
          </dl>
        )}

        {/* Product actions are separate controls so neither activates the other. */}
        <div className="flex items-center justify-between gap-2 mt-auto pt-1">
          <Link
            href={`/furniture/${item.id}`}
            className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
          >
            View details
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
          <button
            type="button"
            title={
              isInCart(item.id)
                ? "Remove this furniture item from your cart"
                : "Add this furniture item to your cart"
            }
            onClick={handleAddToCart}
            disabled={adding}
            className={`flex min-h-10 justify-center items-center gap-1.5 py-2 px-3 rounded-lg font-semibold text-sm transition-all duration-200 ${
              isInCart(item.id)
                ? "bg-[var(--surface-caramel)] border border-[var(--primary)] text-[var(--text)] hover:bg-[var(--surface-alt)] hover:shadow-lg"
                : "bg-[var(--primary)] border border-[var(--primary)] text-[var(--primary-foreground)] hover:bg-[var(--primary-hover)] hover:shadow-xl"
            } ${adding ? "opacity-60 pointer-events-none" : "shadow-lg"}`}
          >
            {adding ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Adding...
              </>
            ) : isInCart(item.id) ? (
              <>
                <Check className="w-3.5 h-3.5" />
                In Cart
              </>
            ) : (
              <>
                <ShoppingCart className="w-3.5 h-3.5" />
                Add to Cart
              </>
            )}
          </button>
        </div>
      </div>
      </article>
      <AuthRequiredModal open={showAuthModal} onClose={() => setShowAuthModal(false)} />
    </>
  );
}