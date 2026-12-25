import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { LoaderCircle, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import Modal from "../../../components/ui/Modal";
import {
  apiGet,
  apiPost,
  apiPostFormData,
  apiPut,
} from "../../../api/client";
import { batchesOfInput } from "./inputBatches";
import type { InputBatchRecord } from "./inputBatches";
import { BuyerCategoryFields, DeliveryFields } from "./SaleDetailFields";
import {
  emptyBuyerCategory,
  emptyDelivery,
  inputClass,
  isDeliveryComplete,
  isHarvestedStatus,
} from "./saleDetails";
import type { BuyerCategory, DeliveryDetails } from "./saleDetails";

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

interface CropPlanRecord {
  id: number | string;
  crop_name: string;
  crop_zone_id: number | string;
  planting_date?: string | null;
  harvest_date?: string | null;
  status?: string | null;
  yield_unit?: string | null;
  season?: string | null;
  year?: number | string | null;
}

interface CropZoneRecord {
  id: number | string;
  farm_id: number | string;
}

interface EmployeeRecord {
  id: number | string;
  fullname: string;
}

interface FarmInputRecord {
  id: number | string;
  farm_id: number | string;
  input_name: string;
  input_unit?: string | null;
  current_stock?: number | string | null;
}

interface HarvestRecord {
  id: number | string;
  crop_plan_id: number | string;
  harvest_date: string;
  harvest_quantity?: number | string | null;
  yield_unit?: string | null;
  harvested_yield?: number | string | null;
  harvest_unit?: string | null;
  weather_conditions?: string | null;
  quality?: string | null;
  harvested_by?: number | string | null;
  notes?: string | null;
  status?: string | null;
  harvest_quality?: string | null;
  harvest_reason?: string | null;
}

interface InputUsageRecord {
  id: number | string;
  crop_plan_id?: number | string | null;
  farm_input_id: number | string;
  input_batch_id?: number | string | null;
  employee_id: number | string;
  farm_id: number | string;
  quantity_used: number | string;
  usage_date: string;
  application_method?: string | null;
  usage_notes?: string | null;
  status?: string | null;
}

interface HarvestForm {
  crop_plan_id: string;
  harvest_date: string;
  harvest_quantity: string;
  yield_unit: string;
  harvested_yield: string;
  harvest_unit: string;
  retail_price: string;
  wholesale_price: string;
  weather_conditions: string;
  quality: string;
  harvested_by: string;
  notes: string;
  status: string;
  harvest_quality: string;
  harvest_reason: string;
}

interface HarvestSaleForm extends BuyerCategory, DeliveryDetails {
  full_name: string;
  phone: string;
  email: string;
  tin_number: string;
  address: string;
  quantity_sold: string;
  unit_price: string;
  payment_method: string;
}

interface InputUsageForm {
  crop_plan_id: string;
  farm_input_id: string;
  input_batch_id: string;
  employee_id: string;
  quantity_used: string;
  usage_date: string;
  application_method: string;
  usage_notes: string;
  status: string;
}

interface Props {
  plan: CropPlanRecord;
  farmId: number | string;
  type: "harvests" | "usage";
  cropPlans: CropPlanRecord[];
  cropZones: CropZoneRecord[];
  onHarvestChanged: () => void;
  onClose: () => void;
}

type EditorType = "harvest" | "usage" | null;

const harvestStatusOptions = ["harvested", "partially harvested"];
const harvestUnitOptions = ["Kilograms", "Tons", "Bags", "Pieces"];
const harvestQualityOptions = [
  "Grade A (Premium)",
  "Grade B(Good)",
  "Grade C (Fair)",
  "Reject",
];
const paymentMethods = [
  "Cash",
  "Bank Transfer",
  "Mobile Money",
  "Card",
  "Credit",
  "Other",
];

function todayDate(): string {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
}

function dateValue(value?: string | null): string {
  return value?.slice(0, 10) || "";
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(`${dateValue(value)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
}

function numberValue(value: number | string | null | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function getPlanFarmId(
  planId: number | string,
  plans: CropPlanRecord[],
  zones: CropZoneRecord[],
): number | string | undefined {
  const cropPlan = plans.find((item) => String(item.id) === String(planId));
  return zones.find(
    (zone) => String(zone.id) === String(cropPlan?.crop_zone_id),
  )?.farm_id;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request failed.";
}

function emptyHarvestForm(plan: CropPlanRecord): HarvestForm {
  return {
    crop_plan_id: String(plan.id),
    harvest_date: todayDate(),
    harvest_quantity: "",
    yield_unit: plan.yield_unit || "",
    harvested_yield: "",
    harvest_unit: plan.yield_unit || "",
    retail_price: "",
    wholesale_price: "",
    weather_conditions: "",
    quality: "",
    harvested_by: "",
    notes: "",
    status: "harvested",
    harvest_quality: "",
    harvest_reason: "",
  };
}

function emptyHarvestSale(): HarvestSaleForm {
  return {
    full_name: "",
    phone: "",
    email: "",
    tin_number: "",
    address: "",
    quantity_sold: "",
    unit_price: "",
    payment_method: "Cash",
    ...emptyBuyerCategory(),
    ...emptyDelivery(),
  };
}

function emptyUsageForm(plan: CropPlanRecord): InputUsageForm {
  return {
    crop_plan_id: String(plan.id),
    farm_input_id: "",
    input_batch_id: "",
    employee_id: "",
    quantity_used: "",
    usage_date: todayDate(),
    application_method: "",
    usage_notes: "",
    status: "used",
  };
}

export default function CropPlanRecordsModal({
  plan,
  farmId,
  type,
  cropPlans,
  cropZones,
  onHarvestChanged,
  onClose,
}: Props) {
  const [harvests, setHarvests] = useState<HarvestRecord[]>([]);
  const [usages, setUsages] = useState<InputUsageRecord[]>([]);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [farmInputs, setFarmInputs] = useState<FarmInputRecord[]>([]);
  const [inputBatches, setInputBatches] = useState<InputBatchRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editor, setEditor] = useState<EditorType>(null);
  const [editingId, setEditingId] = useState<number | string | null>(null);
  const [harvestForm, setHarvestForm] = useState<HarvestForm>(() =>
    emptyHarvestForm(plan),
  );
  const [harvestSales, setHarvestSales] = useState<HarvestSaleForm[]>([]);
  const [harvestImage, setHarvestImage] = useState<File | null>(null);
  const harvestImageInputRef = useRef<HTMLInputElement>(null);
  const [usageForm, setUsageForm] = useState<InputUsageForm>(() =>
    emptyUsageForm(plan),
  );

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [
        harvestResponse,
        usageResponse,
        employeeResponse,
        inputResponse,
        batchResponse,
      ] = await Promise.all([
          apiGet<ApiResponse<HarvestRecord[]>>("/api/harvests"),
          apiGet<ApiResponse<InputUsageRecord[]>>("/api/farm-input-usage"),
          apiGet<ApiResponse<EmployeeRecord[]>>("/api/employees"),
          apiGet<ApiResponse<FarmInputRecord[]>>("/api/farm-inputs"),
          apiGet<ApiResponse<InputBatchRecord[]>>("/api/input-batches"),
        ]);
      if (
        !harvestResponse.success ||
        !Array.isArray(harvestResponse.data) ||
        !usageResponse.success ||
        !Array.isArray(usageResponse.data) ||
        !employeeResponse.success ||
        !Array.isArray(employeeResponse.data) ||
        !inputResponse.success ||
        !Array.isArray(inputResponse.data) ||
        !batchResponse.success ||
        !Array.isArray(batchResponse.data)
      ) {
        throw new Error("Harvests, input usage, employees, and inputs could not be loaded.");
      }

      setHarvests(harvestResponse.data);
      setUsages(usageResponse.data);
      setEmployees(employeeResponse.data);
      setFarmInputs(inputResponse.data);
      setInputBatches(batchResponse.data);
    } catch (error) {
      const message = errorMessage(error);
      setLoadError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const allowedPlans = useMemo(
    () =>
      cropPlans.filter(
        (cropPlan) =>
          String(getPlanFarmId(cropPlan.id, cropPlans, cropZones)) ===
          String(farmId),
      ),
    [cropPlans, cropZones, farmId],
  );
  const availableInputs = useMemo(
    () =>
      farmInputs.filter((input) => String(input.farm_id) === String(farmId)),
    [farmId, farmInputs],
  );
  const selectedInput = availableInputs.find(
    (input) => String(input.id) === usageForm.farm_input_id,
  );
  const editedUsage = usages.find(
    (usage) => String(usage.id) === String(editingId),
  );
  const editedUsageBatchId = String(editedUsage?.input_batch_id ?? "");
  const usageBatches = batchesOfInput(
    inputBatches,
    selectedInput?.id,
  ).filter(
    (batch) =>
      numberValue(batch.remaining_quantity) > 0 ||
      String(batch.id) === editedUsageBatchId,
  );
  const selectedUsageBatch = usageBatches.find(
    (batch) => String(batch.id) === usageForm.input_batch_id,
  );
  // An edited usage gives its own quantity back before the new one is taken.
  const restoredQuantity =
    editedUsage &&
    String(editedUsage.farm_input_id) === usageForm.farm_input_id &&
    (!usageForm.input_batch_id ||
      usageForm.input_batch_id === editedUsageBatchId)
      ? numberValue(editedUsage.quantity_used)
      : 0;
  const usageQuantityLimit =
    numberValue(
      selectedUsageBatch
        ? selectedUsageBatch.remaining_quantity
        : selectedInput?.current_stock,
    ) + restoredQuantity;

  const activeHarvests = harvests.filter(
    (harvest) => String(harvest.crop_plan_id) === String(plan.id),
  );
  const isPlanHarvested = (planId: number | string): boolean =>
    isHarvestedStatus(
      cropPlans.find((item) => String(item.id) === String(planId))?.status,
    ) ||
    harvests.some(
      (harvest) =>
        String(harvest.crop_plan_id) === String(planId) &&
        isHarvestedStatus(harvest.status || "harvested"),
    );
  const planIsHarvested = isPlanHarvested(plan.id);
  const editedHarvest = harvests.find(
    (harvest) => String(harvest.id) === String(editingId),
  );
  // A harvest can always stay on its own plan; other harvested plans are closed.
  const harvestablePlans = allowedPlans.filter(
    (cropPlan) =>
      String(cropPlan.id) === String(editedHarvest?.crop_plan_id) ||
      !isPlanHarvested(cropPlan.id),
  );
  const projectedHarvestDate = dateValue(
    cropPlans.find(
      (cropPlan) => String(cropPlan.id) === harvestForm.crop_plan_id,
    )?.harvest_date,
  );
  const needsHarvestReason =
    projectedHarvestDate !== "" &&
    harvestForm.harvest_date !== "" &&
    harvestForm.harvest_date !== projectedHarvestDate;
  const harvestTiming =
    harvestForm.harvest_date < projectedHarvestDate ? "before" : "after";
  const activeUsages = usages.filter(
    (usage) => String(usage.crop_plan_id) === String(plan.id),
  );

  const backToRecords = () => {
    setEditor(null);
    setEditingId(null);
  };

  const openNewHarvest = () => {
    setHarvestForm(emptyHarvestForm(plan));
    setHarvestSales([]);
    setHarvestImage(null);
    if (harvestImageInputRef.current) {
      harvestImageInputRef.current.value = "";
    }
    setEditingId(null);
    setEditor("harvest");
  };

  const openEditHarvest = (harvest: HarvestRecord) => {
    setHarvestForm({
      crop_plan_id: String(harvest.crop_plan_id),
      harvest_date: dateValue(harvest.harvest_date),
      harvest_quantity:
        harvest.harvest_quantity == null ? "" : String(harvest.harvest_quantity),
      yield_unit: harvest.yield_unit || "",
      harvested_yield:
        harvest.harvested_yield == null ? "" : String(harvest.harvested_yield),
      harvest_unit: harvest.harvest_unit || "",
      retail_price: "",
      wholesale_price: "",
      weather_conditions: harvest.weather_conditions || "",
      quality: harvest.quality || "",
      harvested_by:
        harvest.harvested_by == null ? "" : String(harvest.harvested_by),
      notes: harvest.notes || "",
      status: harvest.status || "harvested",
      harvest_quality: harvest.harvest_quality || "",
      harvest_reason: harvest.harvest_reason || "",
    });
    setHarvestSales([]);
    setHarvestImage(null);
    if (harvestImageInputRef.current) {
      harvestImageInputRef.current.value = "";
    }
    setEditingId(harvest.id);
    setEditor("harvest");
  };

  const saveHarvest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const selectedPlan = allowedPlans.find(
      (cropPlan) => String(cropPlan.id) === harvestForm.crop_plan_id,
    );
    if (!selectedPlan) {
      toast.error("Choose a crop plan from this farm for the harvest.");
      return;
    }
    const yieldValues = [
      harvestForm.harvest_quantity,
      harvestForm.harvested_yield,
    ].filter((value) => value.trim() !== "");
    if (
      yieldValues.some((value) => !Number.isFinite(Number(value)) || Number(value) < 0)
    ) {
      toast.error("Harvest quantities must be non-negative numbers.");
      return;
    }
    if (
      selectedPlan.planting_date &&
      harvestForm.harvest_date < dateValue(selectedPlan.planting_date)
    ) {
      toast.error("Harvest date cannot be before the crop's planting date.");
      return;
    }

    if (needsHarvestReason && !harvestForm.harvest_reason.trim()) {
      toast.error(
        `Add a reason for harvesting ${harvestTiming} the projected harvest date.`,
      );
      return;
    }

    const availableYield = Number(
      harvestForm.harvested_yield.trim() !== ""
        ? harvestForm.harvested_yield
        : harvestForm.harvest_quantity,
    );
    if (
      harvestImage &&
      (!Number.isFinite(availableYield) || availableYield <= 0)
    ) {
      toast.error(
        "Enter a positive harvested yield to add this image to inventory.",
      );
      return;
    }
    if (harvestImage && harvestImage.size > 5 * 1024 * 1024) {
      toast.error("The harvested crop image cannot exceed 5 MB.");
      return;
    }
    if (
      !editingId &&
      availableYield > 0 &&
      (harvestForm.retail_price.trim() === "" ||
        harvestForm.wholesale_price.trim() === "" ||
        !Number.isFinite(Number(harvestForm.retail_price)) ||
        Number(harvestForm.retail_price) < 0 ||
        !Number.isFinite(Number(harvestForm.wholesale_price)) ||
        Number(harvestForm.wholesale_price) < 0)
    ) {
      toast.error("Enter valid retail and wholesale prices for the inventory product.");
      return;
    }
    const totalSold = harvestSales.reduce(
      (total, sale) => total + numberValue(sale.quantity_sold),
      0,
    );
    if (harvestSales.length > 0) {
      if (!Number.isFinite(availableYield) || availableYield <= 0) {
        toast.error("Enter a positive harvested yield before recording sales.");
        return;
      }
      if (
        harvestSales.some(
          (sale) =>
            !sale.full_name.trim() ||
            !sale.phone.trim() ||
            !sale.address.trim() ||
            !sale.buyer_market ||
            !sale.buyer_type ||
            !isDeliveryComplete(sale) ||
            !Number.isFinite(Number(sale.quantity_sold)) ||
            Number(sale.quantity_sold) <= 0 ||
            !Number.isFinite(Number(sale.unit_price)) ||
            Number(sale.unit_price) <= 0,
        )
      ) {
        toast.error(
          "Complete each purchaser's contact, category, sale, and delivery details.",
        );
        return;
      }
      if (totalSold > availableYield + 0.0005) {
        toast.error("Total purchases cannot exceed the harvested yield.");
        return;
      }
    }

    const payload = {
      crop_plan_id: Number(harvestForm.crop_plan_id),
      harvest_date: harvestForm.harvest_date,
      harvest_quantity: harvestForm.harvest_quantity
        ? Number(harvestForm.harvest_quantity)
        : null,
      yield_unit: harvestForm.yield_unit.trim() || null,
      harvested_yield: harvestForm.harvested_yield
        ? Number(harvestForm.harvested_yield)
        : null,
      harvest_unit: harvestForm.harvest_unit.trim() || null,
      weather_conditions: harvestForm.weather_conditions.trim() || null,
      quality: harvestForm.quality.trim() || null,
      harvested_by: harvestForm.harvested_by
        ? Number(harvestForm.harvested_by)
        : null,
      notes: harvestForm.notes.trim() || null,
      status: harvestForm.status.trim() || "harvested",
      harvest_quality: harvestForm.harvest_quality.trim() || null,
      harvest_reason: harvestForm.harvest_reason.trim() || null,
      ...(!editingId
        ? {
            ...(availableYield > 0
              ? {
                  inventory_product: {
                    price: Number(harvestForm.retail_price),
                    wholesale_price: Number(harvestForm.wholesale_price),
                  },
                }
              : {}),
            sales: harvestSales.map((sale) => ({
              ...sale,
              full_name: sale.full_name.trim(),
              phone: sale.phone.trim(),
              email: sale.email.trim() || null,
              tin_number: sale.tin_number.trim() || null,
              address: sale.address.trim(),
              quantity_sold: Number(sale.quantity_sold),
              unit_price: Number(sale.unit_price),
            })),
          }
        : {}),
    };

    try {
      setIsSaving(true);
      const formData = new FormData();
      formData.append("payload", JSON.stringify(payload));
      if (harvestImage) {
        formData.append("harvest_image", harvestImage);
      }
      const response = editingId
        ? await apiPut<ApiResponse<HarvestRecord>>(
            `/api/harvests/${editingId}`,
            payload,
          )
        : harvestImage
          ? await apiPostFormData<ApiResponse<HarvestRecord>>(
              "/api/harvests",
              formData,
            )
          : await apiPost<ApiResponse<HarvestRecord>>("/api/harvests", payload);
      if (!response.success || !response.data) {
        throw new Error(response.message || "The harvest record could not be saved.");
      }

      setHarvests((current) =>
        editingId
          ? current.map((item) =>
              String(item.id) === String(editingId) ? response.data! : item,
            )
          : [response.data!, ...current],
      );
      toast.success(
        editingId
          ? "Harvest record updated successfully."
          : "Harvest recorded successfully.",
      );
      onHarvestChanged();
      setHarvestImage(null);
      if (harvestImageInputRef.current) {
        harvestImageInputRef.current.value = "";
      }
      backToRecords();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const openNewUsage = () => {
    setUsageForm(emptyUsageForm(plan));
    setEditingId(null);
    setEditor("usage");
  };

  const openEditUsage = (usage: InputUsageRecord) => {
    setUsageForm({
      crop_plan_id: String(usage.crop_plan_id || plan.id),
      farm_input_id: String(usage.farm_input_id),
      input_batch_id: usage.input_batch_id ? String(usage.input_batch_id) : "",
      employee_id: String(usage.employee_id),
      quantity_used: String(usage.quantity_used),
      usage_date: dateValue(usage.usage_date),
      application_method: usage.application_method || "",
      usage_notes: usage.usage_notes || "",
      status: usage.status || "used",
    });
    setEditingId(usage.id);
    setEditor("usage");
  };

  const saveUsage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const selectedPlan = allowedPlans.find(
      (cropPlan) => String(cropPlan.id) === usageForm.crop_plan_id,
    );
    const selectedPlanFarmId = selectedPlan
      ? getPlanFarmId(selectedPlan.id, cropPlans, cropZones)
      : undefined;
    const quantity = Number(usageForm.quantity_used);
    if (
      !selectedPlan ||
      String(selectedPlanFarmId) !== String(farmId) ||
      !selectedInput
    ) {
      toast.error("Select a crop plan and farm input from this farm.");
      return;
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      toast.error("Enter a quantity used greater than zero.");
      return;
    }
    if (quantity > usageQuantityLimit) {
      toast.error("Quantity used exceeds available stock.");
      return;
    }

    const payload = {
      crop_plan_id: Number(usageForm.crop_plan_id),
      farm_input_id: Number(usageForm.farm_input_id),
      input_batch_id: usageForm.input_batch_id
        ? Number(usageForm.input_batch_id)
        : null,
      employee_id: Number(usageForm.employee_id),
      farm_id: Number(farmId),
      quantity_used: quantity,
      usage_date: usageForm.usage_date,
      application_method: usageForm.application_method.trim() || null,
      usage_notes: usageForm.usage_notes.trim() || null,
      status: usageForm.status.trim() || "used",
    };

    try {
      setIsSaving(true);
      const response = editingId
        ? await apiPut<ApiResponse<InputUsageRecord>>(
            `/api/farm-input-usage/${editingId}`,
            payload,
          )
        : await apiPost<ApiResponse<InputUsageRecord>>(
            "/api/farm-input-usage",
            payload,
          );
      if (!response.success || !response.data) {
        throw new Error(response.message || "The input usage could not be saved.");
      }

      setUsages((current) =>
        editingId
          ? current.map((item) =>
              String(item.id) === String(editingId) ? response.data! : item,
            )
          : [response.data!, ...current],
      );
      toast.success(
        editingId
          ? "Input usage updated and stock ledger reconciled."
          : "Input usage recorded and stock updated.",
      );
      backToRecords();
      await loadData();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  const yieldAvailableForSale = numberValue(
    harvestForm.harvested_yield.trim() !== ""
      ? harvestForm.harvested_yield
      : harvestForm.harvest_quantity,
  );
  const purchaserQuantity = harvestSales.reduce(
    (total, sale) => total + numberValue(sale.quantity_sold),
    0,
  );
  const inventoryUnit =
    harvestForm.harvest_unit || harvestForm.yield_unit || "unit";

  const title =
    editor === "harvest"
      ? editingId
        ? "Edit harvest record"
        : "Record harvest"
      : editor === "usage"
        ? editingId
          ? "Edit input usage"
          : "Record input usage"
        : type === "harvests"
          ? `Harvests · ${plan.crop_name}`
          : `Input usage · ${plan.crop_name}`;

  return (
    <Modal open onClose={onClose} title={title} size="xl">
      {editor === "harvest" ? (
        <form onSubmit={saveHarvest} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-gray-700">
              Crop plan *
              <select
                required
                value={harvestForm.crop_plan_id}
                onChange={(event) =>
                  setHarvestForm((current) => ({
                    ...current,
                    crop_plan_id: event.target.value,
                  }))
                }
                className={inputClass}
              >
                {harvestablePlans.map((cropPlan) => (
                  <option key={cropPlan.id} value={cropPlan.id}>
                    {cropPlan.crop_name}
                    {cropPlan.season ? ` · ${cropPlan.season}` : ""}
                    {cropPlan.year ? ` · ${cropPlan.year}` : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Harvest date *
              <input
                type="date"
                required
                value={harvestForm.harvest_date}
                min={
                  dateValue(
                    cropPlans.find(
                      (cropPlan) =>
                        String(cropPlan.id) === harvestForm.crop_plan_id,
                    )?.planting_date,
                  ) || undefined
                }
                onChange={(event) =>
                  setHarvestForm((current) => ({
                    ...current,
                    harvest_date: event.target.value,
                  }))
                }
                className={inputClass}
              />
              {projectedHarvestDate && (
                <span className="mt-1 block font-normal text-gray-500">
                  Projected harvest date: {formatDate(projectedHarvestDate)}
                </span>
              )}
            </label>
            {(needsHarvestReason || harvestForm.harvest_reason) && (
              <label className="block text-xs font-semibold text-gray-700 sm:col-span-2">
                {needsHarvestReason
                  ? `Reason for harvesting ${harvestTiming} the projected date *`
                  : "Harvest date reason"}
                <textarea
                  rows={2}
                  required={needsHarvestReason}
                  value={harvestForm.harvest_reason}
                  onChange={(event) =>
                    setHarvestForm((current) => ({
                      ...current,
                      harvest_reason: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </label>
            )}
            <label className="block text-xs font-semibold text-gray-700">
              Status
              <select
                value={harvestForm.status}
                onChange={(event) =>
                  setHarvestForm((current) => ({
                    ...current,
                    status: event.target.value,
                  }))
                }
                className={`${inputClass} capitalize`}
              >
                {!harvestStatusOptions.includes(harvestForm.status) && (
                  <option value={harvestForm.status}>
                    {harvestForm.status} (current)
                  </option>
                )}
                {harvestStatusOptions.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
              <span className="mt-1 block font-normal text-gray-500">
                {isHarvestedStatus(harvestForm.status)
                  ? "This crop cannot be harvested again after saving."
                  : "More harvests can still be recorded for this crop."}
              </span>
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Harvest quantity
              <input
                type="number"
                min="0"
                step="0.01"
                value={harvestForm.harvest_quantity}
                onChange={(event) =>
                  setHarvestForm((current) => ({
                    ...current,
                    harvest_quantity: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Yield unit
              <select
                value={harvestForm.yield_unit}
                onChange={(event) =>
                  setHarvestForm((current) => ({
                    ...current,
                    yield_unit: event.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="">Select unit...</option>
                {harvestForm.yield_unit &&
                  !harvestUnitOptions.includes(harvestForm.yield_unit) && (
                    <option value={harvestForm.yield_unit}>
                      {harvestForm.yield_unit} (current)
                    </option>
                  )}
                {harvestUnitOptions.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Harvested yield
              <input
                type="number"
                min="0"
                step="0.01"
                value={harvestForm.harvested_yield}
                onChange={(event) =>
                  setHarvestForm((current) => ({
                    ...current,
                    harvested_yield: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Harvest unit
              <select
                value={harvestForm.harvest_unit}
                onChange={(event) =>
                  setHarvestForm((current) => ({
                    ...current,
                    harvest_unit: event.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="">Select unit...</option>
                {harvestForm.harvest_unit &&
                  !harvestUnitOptions.includes(harvestForm.harvest_unit) && (
                    <option value={harvestForm.harvest_unit}>
                      {harvestForm.harvest_unit} (current)
                    </option>
                  )}
                {harvestUnitOptions.map((unit) => (
                  <option key={unit} value={unit}>
                    {unit}
                  </option>
                ))}
              </select>
            </label>
            {!editingId && (
              <>
                <label className="block text-xs font-semibold text-gray-700">
                  Retail price (RWF / {inventoryUnit})
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required={yieldAvailableForSale > 0}
                    value={harvestForm.retail_price}
                    onChange={(event) =>
                      setHarvestForm((current) => ({
                        ...current,
                        retail_price: event.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </label>
                <label className="block text-xs font-semibold text-gray-700">
                  Wholesale price (RWF / {inventoryUnit})
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required={yieldAvailableForSale > 0}
                    value={harvestForm.wholesale_price}
                    onChange={(event) =>
                      setHarvestForm((current) => ({
                        ...current,
                        wholesale_price: event.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </label>
              </>
            )}
            <label className="block text-xs font-semibold text-gray-700">
              Harvested by
              <select
                value={harvestForm.harvested_by}
                onChange={(event) =>
                  setHarvestForm((current) => ({
                    ...current,
                    harvested_by: event.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="">Select employee</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.fullname}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-gray-700 sm:col-span-2">
              Weather conditions
              <textarea
                rows={2}
                value={harvestForm.weather_conditions}
                onChange={(event) =>
                  setHarvestForm((current) => ({
                    ...current,
                    weather_conditions: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Quality
              <select
                value={harvestForm.quality}
                onChange={(event) =>
                  setHarvestForm((current) => ({
                    ...current,
                    quality: event.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="">Select quality...</option>
                {harvestForm.quality &&
                  !harvestQualityOptions.includes(harvestForm.quality) && (
                    <option value={harvestForm.quality}>
                      {harvestForm.quality} (current)
                    </option>
                  )}
                {harvestQualityOptions.map((quality) => (
                  <option key={quality} value={quality}>
                    {quality}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Harvest quality notes
              <textarea
                rows={2}
                value={harvestForm.harvest_quality}
                onChange={(event) =>
                  setHarvestForm((current) => ({
                    ...current,
                    harvest_quality: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="block text-xs font-semibold text-gray-700 sm:col-span-2">
              Notes
              <textarea
                rows={2}
                value={harvestForm.notes}
                onChange={(event) =>
                  setHarvestForm((current) => ({
                    ...current,
                    notes: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            {!editingId && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-gray-700">
                  Harvested crop image (optional)
                  <input
                    ref={harvestImageInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    onChange={(event) => {
                      const file = event.currentTarget.files?.[0] ?? null;
                      if (!file) {
                        setHarvestImage(null);
                        return;
                      }
                      if (
                        ![
                          "image/jpeg",
                          "image/png",
                          "image/gif",
                          "image/webp",
                        ].includes(file.type)
                      ) {
                        toast.error(
                          "Choose a JPEG, PNG, GIF, or WebP image.",
                        );
                        event.currentTarget.value = "";
                        setHarvestImage(null);
                        return;
                      }
                      if (file.size > 5 * 1024 * 1024) {
                        toast.error(
                          "The harvested crop image cannot exceed 5 MB.",
                        );
                        event.currentTarget.value = "";
                        setHarvestImage(null);
                        return;
                      }
                      setHarvestImage(file);
                    }}
                    className={inputClass}
                  />
                </label>
                {harvestImage && (
                  <div className="mt-2 flex items-center justify-between gap-3 text-xs text-gray-600">
                    <span className="truncate">{harvestImage.name}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setHarvestImage(null);
                        if (harvestImageInputRef.current) {
                          harvestImageInputRef.current.value = "";
                        }
                      }}
                      className="shrink-0 font-semibold text-red-600 hover:text-red-700"
                    >
                      Remove image
                    </button>
                  </div>
                )}
                <p className="mt-1 text-xs font-normal text-gray-500">
                  The image will be used for this crop&apos;s inventory product.
                  Maximum file size: 5 MB.
                </p>
              </div>
            )}
            {!editingId && (
              <details className="rounded-xl border border-gray-200 p-4 sm:col-span-2">
                <summary className="cursor-pointer font-semibold text-gray-900">
                  Record purchasers and sales (optional)
                </summary>
                <p className="mt-2 text-sm text-gray-500">
                  Record each purchaser&apos;s quantity, price, and payment
                  method. Each purchase is added to farm finance, and the
                  unsold yield is added to inventory. Total yield available
                  for sale: {yieldAvailableForSale}{" "}
                  {harvestForm.harvest_unit || harvestForm.yield_unit}
                  {harvestSales.length > 0 && (
                    <>
                      {" · "}Remaining after these purchases:{" "}
                      {Math.max(0, yieldAvailableForSale - purchaserQuantity)}
                    </>
                  )}
                </p>
                <div className="mt-4 space-y-4">
                  {harvestSales.map((sale, index) => (
                    <section
                      key={index}
                      className="rounded-lg border border-gray-200 p-3"
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <h3 className="text-sm font-bold text-gray-800">
                          Purchaser {index + 1}
                        </h3>
                        <button
                          type="button"
                          aria-label={`Remove purchaser ${index + 1}`}
                          onClick={() =>
                            setHarvestSales((current) =>
                              current.filter((_, row) => row !== index),
                            )
                          }
                          className="rounded p-1 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block text-xs font-semibold text-gray-700">
                          Customer name *
                          <input
                            required
                            maxLength={255}
                            value={sale.full_name}
                            onChange={(event) =>
                              setHarvestSales((current) =>
                                current.map((row, rowIndex) =>
                                  rowIndex === index
                                    ? { ...row, full_name: event.target.value }
                                    : row,
                                ),
                              )
                            }
                            className={inputClass}
                          />
                        </label>
                        <label className="block text-xs font-semibold text-gray-700">
                          Phone number *
                          <input
                            required
                            maxLength={30}
                            type="tel"
                            value={sale.phone}
                            onChange={(event) =>
                              setHarvestSales((current) =>
                                current.map((row, rowIndex) =>
                                  rowIndex === index
                                    ? { ...row, phone: event.target.value }
                                    : row,
                                ),
                              )
                            }
                            className={inputClass}
                          />
                        </label>
                        <label className="block text-xs font-semibold text-gray-700">
                          Email (optional, for delivery confirmation)
                          <input
                            type="email"
                            maxLength={255}
                            value={sale.email}
                            onChange={(event) =>
                              setHarvestSales((current) =>
                                current.map((row, rowIndex) =>
                                  rowIndex === index
                                    ? { ...row, email: event.target.value }
                                    : row,
                                ),
                              )
                            }
                            className={inputClass}
                          />
                        </label>
                        <label className="block text-xs font-semibold text-gray-700">
                          TIN number (optional)
                          <input
                            maxLength={40}
                            value={sale.tin_number}
                            onChange={(event) =>
                              setHarvestSales((current) =>
                                current.map((row, rowIndex) =>
                                  rowIndex === index
                                    ? { ...row, tin_number: event.target.value }
                                    : row,
                                ),
                              )
                            }
                            className={inputClass}
                          />
                        </label>
                        <label className="block text-xs font-semibold text-gray-700">
                          Address *
                          <input
                            required
                            value={sale.address}
                            onChange={(event) =>
                              setHarvestSales((current) =>
                                current.map((row, rowIndex) =>
                                  rowIndex === index
                                    ? { ...row, address: event.target.value }
                                    : row,
                                ),
                              )
                            }
                            className={inputClass}
                          />
                        </label>
                        <BuyerCategoryFields
                          value={sale}
                          onChange={(changes) =>
                            setHarvestSales((current) =>
                              current.map((row, rowIndex) =>
                                rowIndex === index
                                  ? { ...row, ...changes }
                                  : row,
                              ),
                            )
                          }
                        />
                        <label className="block text-xs font-semibold text-gray-700">
                          Purchased quantity ({inventoryUnit}) *
                          <input
                            required
                            type="number"
                            min="0.001"
                            step="0.001"
                            max={Math.max(
                              0,
                              yieldAvailableForSale -
                                harvestSales.reduce(
                                  (total, row, rowIndex) =>
                                    total +
                                    (rowIndex === index
                                      ? 0
                                      : numberValue(row.quantity_sold)),
                                  0,
                                ),
                            )}
                            value={sale.quantity_sold}
                            onChange={(event) =>
                              setHarvestSales((current) =>
                                current.map((row, rowIndex) =>
                                  rowIndex === index
                                    ? {
                                        ...row,
                                        quantity_sold: event.target.value,
                                      }
                                    : row,
                                ),
                              )
                            }
                            className={inputClass}
                          />
                        </label>
                        <label className="block text-xs font-semibold text-gray-700">
                          Unit price (RWF / {inventoryUnit}) *
                          <input
                            required
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={sale.unit_price}
                            onChange={(event) =>
                              setHarvestSales((current) =>
                                current.map((row, rowIndex) =>
                                  rowIndex === index
                                    ? { ...row, unit_price: event.target.value }
                                    : row,
                                ),
                              )
                            }
                            className={inputClass}
                          />
                        </label>
                        <label className="block text-xs font-semibold text-gray-700">
                          Payment method *
                          <select
                            required
                            value={sale.payment_method}
                            onChange={(event) =>
                              setHarvestSales((current) =>
                                current.map((row, rowIndex) =>
                                  rowIndex === index
                                    ? {
                                        ...row,
                                        payment_method: event.target.value,
                                      }
                                    : row,
                                ),
                              )
                            }
                            className={inputClass}
                          >
                            {paymentMethods.map((method) => (
                              <option key={method} value={method}>
                                {method}
                              </option>
                            ))}
                          </select>
                        </label>
                        <DeliveryFields
                          required
                          minDate={harvestForm.harvest_date}
                          value={sale}
                          onChange={(changes) =>
                            setHarvestSales((current) =>
                              current.map((row, rowIndex) =>
                                rowIndex === index
                                  ? { ...row, ...changes }
                                  : row,
                              ),
                            )
                          }
                        />
                      </div>
                    </section>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      setHarvestSales((current) => [
                        ...current,
                        emptyHarvestSale(),
                      ])
                    }
                    className="inline-flex items-center gap-2 rounded-lg border border-[#076935] px-3 py-2 text-sm font-semibold text-[#076935] hover:bg-emerald-50"
                  >
                    <Plus size={16} />
                    Add purchaser
                  </button>
                </div>
              </details>
            )}
          </div>
          <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={backToRecords}
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
            >
              Back
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
            >
              {isSaving && <LoaderCircle className="animate-spin" size={15} />}
              {isSaving ? "Saving…" : "Save harvest"}
            </button>
          </div>
        </form>
      ) : editor === "usage" ? (
        <form onSubmit={saveUsage} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-gray-700">
              Crop plan *
              <select
                required
                value={usageForm.crop_plan_id}
                onChange={(event) =>
                  setUsageForm((current) => ({
                    ...current,
                    crop_plan_id: event.target.value,
                  }))
                }
                className={inputClass}
              >
                {allowedPlans.map((cropPlan) => (
                  <option key={cropPlan.id} value={cropPlan.id}>
                    {cropPlan.crop_name}
                    {cropPlan.season ? ` · ${cropPlan.season}` : ""}
                    {cropPlan.year ? ` · ${cropPlan.year}` : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Farm input *
              <select
                required
                value={usageForm.farm_input_id}
                onChange={(event) =>
                  setUsageForm((current) => ({
                    ...current,
                    farm_input_id: event.target.value,
                    input_batch_id: "",
                  }))
                }
                className={inputClass}
              >
                <option value="">Select input</option>
                {availableInputs.map((input) => (
                  <option key={input.id} value={input.id}>
                    {input.input_name} · {numberValue(input.current_stock)}{" "}
                    {input.input_unit || "units"} available
                  </option>
                ))}
              </select>
            </label>
            {usageBatches.length > 0 && (
              <label className="block text-xs font-semibold text-gray-700">
                Batch
                <select
                  value={usageForm.input_batch_id}
                  onChange={(event) =>
                    setUsageForm((current) => ({
                      ...current,
                      input_batch_id: event.target.value,
                    }))
                  }
                  className={inputClass}
                >
                  <option value="">Automatic (earliest expiry first)</option>
                  {usageBatches.map((batch) => (
                    <option key={batch.id} value={String(batch.id)}>
                      {batch.batch_code} ·{" "}
                      {numberValue(batch.remaining_quantity)}{" "}
                      {selectedInput?.input_unit || "units"} left
                      {batch.expiry_date
                        ? ` · expires ${batch.expiry_date.slice(0, 10)}`
                        : ""}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="block text-xs font-semibold text-gray-700">
              Employee *
              <select
                required
                value={usageForm.employee_id}
                onChange={(event) =>
                  setUsageForm((current) => ({
                    ...current,
                    employee_id: event.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="">Select employee</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.fullname}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Quantity used *
              <input
                type="number"
                required
                min="0.01"
                max={usageQuantityLimit || undefined}
                step="0.01"
                value={usageForm.quantity_used}
                onChange={(event) =>
                  setUsageForm((current) => ({
                    ...current,
                    quantity_used: event.target.value,
                  }))
                }
                className={inputClass}
              />
              {selectedInput && (
                <span className="mt-1 block font-normal text-gray-500">
                  Available after restoring this usage: {usageQuantityLimit}{" "}
                  {selectedInput.input_unit || "units"}
                </span>
              )}
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Usage date *
              <input
                type="date"
                required
                value={usageForm.usage_date}
                onChange={(event) =>
                  setUsageForm((current) => ({
                    ...current,
                    usage_date: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Application method
              <input
                value={usageForm.application_method}
                onChange={(event) =>
                  setUsageForm((current) => ({
                    ...current,
                    application_method: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Status
              <input
                value={usageForm.status}
                onChange={(event) =>
                  setUsageForm((current) => ({
                    ...current,
                    status: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="block text-xs font-semibold text-gray-700 sm:col-span-2">
              Usage notes
              <textarea
                rows={3}
                value={usageForm.usage_notes}
                onChange={(event) =>
                  setUsageForm((current) => ({
                    ...current,
                    usage_notes: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
          </div>
          <p className="text-xs text-gray-500">
            Changing the input or quantity will append reversing and replacement
            movements to the stock ledger; existing movement history is retained.
          </p>
          <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={backToRecords}
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
            >
              Back
            </button>
            <button
              type="submit"
              disabled={isSaving || availableInputs.length === 0 || employees.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60"
            >
              {isSaving && <LoaderCircle className="animate-spin" size={15} />}
              {isSaving ? "Saving…" : "Save input usage"}
            </button>
          </div>
        </form>
      ) : isLoading ? (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-gray-500">
          <LoaderCircle className="animate-spin" size={18} />
          Loading records…
        </div>
      ) : loadError ? (
        <div className="space-y-3 py-8 text-center">
          <p role="alert" className="text-sm text-red-700">
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => void loadData()}
            className="rounded-lg border border-gray-200 px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Try again
          </button>
        </div>
      ) : type === "harvests" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-end gap-3">
            {planIsHarvested && (
              <p className="mr-auto rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                This crop has already been harvested and cannot be harvested
                again.
              </p>
            )}
            <button
              type="button"
              onClick={openNewHarvest}
              disabled={planIsHarvested}
              className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-3 py-2 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={15} />
              Record harvest
            </button>
          </div>
          {activeHarvests.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-500">
              No harvest records for this crop plan yet.
            </p>
          ) : (
            <div className="max-h-[65vh] overflow-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="sticky top-0 bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-3 py-3 font-semibold">Date</th>
                    <th className="px-3 py-3 font-semibold">Quantity</th>
                    <th className="px-3 py-3 font-semibold">Yield</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-3 py-3 font-semibold">Notes</th>
                    <th className="px-3 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {activeHarvests.map((harvest) => (
                    <tr key={harvest.id}>
                      <td className="whitespace-nowrap px-3 py-3">
                        {formatDate(harvest.harvest_date)}
                        {harvest.harvest_reason && (
                          <p
                            title={harvest.harvest_reason}
                            className="mt-1 max-w-[180px] truncate text-xs text-gray-500"
                          >
                            {harvest.harvest_reason}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        {harvest.harvest_quantity ?? "—"}{" "}
                        {harvest.yield_unit || ""}
                      </td>
                      <td className="px-3 py-3">
                        {harvest.harvested_yield ?? "—"}{" "}
                        {harvest.harvest_unit || ""}
                      </td>
                      <td className="px-3 py-3 capitalize">
                        {harvest.status || "harvested"}
                      </td>
                      <td className="max-w-[200px] truncate px-3 py-3 text-gray-600">
                        {harvest.notes || harvest.harvest_quality || "—"}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openEditHarvest(harvest)}
                          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                        >
                          <Pencil size={13} />
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openNewUsage}
              disabled={availableInputs.length === 0 || employees.length === 0}
              className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-3 py-2 text-sm font-bold text-white disabled:opacity-50"
            >
              <Plus size={15} />
              Record input usage
            </button>
          </div>
          {availableInputs.length === 0 && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              No farm inputs are registered for this crop plan’s farm.
            </p>
          )}
          {employees.length === 0 && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              Add an employee before recording input usage.
            </p>
          )}
          {activeUsages.length === 0 ? (
            <p className="py-8 text-center text-sm text-gray-500">
              No input usage records for this crop plan yet.
            </p>
          ) : (
            <div className="max-h-[65vh] overflow-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead className="sticky top-0 bg-gray-50 text-xs uppercase text-gray-500">
                  <tr>
                    <th className="px-3 py-3 font-semibold">Date</th>
                    <th className="px-3 py-3 font-semibold">Input</th>
                    <th className="px-3 py-3 font-semibold">Quantity</th>
                    <th className="px-3 py-3 font-semibold">Employee</th>
                    <th className="px-3 py-3 font-semibold">Method / notes</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-3 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {activeUsages.map((usage) => {
                    const input = farmInputs.find(
                      (item) =>
                        String(item.id) === String(usage.farm_input_id),
                    );
                    const employee = employees.find(
                      (item) =>
                        String(item.id) === String(usage.employee_id),
                    );
                    return (
                      <tr key={usage.id}>
                        <td className="whitespace-nowrap px-3 py-3">
                          {formatDate(usage.usage_date)}
                        </td>
                        <td className="px-3 py-3">
                          {input?.input_name || "Input unavailable"}
                          {usage.input_batch_id && (
                            <span className="mt-1 block text-xs text-gray-500">
                              Batch{" "}
                              {inputBatches.find(
                                (batch) =>
                                  String(batch.id) ===
                                  String(usage.input_batch_id),
                              )?.batch_code || `#${usage.input_batch_id}`}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          {usage.quantity_used} {input?.input_unit || ""}
                        </td>
                        <td className="px-3 py-3">
                          {employee?.fullname || "Employee unavailable"}
                        </td>
                        <td className="max-w-[200px] truncate px-3 py-3 text-gray-600">
                          {usage.application_method || usage.usage_notes || "—"}
                        </td>
                        <td className="px-3 py-3 capitalize">
                          {usage.status || "used"}
                        </td>
                        <td className="px-3 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openEditUsage(usage)}
                            className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                          >
                            <Pencil size={13} />
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
