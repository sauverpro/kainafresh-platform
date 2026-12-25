import { useCallback, useEffect, useMemo, useState } from "react";
import { History, LoaderCircle, Package } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { apiGet } from "../../../api/client";
import { usePageTitle } from "../../../hooks/usePageTitle";
import type { InputBatchRecord } from "./inputBatches";

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
}

interface FarmRecord {
  id: number | string;
  farm_name: string;
}

interface FarmInputRecord {
  id: number | string;
  farm_id: number | string;
  input_name: string;
  input_unit?: string | null;
}

interface EmployeeRecord {
  id: number | string;
  fullname: string;
}

interface CropPlanRecord {
  id: number | string;
  crop_name: string;
  crop_variety?: string | null;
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

type SortMode = "newest" | "oldest" | "farm";

function isSortMode(value: string): value is SortMode {
  return value === "newest" || value === "oldest" || value === "farm";
}

const selectClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-[#076935]";

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request failed.";
}

function dateTimestamp(value?: string | null): number {
  if (!value) return 0;
  const timestamp = new Date(`${value.slice(0, 10)}T00:00:00`).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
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

export default function FarmInputUsageHistory() {
  usePageTitle("input-usage-history", "Input Usage History");

  const [usages, setUsages] = useState<InputUsageRecord[]>([]);
  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [farmInputs, setFarmInputs] = useState<FarmInputRecord[]>([]);
  const [inputBatches, setInputBatches] = useState<InputBatchRecord[]>([]);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [cropPlans, setCropPlans] = useState<CropPlanRecord[]>([]);
  const [selectedFarmId, setSelectedFarmId] = useState("all");
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [
        usageResponse,
        farmResponse,
        inputResponse,
        employeeResponse,
        planResponse,
        batchResponse,
      ] = await Promise.all([
        apiGet<ApiResponse<InputUsageRecord[]>>("/api/farm-input-usage"),
        apiGet<ApiResponse<FarmRecord[]>>("/api/farms"),
        apiGet<ApiResponse<FarmInputRecord[]>>("/api/farm-inputs"),
        apiGet<ApiResponse<EmployeeRecord[]>>("/api/employees"),
        apiGet<ApiResponse<CropPlanRecord[]>>("/api/crop-plans"),
        apiGet<ApiResponse<InputBatchRecord[]>>("/api/input-batches"),
      ]);
      if (
        !usageResponse.success ||
        !Array.isArray(usageResponse.data) ||
        !farmResponse.success ||
        !Array.isArray(farmResponse.data) ||
        !inputResponse.success ||
        !Array.isArray(inputResponse.data) ||
        !employeeResponse.success ||
        !Array.isArray(employeeResponse.data) ||
        !planResponse.success ||
        !Array.isArray(planResponse.data) ||
        !batchResponse.success ||
        !Array.isArray(batchResponse.data)
      ) {
        throw new Error("Farm input usage history could not be loaded.");
      }

      setUsages(usageResponse.data);
      setFarms(farmResponse.data);
      setFarmInputs(inputResponse.data);
      setEmployees(employeeResponse.data);
      setCropPlans(planResponse.data);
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

  const records = useMemo(() => {
    const farmById = new Map(farms.map((farm) => [String(farm.id), farm]));
    const inputById = new Map(
      farmInputs.map((input) => [String(input.id), input]),
    );
    const employeeById = new Map(
      employees.map((employee) => [String(employee.id), employee]),
    );
    const planById = new Map(
      cropPlans.map((plan) => [String(plan.id), plan]),
    );

    return usages.map((usage) => ({
      usage,
      farm: farmById.get(String(usage.farm_id)),
      input: inputById.get(String(usage.farm_input_id)),
      employee: employeeById.get(String(usage.employee_id)),
      plan: usage.crop_plan_id
        ? planById.get(String(usage.crop_plan_id))
        : undefined,
    }));
  }, [cropPlans, employees, farmInputs, farms, usages]);

  const visibleRecords = useMemo(() => {
    const filtered = records.filter(
      ({ usage }) =>
        selectedFarmId === "all" ||
        String(usage.farm_id) === selectedFarmId,
    );
    return filtered.sort((left, right) => {
      if (sortMode === "farm") {
        const leftFarm = left.farm?.farm_name || "";
        const rightFarm = right.farm?.farm_name || "";
        if (!leftFarm && rightFarm) return 1;
        if (leftFarm && !rightFarm) return -1;
        const farmOrder = leftFarm.localeCompare(rightFarm);
        if (farmOrder !== 0) return farmOrder;
      }
      const dateOrder =
        dateTimestamp(right.usage.usage_date) -
        dateTimestamp(left.usage.usage_date);
      return sortMode === "oldest" ? -dateOrder : dateOrder;
    });
  }, [records, selectedFarmId, sortMode]);

  return (
    <div className="space-y-6 pb-8">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#076935]">
            Farm management
          </p>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">
            Farm Input Usage History
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Review input usage records across all farms.
          </p>
        </div>
        <Link
          to="/admin/farm/crop-planning"
          className="inline-flex items-center gap-2 self-start rounded-lg border border-[#076935] px-3 py-2 text-sm font-semibold text-[#076935] hover:bg-emerald-50 sm:self-auto"
        >
          <Package size={16} />
          Crop planning
        </Link>
      </header>

      <section className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-gray-100 p-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="rounded-lg bg-emerald-50 p-2 text-[#076935]">
              <History size={19} />
            </span>
            <div>
              <h2 className="font-bold text-gray-900">All usage records</h2>
              <p className="mt-1 text-xs text-gray-500">
                {isLoading ? "Loading…" : `${visibleRecords.length} records`}
              </p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block min-w-48 text-xs font-semibold text-gray-600">
              Farm
              <select
                value={selectedFarmId}
                onChange={(event) => setSelectedFarmId(event.target.value)}
                className={selectClass}
              >
                <option value="all">All farms</option>
                {farms.map((farm) => (
                  <option key={farm.id} value={farm.id}>
                    {farm.farm_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block min-w-48 text-xs font-semibold text-gray-600">
              Sort by
              <select
                value={sortMode}
                onChange={(event) => {
                  if (isSortMode(event.target.value)) {
                    setSortMode(event.target.value);
                  }
                }}
                className={selectClass}
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="farm">Farm A–Z</option>
              </select>
            </label>
          </div>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 p-12 text-sm text-gray-500">
            <LoaderCircle className="animate-spin" size={18} />
            Loading input usage history…
          </div>
        ) : loadError ? (
          <div className="space-y-3 p-10 text-center">
            <p role="alert" className="text-sm text-red-700">
              {loadError}
            </p>
            <button
              type="button"
              onClick={() => void loadData()}
              className="font-semibold text-[#076935] underline"
            >
              Try again
            </button>
          </div>
        ) : visibleRecords.length === 0 ? (
          <div className="p-12 text-center">
            <History className="mx-auto text-gray-300" size={32} />
            <p className="mt-3 text-sm font-semibold text-gray-700">
              No input usage records found
            </p>
            <p className="mt-1 text-sm text-gray-500">
              {selectedFarmId === "all"
                ? "Input usage records will appear here when they are recorded."
                : "Try selecting another farm."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Usage date</th>
                  <th className="px-4 py-3 font-semibold">Farm</th>
                  <th className="px-4 py-3 font-semibold">Input</th>
                  <th className="px-4 py-3 font-semibold">Crop plan</th>
                  <th className="px-4 py-3 font-semibold">Quantity</th>
                  <th className="px-4 py-3 font-semibold">Employee</th>
                  <th className="px-4 py-3 font-semibold">Method / notes</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {visibleRecords.map(({ usage, farm, input, employee, plan }) => (
                  <tr key={usage.id} className="hover:bg-gray-50/70">
                    <td className="whitespace-nowrap px-4 py-4 text-gray-700">
                      {formatDate(usage.usage_date)}
                    </td>
                    <td className="px-4 py-4 font-medium text-gray-800">
                      {farm?.farm_name || "Farm unavailable"}
                    </td>
                    <td className="px-4 py-4 text-gray-800">
                      {input?.input_name || "Input unavailable"}
                      {usage.input_batch_id && (
                        <span className="mt-1 block text-xs text-gray-500">
                          Batch{" "}
                          {inputBatches.find(
                            (batch) =>
                              String(batch.id) === String(usage.input_batch_id),
                          )?.batch_code || `#${usage.input_batch_id}`}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-4 text-gray-700">
                      {plan?.crop_name || "—"}
                      {plan?.crop_variety && (
                        <span className="mt-1 block text-xs text-gray-500">
                          {plan.crop_variety}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-gray-700">
                      {usage.quantity_used} {input?.input_unit || ""}
                    </td>
                    <td className="px-4 py-4 text-gray-700">
                      {employee?.fullname || "—"}
                    </td>
                    <td className="max-w-[240px] truncate px-4 py-4 text-gray-600">
                      {usage.application_method || usage.usage_notes || "—"}
                    </td>
                    <td className="px-4 py-4">
                      <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold capitalize text-emerald-800 ring-1 ring-inset ring-emerald-200">
                        {usage.status || "used"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
