import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  CalendarDays,
  ChevronDown,
  ClipboardList,
  History,
  Clock3,
  CircleCheck,
  LoaderCircle,
  MessageSquareText,
  Package,
  Pencil,
  Plus,
  Scissors,
  Sprout,
} from "lucide-react";
import { toast } from "sonner";
import { Link, useSearchParams } from "react-router-dom";
import Modal from "../../../components/ui/Modal";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../../components/ui/dropdown-menu";
import { apiGet, apiPost, apiPut } from "../../../api/client";
import { usePageTitle } from "../../../hooks/usePageTitle";
import CropPlanRecordsModal from "./CropPlanRecordsModal";
import HarvestFeedback from "./HarvestFeedback";
import HarvestHistory from "./HarvestHistory";
import { isHarvestedStatus } from "./saleDetails";

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

interface FarmRecord {
  id: number | string;
  farm_name: string;
}

interface CropZoneRecord {
  id: number | string;
  farm_id: number | string;
  zone_name: string;
  zone_size?: number | string | null;
}

interface CropPlanRecord {
  id: number | string;
  crop_zone_id: number | string;
  crop_name: string;
  crop_variety?: string | null;
  planting_date?: string | null;
  harvest_date?: string | null;
  expected_yield?: number | string | null;
  yield_unit?: string | null;
  season?: string | null;
  year?: number | string | null;
  status?: string | null;
}

interface HarvestRecord {
  id: number | string;
  crop_plan_id: number | string;
  harvest_date: string;
  status?: string | null;
}

interface CropPlanForm {
  farm_id: string;
  crop_zone_id: string;
  crop_name: string;
  crop_variety: string;
  planting_date: string;
  harvest_date: string;
  expected_yield: string;
  yield_unit: string;
  season: string;
  year: string;
  status: string;
}

type RecordType = "harvests" | "usage";

const pageTabs = [
  { id: "plans", label: "Crop plans", icon: Sprout },
  { id: "history", label: "Harvest history", icon: History },
  { id: "feedback", label: "Harvest feedback", icon: MessageSquareText },
];

interface RecordManagerState {
  plan: CropPlanRecord;
  farmId: number | string;
  type: RecordType;
}

const inputClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-[#076935] disabled:cursor-not-allowed disabled:bg-gray-50";

function createEmptyForm(): CropPlanForm {
  return {
    farm_id: "",
    crop_zone_id: "",
    crop_name: "",
    crop_variety: "",
    planting_date: "",
    harvest_date: "",
    expected_yield: "",
    yield_unit: "",
    season: "",
    year: String(new Date().getFullYear()),
    status: "planned",
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request failed.";
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
}

function daysFromToday(value?: string | null): number | null {
  if (!value) return null;
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((date.getTime() - today.getTime()) / 86_400_000);
}

function planStatus(plan: CropPlanRecord): string {
  return (plan.status || "planned")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
}

function statusLabel(status: string): string {
  if (status === "active" || status === "in_progress") return "In progress";
  return status.replace(/_/g, " ");
}

function statusClass(status: string): string {
  if (status === "completed" || status === "harvested") {
    return "bg-emerald-50 text-emerald-800 ring-emerald-200";
  }
  if (status === "active" || status === "in_progress") {
    return "bg-[#076935] text-white ring-[#076935]";
  }
  if (status === "cancelled") {
    return "bg-red-50 text-red-700 ring-red-200";
  }
  return "bg-gray-100 text-gray-700 ring-gray-200";
}

function relativeDate(value: string | null | undefined): string | null {
  const days = daysFromToday(value);
  if (days == null) return null;
  if (days === 0) return "Today";
  if (days > 0) return `In ${days} days`;
  return `${Math.abs(days)} days ago`;
}

export default function CropPlanning() {
  usePageTitle("crop-planning", "Crop Planning");

  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab =
    pageTabs.find((tab) => tab.id === searchParams.get("tab"))?.id || "plans";
  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [cropZones, setCropZones] = useState<CropZoneRecord[]>([]);
  const [cropPlans, setCropPlans] = useState<CropPlanRecord[]>([]);
  const [harvests, setHarvests] = useState<HarvestRecord[]>([]);
  const [form, setForm] = useState<CropPlanForm>(createEmptyForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editingPlanId, setEditingPlanId] = useState<number | string | null>(
    null,
  );
  const [recordManager, setRecordManager] = useState<RecordManagerState | null>(
    null,
  );
  const [pendingRecordType, setPendingRecordType] = useState<RecordType | null>(
    null,
  );
  const [selectedRecordPlanId, setSelectedRecordPlanId] = useState("");

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [farmResponse, zoneResponse, planResponse, harvestResponse] =
        await Promise.all([
          apiGet<ApiResponse<FarmRecord[]>>("/api/farms"),
          apiGet<ApiResponse<CropZoneRecord[]>>("/api/crop-zones"),
          apiGet<ApiResponse<CropPlanRecord[]>>("/api/crop-plans"),
          apiGet<ApiResponse<HarvestRecord[]>>("/api/harvests"),
        ]);
      if (
        !farmResponse.success ||
        !Array.isArray(farmResponse.data) ||
        !zoneResponse.success ||
        !Array.isArray(zoneResponse.data) ||
        !planResponse.success ||
        !Array.isArray(planResponse.data) ||
        !harvestResponse.success ||
        !Array.isArray(harvestResponse.data)
      ) {
        throw new Error(
          "Farms, crop zones, crop plans, and harvests could not be loaded.",
        );
      }

      setFarms(farmResponse.data);
      setCropZones(zoneResponse.data);
      setCropPlans(planResponse.data);
      setHarvests(harvestResponse.data);
    } catch (error) {
      const message = errorMessage(error);
      setLoadError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const refreshHarvests = useCallback(async () => {
    try {
      const response =
        await apiGet<ApiResponse<HarvestRecord[]>>("/api/harvests");
      if (!response.success || !Array.isArray(response.data)) {
        throw new Error("Harvest records could not be refreshed.");
      }
      setHarvests(response.data);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const availableZones = useMemo(
    () => cropZones.filter((zone) => String(zone.farm_id) === form.farm_id),
    [cropZones, form.farm_id],
  );

  const plansWithDetails = useMemo(
    () =>
      cropPlans.map((plan) => {
        const zone = cropZones.find(
          (item) => String(item.id) === String(plan.crop_zone_id),
        );
        const farm = farms.find(
          (item) => String(item.id) === String(zone?.farm_id),
        );
        return { ...plan, zone, farm };
      }),
    [cropPlans, cropZones, farms],
  );
  const latestHarvestByPlanId = useMemo(() => {
    const latestByPlanId = new Map<string, HarvestRecord>();
    for (const harvest of harvests) {
      const planId = String(harvest.crop_plan_id);
      const current = latestByPlanId.get(planId);
      const harvestDate = harvest.harvest_date.slice(0, 10);
      const currentDate = current?.harvest_date.slice(0, 10) || "";
      if (
        !current ||
        harvestDate > currentDate ||
        (harvestDate === currentDate && Number(harvest.id) > Number(current.id))
      ) {
        latestByPlanId.set(planId, harvest);
      }
    }
    return latestByPlanId;
  }, [harvests]);
  const summaryCounts = useMemo(() => {
    const terminalStatuses = new Set(["completed", "cancelled"]);
    return {
      total: plansWithDetails.length,
      planned: plansWithDetails.filter((plan) => planStatus(plan) === "planned")
        .length,
      inProgress: plansWithDetails.filter(
        (plan) => planStatus(plan) === "planned",
      ).length,
      harvested: harvests.length,
      dueHarvest: plansWithDetails.filter((plan) => {
        const days = daysFromToday(plan.harvest_date);
        return (
          days != null &&
          days >= 0 &&
          days <= 14 &&
          !terminalStatuses.has(planStatus(plan))
        );
      }).length,
    };
  }, [harvests, plansWithDetails]);

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingPlanId(null);
    setForm(createEmptyForm());
  };

  const openNewPlan = () => {
    setEditingPlanId(null);
    setForm(createEmptyForm());
    setIsModalOpen(true);
  };

  const openEditPlan = (plan: (typeof plansWithDetails)[number]) => {
    if (!plan.farm) {
      toast.error(
        "The farm associated with this crop plan could not be found.",
      );
      return;
    }
    setEditingPlanId(plan.id);
    setForm({
      farm_id: String(plan.farm.id),
      crop_zone_id: String(plan.crop_zone_id),
      crop_name: plan.crop_name,
      crop_variety: plan.crop_variety || "",
      planting_date: plan.planting_date?.slice(0, 10) || "",
      harvest_date: plan.harvest_date?.slice(0, 10) || "",
      expected_yield:
        plan.expected_yield == null ? "" : String(plan.expected_yield),
      yield_unit: plan.yield_unit || "",
      season: plan.season || "",
      year: plan.year == null ? "" : String(plan.year),
      status: plan.status || "planned",
    });
    setIsModalOpen(true);
  };

  const openRecordManager = (
    plan: (typeof plansWithDetails)[number],
    type: RecordType,
  ) => {
    if (!plan.farm) {
      toast.error(
        "The farm associated with this crop plan could not be found.",
      );
      return;
    }
    setRecordManager({ plan, farmId: plan.farm.id, type });
  };

  const isPlanHarvested = (plan: CropPlanRecord): boolean =>
    isHarvestedStatus(plan.status) ||
    harvests.some(
      (harvest) =>
        String(harvest.crop_plan_id) === String(plan.id) &&
        isHarvestedStatus(harvest.status || "harvested"),
    );
  const selectablePlans =
    pendingRecordType === "harvests"
      ? plansWithDetails.filter((plan) => !isPlanHarvested(plan))
      : plansWithDetails;

  const openRecordSelector = (type: RecordType) => {
    if (plansWithDetails.length === 0) {
      toast.error(
        "Create a crop plan before recording harvest or input usage.",
      );
      return;
    }
    const firstPlan =
      type === "harvests"
        ? plansWithDetails.find((plan) => !isPlanHarvested(plan))
        : plansWithDetails[0];
    if (!firstPlan) {
      toast.error("Every crop plan has already been harvested.");
      return;
    }
    setSelectedRecordPlanId(String(firstPlan.id));
    setPendingRecordType(type);
  };

  const openSelectedRecordManager = () => {
    if (!pendingRecordType) return;
    const selectedPlan = plansWithDetails.find(
      (plan) => String(plan.id) === selectedRecordPlanId,
    );
    if (!selectedPlan) {
      toast.error("Choose a crop plan.");
      return;
    }
    const type = pendingRecordType;
    setPendingRecordType(null);
    openRecordManager(selectedPlan, type);
  };

  const saveCropPlan = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const selectedZone = cropZones.find(
      (zone) =>
        String(zone.id) === form.crop_zone_id &&
        String(zone.farm_id) === form.farm_id,
    );
    if (!selectedZone) {
      toast.error("Choose a crop zone belonging to the selected farm.");
      return;
    }

    const expectedYield = form.expected_yield.trim()
      ? Number(form.expected_yield)
      : null;

    if (
      expectedYield != null &&
      (!Number.isFinite(expectedYield) || expectedYield < 0)
    ) {
      toast.error("Expected yield must be a non-negative number.");
      return;
    }
    if (
      form.planting_date &&
      form.harvest_date &&
      form.harvest_date < form.planting_date
    ) {
      toast.error("Harvest date must be on or after the planting date.");
      return;
    }

    try {
      setIsSaving(true);
      const payload = {
        crop_zone_id: Number(form.crop_zone_id),
        crop_name: form.crop_name.trim(),
        crop_variety: form.crop_variety.trim() || null,
        planting_date: form.planting_date || null,
        harvest_date: form.harvest_date || null,
        expected_yield: expectedYield,
        yield_unit: form.yield_unit.trim() || null,
        season: form.season.trim() || null,
        year: form.year.trim() ? Number(form.year) : null,
        status: form.status,
      };
      const response = editingPlanId
        ? await apiPut<ApiResponse<CropPlanRecord>>(
            `/api/crop-plans/${editingPlanId}`,
            payload,
          )
        : await apiPost<ApiResponse<CropPlanRecord>>(
            "/api/crop-plans",
            payload,
          );
      if (!response.success || !response.data) {
        throw new Error(
          response.message || "The crop plan could not be saved.",
        );
      }

      setCropPlans((current) =>
        editingPlanId
          ? current.map((plan) =>
              String(plan.id) === String(editingPlanId) ? response.data! : plan,
            )
          : [response.data!, ...current],
      );
      toast.success(
        editingPlanId
          ? "Crop plan updated successfully."
          : "Crop plan created successfully.",
      );
      closeModal();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#076935]">
            Farm management
          </p>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">
            Crop Planning
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Plan crops by farm and the crop zones registered to it.
          </p>
        </div>
      </header>

      <nav
        aria-label="Crop planning sections"
        className="flex gap-1 overflow-x-auto border-b border-gray-200"
      >
        {pageTabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-current={activeTab === tab.id ? "page" : undefined}
            onClick={() =>
              setSearchParams(tab.id === "plans" ? {} : { tab: tab.id })
            }
            className={`inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold ${
              activeTab === tab.id
                ? "border-[#076935] text-[#076935]"
                : "border-transparent text-gray-500 hover:text-gray-800"
            }`}
          >
            <tab.icon size={16} />
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === "history" && <HarvestHistory embedded />}
      {activeTab === "feedback" && <HarvestFeedback />}
      {activeTab === "plans" && (
        <>
          {farms.length === 0 && !isLoading && !loadError && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              Create a farm and at least one crop zone in Farm Profile before
              planning a crop.{" "}
              <Link to="/admin/farm/profile" className="font-bold underline">
                Manage farms
              </Link>
            </div>
          )}

          {loadError && (
            <div
              role="alert"
              className="flex flex-col gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
            >
              <span>{loadError}</span>
              <button
                type="button"
                onClick={() => void loadData()}
                className="font-bold underline"
              >
                Try again
              </button>
            </div>
          )}

          <section
            aria-label="Crop plan summary"
            className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5"
          >
            {[
              {
                label: "Total plans",
                value: summaryCounts.total,
                icon: CalendarDays,
                iconClass: "bg-emerald-50 text-[#076935]",
              },
              {
                label: "Planned",
                value: summaryCounts.planned,
                icon: Clock3,
                iconClass: "bg-gray-100 text-gray-600",
              },
              {
                label: "In progress",
                value: summaryCounts.inProgress,
                icon: Sprout,
                iconClass: "bg-[#076935] text-white",
              },
              {
                label: "Harvested",
                value: summaryCounts.harvested,
                icon: CircleCheck,
                iconClass: "bg-emerald-100 text-emerald-800",
              },
              {
                label: "Due harvest",
                value: summaryCounts.dueHarvest,
                icon: Scissors,
                iconClass: "bg-amber-50 text-amber-700",
              },
            ].map((card) => (
              <div
                key={card.label}
                title={
                  card.label === "Due harvest"
                    ? "Plans with harvest dates in the next 14 days"
                    : undefined
                }
                className="flex min-h-28 items-center justify-between rounded-xl border border-gray-100 bg-white p-4 shadow-sm"
              >
                <div>
                  <p className="text-sm font-medium text-gray-500">
                    {card.label}
                  </p>
                  <p className="mt-2 text-2xl font-bold text-gray-900">
                    {isLoading ? "—" : card.value}
                  </p>
                </div>
                <span className={`rounded-xl p-3 ${card.iconClass}`}>
                  <card.icon size={23} strokeWidth={1.8} />
                </span>
              </div>
            ))}
          </section>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={openNewPlan}
              disabled={isLoading || farms.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#055028] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={17} />
              Create crop plan
            </button>
            <button
              type="button"
              onClick={() => openRecordSelector("harvests")}
              disabled={isLoading || plansWithDetails.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#076935] bg-white px-4 py-2.5 text-sm font-semibold text-[#076935] transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Scissors size={17} />
              Record harvest
            </button>
            <button
              type="button"
              onClick={() => openRecordSelector("usage")}
              disabled={isLoading || plansWithDetails.length === 0}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-[#076935] transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Package size={17} />
              Record input usage
            </button>
          </div>

          <section className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-gray-100 p-4">
              <div>
                <h2 className="text-base font-bold text-gray-900">
                  Crop plans
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  {cropPlans.length} {cropPlans.length === 1 ? "plan" : "plans"}{" "}
                  recorded
                </p>
              </div>
              <span className="rounded-lg bg-emerald-50 p-2 text-[#076935]">
                <Sprout size={19} />
              </span>
            </div>

            {isLoading ? (
              <div className="flex items-center justify-center gap-2 p-12 text-sm text-gray-500">
                <LoaderCircle className="animate-spin" size={18} />
                Loading crop plans…
              </div>
            ) : plansWithDetails.length === 0 ? (
              <div className="p-12 text-center">
                <CalendarDays className="mx-auto text-gray-300" size={32} />
                <p className="mt-3 text-sm font-semibold text-gray-700">
                  No crop plans yet
                </p>
                <p className="mt-1 text-sm text-gray-500">
                  Add a plan after choosing its farm and crop zone.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] text-left text-sm">
                  <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                    <tr>
                      <th className="px-4 py-3 font-semibold">
                        Crop &amp; variety
                      </th>
                      <th className="px-4 py-3 font-semibold">
                        Farm &amp; zone
                      </th>
                      <th className="px-4 py-3 font-semibold">Season / year</th>
                      <th className="px-4 py-3 font-semibold">Planting date</th>
                      <th className="px-4 py-3 font-semibold">Harvest date</th>
                      <th className="px-4 py-3 font-semibold">
                        Expected yield
                      </th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 text-right font-semibold">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {plansWithDetails.map((plan) => {
                      const latestHarvest = latestHarvestByPlanId.get(
                        String(plan.id),
                      );
                      const status = latestHarvest
                        ? (latestHarvest.status || "harvested")
                            .trim()
                            .toLowerCase()
                            .replace(/[\s-]+/g, "_")
                        : planStatus(plan);
                      const harvestDays = daysFromToday(plan.harvest_date);
                      const harvestRelative =
                        harvestDays == null
                          ? null
                          : status === "cancelled"
                            ? "Plan cancelled"
                            : isHarvestedStatus(status)
                              ? "Harvest complete"
                              : harvestDays < 0
                                ? `Overdue by ${Math.abs(harvestDays)} days`
                                : harvestDays === 0
                                  ? "Due today"
                                  : harvestDays <= 14
                                    ? `Due in ${harvestDays} days`
                                    : relativeDate(plan.harvest_date);
                      const harvestTextClass = isHarvestedStatus(status)
                        ? "font-medium text-emerald-700"
                        : status === "cancelled"
                          ? "text-gray-500"
                          : harvestDays != null && harvestDays < 0
                            ? "font-medium text-red-600"
                            : harvestDays != null && harvestDays <= 14
                              ? "font-medium text-[#076935]"
                              : "text-gray-500";

                      return (
                        <tr key={plan.id} className="hover:bg-gray-50/70">
                          <td className="px-4 py-4">
                            <p className="font-semibold text-gray-900">
                              {plan.crop_name}
                            </p>
                            <p className="mt-1 text-xs text-gray-500">
                              {plan.crop_variety || "Variety not specified"}
                            </p>
                          </td>
                          <td className="px-4 py-4">
                            <p className="font-medium text-gray-800">
                              {plan.farm?.farm_name || "Farm unavailable"}
                            </p>
                            <p className="mt-1 text-xs text-gray-500">
                              {plan.zone?.zone_name || "Zone unavailable"}
                            </p>
                          </td>
                          <td className="px-4 py-4 text-gray-700">
                            {[plan.season, plan.year]
                              .filter(Boolean)
                              .join(" · ") || "—"}
                          </td>
                          <td className="whitespace-nowrap px-4 py-4">
                            <p className="text-gray-800">
                              {formatDate(plan.planting_date)}
                            </p>
                            <p className="mt-1 text-xs text-gray-500">
                              {relativeDate(plan.planting_date) || "—"}
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-4">
                            <p className="text-gray-800">
                              {formatDate(plan.harvest_date)}
                            </p>
                            {harvestRelative && (
                              <p className={`mt-1 text-xs ${harvestTextClass}`}>
                                {harvestRelative}
                              </p>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-4 text-gray-700">
                            {plan.expected_yield == null
                              ? "—"
                              : `${plan.expected_yield} ${plan.yield_unit || ""}`}
                          </td>
                          <td className="px-4 py-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${statusClass(status)}`}
                            >
                              {statusLabel(status)}
                            </span>
                          </td>
                          <td className="px-4 py-4 text-right">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <button
                                  type="button"
                                  className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 shadow-sm hover:border-emerald-300 hover:text-[#076935]"
                                >
                                  Actions
                                  <ChevronDown size={14} />
                                </button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent
                                align="end"
                                side="bottom"
                                collisionPadding={8}
                                className="max-h-[min(60vh,24rem)] w-52 max-w-[calc(100vw-1rem)] overflow-y-auto"
                              >
                                <DropdownMenuItem
                                  onSelect={() => openEditPlan(plan)}
                                  className="text-gray-700"
                                >
                                  <Pencil size={15} />
                                  Edit crop plan
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onSelect={() =>
                                    openRecordManager(plan, "harvests")
                                  }
                                  className="text-gray-700"
                                >
                                  <ClipboardList size={15} />
                                  {isPlanHarvested(plan)
                                    ? "View harvests"
                                    : "Record harvest"}
                                </DropdownMenuItem>
                                <DropdownMenuItem
                                  onSelect={() =>
                                    openRecordManager(plan, "usage")
                                  }
                                  className="text-gray-700"
                                >
                                  <Package size={15} />
                                  Record input usage
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      <Modal
        open={isModalOpen}
        onClose={closeModal}
        title={editingPlanId ? "Edit crop plan" : "Add crop plan"}
        size="lg"
      >
        <form onSubmit={saveCropPlan} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-xs font-semibold text-gray-700">
              Farm *
              <select
                required
                value={form.farm_id}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    farm_id: event.target.value,
                    crop_zone_id: "",
                  }))
                }
                className={inputClass}
              >
                <option value="">Select a farm first</option>
                {farms.map((farm) => (
                  <option key={farm.id} value={farm.id}>
                    {farm.farm_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Crop zone *
              <select
                required
                disabled={!form.farm_id || availableZones.length === 0}
                value={form.crop_zone_id}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    crop_zone_id: event.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="">
                  {!form.farm_id
                    ? "Select a farm first"
                    : availableZones.length === 0
                      ? "No crop zones for this farm"
                      : "Select a crop zone"}
                </option>
                {availableZones.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone.zone_name}
                    {zone.zone_size ? ` · ${zone.zone_size} ha` : ""}
                  </option>
                ))}
              </select>
            </label>
            {form.farm_id && availableZones.length === 0 && (
              <Link
                to="/admin/farm/profile"
                className="text-xs font-semibold text-[#076935] hover:underline sm:col-span-2"
              >
                Add crop zones in Farm Profile
              </Link>
            )}
            <label className="block text-xs font-semibold text-gray-700">
              Crop name *
              <input
                required
                value={form.crop_name}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    crop_name: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Variety
              <input
                value={form.crop_variety}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    crop_variety: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Planting date
              <input
                type="date"
                value={form.planting_date}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    planting_date: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Expected harvest date
              <input
                type="date"
                min={form.planting_date || undefined}
                value={form.harvest_date}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    harvest_date: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Expected yield
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.expected_yield}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    expected_yield: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Yield Unit *
              <select
                required
                value={form.yield_unit}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    yield_unit: event.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="">Select unit...</option>
                <option value="Kilograms">Kilograms</option>
                <option value="Tons">Tons</option>
                <option value="Bags">Bags</option>
                <option value="Pieces">Pieces</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Season *
              <select
                required
                value={form.season}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    season: event.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="">Select season...</option>
                <option value="Season A (Sept–Jan)">Season A (Sept–Jan)</option>
                <option value="Season B (Feb–May)">Season B (Feb–May)</option>
                <option value="Season C (Jun–Aug)">Season C (Jun–Aug)</option>
                <option value="Year Round">Year Round</option>
              </select>
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Year
              <input
                type="number"
                min="2000"
                max="2200"
                value={form.year}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    year: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="block text-xs font-semibold text-gray-700">
              Status
              <select
                value={form.status}
                onChange={(event) =>
                  setForm((current) => ({
                    ...current,
                    status: event.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="planned">Planned</option>
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </label>
          </div>

          <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={closeModal}
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#055028] disabled:opacity-60"
            >
              {isSaving && <LoaderCircle className="animate-spin" size={15} />}
              {isSaving
                ? "Saving…"
                : editingPlanId
                  ? "Save changes"
                  : "Save crop plan"}
            </button>
          </div>
        </form>
      </Modal>
      <Modal
        open={pendingRecordType !== null}
        onClose={() => setPendingRecordType(null)}
        title={
          pendingRecordType === "harvests"
            ? "Choose a crop plan for harvest"
            : "Choose a crop plan for input usage"
        }
        size="sm"
      >
        <div className="space-y-4">
          <label className="block text-xs font-semibold text-gray-700">
            Crop plan *
            <select
              required
              value={selectedRecordPlanId}
              onChange={(event) => setSelectedRecordPlanId(event.target.value)}
              className={inputClass}
            >
              {selectablePlans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.crop_name} ·{" "}
                  {plan.farm?.farm_name || "Farm unavailable"}
                  {plan.season ? ` · ${plan.season}` : ""}
                  {plan.year ? ` ${plan.year}` : ""}
                </option>
              ))}
            </select>
          </label>
          <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={() => setPendingRecordType(null)}
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={openSelectedRecordManager}
              disabled={!selectedRecordPlanId}
              className="rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#055028] disabled:opacity-50"
            >
              Continue
            </button>
          </div>
        </div>
      </Modal>
      {recordManager && (
        <CropPlanRecordsModal
          plan={recordManager.plan}
          farmId={recordManager.farmId}
          type={recordManager.type}
          cropPlans={cropPlans}
          cropZones={cropZones}
          onHarvestChanged={() => void refreshHarvests()}
          onClose={() => setRecordManager(null)}
        />
      )}
    </div>
  );
}
