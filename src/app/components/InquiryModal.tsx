"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import {
  CheckCircle2,
  ChevronLeft,
  FileText,
  ImageIcon,
  Info,
  Loader2,
  Package,
  Plus,
  Ruler,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useCreateInquiry } from "@/hooks/useUserInquiry";
import type { CreateInquiryPayload } from "@/services/inquiry/inquiryService";
import { supabase } from "@/lib/supabase";
import {
  buildDeliveryData,
  DeliveryStep,
  isDeliveryStepValid,
  STORE_PICKUP,
} from "@/app/components/DeliveryMethodModal";
import type { DeliveryStepState } from "@/app/components/DeliveryMethodModal";

interface CreateInquiryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmitted?: (inquiryId: string) => void;
}

interface LocalInquiryItem {
  furnitureType: string;
  customFurnitureType: string;
  title?: string | null;
  description: string;
  material: string;
  customMaterial: string;
  color: string;
  customColor: string;
  finish: string;
  customFinish: string;
  intendedUse: string;
  quantity: string;
  localFiles: File[];
  dimensions: {
    length: string;
    width: string;
    height: string;
    unit: "cm" | "in";
    unknown: boolean;
  };
}

const MAX_IMAGES_PER_ITEM = 5;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const INQUIRY_DRAFT_PREFIX = "furniture-inquiry-draft:";
const SUPPORTED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const FURNITURE_TYPES = [
  "Table",
  "Chair",
  "Sofa or bench",
  "Bed",
  "Cabinet or wardrobe",
  "Desk",
  "Shelf or bookcase",
  "Outdoor furniture",
  "Door",
  "Other",
] as const;
const MATERIAL_OPTIONS = [
  "Solid wood",
  "Plywood or engineered wood",
  "Metal",
  "Upholstered fabric",
  "Mixed materials",
  "Other",
] as const;
const COLOR_OPTIONS = [
  "Natural wood tone",
  "Light brown",
  "Medium brown",
  "Dark brown",
  "Black",
  "White",
  "Gray",
  "Other",
] as const;
const FINISH_OPTIONS = [
  "Clear coat",
  "Matte",
  "Satin",
  "Glossy",
  "Painted",
  "Stain",
  "Oil",
  "Varnish",
  "Other",
] as const;
const CUSTOM_BUDGET_RANGE = "custom_range";
const NO_PREFERENCE = "no_preference";
const BUDGET_OPTIONS = [
  "Under ₱5,000",
  "₱5,000–₱15,000",
  "₱15,000–₱30,000",
  "Over ₱30,000",
  "Open to recommendations",
] as const;

function createEmptyDeliveryState(): DeliveryStepState {
  return {
    method: "delivery",
    phone: "",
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

function createEmptyItem(): LocalInquiryItem {
  return {
    furnitureType: "",
    customFurnitureType: "",
    title: "",
    description: "",
    material: "",
    customMaterial: "",
    color: "",
    customColor: "",
    finish: "",
    customFinish: "",
    intendedUse: "",
    quantity: "1",
    localFiles: [],
    dimensions: { length: "", width: "", height: "", unit: "cm", unknown: false },
  };
}

function hasValidDimensions(dimensions: LocalInquiryItem["dimensions"]) {
  if (dimensions.unknown) return true;
  const values = [dimensions.length, dimensions.width, dimensions.height];
  if (values.every((value) => value.trim() === "")) return true;
  return values.every(
    (value) => value.trim() !== "" && Number.isFinite(Number(value)) && Number(value) > 0
  );
}

function hasPartialDimensions(dimensions: LocalInquiryItem["dimensions"]) {
  return !dimensions.unknown &&
    [dimensions.length, dimensions.width, dimensions.height].some((value) => value.trim() !== "") &&
    !hasValidDimensions(dimensions);
}

function hasValidQuantity(quantity: string) {
  const parsedQuantity = Number(quantity);
  return Number.isInteger(parsedQuantity) && parsedQuantity > 0;
}

function hasValidBudget(budget: string, minimum: string, maximum: string) {
  if (!budget) return false;
  if (budget !== CUSTOM_BUDGET_RANGE) return BUDGET_OPTIONS.includes(budget as typeof BUDGET_OPTIONS[number]);

  const minimumAmount = Number(minimum);
  const maximumAmount = Number(maximum);
  return Number.isFinite(minimumAmount) &&
    Number.isFinite(maximumAmount) &&
    minimumAmount > 0 &&
    maximumAmount > 0 &&
    maximumAmount >= minimumAmount;
}

function getBudgetPreference(budget: string, minimum: string, maximum: string) {
  if (budget !== CUSTOM_BUDGET_RANGE) return budget;
  return `₱${minimum} to ₱${maximum}`;
}

function restoreBudgetPreference(savedBudget: string) {
  if (BUDGET_OPTIONS.includes(savedBudget as typeof BUDGET_OPTIONS[number])) {
    return { budget: savedBudget, minimum: "", maximum: "" };
  }

  const amounts = savedBudget.match(/\d[\d,]*(?:\.\d+)?/g) ?? [];
  const [minimumAmount, maximumAmount] = amounts;
  if (minimumAmount !== undefined && maximumAmount !== undefined) {
    return {
      budget: CUSTOM_BUDGET_RANGE,
      minimum: minimumAmount.replace(/,/g, ""),
      maximum: maximumAmount.replace(/,/g, ""),
    };
  }
  if (savedBudget === CUSTOM_BUDGET_RANGE) {
    return { budget: savedBudget, minimum: "", maximum: "" };
  }
  return { budget: savedBudget ? CUSTOM_BUDGET_RANGE : "", minimum: "", maximum: "" };
}

function resolveOtherOption(value: string, customValue: string) {
  if (value === NO_PREFERENCE) return "";
  return value === "Other" ? customValue.trim() : value;
}

type StoredInquiryDraft = {
  step?: InquiryStep;
  deliveryMethod?: "pickup" | "delivery";
  phoneNumber?: string;
  deliveryAddress?: string;
  deliveryState?: DeliveryStepState;
  budget?: string;
  budgetMinimum?: string;
  budgetMaximum?: string;
  desiredCompletion?: string;
  items?: Array<Omit<LocalInquiryItem, "localFiles"> & { referenceImageNames?: string[] }>;
};

type InquiryStep = "items" | "delivery" | "review" | "success";

function hasInquiryDraftContent({
  step,
  deliveryState,
  budget,
  budgetMinimum,
  budgetMaximum,
  desiredCompletion,
  items,
}: {
  step: InquiryStep;
  deliveryState: DeliveryStepState;
  budget: string;
  budgetMinimum: string;
  budgetMaximum: string;
  desiredCompletion: string;
  items: LocalInquiryItem[];
}) {
  const { delivery_method: deliveryMethod, phone_number: phoneNumber, delivery_address: deliveryAddress } =
    buildDeliveryData(deliveryState);
  return step !== "items" ||
    Boolean(phoneNumber?.trim() || deliveryAddress?.trim() || budget || budgetMinimum || budgetMaximum || desiredCompletion) ||
    items.some((item) =>
      Boolean(
        item.title?.trim() ||
        item.furnitureType ||
        item.customFurnitureType.trim() ||
        item.description.trim() ||
        item.material.trim() ||
        item.customMaterial.trim() ||
        item.color.trim() ||
        item.customColor.trim() ||
        item.finish.trim() ||
        item.customFinish.trim() ||
        item.intendedUse.trim() ||
        item.localFiles.length ||
        item.dimensions.length ||
        item.dimensions.width ||
        item.dimensions.height ||
        item.dimensions.unknown
      )
    ) ||
    deliveryMethod !== "delivery";
}

const STEPS: { id: Exclude<InquiryStep, "success">; label: string }[] = [
  { id: "items", label: "Design" },
  { id: "delivery", label: "Delivery" },
  { id: "review", label: "Review" },
];

function LocalImagePreview({ file }: { file: File }) {
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const frameId = window.requestAnimationFrame(() => setPreviewUrl(url));
    return () => {
      window.cancelAnimationFrame(frameId);
      URL.revokeObjectURL(url);
    };
  }, [file]);

  return previewUrl ? (
    <Image
      src={previewUrl}
      alt={`Reference: ${file.name}`}
      width={64}
      height={64}
      unoptimized
      className="h-16 w-16 shrink-0 rounded-lg border border-[var(--border)] object-cover"
    />
  ) : null;
}

export default function CreateInquiryModal({ isOpen, onClose, onSubmitted }: CreateInquiryModalProps) {
  const createInquiryMutation = useCreateInquiry();
  const fileInputRefs = useRef<{ [key: number]: HTMLInputElement | null }>({});
  const clearConfirmationCancelRef = useRef<HTMLButtonElement | null>(null);
  const [deliveryState, setDeliveryState] = useState<DeliveryStepState>(createEmptyDeliveryState);
  const { method: deliveryMethod, phone: phoneNumber } = deliveryState;
  const deliveryAddress = buildDeliveryData(deliveryState).delivery_address ?? "";
  const [budget, setBudget] = useState("");
  const [budgetMinimum, setBudgetMinimum] = useState("");
  const [budgetMaximum, setBudgetMaximum] = useState("");
  const [desiredCompletion, setDesiredCompletion] = useState("");
  const [isTransmitting, setIsTransmitting] = useState(false);
  const [step, setStep] = useState<InquiryStep>("items");
  const [items, setItems] = useState<LocalInquiryItem[]>([createEmptyItem()]);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [draftStorageKey, setDraftStorageKey] = useState<string | null>(null);
  const [draftLoaded, setDraftLoaded] = useState(false);
  const [draftNotice, setDraftNotice] = useState("");
  const [draftStorageError, setDraftStorageError] = useState<string | null>(null);
  const [isClearConfirmationOpen, setIsClearConfirmationOpen] = useState(false);
  const [submittedInquiry, setSubmittedInquiry] = useState<{
    id: string;
    referenceCode: string | null;
  } | null>(null);

  useEffect(() => {
    if (!isClearConfirmationOpen) return;

    clearConfirmationCancelRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsClearConfirmationOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isClearConfirmationOpen]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    let isMounted = true;
    supabase.auth.getUser().then(({ data, error }) => {
      if (error) throw error;
      if (!data.user) throw new Error("Sign in to save an inquiry draft on this device.");
      if (!isMounted) return;

      const key = `${INQUIRY_DRAFT_PREFIX}${data.user.id}`;
      setDraftStorageKey(key);
      setDraftStorageError(null);
      const savedDraft = window.localStorage.getItem(key);
      if (savedDraft) {
        const draft = JSON.parse(savedDraft) as StoredInquiryDraft;
        if (Array.isArray(draft.items) && draft.items.length > 0) {
          setItems(draft.items.map((item) => {
            const defaults = createEmptyItem();
            const hasSavedMaterialOption = MATERIAL_OPTIONS.includes(item.material as typeof MATERIAL_OPTIONS[number]);
            const hasSavedFinishOption = FINISH_OPTIONS.includes(item.finish as typeof FINISH_OPTIONS[number]);
            const legacyFinishToColor: Record<string, string> = {
              "Natural wood": "Natural wood tone",
              "Light stain": "Light brown",
              "Dark stain": "Dark brown",
            };
            const migratedLegacyColor = legacyFinishToColor[item.finish ?? ""];
            const migratedLegacyFinish = item.finish === "Light stain" || item.finish === "Dark stain"
              ? "Stain"
              : "";
            return {
              ...defaults,
              ...item,
              furnitureType: item.furnitureType ?? "",
              customFurnitureType: item.customFurnitureType ?? "",
              material: item.material
                ? hasSavedMaterialOption ? item.material : "Other"
                : item.finish === "Upholstered" ? "Upholstered fabric" : "",
              customMaterial: item.customMaterial ?? (hasSavedMaterialOption ? "" : item.material ?? ""),
              color: item.color ?? (migratedLegacyColor ? migratedLegacyColor : ""),
              customColor: item.customColor ?? (!hasSavedFinishOption && item.finish && !migratedLegacyColor && item.finish !== "Other" && item.finish !== "Upholstered" ? item.finish : ""),
              finish: item.finish && hasSavedFinishOption
                ? item.finish
                : migratedLegacyFinish || (item.finish === "Other" ? "Other" : ""),
              customFinish: item.customFinish ?? "",
              intendedUse: item.intendedUse ?? "",
              quantity: String(item.quantity ?? "1"),
              localFiles: [],
              dimensions: { ...defaults.dimensions, ...item.dimensions },
            };
          }));
        }
        setDeliveryState(draft.deliveryState
          ? { ...createEmptyDeliveryState(), ...draft.deliveryState }
          : {
              ...createEmptyDeliveryState(),
              method: draft.deliveryMethod === "pickup" ? "pickup" : "delivery",
              phone: draft.phoneNumber ?? "",
              manualAddress: draft.deliveryAddress ?? "",
              addressEntryMode: draft.deliveryAddress ? "manual" : "locations",
            });
        const restoredBudget = restoreBudgetPreference(draft.budget ?? "");
        setBudget(restoredBudget.budget);
        setBudgetMinimum(draft.budgetMinimum ?? restoredBudget.minimum);
        setBudgetMaximum(draft.budgetMaximum ?? restoredBudget.maximum);
        setDesiredCompletion(draft.desiredCompletion ?? "");
        if (draft.step === "delivery" || draft.step === "review") setStep(draft.step);
        if (draft.items?.some((item) => item.referenceImageNames?.length)) {
          setDraftNotice("Draft restored. Reference images aren’t saved in the draft; please select them again.");
        } else {
          setDraftNotice("Draft restored from this device.");
        }
      } else {
        setStep("items");
        setDeliveryState(createEmptyDeliveryState());
        setBudget("");
        setBudgetMinimum("");
        setBudgetMaximum("");
        setDesiredCompletion("");
        setItems([createEmptyItem()]);
        setValidationError(null);
        setDraftNotice("");
      }
      setDraftLoaded(true);
    }).catch((error: unknown) => {
      if (!isMounted) return;
      console.error("Could not load inquiry draft:", error);
      setDraftStorageError(error instanceof Error ? error.message : "Draft saving is unavailable.");
      setDraftLoaded(true);
    });

    return () => {
      isMounted = false;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !draftLoaded || !draftStorageKey || step === "success") return;

    const saveTimeout = window.setTimeout(() => {
      try {
        if (!hasInquiryDraftContent({
          step,
          deliveryState,
          budget,
          budgetMinimum,
          budgetMaximum,
          desiredCompletion,
          items,
        })) {
          window.localStorage.removeItem(draftStorageKey);
          setDraftNotice("");
          return;
        }
        const draft: StoredInquiryDraft = {
          step,
          deliveryMethod: deliveryState.method,
          phoneNumber: deliveryState.phone,
          deliveryAddress: buildDeliveryData(deliveryState).delivery_address ?? "",
          deliveryState,
          budget,
          budgetMinimum,
          budgetMaximum,
          desiredCompletion,
          items: items.map(({ localFiles, ...item }) => ({
            ...item,
            referenceImageNames: localFiles.map((file) => file.name),
          })),
        };
        window.localStorage.setItem(draftStorageKey, JSON.stringify(draft));
        setDraftStorageError(null);
        setDraftNotice("Draft saved on this device.");
      } catch (error) {
        console.error("Could not save inquiry draft:", error);
        setDraftStorageError("This browser could not save the draft. Keep this page open to avoid losing your details.");
      }
    }, 350);

    return () => window.clearTimeout(saveTimeout);
  }, [
    isOpen,
    draftLoaded,
    draftStorageKey,
    step,
    deliveryState,
    budget,
    budgetMinimum,
    budgetMaximum,
    desiredCompletion,
    items,
  ]);

  const stepIndex = STEPS.findIndex(({ id }) => id === step);

  const resetForm = () => {
    setStep("items");
    setDeliveryState(createEmptyDeliveryState());
    setBudget("");
    setBudgetMinimum("");
    setBudgetMaximum("");
    setDesiredCompletion("");
    setItems([createEmptyItem()]);
    setValidationError(null);
    setIsTransmitting(false);
    setDraftNotice("");
    setSubmittedInquiry(null);
  };

  const handleClearForm = () => {
    if (isTransmitting) return;

    try {
      if (draftStorageKey) window.localStorage.removeItem(draftStorageKey);
    } catch (error) {
      console.error("Could not clear inquiry draft:", error);
      setDraftStorageError("The inquiry details could not be cleared from this device.");
      return;
    }

    resetForm();
    setDraftNotice("Inquiry form cleared.");
    setDraftStorageError(null);
    setIsClearConfirmationOpen(false);
  };

  const handleClose = () => {
    if (isTransmitting) return;
    if (step === "success") {
      resetForm();
    } else if (draftStorageKey && draftLoaded) {
      try {
        const draft: StoredInquiryDraft = {
          step,
          deliveryMethod,
          phoneNumber,
          deliveryAddress,
          deliveryState,
          budget,
          budgetMinimum,
          budgetMaximum,
          desiredCompletion,
          items: items.map(({ localFiles, ...item }) => ({
            ...item,
            referenceImageNames: localFiles.map((file) => file.name),
          })),
        };
        if (hasInquiryDraftContent({
          step,
          deliveryState,
          budget,
          budgetMinimum,
          budgetMaximum,
          desiredCompletion,
          items,
        })) {
          window.localStorage.setItem(draftStorageKey, JSON.stringify(draft));
        } else {
          window.localStorage.removeItem(draftStorageKey);
        }
      } catch (error) {
        console.error("Could not save inquiry draft before closing:", error);
        setDraftStorageError("This browser could not save the draft. Keep this page open to avoid losing your details.");
      }
    }
    setDraftLoaded(false);
    setDraftStorageKey(null);
    onClose();
  };

  const handleViewSubmittedInquiry = () => {
    if (!submittedInquiry) return;
    const inquiryId = submittedInquiry.id;
    resetForm();
    setDraftLoaded(false);
    setDraftStorageKey(null);
    onClose();
    onSubmitted?.(inquiryId);
  };

  const handleItemChange = (
    index: number,
    field: keyof LocalInquiryItem,
    value: string | number
  ) => {
    setItems((previous) =>
      previous.map((item, itemIndex) =>
        itemIndex === index
          ? {
              ...item,
              [field]: value,
            }
          : item
      )
    );
  };

  const handleFileSelection = (index: number, event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFiles = Array.from(event.target.files ?? []);
    if (!selectedFiles.length) return;

    const oversizedFile = selectedFiles.find((file) => file.size > MAX_IMAGE_SIZE);
    if (oversizedFile) {
      setValidationError(`"${oversizedFile.name}" exceeds the 5MB maximum file size.`);
      event.target.value = "";
      return;
    }

    const item = items[index];
    if (!item) return;
    const existingKeys = new Set(item.localFiles.map((file) => `${file.name}-${file.size}`));
    const newFiles = selectedFiles.filter(
      (file) => !existingKeys.has(`${file.name}-${file.size}`)
    );
    const unsupportedFile = newFiles.find((file) => !SUPPORTED_IMAGE_TYPES.has(file.type));
    if (unsupportedFile) {
      setValidationError(`"${unsupportedFile.name}" is not a supported image. Choose a JPG, PNG, or WEBP file.`);
      event.target.value = "";
      return;
    }
    if (item.localFiles.length + newFiles.length > MAX_IMAGES_PER_ITEM) {
      setValidationError(`You can add up to ${MAX_IMAGES_PER_ITEM} reference images per piece.`);
      event.target.value = "";
      return;
    }

    setItems((previous) =>
      previous.map((item, itemIndex) => {
        if (itemIndex !== index) return item;
        return { ...item, localFiles: [...item.localFiles, ...newFiles] };
      })
    );
    setValidationError(null);
    event.target.value = "";
  };

  const removeSelectedFile = (itemIndex: number, fileIndex: number) => {
    setItems((previous) =>
      previous.map((item, index) =>
        index === itemIndex
          ? { ...item, localFiles: item.localFiles.filter((_, i) => i !== fileIndex) }
          : item
      )
    );
  };

  const handleDimensionChange = (
    index: number,
    field: "length" | "width" | "height" | "unit",
    value: string
  ) => {
    setItems((previous) =>
      previous.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, dimensions: { ...item.dimensions, [field]: value } }
          : item
      )
    );
  };

  const handleDimensionsUnknownChange = (index: number, unknown: boolean) => {
    setItems((previous) =>
      previous.map((item, itemIndex) =>
        itemIndex === index
          ? { ...item, dimensions: { ...item.dimensions, unknown } }
          : item
      )
    );
  };

  const addItemBlock = () => {
    setItems((previous) => [...previous, createEmptyItem()]);
  };

  const removeItemBlock = (index: number) => {
    if (items.length === 1) return;
    setItems((previous) => previous.filter((_, itemIndex) => itemIndex !== index));
  };

  const goNext = () => {
    setValidationError(null);
    if (step === "items") {
      if (!hasValidBudget(budget, budgetMinimum, budgetMaximum)) {
        setValidationError(budget === CUSTOM_BUDGET_RANGE
          ? "Enter a valid custom budget range using numbers greater than zero. The maximum must be at least the minimum."
          : "Choose an approximate budget or select a custom range.");
        return;
      }
      const invalidQuantityIndex = items.findIndex((item) => !hasValidQuantity(item.quantity));
      if (invalidQuantityIndex >= 0) {
        setValidationError(`Enter a whole quantity greater than zero for piece ${invalidQuantityIndex + 1}.`);
        return;
      }
      const incompleteItemIndex = items.findIndex((item) => !item.description.trim());
      if (incompleteItemIndex >= 0) {
        setValidationError(`Piece ${incompleteItemIndex + 1} needs design details. Complete its description or remove that piece before continuing.`);
        return;
      }
      const missingFurnitureTypeIndex = items.findIndex((item) =>
        !item.furnitureType ||
        (item.furnitureType === "Other" && !item.customFurnitureType.trim())
      );
      if (missingFurnitureTypeIndex >= 0) {
        setValidationError(`Choose a furniture type for piece ${missingFurnitureTypeIndex + 1}, or enter its type under “Other.”`);
        return;
      }
      if (items.some((item) => hasPartialDimensions(item.dimensions))) {
        setValidationError("For each piece, enter all three measurements or clear them. Measurements are optional.");
        return;
      }
      setStep("delivery");
      return;
    }
    if (step === "delivery") {
      if (!isDeliveryStepValid(deliveryState)) {
        setValidationError(deliveryState.phone.trim().length < 10
          ? "Enter a valid contact phone number so our craftsmen can follow up."
          : "Complete the delivery address or enter it manually before continuing.");
        return;
      }
      setStep("review");
    }
  };

  const goBack = () => {
    setValidationError(null);
    setStep(step === "review" ? "delivery" : "items");
  };

  const uploadItemImagesToStorage = async (
    currentItems: LocalInquiryItem[]
  ) => {
    return Promise.all(
      currentItems.map(async (item) => {
        const imageUrls = await Promise.all(
          item.localFiles.map(async (file) => {
            const fileExtension = file.name.split(".").pop() || "png";
            const uniqueFileName = `${Date.now()}-${Math.random().toString(36).substring(2, 9)}.${fileExtension}`;
            const filePath = `blueprints/${uniqueFileName}`;
            const { error: uploadError } = await supabase.storage
              .from("inquiry-attachments")
              .upload(filePath, file, { cacheControl: "3600", upsert: false });

            if (uploadError) {
              throw new Error(`Failed to upload "${file.name}": ${uploadError.message}`);
            }

            return supabase.storage.from("inquiry-attachments").getPublicUrl(filePath).data.publicUrl;
          })
        );

        return {
          title: item.title,
          description: item.description.trim(),
          furniture_type: resolveOtherOption(item.furnitureType, item.customFurnitureType),
          material_preference: resolveOtherOption(item.material, item.customMaterial) || null,
          color_preference: resolveOtherOption(item.color, item.customColor) || null,
          finish_preference: resolveOtherOption(item.finish, item.customFinish) || null,
          intended_use: item.intendedUse.trim() || null,
          quantity: Number(item.quantity),
          dimensions: {
            length: item.dimensions.unknown || !item.dimensions.length ? null : Number(item.dimensions.length),
            width: item.dimensions.unknown || !item.dimensions.width ? null : Number(item.dimensions.width),
            height: item.dimensions.unknown || !item.dimensions.height ? null : Number(item.dimensions.height),
            unit: item.dimensions.unit,
            unknown: item.dimensions.unknown,
          },
          image_urls: imageUrls,
        };
      })
    );
  };

  const handleFinalSubmit = async () => {
    if (step !== "review" || isTransmitting) return;
    setValidationError(null);

    if (!hasValidBudget(budget, budgetMinimum, budgetMaximum)) {
      setValidationError(budget === CUSTOM_BUDGET_RANGE
        ? "Enter a valid custom budget range using numbers greater than zero. The maximum must be at least the minimum."
        : "Choose an approximate budget or select a custom range.");
      setStep("items");
      return;
    }
    const invalidQuantityIndex = items.findIndex((item) => !hasValidQuantity(item.quantity));
    if (invalidQuantityIndex >= 0) {
      setValidationError(`Enter a whole quantity greater than zero for piece ${invalidQuantityIndex + 1}.`);
      setStep("items");
      return;
    }
    const incompleteItemIndex = items.findIndex((item) => !item.description.trim());
    if (incompleteItemIndex >= 0) {
      setValidationError(`Piece ${incompleteItemIndex + 1} needs design details. Complete its description or remove that piece before continuing.`);
      setStep("items");
      return;
    }
    const missingFurnitureTypeIndex = items.findIndex((item) =>
      !item.furnitureType ||
      (item.furnitureType === "Other" && !item.customFurnitureType.trim())
    );
    if (missingFurnitureTypeIndex >= 0) {
      setValidationError(`Choose a furniture type for piece ${missingFurnitureTypeIndex + 1}, or enter its type under “Other.”`);
      setStep("items");
      return;
    }
    if (items.some((item) => hasPartialDimensions(item.dimensions))) {
      setValidationError("For each piece, enter all three measurements or clear them. Measurements are optional.");
      setStep("items");
      return;
    }
    if (!isDeliveryStepValid(deliveryState)) {
      setValidationError(deliveryState.phone.trim().length < 10
        ? "Enter a valid contact phone number so our craftsmen can follow up."
        : "Complete the delivery address or enter it manually before submitting.");
      setStep("delivery");
      return;
    }
    setIsTransmitting(true);
    try {
      const preparedItems = await uploadItemImagesToStorage(items);
      const payload: CreateInquiryPayload = {
        ...buildDeliveryData(deliveryState),
        budget_preference: getBudgetPreference(budget, budgetMinimum, budgetMaximum) || null,
        desired_completion_date: desiredCompletion || null,
        items: preparedItems,
      };

      const result = await createInquiryMutation.mutateAsync(payload);
      setSubmittedInquiry({
        id: result.inquiryId,
        referenceCode: result.inquiryReferenceCode,
      });
      if (draftStorageKey) {
        try {
          window.localStorage.removeItem(draftStorageKey);
          setDraftNotice("");
          setDraftStorageError(null);
        } catch (error) {
          console.error("Could not clear submitted inquiry draft:", error);
          setDraftStorageError("The submitted request was received, but its local draft could not be cleared.");
        }
      }
      setIsTransmitting(false);
      setStep("success");
    } catch (error) {
      setValidationError(error instanceof Error
        ? error.message
        : "We couldn't submit your inquiry. Please try again.");
      setIsTransmitting(false);
    }
  };

  const inputClass =
    "w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)]/75 focus:border-[var(--accent)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/25";
  const labelClass = "text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)]";

  if (!isOpen) return null;
  if (typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-[rgba(43,29,20,0.56)] backdrop-blur-sm sm:items-center sm:p-4">
      <section
        aria-labelledby="create-inquiry-title"
        aria-modal="true"
        role="dialog"
        className="flex max-h-[96dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[0_24px_80px_rgba(59,40,27,0.24)] sm:max-h-[92vh] sm:max-w-3xl sm:rounded-2xl"
      >
        {step !== "success" ? (
          <>
            <div className="shrink-0 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-2.5 sm:px-5">
              <div className="mb-2 flex justify-center sm:hidden">
                <span className="h-1 w-10 rounded-full bg-[var(--border)]" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                    Custom furniture inquiry
                  </p>
                  <h2 id="create-inquiry-title" className="mt-0.5 text-base font-semibold leading-tight text-[var(--text)] sm:text-[17px]">
                    Tell us what you have in mind
                  </h2>
                  <p className="mt-0.5 hidden text-[11px] text-[var(--text-muted)] sm:block">
                    Share your design, choose delivery, then review before sending.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {step === "items" && (
                    <button
                      type="button"
                      onClick={() => setIsClearConfirmationOpen(true)}
                      disabled={isTransmitting || !draftLoaded}
                      className="min-h-9 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[10px] font-semibold text-[var(--text-muted)] transition hover:border-[var(--danger)]/40 hover:bg-[var(--danger-tint)] hover:text-[var(--danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-50"
                    >
                      Clear form
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleClose}
                    disabled={isTransmitting}
                    aria-label="Close inquiry form"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] transition hover:bg-[var(--surface-alt)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-50"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 border-b border-[var(--border)] bg-[var(--surface-alt)]">
              {STEPS.map((wizardStep, index) => (
                <div
                  key={wizardStep.id}
                  aria-current={index === stepIndex ? "step" : undefined}
                  className={`flex flex-1 items-center justify-center gap-1.5 border-r border-[var(--border)] py-2 text-[9px] font-bold uppercase tracking-[0.1em] transition-colors last:border-r-0 sm:text-[10px] ${
                    index === stepIndex
                      ? "bg-[var(--surface)] text-[var(--primary)]"
                      : index < stepIndex
                        ? "text-[var(--primary)]"
                        : "text-[var(--text-muted)]"
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[8px] ${
                      index === stepIndex
                        ? "bg-[var(--primary)] text-[var(--primary-foreground)]"
                        : index < stepIndex
                          ? "bg-[var(--surface-caramel)] text-[var(--primary)]"
                          : "bg-[var(--border)] text-[var(--text-muted)]"
                    }`}
                  >
                    {index < stepIndex ? "✓" : index + 1}
                  </span>
                  {wizardStep.label}
                </div>
              ))}
            </div>
          </>
        ) : null}

        <form onSubmit={(event) => event.preventDefault()} aria-busy={!draftLoaded} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto bg-[var(--bg)]">
            {!draftLoaded ? (
              <p role="status" className="px-6 py-12 text-center text-sm text-[var(--text-muted)]">
                Checking for a saved inquiry draft…
              </p>
            ) : (
              <>
            {validationError && step !== "success" && (
              <div className="mx-4 mt-4 flex items-start gap-2 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-tint)] p-3 text-xs text-[var(--danger)] sm:mx-6">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{validationError}</span>
              </div>
            )}
            {step !== "success" && (draftNotice || draftStorageError) && (
              <p
                role={draftStorageError ? "alert" : "status"}
                className={`mx-4 mt-3 text-[11px] sm:mx-6 ${draftStorageError ? "text-[var(--danger)]" : "text-[var(--text-muted)]"}`}
              >
                {draftStorageError || draftNotice}
              </p>
            )}

            {step === "items" && (
              <div className="space-y-3 p-3 sm:p-4">
                <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-xs font-semibold text-[var(--text)]">Project preferences</h3>
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        Set your project budget and, if known, your preferred timing.
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label className={labelClass} htmlFor="inquiry-budget">Approximate budget <span className="text-[var(--danger)]">*</span></label>
                      <select
                        id="inquiry-budget"
                        required
                        value={budget}
                        onChange={(event) => setBudget(event.target.value)}
                        aria-invalid={Boolean(validationError && !hasValidBudget(budget, budgetMinimum, budgetMaximum))}
                        className={inputClass}
                      >
                        <option value="" disabled>Select a budget range</option>
                        {BUDGET_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
                        <option value={CUSTOM_BUDGET_RANGE}>Custom range</option>
                      </select>
                      {budget === CUSTOM_BUDGET_RANGE && (
                        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2 pt-1">
                          <div className="space-y-1">
                            <label className="text-[9px] font-semibold uppercase tracking-wide text-[var(--text-muted)]" htmlFor="inquiry-budget-minimum">Minimum (₱)</label>
                            <input
                              id="inquiry-budget-minimum"
                              type="number"
                              min="0.01"
                              step="any"
                              inputMode="decimal"
                              required
                              value={budgetMinimum}
                              onChange={(event) => setBudgetMinimum(event.target.value)}
                              placeholder="e.g. 1000"
                              aria-invalid={Boolean(validationError && !hasValidBudget(budget, budgetMinimum, budgetMaximum))}
                              className={inputClass}
                            />
                          </div>
                          <span className="pb-2.5 text-xs text-[var(--text-muted)]">to</span>
                          <div className="space-y-1">
                            <label className="text-[9px] font-semibold uppercase tracking-wide text-[var(--text-muted)]" htmlFor="inquiry-budget-maximum">Maximum (₱)</label>
                            <input
                              id="inquiry-budget-maximum"
                              type="number"
                              min="0.01"
                              step="any"
                              inputMode="decimal"
                              required
                              value={budgetMaximum}
                              onChange={(event) => setBudgetMaximum(event.target.value)}
                              placeholder="e.g. 5000"
                              aria-invalid={Boolean(validationError && !hasValidBudget(budget, budgetMinimum, budgetMaximum))}
                              className={inputClass}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                    <div className="space-y-1">
                      <label className={labelClass} htmlFor="inquiry-completion-date">Desired completion date</label>
                      <input
                        id="inquiry-completion-date"
                        type="date"
                        min={new Date().toISOString().slice(0, 10)}
                        value={desiredCompletion}
                        onChange={(event) => setDesiredCompletion(event.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <p className="mt-2 text-[10px] text-[var(--text-muted)]">
                    These are preferences, not a confirmed quote or delivery commitment.
                  </p>
                </section>

                <div className="flex items-end justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5">
                  <div>
                    <h3 className="text-xs font-semibold text-[var(--text)]">Furniture details</h3>
                    <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      Add one entry for each type of furniture. You can set multiple units with quantity.
                    </p>
                  </div>
                </div>

                {items.map((item, index) => (
                  <article
                    key={index}
                    className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 sm:p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--surface-alt)] text-[var(--primary)]">
                          <Package className="h-3.5 w-3.5" />
                        </span>
                        <h4 className="text-[11px] font-semibold text-[var(--text)]">Piece {index + 1}</h4>
                      </div>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeItemBlock(index)}
                          aria-label={`Remove custom piece ${index + 1}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] transition hover:bg-[var(--danger-tint)] hover:text-[var(--danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label className={labelClass} htmlFor={`inquiry-type-${index}`}>
                        Furniture type <span className="text-[var(--danger)]">*</span>
                      </label>
                      <select
                        id={`inquiry-type-${index}`}
                        value={item.furnitureType}
                        onChange={(event) => handleItemChange(index, "furnitureType", event.target.value)}
                        required
                        className={inputClass}
                      >
                        <option value="" disabled>Select a furniture type</option>
                        {FURNITURE_TYPES.map((type) => <option key={type} value={type}>{type}</option>)}
                      </select>
                      {item.furnitureType === "Other" && (
                        <input
                          aria-label={`Furniture type for piece ${index + 1}`}
                          value={item.customFurnitureType}
                          onChange={(event) => handleItemChange(index, "customFurnitureType", event.target.value)}
                          placeholder="Enter furniture type"
                          className={inputClass}
                        />
                      )}
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_110px]">
                      <div className="space-y-1.5">
                        <label className={labelClass} htmlFor={`inquiry-title-${index}`}>
                          Piece name <span className="normal-case font-medium">(optional)</span>
                        </label>
                        <input
                          id={`inquiry-title-${index}`}
                          value={item.title ?? ""}
                          onChange={(event) => handleItemChange(index, "title", event.target.value)}
                          placeholder="e.g. Walnut dining table"
                          className={inputClass}
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className={labelClass} htmlFor={`inquiry-quantity-${index}`}>Quantity <span className="text-[var(--danger)]">*</span></label>
                        <input
                          id={`inquiry-quantity-${index}`}
                          type="number"
                          min="1"
                          step="1"
                          inputMode="numeric"
                          required
                          value={item.quantity}
                          onChange={(event) => handleItemChange(index, "quantity", event.target.value)}
                          aria-invalid={Boolean(validationError && !hasValidQuantity(item.quantity))}
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className={labelClass} htmlFor={`inquiry-description-${index}`}>
                        Design details <span className="text-[var(--danger)]">*</span>
                      </label>
                      <textarea
                        id={`inquiry-description-${index}`}
                        rows={3}
                        value={item.description}
                        onChange={(event) => handleItemChange(index, "description", event.target.value)}
                        placeholder="Example: A six-seat dining table with rounded corners and sturdy legs."
                        className={`${inputClass} resize-y leading-relaxed`}
                      />
                      <p className="text-[10px] text-[var(--text-muted)]">
                        Include the style, approximate size, and features you care about. A reference photo can help too.
                      </p>
                    </div>

                    <div className="grid items-start gap-3 border-t border-[var(--border)] pt-3 sm:grid-cols-2 lg:grid-cols-3">
                      <div className="space-y-1.5">
                        <label className={labelClass} htmlFor={`inquiry-material-${index}`}>
                          Preferred material <span className="normal-case font-medium">(optional)</span>
                        </label>
                        <select
                          id={`inquiry-material-${index}`}
                          value={item.material}
                          onChange={(event) => handleItemChange(index, "material", event.target.value)}
                          className={inputClass}
                        >
                          <option value="" disabled>Select material</option>
                          <option value={NO_PREFERENCE}>No preference</option>
                          {MATERIAL_OPTIONS.map((material) => <option key={material} value={material}>{material}</option>)}
                        </select>
                        {item.material === "Other" && (
                          <input
                            aria-label={`Material for piece ${index + 1}`}
                            value={item.customMaterial}
                            onChange={(event) => handleItemChange(index, "customMaterial", event.target.value)}
                            placeholder="Enter preferred material"
                            className={inputClass}
                          />
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <label className={labelClass} htmlFor={`inquiry-color-${index}`}>
                          Preferred color <span className="normal-case font-medium">(optional)</span>
                        </label>
                        <select
                          id={`inquiry-color-${index}`}
                          value={item.color}
                          onChange={(event) => handleItemChange(index, "color", event.target.value)}
                          className={inputClass}
                        >
                          <option value="" disabled>Select color</option>
                          <option value={NO_PREFERENCE}>No preference</option>
                          {COLOR_OPTIONS.map((color) => <option key={color} value={color}>{color}</option>)}
                        </select>
                        {item.color === "Other" && (
                          <input
                            aria-label={`Color for piece ${index + 1}`}
                            value={item.customColor}
                            onChange={(event) => handleItemChange(index, "customColor", event.target.value)}
                            placeholder="Enter preferred color"
                            className={inputClass}
                          />
                        )}
                      </div>
                      <div className="space-y-1.5">
                        <label className={labelClass} htmlFor={`inquiry-finish-${index}`}>
                          Surface finish <span className="normal-case font-medium">(optional)</span>
                        </label>
                        <select
                          id={`inquiry-finish-${index}`}
                          value={item.finish}
                          onChange={(event) => handleItemChange(index, "finish", event.target.value)}
                          className={inputClass}
                        >
                          <option value="" disabled>Select finish</option>
                          <option value={NO_PREFERENCE}>No preference</option>
                          {FINISH_OPTIONS.map((finish) => <option key={finish} value={finish}>{finish}</option>)}
                        </select>
                        {item.finish === "Other" && (
                          <input
                            aria-label={`Finish for piece ${index + 1}`}
                            value={item.customFinish}
                            onChange={(event) => handleItemChange(index, "customFinish", event.target.value)}
                            placeholder="Enter preferred finish"
                            className={inputClass}
                          />
                        )}
                      </div>
                      <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                        <label className={labelClass} htmlFor={`inquiry-use-${index}`}>
                          Intended use or special requirements <span className="normal-case font-medium">(optional)</span>
                        </label>
                        <input
                          id={`inquiry-use-${index}`}
                          value={item.intendedUse}
                          onChange={(event) => handleItemChange(index, "intendedUse", event.target.value)}
                          placeholder="e.g. Outdoor use, child-safe edges, extra storage"
                          className={inputClass}
                        />
                      </div>
                    </div>

                    <fieldset className="space-y-2 border-t border-[var(--border)] pt-3">
                      <legend className={labelClass}>Approximate dimensions <span className="normal-case font-medium">(optional)</span></legend>
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-[repeat(3,minmax(0,1fr))_100px]">
                        {([
                          ["length", "Length"],
                          ["width", "Width"],
                          ["height", "Height"],
                        ] as const).map(([field, label]) => (
                          <div key={field} className="space-y-1">
                            <label className="text-[10px] font-medium text-[var(--text-muted)]" htmlFor={`inquiry-${field}-${index}`}>
                              {label}
                            </label>
                            <input
                              id={`inquiry-${field}-${index}`}
                              type="number"
                              min="0.1"
                              step="any"
                              inputMode="decimal"
                              disabled={item.dimensions.unknown}
                              value={item.dimensions[field]}
                              onChange={(event) => handleDimensionChange(index, field, event.target.value)}
                              placeholder="e.g. 120"
                              className={`${inputClass} disabled:opacity-50`}
                            />
                          </div>
                        ))}
                        <div className="space-y-1">
                          <label className="text-[10px] font-medium text-[var(--text-muted)]" htmlFor={`inquiry-unit-${index}`}>
                            Unit
                          </label>
                          <select
                            id={`inquiry-unit-${index}`}
                            value={item.dimensions.unit}
                            disabled={item.dimensions.unknown}
                            onChange={(event) => handleDimensionChange(index, "unit", event.target.value)}
                            className={`${inputClass} disabled:opacity-50`}
                          >
                            <option value="cm">cm</option>
                            <option value="in">in</option>
                          </select>
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-pressed={item.dimensions.unknown}
                        onClick={() => handleDimensionsUnknownChange(index, !item.dimensions.unknown)}
                        className={`min-h-10 rounded-lg border px-3 text-left text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                          item.dimensions.unknown
                            ? "border-[var(--primary)] bg-[var(--surface-caramel)]/60 text-[var(--primary)]"
                            : "border-[var(--border)] bg-[var(--surface-alt)] text-[var(--text-muted)] hover:text-[var(--text)]"
                        }`}
                      >
                        {item.dimensions.unknown
                          ? "✓ Not sure about dimensions yet"
                          : "Not sure about dimensions yet"}
                      </button>
                      <p className="text-[10px] text-[var(--text-muted)]">
                        Measure length × width × height in the selected unit. A rough estimate is fine. If you’re unsure, select “Not sure”; after submitting, message the workshop in your inquiry chat for measurement help.
                      </p>
                    </fieldset>

                    <div className="space-y-2">
                      <div>
                        <p className={labelClass}>Reference images <span className="normal-case font-medium">(optional · up to {MAX_IMAGES_PER_ITEM} · 5MB each)</span></p>
                        <input
                          ref={(element) => { fileInputRefs.current[index] = element; }}
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                          multiple
                          onChange={(event) => handleFileSelection(index, event)}
                          className="hidden"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => fileInputRefs.current[index]?.click()}
                        className="flex min-h-20 w-full flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface-alt)] px-3 py-4 text-center text-[var(--text-muted)] transition hover:border-[var(--accent)] hover:bg-[var(--surface-caramel)]/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                      >
                        <Upload className="h-4 w-4 text-[var(--primary)]" />
                        <span className="text-xs font-medium">Choose reference images</span>
                        <span className="text-[10px]">JPG, PNG, or WEBP · 5MB maximum per image</span>
                      </button>
                      {item.localFiles.length > 0 && (
                        <ul className="space-y-2">
                          {item.localFiles.map((file, fileIndex) => (
                            <li
                              key={`${file.name}-${file.size}`}
                              className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-2.5"
                            >
                              <span className="flex min-w-0 items-center gap-2">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-alt)] text-[var(--primary)]">
                                  <ImageIcon className="h-4 w-4" />
                                </span>
                                <span className="min-w-0">
                                  <span className="block truncate text-xs font-medium text-[var(--text)]">{file.name}</span>
                                  <span className="block text-[10px] text-[var(--text-muted)]">
                                    {(file.size / (1024 * 1024)).toFixed(2)} MB
                                  </span>
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => removeSelectedFile(index, fileIndex)}
                                className="shrink-0 rounded-lg px-2.5 py-2 text-[10px] font-semibold text-[var(--danger)] hover:bg-[var(--danger-tint)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                              >
                                Remove
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </article>
                ))}

                <button
                  type="button"
                  onClick={addItemBlock}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--primary)]/45 bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--primary)] transition hover:border-[var(--primary)] hover:bg-[var(--surface-caramel)]/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                >
                  <Plus className="h-4 w-4" />
                  Add another piece
                </button>
              </div>
            )}

            {step === "delivery" && (
              <DeliveryStep state={deliveryState} onChange={setDeliveryState} />
            )}

            {step === "review" && (
              <div className="space-y-3 p-3 sm:p-4">
                <div>
                  <h3 className="text-sm font-semibold text-[var(--text)]">Review your inquiry</h3>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Check every piece, measurement, image, and contact detail before sending. The workshop can help confirm measurements later.
                  </p>
                </div>

                <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
                  <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3">
                    <h4 className="text-xs font-semibold text-[var(--text)]">Custom pieces</h4>
                    <button type="button" onClick={() => setStep("items")} className="text-[10px] font-semibold text-[var(--primary)] hover:underline">
                      Edit
                    </button>
                  </div>
                  <div className="divide-y divide-[var(--border)]">
                    {items.map((item, index) => (
                      <div key={index} className="space-y-2 px-4 py-3.5">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-xs font-semibold text-[var(--text)]">
                            {item.title?.trim() || `Custom piece ${index + 1}`}
                          </p>
                          <span className="shrink-0 rounded-full bg-[var(--surface-alt)] px-2.5 py-1 text-[10px] font-semibold text-[var(--text-muted)]">
                            Qty {item.quantity ?? 1}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap text-xs leading-relaxed text-[var(--text-muted)]">
                          {item.description.trim()}
                        </p>
                        <dl className="grid gap-x-4 gap-y-1.5 text-[10px] sm:grid-cols-2">
                          <div>
                            <dt className="font-semibold text-[var(--text)]">Furniture type</dt>
                            <dd className="text-[var(--text-muted)]">{resolveOtherOption(item.furnitureType, item.customFurnitureType)}</dd>
                          </div>
                          {resolveOtherOption(item.material, item.customMaterial) && (
                            <div>
                              <dt className="font-semibold text-[var(--text)]">Material</dt>
                              <dd className="text-[var(--text-muted)]">{resolveOtherOption(item.material, item.customMaterial)}</dd>
                            </div>
                          )}
                          {resolveOtherOption(item.color, item.customColor) && (
                            <div>
                              <dt className="font-semibold text-[var(--text)]">Color</dt>
                              <dd className="text-[var(--text-muted)]">{resolveOtherOption(item.color, item.customColor)}</dd>
                            </div>
                          )}
                          {resolveOtherOption(item.finish, item.customFinish) && (
                            <div>
                              <dt className="font-semibold text-[var(--text)]">Surface finish</dt>
                              <dd className="text-[var(--text-muted)]">{resolveOtherOption(item.finish, item.customFinish)}</dd>
                            </div>
                          )}
                          {item.intendedUse.trim() && (
                            <div className="sm:col-span-2">
                              <dt className="font-semibold text-[var(--text)]">Intended use / special requirements</dt>
                              <dd className="text-[var(--text-muted)]">{item.intendedUse.trim()}</dd>
                            </div>
                          )}
                        </dl>
                        <div className="flex items-start gap-2 text-[10px] text-[var(--text-muted)]">
                          <Ruler className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--primary)]" />
                          <span>
                            <span className="font-semibold text-[var(--text)]">Dimensions: </span>
                            {item.dimensions.unknown
                              ? "Not sure yet"
                              : [item.dimensions.length, item.dimensions.width, item.dimensions.height].every((value) => !value)
                                ? "Not provided yet"
                                : `${item.dimensions.length} × ${item.dimensions.width} × ${item.dimensions.height} ${item.dimensions.unit} (L × W × H)`}
                          </span>
                        </div>
                        {item.localFiles.length > 0 && (
                          <div className="space-y-1.5">
                            <p className="text-[10px] font-medium text-[var(--primary)]">
                              Reference images · {item.localFiles.length}
                            </p>
                            <div className="flex gap-2 overflow-x-auto">
                              {item.localFiles.map((file, fileIndex) => (
                                <LocalImagePreview key={`${file.name}-${file.size}-${fileIndex}`} file={file} />
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </section>

                <section className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]">
                  <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface-alt)] px-4 py-3">
                    <h4 className="text-xs font-semibold text-[var(--text)]">Contact & fulfillment</h4>
                    <button type="button" onClick={() => setStep("delivery")} className="text-[10px] font-semibold text-[var(--primary)] hover:underline">
                      Edit
                    </button>
                  </div>
                  <dl className="grid gap-3 p-4 sm:grid-cols-2">
                    <div>
                      <dt className={labelClass}>Phone</dt>
                      <dd className="mt-1 text-xs font-medium text-[var(--text)]">{phoneNumber}</dd>
                    </div>
                    <div>
                      <dt className={labelClass}>Method</dt>
                      <dd className="mt-1 text-xs font-medium capitalize text-[var(--text)]">{deliveryMethod}</dd>
                    </div>
                    <div className="sm:col-span-2">
                      <dt className={labelClass}>{deliveryMethod === "pickup" ? "Pickup location" : "Delivery address"}</dt>
                      <dd className="mt-1 text-xs leading-relaxed text-[var(--text)]">
                        {deliveryMethod === "pickup" ? STORE_PICKUP : deliveryAddress}
                      </dd>
                    </div>
                  </dl>
                </section>

                {(budget || desiredCompletion) && (
                  <section className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4">
                    <h4 className="text-xs font-semibold text-[var(--text)]">Project preferences</h4>
                    <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                      {budget && <div><dt className={labelClass}>Approximate budget</dt><dd className="mt-1 text-xs text-[var(--text)]">{getBudgetPreference(budget, budgetMinimum, budgetMaximum)}</dd></div>}
                      {desiredCompletion && <div><dt className={labelClass}>Desired completion</dt><dd className="mt-1 text-xs text-[var(--text)]">{new Date(`${desiredCompletion}T00:00:00`).toLocaleDateString()}</dd></div>}
                    </dl>
                    <p className="mt-2 text-[10px] text-[var(--text-muted)]">These are preferences, not a confirmed quote or delivery commitment.</p>
                  </section>
                )}
              </div>
            )}

            {step === "success" && (
              <div className="flex flex-col items-center justify-center gap-5 px-6 py-12 text-center sm:px-8 sm:py-16">
              <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[var(--accent)]/40 bg-[var(--surface-caramel)] text-[var(--primary)]">
                  <CheckCircle2 className="h-8 w-8" />
                </div>
                <div className="space-y-2">
                <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--primary)]">Inquiry submitted</p>
                <h2 className="text-lg font-bold text-[var(--text)] sm:text-xl">Your idea is on its way to our workshop.</h2>
                  <p className="mx-auto max-w-sm text-xs leading-relaxed text-[var(--text-muted)]">
                    We’ve received {items.length} custom piece{items.length === 1 ? "" : "s"}. We’ll review your request and contact you through Messages or by phone when there’s an update. You can track progress from My inquiries.
                  </p>
                </div>
                {submittedInquiry?.referenceCode && (
                  <div className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left">
                    <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">Inquiry reference</p>
                    <p className="mt-1 font-mono text-sm font-semibold text-[var(--primary)]">{submittedInquiry.referenceCode}</p>
                  </div>
                )}
                <div className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 text-left">
                  <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">Fulfillment preference</p>
                  <p className="mt-1 text-sm font-semibold capitalize text-[var(--primary)]">{deliveryMethod}</p>
                </div>
                <div className="flex w-full max-w-sm flex-col gap-2">
                  {submittedInquiry && (
                    <button
                      type="button"
                      onClick={handleViewSubmittedInquiry}
                      className="min-h-12 w-full rounded-xl bg-[var(--primary)] px-5 py-3.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--primary-foreground)] shadow-[0_4px_12px_rgba(59,40,27,0.14)] transition hover:bg-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
                    >
                      View this inquiry
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleClose}
                    className="min-h-11 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-3 text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)] transition hover:bg-[var(--surface-alt)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    Done
                  </button>
                </div>
              </div>
            )}
              </>
            )}
          </div>

          {step !== "success" && (
            <footer className="shrink-0 border-t border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 sm:px-4">
              <div className="flex gap-2.5 pb-[env(safe-area-inset-bottom)]">
                <button
                  type="button"
                  onClick={step === "items" ? handleClose : goBack}
                  disabled={isTransmitting || !draftLoaded}
                  className="flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--text-muted)] transition-colors hover:bg-[var(--surface-alt)] hover:text-[var(--text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:opacity-50"
                >
                  {step === "items" ? "Cancel" : <><ChevronLeft className="h-4 w-4" /> Back</>}
                </button>

                {step === "review" ? (
                  <button
                    type="button"
                    onClick={() => void handleFinalSubmit()}
                    disabled={isTransmitting || !draftLoaded}
                    className="flex min-h-[42px] flex-[2] items-center justify-center gap-2 rounded-lg bg-[var(--primary)] text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--primary-foreground)] shadow-[0_4px_12px_rgba(59,40,27,0.14)] transition-all hover:bg-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 disabled:cursor-wait disabled:opacity-60"
                  >
                    {isTransmitting ? (
                      <><Loader2 className="h-4 w-4 animate-spin" /> Sending inquiry…</>
                    ) : (
                      <><FileText className="h-4 w-4" /> Submit inquiry</>
                    )}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={goNext}
                    disabled={!draftLoaded}
                    className="flex min-h-[42px] flex-[2] items-center justify-center gap-2 rounded-lg bg-[var(--primary)] text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--primary-foreground)] shadow-[0_4px_12px_rgba(59,40,27,0.14)] transition-all hover:bg-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
                  >
                    {step === "items" ? "Choose delivery" : "Review inquiry"}
                    <span aria-hidden="true">→</span>
                  </button>
                )}
              </div>
              {stepIndex >= 0 && (
                <p className="mt-1 text-center text-[9px] text-[var(--text-muted)]">
                  Step {stepIndex + 1} of {STEPS.length}
                </p>
              )}
            </footer>
          )}
        </form>
      </section>
          {isClearConfirmationOpen && (
            <div
              className="fixed inset-0 z-[110] flex items-center justify-center bg-[rgba(43,29,20,0.42)] p-4 backdrop-blur-[2px]"
              onClick={() => setIsClearConfirmationOpen(false)}
            >
              <section
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="clear-inquiry-title"
                aria-describedby="clear-inquiry-description"
                className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[0_20px_60px_rgba(43,29,20,0.28)]"
                onClick={(event) => event.stopPropagation()}
              >
                <h2 id="clear-inquiry-title" className="text-sm font-semibold text-[var(--text)]">
                  Clear this inquiry?
                </h2>
                <p id="clear-inquiry-description" className="mt-2 text-xs leading-relaxed text-[var(--text-muted)]">
                  This removes all entered details and the saved draft from this device. This cannot be undone.
                </p>
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    ref={clearConfirmationCancelRef}
                    onClick={() => setIsClearConfirmationOpen(false)}
                    className="min-h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 text-xs font-semibold text-[var(--text-muted)] transition hover:bg-[var(--surface-alt)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                  >
                    Keep editing
                  </button>
                  <button
                    type="button"
                    onClick={handleClearForm}
                    className="min-h-10 rounded-lg bg-[var(--danger)] px-3 text-xs font-semibold text-white transition hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--danger)] focus-visible:ring-offset-2"
                  >
                    Clear inquiry
                  </button>
                </div>
              </section>
            </div>
          )}
        </div>,
    document.body
  );
}
