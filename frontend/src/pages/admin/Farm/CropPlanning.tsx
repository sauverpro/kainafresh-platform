import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  CalendarDays,
  ClipboardList,
  LoaderCircle,
  Package,
  Pencil,
  Plus,
  Sprout,
} from "lucide-react";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import Modal from "../../../components/ui/Modal";
import { apiGet, apiPost, apiPut } from "../../../api/client";
import { usePageTitle } from "../../../hooks/usePageTitle";
import CropPlanRecordsModal from "./CropPlanRecordsModal";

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

export default function CropPlanning() {
  usePageTitle("crop-planning", "Crop Planning");

  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [cropZones, setCropZones] = useState<CropZoneRecord[]>([]);
  const [cropPlans, setCropPlans] = useState<CropPlanRecord[]>([]);
  const [form, setForm] = useState<CropPlanForm>(createEmptyForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editingPlanId, setEditingPlanId] = useState<number | string | null>(
    null,
  );
  const [recordManager, setRecordManager] =
    useState<RecordManagerState | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [farmResponse, zoneResponse, planResponse] = await Promise.all([
        apiGet<ApiResponse<FarmRecord[]>>("/api/farms"),
        apiGet<ApiResponse<CropZoneRecord[]>>("/api/crop-zones"),
        apiGet<ApiResponse<CropPlanRecord[]>>("/api/crop-plans"),
      ]);
      if (
        !farmResponse.success ||
        !Array.isArray(farmResponse.data) ||
        !zoneResponse.success ||
        !Array.isArray(zoneResponse.data) ||
        !planResponse.success ||
        !Array.isArray(planResponse.data)
      ) {
        throw new Error("Farms, crop zones, and crop plans could not be loaded.");
      }

      setFarms(farmResponse.data);
      setCropZones(zoneResponse.data);
      setCropPlans(planResponse.data);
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

  const availableZones = useMemo(
    () =>
      cropZones.filter(
        (zone) => String(zone.farm_id) === form.farm_id,
      ),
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
      toast.error("The farm associated with this crop plan could not be found.");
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
      toast.error("The farm associated with this crop plan could not be found.");
      return;
    }
    setRecordManager({ plan, farmId: plan.farm.id, type });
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

    if (expectedYield != null && (!Number.isFinite(expectedYield) || expectedYield < 0)) {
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
        throw new Error(response.message || "The crop plan could not be saved.");
      }

      setCropPlans((current) =>
        editingPlanId
          ? current.map((plan) =>
              String(plan.id) === String(editingPlanId)
                ? response.data!
                : plan,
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
        <button
          type="button"
          onClick={openNewPlan}
          disabled={isLoading || farms.length === 0}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#055028] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Plus size={17} />
          Add crop plan
        </button>
      </header>

      {farms.length === 0 && !isLoading && !loadError && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Create a farm and at least one crop zone in Farm Profile before
          planning a crop.{" "}
          <Link
            to="/admin/farm/profile"
            className="font-bold underline"
          >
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

      <section className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-100 p-4">
          <div>
            <h2 className="text-base font-bold text-gray-900">Crop plans</h2>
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
            <table className="w-full min-w-[850px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Crop</th>
                  <th className="px-4 py-3 font-semibold">Farm</th>
                  <th className="px-4 py-3 font-semibold">Crop zone</th>
                  <th className="px-4 py-3 font-semibold">Planting</th>
                  <th className="px-4 py-3 font-semibold">Harvest</th>
                  <th className="px-4 py-3 font-semibold">Season / year</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {plansWithDetails.map((plan) => (
                  <tr key={plan.id} className="hover:bg-gray-50/70">
                    <td className="px-4 py-4">
                      <p className="font-semibold text-gray-900">
                        {plan.crop_name}
                      </p>
                      {plan.crop_variety && (
                        <p className="mt-1 text-xs text-gray-500">
                          {plan.crop_variety}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4 text-gray-700">
                      {plan.farm?.farm_name || "Farm unavailable"}
                    </td>
                    <td className="px-4 py-4 text-gray-700">
                      {plan.zone?.zone_name || "Zone unavailable"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-gray-600">
                      {formatDate(plan.planting_date)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-gray-600">
                      {formatDate(plan.harvest_date)}
                    </td>
                    <td className="px-4 py-4 text-gray-600">
                      {[plan.season, plan.year].filter(Boolean).join(" · ") || "—"}
                    </td>
                    <td className="px-4 py-4">
                      <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold capitalize text-emerald-700">
                        {plan.status || "planned"}
                      </span>
                      {plan.expected_yield != null && (
                        <p className="mt-2 text-xs text-gray-500">
                          Expected: {plan.expected_yield}{" "}
                          {plan.yield_unit || ""}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEditPlan(plan)}
                          aria-label={`Edit ${plan.crop_name} plan`}
                          title="Edit crop plan"
                          className="rounded-lg border border-gray-200 p-2 text-gray-600 hover:bg-gray-50"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openRecordManager(plan, "harvests")}
                          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                        >
                          <ClipboardList size={14} />
                          Harvests
                        </button>
                        <button
                          type="button"
                          onClick={() => openRecordManager(plan, "usage")}
                          className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                        >
                          <Package size={14} />
                          Input usage
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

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
                <option value="Season A (Sept–Jan)">
                  Season A (Sept–Jan)
                </option>
                <option value="Season B (Feb–May)">
                  Season B (Feb–May)
                </option>
                <option value="Season C (Jun–Aug)">
                  Season C (Jun–Aug)
                </option>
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
      {recordManager && (
        <CropPlanRecordsModal
          plan={recordManager.plan}
          farmId={recordManager.farmId}
          type={recordManager.type}
          cropPlans={cropPlans}
          cropZones={cropZones}
          onClose={() => setRecordManager(null)}
        />
      )}
    </div>
  );
}
