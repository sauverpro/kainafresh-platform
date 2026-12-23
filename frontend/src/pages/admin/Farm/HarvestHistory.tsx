import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, History, LoaderCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { apiGet } from "../../../api/client";
import { usePageTitle } from "../../../hooks/usePageTitle";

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
}

interface CropPlanRecord {
  id: number | string;
  crop_zone_id: number | string;
  crop_name: string;
  crop_variety?: string | null;
}

interface EmployeeRecord {
  id: number | string;
  fullname: string;
}

interface HarvestRecord {
  id: number | string;
  crop_plan_id: number | string;
  harvest_date: string;
  harvest_quantity?: number | string | null;
  yield_unit?: string | null;
  harvested_yield?: number | string | null;
  harvest_unit?: string | null;
  quality?: string | null;
  harvest_quality?: string | null;
  harvested_by?: number | string | null;
  status?: string | null;
  notes?: string | null;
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

export default function HarvestHistory() {
  usePageTitle("harvest-history", "Harvest History");

  const [harvests, setHarvests] = useState<HarvestRecord[]>([]);
  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [cropZones, setCropZones] = useState<CropZoneRecord[]>([]);
  const [cropPlans, setCropPlans] = useState<CropPlanRecord[]>([]);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [selectedFarmId, setSelectedFarmId] = useState("all");
  const [sortMode, setSortMode] = useState<SortMode>("newest");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [
        harvestResponse,
        farmResponse,
        zoneResponse,
        planResponse,
        employeeResponse,
      ] = await Promise.all([
        apiGet<ApiResponse<HarvestRecord[]>>("/api/harvests"),
        apiGet<ApiResponse<FarmRecord[]>>("/api/farms"),
        apiGet<ApiResponse<CropZoneRecord[]>>("/api/crop-zones"),
        apiGet<ApiResponse<CropPlanRecord[]>>("/api/crop-plans"),
        apiGet<ApiResponse<EmployeeRecord[]>>("/api/employees"),
      ]);
      if (
        !harvestResponse.success ||
        !Array.isArray(harvestResponse.data) ||
        !farmResponse.success ||
        !Array.isArray(farmResponse.data) ||
        !zoneResponse.success ||
        !Array.isArray(zoneResponse.data) ||
        !planResponse.success ||
        !Array.isArray(planResponse.data) ||
        !employeeResponse.success ||
        !Array.isArray(employeeResponse.data)
      ) {
        throw new Error("Harvest history could not be loaded.");
      }

      setHarvests(harvestResponse.data);
      setFarms(farmResponse.data);
      setCropZones(zoneResponse.data);
      setCropPlans(planResponse.data);
      setEmployees(employeeResponse.data);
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
    const planById = new Map(
      cropPlans.map((plan) => [String(plan.id), plan]),
    );
    const zoneById = new Map(
      cropZones.map((zone) => [String(zone.id), zone]),
    );
    const farmById = new Map(farms.map((farm) => [String(farm.id), farm]));
    const employeeById = new Map(
      employees.map((employee) => [String(employee.id), employee]),
    );

    return harvests.map((harvest) => {
      const plan = planById.get(String(harvest.crop_plan_id));
      const zone = plan
        ? zoneById.get(String(plan.crop_zone_id))
        : undefined;
      const farm = zone ? farmById.get(String(zone.farm_id)) : undefined;
      const employee = harvest.harvested_by
        ? employeeById.get(String(harvest.harvested_by))
        : undefined;
      return { harvest, plan, zone, farm, employee };
    });
  }, [cropPlans, cropZones, employees, farms, harvests]);

  const visibleRecords = useMemo(() => {
    const filtered = records.filter(
      ({ farm }) =>
        selectedFarmId === "all" ||
        String(farm?.id ?? "") === selectedFarmId,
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
        dateTimestamp(right.harvest.harvest_date) -
        dateTimestamp(left.harvest.harvest_date);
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
            Harvest History
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Browse harvest records across all farms and crop plans.
          </p>
        </div>
        <Link
          to="/admin/farm/crop-planning"
          className="inline-flex items-center gap-2 self-start rounded-lg border border-[#076935] px-3 py-2 text-sm font-semibold text-[#076935] hover:bg-emerald-50 sm:self-auto"
        >
          <CalendarDays size={16} />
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
              <h2 className="font-bold text-gray-900">All harvest records</h2>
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
            Loading harvest history…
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
              No harvest records found
            </p>
            <p className="mt-1 text-sm text-gray-500">
              {selectedFarmId === "all"
                ? "Harvest records will appear here when they are recorded."
                : "Try selecting another farm."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Harvest date</th>
                  <th className="px-4 py-3 font-semibold">Crop</th>
                  <th className="px-4 py-3 font-semibold">Farm &amp; zone</th>
                  <th className="px-4 py-3 font-semibold">Harvest quantity</th>
                  <th className="px-4 py-3 font-semibold">Yield</th>
                  <th className="px-4 py-3 font-semibold">Quality</th>
                  <th className="px-4 py-3 font-semibold">Harvested by</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {visibleRecords.map(({ harvest, plan, zone, farm, employee }) => (
                  <tr key={harvest.id} className="hover:bg-gray-50/70">
                    <td className="whitespace-nowrap px-4 py-4 text-gray-700">
                      {formatDate(harvest.harvest_date)}
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-semibold text-gray-900">
                        {plan?.crop_name || "Crop plan unavailable"}
                      </p>
                      {plan?.crop_variety && (
                        <p className="mt-1 text-xs text-gray-500">
                          {plan.crop_variety}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-medium text-gray-800">
                        {farm?.farm_name || "Farm unavailable"}
                      </p>
                      <p className="mt-1 text-xs text-gray-500">
                        {zone?.zone_name || "Zone unavailable"}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-gray-700">
                      {harvest.harvest_quantity ?? "—"}{" "}
                      {harvest.yield_unit || ""}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-gray-700">
                      {harvest.harvested_yield ?? "—"}{" "}
                      {harvest.harvest_unit || ""}
                    </td>
                    <td className="px-4 py-4 text-gray-700">
                      {harvest.quality || harvest.harvest_quality || "—"}
                    </td>
                    <td className="px-4 py-4 text-gray-700">
                      {employee?.fullname || "—"}
                    </td>
                    <td className="px-4 py-4">
                      <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold capitalize text-emerald-800 ring-1 ring-inset ring-emerald-200">
                        {harvest.status || "harvested"}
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
