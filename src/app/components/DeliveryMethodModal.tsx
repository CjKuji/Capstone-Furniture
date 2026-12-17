"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import type { DeliveryMethod } from "@/types/enums";
import usePostalPH from "use-postal-ph";
import { fetchPhilippineLocations, type PhilippineLocation } from "@/services/philippineAddress";

/* ── TYPES ── */

export type SelectedItem = {
  furniture_id: string;
  variant_id: string | null;
  quantity: number;
  label: string;
  unit_price: number;
};

export type DeliveryData = {
  delivery_method: DeliveryMethod;
  phone_number: string | null;
  delivery_address: string | null;
  pickup_location: string | null;
};

export type DeliveryStepState = {
  method: DeliveryMethod;
  phone: string;
  regionCode: string;
  region: string;
  provinceCode: string;
  province: string;
  cityCode: string;
  city: string;
  barangayCode: string;
  barangay: string;
  address: string;
  subdivision: string;
  postalCode: string;
  postalArea: string;
  manualAddress: string;
  addressEntryMode: "locations" | "manual";
};

/* ── CONSTANTS ── */

export const STORE_PICKUP = "BL Sash Factory, 92 Upper Kalaklan, Olongapo City";

/* ── SHARED FIELD STYLES ── */

const inputCls = `
  w-full rounded-xl border border-[var(--border)] bg-[var(--surface)]
  px-4 py-3 text-[13px] text-[var(--text)]
  placeholder:text-[var(--text-muted)]/70
  focus:outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/25
  transition-colors
`;

const labelCls = "text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]";

function emptyLocationState(): Pick<
  DeliveryStepState,
  | "regionCode"
  | "region"
  | "provinceCode"
  | "province"
  | "cityCode"
  | "city"
  | "barangayCode"
  | "barangay"
  | "address"
  | "subdivision"
  | "postalCode"
  | "postalArea"
  | "manualAddress"
  | "addressEntryMode"
> {
  return {
    regionCode: "",
    region: "",
    provinceCode: "",
    province: "",
    cityCode: "",
    city: "",
    barangayCode: "",
    barangay: "",
    address: "",
    subdivision: "",
    postalCode: "",
    postalArea: "",
    manualAddress: "",
    addressEntryMode: "locations",
  };
}

function normalizeLocationName(value: string): string {
  return value
    .toLowerCase()
    .replace(/^city of\s+/, "")
    .replace(/\s+city(?=\s*(?:\(|$))/, "")
    .replace(/^municipality of\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

function displayLocationName(value: string): string {
  return value.replace(/^(City|Municipality) of\s+/i, "");
}

/* ══════════════════════════════════════════════════════════════
   DELIVERY STEP — inline panel, no portal, no backdrop
   Used inside PlaceOrderModal wizard
══════════════════════════════════════════════════════════════ */

type DeliveryStepProps = {
  state: DeliveryStepState;
  onChange: (next: DeliveryStepState) => void;
};

export function DeliveryStep({ state, onChange }: DeliveryStepProps) {
  const { method, phone } = state;
  const isDelivery = method === "delivery";
  const postalData = usePostalPH();
  const postalCatalog = postalData.fetchDataLists().data;
  const [regions, setRegions] = useState<PhilippineLocation[]>([]);
  const [provinces, setProvinces] = useState<PhilippineLocation[]>([]);
  const [cities, setCities] = useState<PhilippineLocation[]>([]);
  const [barangays, setBarangays] = useState<PhilippineLocation[]>([]);
  const [provinceRequired, setProvinceRequired] = useState(true);
  const [loadingRegions, setLoadingRegions] = useState(true);
  const [loadingProvinces, setLoadingProvinces] = useState(false);
  const [loadingCities, setLoadingCities] = useState(false);
  const [loadingBarangays, setLoadingBarangays] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);

  function set(patch: Partial<DeliveryStepState>) {
    onChange({ ...state, ...patch });
  }

  useEffect(() => {
    const controller = new AbortController();
    setLoadingRegions(true);
    setLocationError(null);
    fetchPhilippineLocations("regions/", controller.signal)
      .then(setRegions)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLocationError(error instanceof Error ? error.message : "Could not load regions.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingRegions(false);
      });
    return () => controller.abort();
  }, [retry]);

  useEffect(() => {
    if (!state.regionCode) {
      setProvinces([]);
      setCities([]);
      setProvinceRequired(true);
      return;
    }

    const controller = new AbortController();
    setLoadingProvinces(true);
    setLocationError(null);
    fetchPhilippineLocations(`regions/${state.regionCode}/provinces/`, controller.signal)
      .then(async (results) => {
        if (controller.signal.aborted) return;
        setProvinces(results);
        setProvinceRequired(results.length > 0);
        if (results.length === 0) {
          setLoadingCities(true);
          const regionCities = await fetchPhilippineLocations(
            `regions/${state.regionCode}/cities-municipalities/`,
            controller.signal
          );
          if (!controller.signal.aborted) setCities(regionCities);
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLocationError(error instanceof Error ? error.message : "Could not load provinces.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoadingProvinces(false);
          setLoadingCities(false);
        }
      });
    return () => controller.abort();
  }, [state.regionCode, retry]);

  useEffect(() => {
    if (!state.provinceCode) {
      if (provinceRequired) setCities([]);
      return;
    }

    const controller = new AbortController();
    setLoadingCities(true);
    setLocationError(null);
    fetchPhilippineLocations(
      `provinces/${state.provinceCode}/cities-municipalities/`,
      controller.signal
    )
      .then(setCities)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLocationError(error instanceof Error ? error.message : "Could not load cities.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingCities(false);
      });
    return () => controller.abort();
  }, [state.provinceCode, provinceRequired, retry]);

  useEffect(() => {
    if (!state.cityCode) {
      setBarangays([]);
      return;
    }

    const controller = new AbortController();
    setLoadingBarangays(true);
    setLocationError(null);
    fetchPhilippineLocations(
      `cities-municipalities/${state.cityCode}/barangays/`,
      controller.signal
    )
      .then(setBarangays)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setLocationError(error instanceof Error ? error.message : "Could not load barangays.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingBarangays(false);
      });
    return () => controller.abort();
  }, [state.cityCode, retry]);

  const cityPostalRows = useMemo(() => {
    if (!state.city) return [];
    const selectedCity = normalizeLocationName(state.city);
    const exactMatches = postalCatalog.filter(
      (entry) =>
        typeof entry.municipality === "string" &&
        normalizeLocationName(entry.municipality) === selectedCity
    );
    if (exactMatches.length > 0) return exactMatches;

    return postalCatalog.filter(
      (entry) =>
        typeof entry.municipality === "string" &&
        normalizeLocationName(entry.municipality).startsWith(`${selectedCity} (`)
    );
  }, [postalCatalog, state.city]);

  const barangayPostalRows = useMemo(() => {
    if (!state.barangay) return [];
    const selectedBarangay = normalizeLocationName(state.barangay);
    return cityPostalRows.filter(
      (entry) =>
        typeof entry.location === "string" &&
        normalizeLocationName(entry.location) === selectedBarangay
    );
  }, [cityPostalRows, state.barangay]);

  const postalOptions = useMemo(() => {
    const rows = barangayPostalRows.length > 0 ? barangayPostalRows : cityPostalRows;
    const seen = new Set<string>();
    return rows.filter((entry) => {
      if (!entry.post_code) return false;
      const key = `${entry.location ?? ""}:${entry.post_code}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [barangayPostalRows, cityPostalRows]);

  const uniquePostalCodes = useMemo(
    () => Array.from(new Set(postalOptions.map((entry) => String(entry.post_code)))),
    [postalOptions]
  );

  useEffect(() => {
    if (!state.city) return;
    if (uniquePostalCodes.length === 1) {
      const code = uniquePostalCodes[0];
      if (state.postalCode !== code) set({ postalCode: code });
    } else if (barangayPostalRows.length > 0 && uniquePostalCodes.length > 1) {
      if (state.postalCode !== "") set({ postalCode: "" });
    }
    // Only recalculate when the location changes, not when the customer edits the code.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.city, state.barangay, uniquePostalCodes.join(","), barangayPostalRows.length]);

  const selectCls = `${inputCls} disabled:cursor-not-allowed disabled:opacity-55`;

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)] pb-1">
        How Should We Deliver?
      </p>

      {/* Method toggle */}
      <div className="grid grid-cols-2 gap-2">
        {(["pickup", "delivery"] as const).map((m) => (
          <button
            key={m}
            onClick={() => set({ method: m })}
            className={`
              min-h-12 py-3 rounded-xl border text-[12px] font-bold uppercase tracking-[0.12em] transition-all
              ${method === m
                ? "border-[var(--accent)] bg-[var(--surface-caramel)]/50 text-[var(--primary)]"
                : "border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:bg-[var(--surface-alt)] hover:text-[var(--text)]"}
            `}
            aria-pressed={method === m}
          >
            {m === "pickup" ? "Store Pickup" : "Deliver to Me"}
          </button>
        ))}
      </div>

      {/* Phone */}
      <div className="space-y-1.5">
        <label className={labelCls} htmlFor="order-phone">Phone Number</label>
        <input
          className={inputCls}
          type="tel"
          autoComplete="tel"
          inputMode="tel"
          id="order-phone"
          placeholder="09xx xxx xxxx"
          value={phone}
          onChange={(e) => set({ phone: e.target.value })}
          required
        />
      </div>

      {/* Address */}
      {isDelivery && (
        <div className="space-y-3">
          <p className={`${labelCls} mb-1`}>Delivery Address</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => set({ addressEntryMode: "locations" })}
              aria-pressed={state.addressEntryMode === "locations"}
              className="min-h-9 rounded-lg border border-[var(--border)] px-3 text-xs font-medium text-[var(--text)] aria-pressed:border-[var(--accent)] aria-pressed:bg-[var(--surface-alt)]"
            >
              Select location
            </button>
            <button
              type="button"
              onClick={() => set({ addressEntryMode: "manual" })}
              aria-pressed={state.addressEntryMode === "manual"}
              className="min-h-9 rounded-lg border border-[var(--border)] px-3 text-xs font-medium text-[var(--text)] aria-pressed:border-[var(--accent)] aria-pressed:bg-[var(--surface-alt)]"
            >
              Enter address manually
            </button>
          </div>
          {state.addressEntryMode === "locations" ? (
            <>
              {locationError && (
                <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--danger)]/40 bg-[var(--danger-tint)] px-4 py-3 text-xs text-[var(--danger)]">
                  <span>{locationError} You can retry or enter the address manually.</span>
                  <button
                    type="button"
                    onClick={() => setRetry((current) => current + 1)}
                    className="min-h-9 rounded-lg border border-[var(--danger)]/40 px-3 font-semibold"
                  >
                    Retry
                  </button>
                </div>
              )}
              <div className="space-y-1.5">
                <label className={labelCls} htmlFor="order-region">Region</label>
                <select
                  className={selectCls}
                  id="order-region"
                  value={state.regionCode}
                  disabled={loadingRegions}
                  onChange={(e) => {
                    const selected = regions.find((region) => region.code === e.target.value);
                    set({
                      regionCode: selected?.code ?? "",
                      region: selected?.name ?? "",
                      provinceCode: "",
                      province: "",
                      cityCode: "",
                      city: "",
                      barangayCode: "",
                      barangay: "",
                      postalCode: "",
                      postalArea: "",
                    });
                  }}
                  required
                >
                  <option value="">{loadingRegions ? "Loading regions…" : "Select region"}</option>
                  {regions.map((region) => (
                    <option key={region.code} value={region.code}>{region.name}</option>
                  ))}
                </select>
              </div>
              {provinceRequired && (
                <div className="space-y-1.5">
                  <label className={labelCls} htmlFor="order-province">Province</label>
                  <select
                    className={selectCls}
                    id="order-province"
                    value={state.provinceCode}
                    disabled={!state.regionCode || loadingProvinces || provinces.length === 0}
                    onChange={(e) => {
                      const selected = provinces.find((province) => province.code === e.target.value);
                      set({
                        provinceCode: selected?.code ?? "",
                        province: selected?.name ?? "",
                        cityCode: "",
                        city: "",
                        barangayCode: "",
                        barangay: "",
                        postalCode: "",
                        postalArea: "",
                      });
                    }}
                    required
                  >
                    <option value="">
                      {!state.regionCode
                        ? "Select a region first"
                        : loadingProvinces
                          ? "Loading provinces…"
                          : provinces.length === 0
                            ? "No provinces available"
                            : "Select province"}
                    </option>
                    {provinces.map((province) => (
                      <option key={province.code} value={province.code}>{province.name}</option>
                    ))}
                  </select>
                </div>
              )}
              {(!provinceRequired || state.provinceCode) && (
                <div className="space-y-1.5">
                  <label className={labelCls} htmlFor="order-city">City / municipality</label>
                  <select
                    className={selectCls}
                    id="order-city"
                    value={state.cityCode}
                    disabled={loadingCities || cities.length === 0}
                    onChange={(e) => {
                      const selected = cities.find((city) => city.code === e.target.value);
                      set({
                        cityCode: selected?.code ?? "",
                        city: selected?.name ?? "",
                        barangayCode: "",
                        barangay: "",
                        postalCode: "",
                        postalArea: "",
                      });
                    }}
                    required
                  >
                    <option value="">
                      {loadingCities ? "Loading cities / municipalities…" : "Select city / municipality"}
                    </option>
                    {cities.map((city) => (
                      <option key={city.code} value={city.code}>{displayLocationName(city.name)}</option>
                    ))}
                  </select>
                </div>
              )}
              {state.cityCode && (
                <div className="space-y-1.5">
                  <label className={labelCls} htmlFor="order-barangay">Barangay</label>
                  <select
                    className={selectCls}
                    id="order-barangay"
                    value={state.barangayCode}
                    disabled={loadingBarangays || barangays.length === 0}
                    onChange={(e) => {
                      const selected = barangays.find((barangay) => barangay.code === e.target.value);
                      set({
                        barangayCode: selected?.code ?? "",
                        barangay: selected?.name ?? "",
                        postalCode: "",
                        postalArea: "",
                      });
                    }}
                    required
                  >
                    <option value="">
                      {loadingBarangays ? "Loading barangays…" : "Select barangay"}
                    </option>
                    {barangays.map((barangay) => (
                      <option key={barangay.code} value={barangay.code}>{barangay.name}</option>
                    ))}
                  </select>
                </div>
              )}
            </>
          ) : (
            <div className="space-y-1.5">
              <label className={labelCls} htmlFor="order-manual-address">Complete delivery address</label>
              <textarea
                className={`${inputCls} min-h-[100px] resize-y`}
                id="order-manual-address"
                autoComplete="street-address"
                value={state.manualAddress}
                onChange={(e) => set({ manualAddress: e.target.value })}
                required
              />
            </div>
          )}
          {state.addressEntryMode === "locations" && (
            <>
              <div className="space-y-1.5">
                <label className={labelCls} htmlFor="order-address-line1">House / unit number and street</label>
                <input
                  className={inputCls}
                  id="order-address-line1"
                  autoComplete="address-line1"
                  placeholder="House number, building, street"
                  value={state.address}
                  onChange={(e) => set({ address: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className={labelCls} htmlFor="order-subdivision">
                  Subdivision / village <span className="normal-case font-medium">(optional)</span>
                </label>
                <input
                  className={inputCls}
                  id="order-subdivision"
                  autoComplete="address-line2"
                  value={state.subdivision}
                  onChange={(e) => set({ subdivision: e.target.value })}
                />
              </div>
              {uniquePostalCodes.length > 1 && (
                <div className="space-y-1.5">
                  <label className={labelCls} htmlFor="order-postal-area">Postal area</label>
                  <select
                    className={selectCls}
                    id="order-postal-area"
                    value={state.postalArea}
                    onChange={(e) => {
                      const selected = postalOptions.find(
                        (entry) => `${entry.location ?? ""}:${entry.post_code}` === e.target.value
                      );
                      set({
                        postalArea: e.target.value,
                        postalCode: selected?.post_code ? String(selected.post_code) : "",
                      });
                    }}
                  >
                    <option value="">Select postal area to fill code</option>
                    {postalOptions.map((entry) => (
                      <option
                        key={`${entry.location ?? ""}:${entry.post_code}`}
                        value={`${entry.location ?? ""}:${entry.post_code}`}
                      >
                        {entry.location ?? state.city} — {entry.post_code}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="space-y-1.5">
                <label className={labelCls} htmlFor="order-postal-code">
                  Postal code <span className="normal-case font-medium">(editable)</span>
                </label>
                <input
                  className={inputCls}
                  id="order-postal-code"
                  autoComplete="postal-code"
                  inputMode="numeric"
                  value={state.postalCode}
                  onChange={(e) => set({ postalCode: e.target.value })}
                />
                <p className="text-[10px] text-[var(--text-muted)]">
                  {state.postalCode
                    ? "Suggested from the selected location; verify it before submitting."
                    : "No unique postal code is available for this selection. Enter one or select a postal area if listed."}
                </p>
              </div>
            </>
          )}
          {state.addressEntryMode === "locations" && (
            <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
              Postal suggestions are based on the city and, when available, a matching barangay.
              Since one area may have multiple postal codes, please verify the code.
            </p>
          )}
        </div>
      )}

      {/* Pickup location */}
      {!isDelivery && (
        <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)] mb-1.5">
            Pickup Location
          </p>
          <p className="text-[13px] text-[var(--text)] leading-relaxed">{STORE_PICKUP}</p>
        </div>
      )}

      {/* Draft hint */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3">
        <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
          ✦ &nbsp;This is a draft — you can still edit everything before confirming.
        </p>
      </div>
    </div>
  );
}

/* ── HELPER: build DeliveryData from step state ── */
export function buildDeliveryData(state: DeliveryStepState): DeliveryData {
  const deliveryAddress =
    state.addressEntryMode === "manual"
      ? state.manualAddress.trim()
      : [
          state.address,
          state.subdivision,
          state.barangay && `Barangay ${state.barangay}`,
          state.city,
          state.province,
          state.region,
          state.postalCode,
        ]
          .map((part) => part?.trim())
          .filter(Boolean)
          .join(", ");

  return {
    delivery_method: state.method,
    phone_number: state.phone.trim() || null,
    delivery_address: state.method === "delivery" ? deliveryAddress || null : null,
    pickup_location: state.method === "pickup" ? STORE_PICKUP : null,
  };
}

/* ── HELPER: validate step ── */
export function isDeliveryStepValid(state: DeliveryStepState): boolean {
  const phoneValid = state.phone.trim().length >= 10;
  const addressValid =
    state.method !== "delivery" ||
    (state.addressEntryMode === "manual"
      ? state.manualAddress.trim().length >= 10
      : state.address.trim().length > 0 &&
        state.region.trim().length > 0 &&
        (state.regionCode === "130000000" || state.province.trim().length > 0) &&
        state.city.trim().length > 0 &&
        state.barangay.trim().length > 0);
  return phoneValid && addressValid;
}

/* ══════════════════════════════════════════════════════════════
   STANDALONE MODAL — wraps DeliveryStep in its own portal shell
   Used independently when needed outside the wizard
══════════════════════════════════════════════════════════════ */

type DeliveryMethodModalProps = {
  open: boolean;
  onClose: () => void;
  items: SelectedItem[];
  onSave?: (data: DeliveryData) => void;
  initialValue?: DeliveryData | null;
};

export default function DeliveryMethodModal({
  open,
  ...props
}: DeliveryMethodModalProps) {
  if (!open) return null;
  return <DeliveryMethodModalContent {...props} />;
}

function DeliveryMethodModalContent({
  onClose,
  items,
  onSave,
  initialValue = null,
}: Omit<DeliveryMethodModalProps, "open">) {
  const [state, setState] = useState<DeliveryStepState>(() => ({
    method: initialValue?.delivery_method ?? "pickup",
    phone: initialValue?.phone_number ?? "",
    ...emptyLocationState(),
    manualAddress: initialValue?.delivery_address ?? "",
    addressEntryMode: initialValue?.delivery_address ? "manual" : "locations",
  }));

  const payload = useMemo(() => buildDeliveryData(state), [state]);

  function handleSave() {
    if (!items?.length) return;
    if (!isDeliveryStepValid(state)) return;
    if (typeof onSave !== "function") return;
    onSave(payload);
    onClose();
  }

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[rgba(43,29,20,0.56)] backdrop-blur-sm" onClick={onClose} />

      <div className="
        relative w-full max-w-md
        rounded-3xl bg-[var(--surface)]
        border border-[var(--border)]
        shadow-[0_32px_80px_rgba(59,40,27,0.22)]
        overflow-hidden
      ">
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[var(--border)] px-5 py-4 bg-[var(--surface)]">
          <div className="space-y-0.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--text-muted)]">
              Configuration
            </p>
            <h2 className="text-sm font-semibold text-[var(--text)]">Delivery Method</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close delivery method"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] text-sm transition-colors hover:bg-[var(--surface-alt)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            ✕
          </button>
        </div>

        {/* Body — reuse the step panel */}
        <div className="max-h-[70vh] overflow-y-auto bg-[var(--bg)] scrollbar-thin scrollbar-thumb-[var(--border)]">
          <DeliveryStep state={state} onChange={setState} />

          {/* Order items summary */}
          {items.length > 0 && (
            <div className="px-5 pb-5">
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] divide-y divide-[var(--border)] overflow-hidden">
                <div className="px-4 py-2.5">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    Order Items
                  </p>
                </div>
                {items.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between px-4 py-3">
                    <span className="text-[13px] text-[var(--text)] truncate pr-3">{item.label}</span>
                    <span className="text-[12px] font-semibold text-[var(--primary)] flex-shrink-0">
                      ×{item.quantity}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-[var(--border)] bg-[var(--surface)] px-5 py-4">
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="flex-1 min-h-11 rounded-xl border border-[var(--border)] bg-[var(--surface)] py-3 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-alt)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="flex-[2] min-h-11 rounded-xl bg-[var(--primary)] py-3 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--primary-foreground)] shadow-[0_4px_12px_rgba(59,40,27,0.14)] transition-all hover:bg-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
            >
              Save Method ✦
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}