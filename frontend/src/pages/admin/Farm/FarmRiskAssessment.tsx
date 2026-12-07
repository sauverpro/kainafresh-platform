import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  CalendarDays,
  CirclePlus,
  ClipboardList,
  Eye,
  Filter,
  LoaderCircle,
  Pencil,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { apiDelete, apiGet, apiPost, apiPut } from "../../../api/client";
import Modal from "../../../components/ui/Modal";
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

interface RiskAssessmentRecord {
  id: number | string;
  farm_id: number | string;
  risk_area: string;
  risk_type: string;
  risk_description: string;
  root_causes?: string | null;
  likelihood: number | string;
  severity: number | string;
  risk_score: number | string;
  ranking: RiskRanking;
  status: RiskStatus;
  mitigation_measures?: string | null;
  responsible_person?: string | null;
  review_date?: string | null;
}

interface RiskForm {
  farm_id: string;
  risk_area: string;
  risk_type: string;
  risk_description: string;
  root_causes: string;
  likelihood: string;
  severity: string;
  status: RiskStatus;
  mitigation_measures: string;
  responsible_person: string;
  review_date: string;
}

interface RiskFilters {
  ranking: string;
  status: string;
  area: string;
}

type RiskRanking = "Critical" | "High" | "Medium" | "Low";
type RiskStatus = "Open" | "In Progress" | "Mitigated" | "Closed";

const riskAreaTypes: Record<string, string[]> = {
  "Water Sources & Irrigation": [
    "Drought / water shortage",
    "Irrigation system failure",
    "Water contamination",
    "Water access conflict",
  ],
  "Weather & Climate": [
    "Drought / heat stress",
    "Flooding",
    "Frost",
    "Storm / wind damage",
    "Unseasonal rainfall",
  ],
  "Crops & Production": [
    "Crop failure",
    "Poor germination",
    "Low yield",
    "Planting delay",
  ],
  "Pests & Diseases": [
    "Pest infestation",
    "Crop disease",
    "Weed infestation",
    "Disease outbreak",
  ],
  "Soil & Land": [
    "Soil erosion",
    "Declining soil fertility",
    "Land degradation",
    "Soil contamination",
  ],
  "Equipment & Infrastructure": [
    "Equipment breakdown",
    "Storage failure",
    "Infrastructure damage",
    "Power interruption",
  ],
  "Labor & Safety": [
    "Labor shortage",
    "Worker injury",
    "Chemical exposure",
    "Insufficient training",
  ],
  "Financial & Market": [
    "Price volatility",
    "Input cost increase",
    "Cash flow shortage",
    "Buyer default",
  ],
  "Post-harvest & Storage": [
    "Post-harvest losses",
    "Product spoilage",
    "Transport disruption",
    "Pest damage in storage",
  ],
  "Livestock & Animal Health": [
    "Animal disease",
    "Feed shortage",
    "Water shortage",
    "Predator attack",
  ],
  "Regulatory & Compliance": [
    "Permit or compliance issue",
    "Chemical use non-compliance",
    "Land access dispute",
    "Market standard rejection",
  ],
};

const riskRankings: RiskRanking[] = ["Critical", "High", "Medium", "Low"];
const riskStatuses: RiskStatus[] = ["Open", "In Progress", "Mitigated", "Closed"];
const fieldClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-800 outline-none transition focus:border-[#076935] focus:ring-2 focus:ring-emerald-100 disabled:cursor-not-allowed disabled:bg-gray-100";

function createRiskForm(farmId = ""): RiskForm {
  return {
    farm_id: farmId,
    risk_area: "",
    risk_type: "",
    risk_description: "",
    root_causes: "",
    likelihood: "1",
    severity: "1",
    status: "Open",
    mitigation_measures: "",
    responsible_person: "",
    review_date: "",
  };
}

function numberValue(value: number | string | null | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function scoreRanking(score: number): RiskRanking {
  if (score >= 16) return "Critical";
  if (score >= 10) return "High";
  if (score >= 5) return "Medium";
  return "Low";
}

function rankingClass(ranking: RiskRanking): string {
  switch (ranking) {
    case "Critical":
      return "bg-red-100 text-red-800";
    case "High":
      return "bg-amber-100 text-amber-800";
    case "Medium":
      return "bg-sky-100 text-sky-800";
    case "Low":
      return "bg-emerald-100 text-emerald-800";
  }
}

function statusClass(status: RiskStatus): string {
  if (status === "Mitigated" || status === "Closed") {
    return "bg-emerald-100 text-emerald-800";
  }
  if (status === "In Progress") {
    return "bg-amber-100 text-amber-800";
  }
  return "bg-red-100 text-red-800";
}

function formatDate(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(`${value.slice(0, 10)}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, {
        year: "numeric",
        month: "short",
        day: "2-digit",
      });
}

function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block text-sm font-medium text-gray-700 ${className}`}>
      {label}
      {children}
    </label>
  );
}

export default function FarmRiskAssessment() {
  usePageTitle("risk-assessment", "Risk Assessment");

  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [assessments, setAssessments] = useState<RiskAssessmentRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedFarmId, setSelectedFarmId] = useState("all");
  const [filters, setFilters] = useState<RiskFilters>({
    ranking: "",
    status: "",
    area: "",
  });
  const [appliedFilters, setAppliedFilters] = useState<RiskFilters>({
    ranking: "",
    status: "",
    area: "",
  });
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | string | null>(null);
  const [form, setForm] = useState<RiskForm>(createRiskForm);
  const [viewedAssessment, setViewedAssessment] =
    useState<RiskAssessmentRecord | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [farmResponse, assessmentResponse] = await Promise.all([
        apiGet<ApiResponse<FarmRecord[]>>("/api/farms"),
        apiGet<ApiResponse<RiskAssessmentRecord[]>>(
          "/api/farm-risk-assessments",
        ),
      ]);
      if (
        !farmResponse.success ||
        !Array.isArray(farmResponse.data) ||
        !assessmentResponse.success ||
        !Array.isArray(assessmentResponse.data)
      ) {
        throw new Error(
          assessmentResponse.message ||
            farmResponse.message ||
            "Risk assessment records could not be loaded.",
        );
      }

      setFarms(farmResponse.data);
      setAssessments(assessmentResponse.data);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "The request failed.";
      setLoadError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const farmById = useMemo(
    () => new Map(farms.map((farm) => [String(farm.id), farm])),
    [farms],
  );

  const farmAssessments = useMemo(
    () =>
      assessments.filter(
        (assessment) =>
          selectedFarmId === "all" ||
          String(assessment.farm_id) === selectedFarmId,
      ),
    [assessments, selectedFarmId],
  );

  const visibleAssessments = useMemo(
    () =>
      farmAssessments
        .filter(
          (assessment) =>
            !appliedFilters.ranking ||
            assessment.ranking === appliedFilters.ranking,
        )
        .filter(
          (assessment) =>
            !appliedFilters.status ||
            assessment.status === appliedFilters.status,
        )
        .filter(
          (assessment) =>
            !appliedFilters.area ||
            assessment.risk_area === appliedFilters.area,
        )
        .sort(
          (left, right) =>
            numberValue(right.risk_score) - numberValue(left.risk_score),
        ),
    [appliedFilters, farmAssessments],
  );

  const riskScore =
    numberValue(form.likelihood) * numberValue(form.severity);
  const riskRanking = scoreRanking(riskScore);
  const typeOptions = form.risk_area ? riskAreaTypes[form.risk_area] || [] : [];

  const stats = [
    {
      label: "Total Risks",
      value: farmAssessments.length,
      color: "text-gray-900",
    },
    ...riskRankings.map((ranking) => ({
      label: ranking,
      value: farmAssessments.filter(
        (assessment) => assessment.ranking === ranking,
      ).length,
      color:
        ranking === "Critical"
          ? "text-red-600"
          : ranking === "High"
            ? "text-amber-600"
            : ranking === "Medium"
              ? "text-sky-600"
              : "text-emerald-700",
    })),
    {
      label: "Mitigated",
      value: farmAssessments.filter(
        (assessment) => assessment.status === "Mitigated",
      ).length,
      color: "text-emerald-700",
    },
  ];

  const openNewForm = () => {
    setEditingId(null);
    setForm(
      createRiskForm(selectedFarmId === "all" ? "" : selectedFarmId),
    );
    setIsFormOpen(true);
  };

  const openEditForm = (assessment: RiskAssessmentRecord) => {
    setEditingId(assessment.id);
    setForm({
      farm_id: String(assessment.farm_id),
      risk_area: assessment.risk_area,
      risk_type: assessment.risk_type,
      risk_description: assessment.risk_description,
      root_causes: assessment.root_causes || "",
      likelihood: String(assessment.likelihood),
      severity: String(assessment.severity),
      status: assessment.status,
      mitigation_measures: assessment.mitigation_measures || "",
      responsible_person: assessment.responsible_person || "",
      review_date: assessment.review_date?.slice(0, 10) || "",
    });
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingId(null);
    setForm(createRiskForm());
  };

  const saveAssessment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSaving(true);
    try {
      const payload = {
        ...form,
        farm_id: Number(form.farm_id),
        likelihood: Number(form.likelihood),
        severity: Number(form.severity),
        review_date: form.review_date || null,
      };
      const response = editingId
        ? await apiPut<ApiResponse<RiskAssessmentRecord>>(
            `/api/farm-risk-assessments/${editingId}`,
            payload,
          )
        : await apiPost<ApiResponse<RiskAssessmentRecord>>(
            "/api/farm-risk-assessments",
            payload,
          );
      if (!response.success || !response.data) {
        throw new Error(
          response.message || "Risk assessment could not be saved.",
        );
      }
      toast.success(
        editingId
          ? "Risk assessment updated."
          : "Risk assessment created.",
      );
      closeForm();
      await loadData();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "The request failed.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const deleteAssessment = async (assessment: RiskAssessmentRecord) => {
    if (
      !window.confirm(
        `Delete the "${assessment.risk_type}" risk assessment? This cannot be undone.`,
      )
    ) {
      return;
    }

    try {
      const response = await apiDelete<ApiResponse<never>>(
        `/api/farm-risk-assessments/${assessment.id}`,
      );
      if (!response.success) {
        throw new Error(
          response.message || "Risk assessment could not be deleted.",
        );
      }
      toast.success("Risk assessment deleted.");
      await loadData();
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "The request failed.",
      );
    }
  };

  const clearFilters = () => {
    const emptyFilters = { ranking: "", status: "", area: "" };
    setFilters(emptyFilters);
    setAppliedFilters(emptyFilters);
    setSelectedFarmId("all");
  };

  const formFooter = (
    <div className="flex flex-wrap justify-end gap-2">
      <button
        type="button"
        onClick={closeForm}
        disabled={isSaving}
        className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-60"
      >
        Cancel
      </button>
      <button
        type="submit"
        form="risk-assessment-form"
        disabled={isSaving || farms.length === 0}
        className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#055028] disabled:cursor-not-allowed disabled:opacity-60"
      >
        {isSaving && <LoaderCircle size={16} className="animate-spin" />}
        {editingId ? "Save Changes" : "Save Assessment"}
      </button>
    </div>
  );

  return (
    <div className="space-y-6 p-4 md:p-6">
      <header className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#076935]">
            Farm management
          </p>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">
            Risk Assessment
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Identify, evaluate, and mitigate farm risks.
          </p>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <Field label="Farm">
            <select
              value={selectedFarmId}
              onChange={(event) => setSelectedFarmId(event.target.value)}
              className={`${fieldClass} min-w-52`}
            >
              <option value="all">All farms</option>
              {farms.map((farm) => (
                <option key={farm.id} value={String(farm.id)}>
                  {farm.farm_name}
                </option>
              ))}
            </select>
          </Field>
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-bold text-white transition hover:bg-[#055028]"
          >
            <CirclePlus size={17} />
            Add Risk Assessment
          </button>
        </div>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-6">
        {stats.map((stat) => (
          <article
            key={stat.label}
            className="rounded-xl border border-gray-100 bg-white p-4 text-center shadow-sm"
          >
            <p className={`text-3xl font-bold ${stat.color}`}>{stat.value}</p>
            <p className="mt-1 text-sm font-medium text-gray-600">
              {stat.label}
            </p>
          </article>
        ))}
      </section>

      <section className="rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
        <div className="grid grid-cols-1 items-end gap-3 md:grid-cols-2 xl:grid-cols-5">
          <Field label="Risk Ranking">
            <select
              value={filters.ranking}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  ranking: event.target.value,
                }))
              }
              className={fieldClass}
            >
              <option value="">All Rankings</option>
              {riskRankings.map((ranking) => (
                <option key={ranking} value={ranking}>
                  {ranking}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Status">
            <select
              value={filters.status}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  status: event.target.value,
                }))
              }
              className={fieldClass}
            >
              <option value="">All Statuses</option>
              {riskStatuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Risk Area">
            <select
              value={filters.area}
              onChange={(event) =>
                setFilters((current) => ({
                  ...current,
                  area: event.target.value,
                }))
              }
              className={fieldClass}
            >
              <option value="">All Areas</option>
              {Object.keys(riskAreaTypes).map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </Field>
          <button
            type="button"
            onClick={() => setAppliedFilters(filters)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#055028]"
          >
            <Filter size={16} />
            Filter
          </button>
          <button
            type="button"
            onClick={clearFilters}
            className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Clear
          </button>
        </div>
      </section>

      <section className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
        {isLoading ? (
          <div className="flex min-h-56 items-center justify-center gap-2 text-sm text-gray-500">
            <LoaderCircle size={20} className="animate-spin text-[#076935]" />
            Loading risk assessments…
          </div>
        ) : loadError ? (
          <div className="flex min-h-56 flex-col items-center justify-center gap-3 p-6 text-center">
            <p className="text-sm text-red-700">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadData()}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Retry
            </button>
          </div>
        ) : visibleAssessments.length === 0 ? (
          <div className="p-12 text-center">
            <ClipboardList className="mx-auto text-gray-300" size={34} />
            <p className="mt-3 text-sm font-semibold text-gray-700">
              No risk assessments found
            </p>
            <p className="mt-1 text-sm text-gray-500">
              Add a risk assessment for a farm or adjust the filters.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1120px] text-left text-sm">
              <thead className="bg-gray-50 text-xs font-semibold text-gray-600">
                <tr>
                  <th className="px-4 py-3">Risk</th>
                  <th className="px-4 py-3">Area / Type</th>
                  <th className="px-4 py-3">Farm</th>
                  <th className="px-4 py-3 text-center">Score</th>
                  <th className="px-4 py-3">Ranking</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Responsible</th>
                  <th className="px-4 py-3">Review Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {visibleAssessments.map((assessment) => (
                  <tr key={assessment.id} className="hover:bg-gray-50/70">
                    <td className="max-w-xs px-4 py-4">
                      <p className="font-semibold text-gray-900">
                        {assessment.risk_type}
                      </p>
                      <p className="mt-1 line-clamp-2 text-xs text-gray-500">
                        {assessment.risk_description}
                      </p>
                    </td>
                    <td className="px-4 py-4">
                      <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-700">
                        {assessment.risk_area}
                      </span>
                      <p className="mt-2 text-xs text-gray-500">
                        {assessment.risk_type}
                      </p>
                    </td>
                    <td className="px-4 py-4 font-medium text-gray-800">
                      {farmById.get(String(assessment.farm_id))?.farm_name ||
                        "Farm unavailable"}
                    </td>
                    <td className="px-4 py-4 text-center">
                      <span
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold text-white ${
                          assessment.ranking === "Critical"
                            ? "bg-red-600"
                            : assessment.ranking === "High"
                              ? "bg-amber-500"
                              : assessment.ranking === "Medium"
                                ? "bg-sky-500"
                                : "bg-emerald-600"
                        }`}
                      >
                        {assessment.risk_score}
                      </span>
                      <p className="mt-1 whitespace-nowrap text-xs text-gray-500">
                        L{assessment.likelihood}×S{assessment.severity}
                      </p>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-bold ${rankingClass(assessment.ranking)}`}
                      >
                        {assessment.ranking}
                      </span>
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusClass(assessment.status)}`}
                      >
                        {assessment.status}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-gray-700">
                      {assessment.responsible_person || "—"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-gray-700">
                      {formatDate(assessment.review_date)}
                    </td>
                    <td className="px-4 py-4 text-right">
                      <div className="inline-flex gap-1">
                        <button
                          type="button"
                          onClick={() => setViewedAssessment(assessment)}
                          aria-label="View risk assessment"
                          className="rounded-lg p-2 text-sky-600 hover:bg-sky-50"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditForm(assessment)}
                          aria-label="Edit risk assessment"
                          className="rounded-lg p-2 text-gray-500 hover:bg-emerald-50 hover:text-[#076935]"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteAssessment(assessment)}
                          aria-label="Delete risk assessment"
                          className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 size={16} />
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
        open={isFormOpen}
        onClose={closeForm}
        title={
          <span className="inline-flex items-center gap-2">
            <ShieldAlert size={20} />
            {editingId ? "Edit Risk Assessment" : "Add Risk Assessment"}
          </span>
        }
        size="xl"
        footer={formFooter}
      >
        <form
          id="risk-assessment-form"
          onSubmit={(event) => void saveAssessment(event)}
          className="grid grid-cols-1 gap-4 sm:grid-cols-4"
        >
          <Field label="Farm *" className="sm:col-span-2">
            <select
              required
              value={form.farm_id}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  farm_id: event.target.value,
                }))
              }
              className={fieldClass}
            >
              <option value="">Select farm…</option>
              {farms.map((farm) => (
                <option key={farm.id} value={String(farm.id)}>
                  {farm.farm_name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Risk Area *">
            <select
              required
              value={form.risk_area}
              onChange={(event) => {
                const riskArea = event.target.value;
                setForm((current) => ({
                  ...current,
                  risk_area: riskArea,
                  risk_type: "",
                }));
              }}
              className={fieldClass}
            >
              <option value="">Select area…</option>
              {Object.keys(riskAreaTypes).map((area) => (
                <option key={area} value={area}>
                  {area}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Risk Type *">
            <select
              required
              disabled={!form.risk_area}
              value={form.risk_type}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  risk_type: event.target.value,
                }))
              }
              className={fieldClass}
            >
              <option value="">
                {form.risk_area ? "Select risk type…" : "Select area first…"}
              </option>
              {typeOptions.map((riskType) => (
                <option key={riskType} value={riskType}>
                  {riskType}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Risk Description *" className="sm:col-span-4">
            <textarea
              required
              rows={3}
              value={form.risk_description}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  risk_description: event.target.value,
                }))
              }
              className={fieldClass}
            />
          </Field>
          <Field label="Root Causes" className="sm:col-span-4">
            <textarea
              rows={3}
              value={form.root_causes}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  root_causes: event.target.value,
                }))
              }
              className={fieldClass}
            />
          </Field>
          <Field label="Likelihood (1–5) *">
            <input
              required
              type="number"
              min="1"
              max="5"
              step="1"
              value={form.likelihood}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  likelihood: event.target.value,
                }))
              }
              className={fieldClass}
            />
            <span className="mt-1 block text-xs text-gray-500">
              1 = Rare, 5 = Almost certain
            </span>
          </Field>
          <Field label="Severity (1–5) *">
            <input
              required
              type="number"
              min="1"
              max="5"
              step="1"
              value={form.severity}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  severity: event.target.value,
                }))
              }
              className={fieldClass}
            />
            <span className="mt-1 block text-xs text-gray-500">
              1 = Negligible, 5 = Catastrophic
            </span>
          </Field>
          <div className="block text-sm font-medium text-gray-700">
            Risk Score
            <div className="mt-1 flex min-h-11 items-center justify-center rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 font-bold text-gray-900">
              {riskScore}
            </div>
            <p
              className={`mt-1 text-xs font-semibold ${
                riskRanking === "Critical"
                  ? "text-red-700"
                  : riskRanking === "High"
                    ? "text-amber-700"
                    : riskRanking === "Medium"
                      ? "text-sky-700"
                      : "text-emerald-700"
              }`}
              aria-live="polite"
            >
              {riskRanking} Risk
            </p>
          </div>
          <Field label="Status *">
            <select
              required
              value={form.status}
              onChange={(event) => {
                const status = riskStatuses.find(
                  (candidate) => candidate === event.target.value,
                );
                if (status) {
                  setForm((current) => ({ ...current, status }));
                }
              }}
              className={fieldClass}
            >
              {riskStatuses.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Mitigation Measures" className="sm:col-span-4">
            <textarea
              rows={3}
              value={form.mitigation_measures}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  mitigation_measures: event.target.value,
                }))
              }
              className={fieldClass}
            />
          </Field>
          <Field label="Responsible Person" className="sm:col-span-2">
            <input
              value={form.responsible_person}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  responsible_person: event.target.value,
                }))
              }
              className={fieldClass}
            />
          </Field>
          <Field label="Review Date" className="sm:col-span-2">
            <input
              type="date"
              value={form.review_date}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  review_date: event.target.value,
                }))
              }
              className={fieldClass}
            />
          </Field>
        </form>
        {farms.length === 0 && (
          <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
            Create a farm before adding risk assessments.
          </p>
        )}
      </Modal>

      <Modal
        open={viewedAssessment !== null}
        onClose={() => setViewedAssessment(null)}
        title={viewedAssessment?.risk_type || "Risk Assessment"}
        size="lg"
        footer={
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setViewedAssessment(null)}
              className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Close
            </button>
            {viewedAssessment && (
              <button
                type="button"
                onClick={() => {
                  openEditForm(viewedAssessment);
                  setViewedAssessment(null);
                }}
                className="rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#055028]"
              >
                Edit Assessment
              </button>
            )}
          </div>
        }
      >
        {viewedAssessment && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${rankingClass(viewedAssessment.ranking)}`}
              >
                {viewedAssessment.ranking} · Score {viewedAssessment.risk_score}
              </span>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${statusClass(viewedAssessment.status)}`}
              >
                {viewedAssessment.status}
              </span>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <p className="text-xs font-semibold uppercase text-gray-500">
                  Farm
                </p>
                <p className="mt-1 font-medium text-gray-900">
                  {farmById.get(String(viewedAssessment.farm_id))?.farm_name ||
                    "Farm unavailable"}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-gray-500">
                  Risk Area
                </p>
                <p className="mt-1 font-medium text-gray-900">
                  {viewedAssessment.risk_area}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-gray-500">
                  Likelihood × Severity
                </p>
                <p className="mt-1 font-medium text-gray-900">
                  {viewedAssessment.likelihood} × {viewedAssessment.severity}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase text-gray-500">
                  Review Date
                </p>
                <p className="mt-1 inline-flex items-center gap-1.5 font-medium text-gray-900">
                  <CalendarDays size={15} />
                  {formatDate(viewedAssessment.review_date)}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs font-semibold uppercase text-gray-500">
                  Risk Description
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm text-gray-800">
                  {viewedAssessment.risk_description}
                </p>
              </div>
              {viewedAssessment.root_causes && (
                <div className="sm:col-span-2">
                  <p className="text-xs font-semibold uppercase text-gray-500">
                    Root Causes
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-gray-800">
                    {viewedAssessment.root_causes}
                  </p>
                </div>
              )}
              {viewedAssessment.mitigation_measures && (
                <div className="sm:col-span-2">
                  <p className="text-xs font-semibold uppercase text-gray-500">
                    Mitigation Measures
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-gray-800">
                    {viewedAssessment.mitigation_measures}
                  </p>
                </div>
              )}
              <div>
                <p className="text-xs font-semibold uppercase text-gray-500">
                  Responsible Person
                </p>
                <p className="mt-1 font-medium text-gray-900">
                  {viewedAssessment.responsible_person || "—"}
                </p>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
