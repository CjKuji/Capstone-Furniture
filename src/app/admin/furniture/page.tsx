"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Plus, Search, Box, Pencil, Trash2, ChevronUp, ChevronDown } from "lucide-react";

import FurnitureAdminModal from "@/app/components/FurnitureAdminModal";
import DeleteConfirmModal from "@/app/components/DeleteConfirmModal";

import type {
  FurnitureItemAdmin,
  FurnitureCategory,
  FurnitureFormPayload,
} from "@/types/furniture";

import { useFurniture } from "@/hooks/useFurnitureAdmin";
import { getCategories } from "@/services/furnitureService";
import { useUser } from "@/hooks/useUser";

export default function AdminFurniture() {
  const { user } = useUser();
  const userId = user?.id ?? null;

  const { data: furniture = [], loading, create, update, remove } = useFurniture();

  const [categories, setCategories] = useState<FurnitureCategory[]>([]);
  const [search, setSearch] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [sortKey, setSortKey] = useState<"name" | "base_price" | "created_at">("created_at");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [saving, setSaving] = useState(false);

  const [modalState, setModalState] = useState<{
    isOpen: boolean;
    mode: "create" | "edit";
    item: FurnitureItemAdmin | null;
  }>({ isOpen: false, mode: "create", item: null });

  const [deleteState, setDeleteState] = useState<{
    isOpen: boolean;
    item: FurnitureItemAdmin | null;
  }>({ isOpen: false, item: null });

  useEffect(() => {
    getCategories()
      .then((r) => setCategories(r ?? []))
      .catch((e) => console.error("CATEGORY_FETCH_ERROR", e));
  }, []);

  const filteredFurniture = useMemo(() => {
    const keyword = search.trim().toLowerCase();
    let list = furniture.filter((item) => {
      if (keyword) {
        const name = item.name?.toLowerCase() ?? "";
        const category = item.category?.name?.toLowerCase() ?? "";
        if (!name.includes(keyword) && !category.includes(keyword)) return false;
      }
      if (filterCategory && item.category?.id !== filterCategory) return false;
      return true;
    });

    list = [...list].sort((a, b) => {
      let av: string | number = a[sortKey] ?? "";
      let bv: string | number = b[sortKey] ?? "";
      if (typeof av === "string") av = av.toLowerCase();
      if (typeof bv === "string") bv = bv.toLowerCase();
      if (av < bv) return sortDir === "asc" ? -1 : 1;
      if (av > bv) return sortDir === "asc" ? 1 : -1;
      return 0;
    });

    return list;
  }, [furniture, search, filterCategory, sortKey, sortDir]);

  const toggleSort = (key: typeof sortKey) => {
    if (sortKey === key) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortKey(key); setSortDir("asc"); }
  };

  const openCreate = useCallback(() => {
    setModalState({ isOpen: true, mode: "create", item: null });
  }, []);

  const openEdit = useCallback((item: FurnitureItemAdmin) => {
    setModalState({ isOpen: true, mode: "edit", item });
  }, []);

  const closeModal = useCallback(() => {
    setModalState((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const openDeleteConfirm = useCallback((item: FurnitureItemAdmin) => {
    setDeleteState({ isOpen: true, item });
  }, []);

  const closeDeleteConfirm = useCallback(() => {
    setDeleteState({ isOpen: false, item: null });
  }, []);

  const handleDeleteConfirmed = useCallback(async () => {
    if (!deleteState.item) return;
    await remove(deleteState.item.id);
    closeDeleteConfirm();
  }, [deleteState.item, remove, closeDeleteConfirm]);

  const handleSave = useCallback(
    async (id: string | null, form: FurnitureFormPayload) => {
      setSaving(true);
      try {
        if (modalState.mode === "create") {
          if (!userId) {
            alert("Unable to create asset. Your session user ID could not be verified.");
            return;
          }
          await create({ payload: form, userId });
        } else {
          if (!id) return;
          await update({ id, payload: form });
        }
      } catch (err) {
        console.error("SAVE_ERROR", err);
      } finally {
        setSaving(false);
      }
    },
    [create, update, modalState.mode, userId]
  );

  const SortIcon = ({ k }: { k: typeof sortKey }) => {
    if (sortKey !== k) return null;
    return sortDir === "asc"
      ? <ChevronUp size={11} className="inline ml-0.5 opacity-70" />
      : <ChevronDown size={11} className="inline ml-0.5 opacity-70" />;
  };

  const statusBadge = (s: string) => {
    const map: Record<string, string> = {
      published: "bg-[#E4EFE7] text-[#35613B] ring-1 ring-inset ring-[#35613B]/15",
      draft: "bg-[#F8EEDB] text-[#825400] ring-1 ring-inset ring-[#B78245]/20",
      archived: "bg-[var(--surface-alt)] text-[var(--text-muted)] ring-1 ring-inset ring-[var(--border)]",
    };
    return map[s] ?? "bg-[var(--surface-alt)] text-[var(--text-muted)] ring-1 ring-inset ring-[var(--border)]";
  };

  return (
    <main className="admin-furniture min-h-screen space-y-6 p-4 text-[var(--text)] sm:space-y-7 sm:p-6 lg:p-8">
      {/* HEADER */}
      <header className="flex flex-col gap-4 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--primary)]/15 bg-[var(--primary)]/5 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--primary)]">
            <Box size={12} />
            Catalog management
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Furniture inventory</h1>
            <p className="mt-1 text-sm text-[var(--text-muted)]">Manage product details, pricing, and AR-ready assets.</p>
          </div>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2.5 text-sm font-semibold text-[var(--primary-foreground)] shadow-sm transition hover:bg-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:justify-start"
        >
          <Plus size={16} />
          Add furniture
        </button>
      </header>

      {/* FILTERS */}
      <section aria-label="Filter furniture inventory" className="flex flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-3 shadow-sm sm:p-4 lg:flex-row lg:flex-wrap">
        <label className="flex min-h-11 flex-1 items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3.5 py-2.5 transition focus-within:border-[var(--primary)] focus-within:ring-2 focus-within:ring-[var(--primary)]/10 lg:min-w-[220px]">
          <Search className="h-4 w-4 shrink-0 text-[var(--primary)]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name or category…"
            aria-label="Search furniture by name or category"
            className="min-w-0 flex-1 bg-transparent text-sm text-[var(--text)] outline-none placeholder:text-[var(--text-muted)]/75"
          />
        </label>
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap lg:flex-nowrap">
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            aria-label="Filter by category"
            className="min-h-11 cursor-pointer rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-3.5 py-2.5 text-sm text-[var(--text)] outline-none transition focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/10"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <span className="inline-flex min-h-11 items-center justify-center self-start rounded-xl bg-[var(--primary)]/5 px-3 text-xs font-semibold tabular-nums text-[var(--primary)] sm:self-auto">
            {filteredFurniture.length} {filteredFurniture.length === 1 ? "item" : "items"}
          </span>
        </div>
      </section>

      {/* TABLE / CARDS */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl border border-[var(--border)] bg-[var(--surface)]" />
          ))}
        </div>
      ) : filteredFurniture.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-5 py-16 text-center">
          <span className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-[var(--surface-alt)] text-[var(--primary)]">
            <Box className="h-6 w-6" />
          </span>
          <p className="text-sm font-semibold">No furniture found</p>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-[var(--text-muted)]">
            {search.trim() || filterCategory
              ? "Try adjusting your filters"
              : "Add your first furniture item to get started"}
          </p>
          {!search.trim() && !filterCategory && (
            <button type="button" onClick={openCreate} className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--primary)] px-4 py-2 text-xs font-semibold text-[var(--primary-foreground)] transition hover:bg-[var(--primary-hover)]">
              <Plus size={14} /> Add furniture
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="admin-furniture-table hidden overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-sm md:block">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] bg-[var(--surface-alt)] text-left text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="text-left px-4 py-3">
                    <button onClick={() => toggleSort("name")} className="flex items-center gap-1 transition hover:text-[var(--primary)]">
                      Name <SortIcon k="name" />
                    </button>
                  </th>
                  <th className="text-left px-4 py-3 hidden sm:table-cell">Category</th>
                  <th className="text-left px-4 py-3 hidden md:table-cell">Dimensions</th>
                  <th className="text-left px-4 py-3">
                    <button onClick={() => toggleSort("base_price")} className="flex items-center gap-1 transition hover:text-[var(--primary)]">
                      Price <SortIcon k="base_price" />
                    </button>
                  </th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-left px-4 py-3 hidden lg:table-cell">
                    <button onClick={() => toggleSort("created_at")} className="flex items-center gap-1 transition hover:text-[var(--primary)]">
                      Added <SortIcon k="created_at" />
                    </button>
                  </th>
                  <th className="px-4 py-3 w-16" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filteredFurniture.map((item) => (
                  <tr key={item.id} className="group transition hover:bg-[var(--surface-alt)]/70">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {item.images?.[0]?.image_url ? (
                          <img
                            src={item.images[0].image_url}
                            alt={item.name}
                            className="h-10 w-10 shrink-0 rounded-lg border border-[var(--border)] object-cover"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-alt)]">
                            <Box size={14} className="text-[var(--text-muted)]" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="max-w-[180px] truncate font-semibold text-[var(--text)]">{item.name}</p>
                          {item.variants?.length > 0 && (
                            <p className="mt-0.5 text-xs text-[var(--text-muted)]">{item.variants.length} variant{item.variants.length !== 1 ? "s" : ""}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="hidden px-4 py-3 text-[var(--text-muted)] sm:table-cell">
                      {item.category?.name ?? <span>—</span>}
                    </td>
                    <td className="hidden whitespace-nowrap px-4 py-3 text-xs text-[var(--text-muted)] md:table-cell">
                      {item.width_cm && item.depth_cm && item.height_cm
                        ? `${item.width_cm}×${item.depth_cm}×${item.height_cm} cm`
                        : <span>—</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-semibold text-[var(--text)]">
                      ₱{item.base_price.toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full capitalize ${statusBadge(item.publish_status)}`}>
                        {item.publish_status}
                      </span>
                    </td>
                    <td className="hidden whitespace-nowrap px-4 py-3 text-xs text-[var(--text-muted)] lg:table-cell">
                      {new Date(item.created_at).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1 justify-end">
                        <button
                          onClick={() => openEdit(item)}
                          className="rounded-lg p-2 text-[var(--text-muted)] transition hover:bg-[var(--surface-alt)] hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                          title="Edit"
                          aria-label={`Edit ${item.name}`}
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => openDeleteConfirm(item)}
                          className="rounded-lg p-2 text-[var(--text-muted)] transition hover:bg-[var(--danger-tint)] hover:text-[var(--danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                          title="Delete"
                          aria-label={`Delete ${item.name}`}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 md:hidden">
            {filteredFurniture.map((item) => (
              <div key={item.id} className="admin-furniture-mobile-card rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {item.images?.[0]?.image_url ? (
                      <img
                        src={item.images[0].image_url}
                        alt={item.name}
                        className="h-12 w-12 shrink-0 rounded-xl border border-[var(--border)] object-cover"
                      />
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface-alt)]">
                        <Box size={15} className="text-[var(--text-muted)]" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[var(--text)]">{item.name}</p>
                      <p className="truncate text-xs text-[var(--text-muted)]">{item.category?.name ?? "Uncategorized"}</p>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        {item.width_cm && item.depth_cm && item.height_cm
                          ? `${item.width_cm}×${item.depth_cm}×${item.height_cm} cm`
                          : "Dimensions pending"}
                      </p>
                    </div>
                  </div>
                  <span className={`shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full capitalize ${statusBadge(item.publish_status)}`}>
                    {item.publish_status}
                  </span>
                </div>

                <div className="mt-4 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--text-muted)]">Price</p>
                    <p className="text-sm font-bold text-[var(--primary)]">₱{item.base_price.toLocaleString()}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEdit(item)}
                      className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-alt)] px-3 py-2 text-[var(--text-muted)] transition hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      aria-label={`Edit ${item.name}`}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      onClick={() => openDeleteConfirm(item)}
                      className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[var(--danger)]/20 bg-[var(--danger-tint)] px-3 py-2 text-[var(--danger)] transition hover:border-[var(--danger)]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      aria-label={`Delete ${item.name}`}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <FurnitureAdminModal
        isOpen={modalState.isOpen}
        mode={modalState.mode}
        item={modalState.item}
        categories={categories}
        onClose={closeModal}
        onSave={handleSave}
      />

      <DeleteConfirmModal
        isOpen={deleteState.isOpen}
        itemName={deleteState.item?.name ?? null}
        onConfirm={handleDeleteConfirmed}
        onCancel={closeDeleteConfirm}
      />

      {saving && (
        <div role="status" aria-live="polite" className="fixed bottom-4 right-4 z-[99999] rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs font-medium text-[var(--text)] shadow-lg">
          Saving furniture changes…
        </div>
      )}
    </main>
  );
}
