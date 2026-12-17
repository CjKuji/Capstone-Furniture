"use client";

import {
  useCallback,
  useEffect,
  useState,
} from "react";

import type {
  FurnitureFormPayload,
  FurnitureItemAdmin,
} from "@/types/furniture";

import type {
  ImageUI,
  VariantUI,
} from "@/types/furniture-ui";

import type { ValidationReport } from "@/types/modelValidation";

/* ========================================================= */

type Params = {
  mode: "create" | "edit";
  item?: FurnitureItemAdmin | null;
  /**
   * Pass the modal's isOpen flag here so the form can re-initialise
   * every time the modal opens — the hook itself is never unmounted,
   * so the useState lazy initialiser only fires once without this.
   */
  isOpen?: boolean;
};

/* ========================================================= */

export type FormState = {
  name: string;
  description: string;
  categoryId: string;
  /** Resolved category slug/name used by category dimension validation. */
  categorySlug: string;
  basePrice: number | null;
  productionDays: number | null;

  modelFile?: File;

  images: ImageUI[];
  variants: VariantUI[];

  widthCm: number | null;
  depthCm: number | null;
  heightCm: number | null;
  dimensionSource: "model" | "manual";

  // ── GLB pipeline state ──────────────────────────────────────────────────
  isAnalyzing: boolean;
  cleanedModelFile: File | null;
  validationReport: ValidationReport | null;
};

/* ========================================================= */

export type FormErrors = {
  name?: string;
  categoryId?: string;
  /**
   * Shown when no product images have been provided.
   * The 3D model is optional — at least one image is required.
   */
  assets?: string;
  basePrice?: string;
  productionDays?: string;
  dimensions?: string;
  general?: string;
};

/* ========================================================= */

function buildInitial(
  mode: "create" | "edit",
  item?: FurnitureItemAdmin | null
): FormState {
  if (mode === "edit" && item) {
    return {
      name:         item.name        ?? "",
      description:  item.description ?? "",
      categoryId:   item.category_id ?? "",
      categorySlug: "",
      basePrice:    item.base_price  ?? null,
      productionDays: item.production_days ?? null,
      modelFile:    undefined,

      images: (item.images ?? []).map((img) => ({
        id:        img.id,
        clientId:  crypto.randomUUID(),
        url:       img.image_url,
        isPrimary: !!img.is_primary,
        isDeleted: false,
      })),

      variants: (item.variants ?? []).map((v) => ({
        id:              v.id,
        clientId:        crypto.randomUUID(),
        name:            v.name            ?? "",
        priceAdjustment: v.price_adjustment ?? null,
        isDefault:       !!v.is_default,
        isActive:        !!v.is_active,
        previewUrl:      v.preview_image_url ?? undefined,
        materialFile:    undefined,
        isDeleted:       false,
      })),

      widthCm:  item.width_cm  == null ? null : Math.round(item.width_cm),
      depthCm:  item.depth_cm  == null ? null : Math.round(item.depth_cm),
      heightCm: item.height_cm == null ? null : Math.round(item.height_cm),

      isAnalyzing:      false,
      cleanedModelFile: null,
      validationReport: null,
      dimensionSource:  "model",
    };
  }

  return {
    name:         "",
    description:  "",
    categoryId:   "",
    categorySlug: "",
    basePrice:    null,
    productionDays: null,
    modelFile:    undefined,
    images:       [],
    variants:     [],
    widthCm:      null,
    depthCm:      null,
    heightCm:     null,

    isAnalyzing:      false,
    cleanedModelFile: null,
    validationReport: null,
    dimensionSource:  "model",
  };
}

/* ========================================================= */

export function useFurnitureForm({ mode, item, isOpen }: Params) {
  const [form, setForm] = useState<FormState>(() => buildInitial(mode, item));
  const [errors, setErrors] = useState<FormErrors>({});

  /* =========================================================
     RE-INITIALISE ON OPEN
     -------------------------------------------------------
     The modal is always mounted (never torn down between opens)
     so the useState lazy initialiser above only ever runs once.
     Whenever the modal opens we rebuild the form from the
     current `item` so edit mode always shows fresh data and
     create mode always starts blank.

     We key on `isOpen` transitioning to true AND on `item?.id`
     so switching from one item to another while the modal is
     already open also re-populates correctly.
  ========================================================= */
  useEffect(() => {
    if (!isOpen) return;
    setForm(buildInitial(mode, item));
    setErrors({});
  // item?.id covers the "different item opened" case without
  // re-running on every render caused by a new object reference.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, item?.id, mode]);

  /* =========================================================
     RESET (manual, e.g. after save)
  ========================================================= */

  const resetForm = useCallback(() => {
    setForm(buildInitial(mode, item));
    setErrors({});
  }, [mode, item]);

  /* =========================================================
     KEY HELPER
  ========================================================= */

  const getKey = (obj: { id?: string; clientId: string }) =>
    obj.id ?? obj.clientId;

  /* =========================================================
     FIELD UPDATE
  ========================================================= */

  const setField = useCallback(
    <K extends keyof FormState>(key: K, value: FormState[K]) => {
      setForm((prev) => ({ ...prev, [key]: value }));
      setErrors((prev) => ({ ...prev, [key]: undefined }));
    },
    []
  );

  /* =========================================================
     DIMENSION AUTO-POPULATE
  ========================================================= */

  const applyDetectedDimensions = useCallback(
    (widthCm: number, depthCm: number, heightCm: number) => {
      setForm((prev) => ({
        ...prev,
        widthCm: Math.round(widthCm),
        depthCm: Math.round(depthCm),
        heightCm: Math.round(heightCm),
        dimensionSource: "model",
      }));
      setErrors((prev) => ({ ...prev, dimensions: undefined }));
    },
    []
  );

  /* =========================================================
     MANUAL DIMENSION EDIT
  ========================================================= */

  const setDimensionField = useCallback(
    (key: "widthCm" | "depthCm" | "heightCm", value: number | null) => {
      const normalizedValue = value == null ? null : Math.round(value);
      setForm((prev) => ({ ...prev, [key]: normalizedValue, dimensionSource: "manual" }));
      setErrors((prev) => ({ ...prev, dimensions: undefined }));
    },
    []
  );

  const setGeneralError = useCallback((message?: string) => {
    setErrors((prev) => ({ ...prev, general: message }));
  }, []);

  /* =========================================================
     PIPELINE SETTERS
  ========================================================= */

  const setIsAnalyzing = useCallback((value: boolean) => {
    setForm((prev) => ({ ...prev, isAnalyzing: value }));
  }, []);

  const setCleanedModelFile = useCallback((file: File | null) => {
    setForm((prev) => ({ ...prev, cleanedModelFile: file }));
  }, []);

  const setValidationReport = useCallback(
    (
      report:
        | ValidationReport
        | null
        | ((prev: ValidationReport | null) => ValidationReport | null)
    ) => {
      if (typeof report === "function") {
        setForm((prev) => ({
          ...prev,
          validationReport: report(prev.validationReport),
        }));
      } else {
        setForm((prev) => ({ ...prev, validationReport: report }));
      }
    },
    []
  );

  /* =========================================================
     MODEL FILE
     The model is optional — clearing it resets pipeline state
     but does NOT affect image validation.
  ========================================================= */

  const setModelFile = useCallback((file: File | undefined) => {
    setForm((prev) => ({
      ...prev,
      modelFile: file,
      isAnalyzing: false,
      cleanedModelFile: null,
      validationReport: null,
      dimensionSource: "model",
      ...(!file && {
        widthCm:          null,
        depthCm:          null,
        heightCm:         null,
      }),
    }));
    setErrors((prev) => ({ ...prev, general: undefined }));
    // Model file changes do NOT clear the assets error — only adding
    // images clears that error, since images are required.
  }, []);

  /* =========================================================
     IMAGE ACTIONS
  ========================================================= */

  const addImages = useCallback((files: FileList | null) => {
    if (!files) return;

    const newImages: ImageUI[] = Array.from(files).map((file) => ({
      file,
      url:       URL.createObjectURL(file),
      isPrimary: false,
      isDeleted: false,
      clientId:  crypto.randomUUID(),
    }));

    setForm((prev) => ({
      ...prev,
      images: [...prev.images, ...newImages],
    }));

    // Clear the assets error once the user adds at least one image
    setErrors((prev) => ({ ...prev, assets: undefined }));
  }, []);

  const removeImage = useCallback((key: string) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.map((img) =>
        getKey(img) === key ? { ...img, isDeleted: true } : img
      ),
    }));
  }, []);

  const setPrimaryImage = useCallback((key: string) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.map((img) => ({
        ...img,
        isPrimary: getKey(img) === key,
      })),
    }));
  }, []);

  /* =========================================================
     VARIANT ACTIONS
  ========================================================= */

  const addVariant = useCallback(() => {
    const newVariant: VariantUI = {
      clientId:        crypto.randomUUID(),
      name:            "",
      priceAdjustment: null,
      isDefault:       false,
      isActive:        true,
      materialFile:    undefined,
      previewUrl:      undefined,
      isDeleted:       false,
    };

    setForm((prev) => ({
      ...prev,
      variants: [...prev.variants, newVariant],
    }));
  }, []);

  const updateVariant = useCallback(
    <K extends keyof VariantUI>(key: string, field: K, value: VariantUI[K]) => {
      setForm((prev) => ({
        ...prev,
        variants: prev.variants.map((v) =>
          getKey(v) === key ? { ...v, [field]: value } : v
        ),
      }));
    },
    []
  );

  const removeVariant = useCallback((key: string) => {
    setForm((prev) => ({
      ...prev,
      variants: prev.variants.map((v) =>
        getKey(v) === key ? { ...v, isDeleted: true } : v
      ),
    }));
  }, []);

  /* =========================================================
     VALIDATION
     -------------------------------------------------------
     Rules:
       - name is required
       - categoryId is required
       - production time is a positive whole number of days
       - at least one (non-deleted) image is required
       - 3D model file is OPTIONAL
       - all three dimensions are required
  ========================================================= */

  const validate = useCallback((): boolean => {
    const newErrors: FormErrors = {};
    if (errors.general) newErrors.general = errors.general;

    if (!form.name.trim()) {
      newErrors.name = "Furniture name is required";
    }

    if (!form.categoryId) {
      newErrors.categoryId = "Category is required";
    }

    if (
      form.productionDays == null ||
      !Number.isInteger(form.productionDays) ||
      form.productionDays < 1 ||
      form.productionDays > 2147483647
    ) {
      newErrors.productionDays = "Production time must be a whole number between 1 and 2,147,483,647 days";
    }

    // Images are required; the 3D model is optional.
    const activeImages = form.images.filter((i) => !i.isDeleted);
    if (activeImages.length === 0) {
      newErrors.assets = "At least one product image is required";
    }

    const dimensions = [form.widthCm, form.depthCm, form.heightCm];
    if (
      dimensions.some(
        (value) => value == null || !Number.isFinite(value) || value <= 0 || value >= 1000
      )
    ) {
      newErrors.dimensions = "All dimensions must be finite values greater than 0 and less than 1000 cm";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }, [form, errors.general]);

  /* =========================================================
     PRIMARY IMAGE SAFETY
  ========================================================= */

  const ensurePrimary = useCallback((images: ImageUI[]) => {
    const active = images.filter((img) => !img.isDeleted);
    if (!active.length) return images;

    const hasPrimary = active.some((img) => img.isPrimary);
    if (hasPrimary) return images;

    const firstKey = getKey(active[0]);
    return images.map((img) => ({
      ...img,
      isPrimary: getKey(img) === firstKey,
    }));
  }, []);

  /* =========================================================
     PAYLOAD
  ========================================================= */

  const buildPayload = useCallback((): FurnitureFormPayload | null => {
    if (!validate()) return null;

    if (form.modelFile && !form.cleanedModelFile) {
      setErrors((prev) => ({
        ...prev,
        general: "3D model processing failed or is still running. Re-upload the model.",
      }));
      return null;
    }

    if (form.isAnalyzing) {
      setErrors((prev) => ({
        ...prev,
        general: "3D model processing failed or is still running. Re-upload the model.",
      }));
      return null;
    }

    if (
      form.widthCm   == null ||
      form.depthCm   == null ||
      form.heightCm  == null ||
      form.basePrice == null ||
      form.productionDays == null
    ) {
      return null;
    }

    const safeImages = ensurePrimary(form.images);

    return {
      name:        form.name.trim(),
      description: form.description || undefined,
      categoryId:  form.categoryId  || undefined,
      basePrice:   form.basePrice,
      productionDays: form.productionDays,

      // Model file is optional — may be undefined
      modelFile: form.cleanedModelFile ?? form.modelFile ?? undefined,

      images: safeImages.map((img) => ({
        id:        img.id,
        image_url: img.url,
        isPrimary: img.isPrimary,
        file:      img.file,
        isDeleted: img.isDeleted,
      })),

      variants: form.variants.map((v) => ({
        id:              v.id,
        name:            v.name,
        priceAdjustment: v.priceAdjustment ?? undefined,
        isDefault:       v.isDefault,
        isActive:        v.isActive,
        materialFile:    v.materialFile,
        isDeleted:       v.isDeleted,
      })),

      dimensions: {
        widthCm:  form.widthCm,
        depthCm:  form.depthCm,
        heightCm: form.heightCm,
      },
    };
  }, [form, ensurePrimary, validate]);

  /* ========================================================= */

  return {
    state: form,
    errors,

    setField,
    setModelFile,
    setDimensionField,
    applyDetectedDimensions,
    setGeneralError,

    // Pipeline setters
    isAnalyzing:         form.isAnalyzing,
    setIsAnalyzing,
    cleanedModelFile:    form.cleanedModelFile,
    setCleanedModelFile,
    validationReport:    form.validationReport,
    setValidationReport,

    addImages,
    removeImage,
    setPrimaryImage,

    addVariant,
    updateVariant,
    removeVariant,

    validate,
    buildPayload,
    resetForm,
  };
}