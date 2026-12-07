import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import {
  AlertTriangle,
  Bug,
  CalendarDays,
  ChevronDown,
  ClipboardCheck,
  Droplet,
  Eye,
  LoaderCircle,
  Pencil,
  Plus,
  ShieldCheck,
  Sprout,
} from "lucide-react";
import { toast } from "sonner";
import { apiGet, apiPost, apiPut } from "../../../api/client";
import { usePageTitle } from "../../../hooks/usePageTitle";
import Modal from "../../../components/ui/Modal";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../../../components/ui/dropdown-menu";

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

interface PestRecord {
  id: number | string;
  farm_id: number | string;
  crop_zone_id: number | string;
  crop_plan_id: number | string;
  pest_name: string;
  pest_type?: string | null;
  pest_severity?: string | null;
  reported_by?: number | string | null;
  affected_area?: number | string | null;
  date_reported: string;
  location?: string | null;
  pest_control_notes?: string | null;
  status?: string | null;
}

interface TreatmentRecord {
  id: number | string;
  farm_pest_id: number | string;
  farm_id: number | string;
  treatment_used: number | string;
  treated_by: number | string;
  treatment_date: string;
  treatment_notes?: string | null;
  dosage_used?: number | string | null;
  dosage_unit?: string | null;
  treatment_effectiveness?: string | null;
  next_treatment_date?: string | null;
  status?: string | null;
}

interface EvaluationRecord {
  id: number | string;
  farm_pest_id: number | string;
  farm_id: number | string;
  evaluated_by: number | string;
  evaluation_date: string;
  treatment_effectiveness?: string | null;
  current_pest_severity?: string | null;
  followup_required?: boolean | number | string | null;
  followup_date?: string | null;
  evaluation_notes?: string | null;
  status?: string | null;
}

interface PestForm {
  farm_id: string;
  crop_zone_id: string;
  crop_plan_id: string;
  pest_name: string;
  pest_type: string;
  pest_severity: string;
  reported_by: string;
  affected_area: string;
  date_reported: string;
  location: string;
  pest_control_notes: string;
  status: string;
}

interface TreatmentForm {
  treated_by: string;
  treatment_used: string;
  application_method: string;
  treatment_date: string;
  treatment_notes: string;
  dosage_used: string;
  dosage_unit: string;
  treatment_effectiveness: string;
  treatment_cost: string;
  weather_conditions: string;
  next_treatment_date: string;
  status: string;
}

interface EvaluationForm {
  evaluated_by: string;
  evaluation_date: string;
  treatment_effectiveness: string;
  current_pest_severity: string;
  followup_required: boolean;
  followup_date: string;
  evaluation_notes: string;
  status: string;
}

// interface PestListItem {
//   pest: PestRecord;
//   farm?: FarmRecord;
//   zone?: CropZoneRecord;
//   plan?: CropPlanRecord;
//   reporter?: EmployeeRecord;
//   treatment?: TreatmentRecord;
//   evaluation?: EvaluationRecord;
//   input?: FarmInputRecord;
//   currentSeverity: string;
// }

type RecordAction = "treatment" | "evaluation";

const pestTypeOptions = [
  "Insect Pest",
  "Disease",
  "Weed",
  "Nematode",
  "Other",
];
const severityOptions = ["low", "moderate", "high", "critical"];
const pestStatusOptions = ["active", "monitoring", "controlled", "resolved"];
const effectivenessOptions = [
  "Not evaluated",
  "Effective",
  "Partially effective",
  "Ineffective",
];
const inputClass =
  "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 outline-none focus:border-[#076935] disabled:cursor-not-allowed disabled:bg-gray-50";

function todayDate(): string {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The request failed.";
}

function normalized(value?: string | null): string {
  return (value || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function numberValue(value: number | string | null | undefined): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function dateTimestamp(value?: string | null): number {
  if (!value) return 0;
  const timestamp = new Date(`${value.slice(0, 10)}T00:00:00`).getTime();
  return Number.isNaN(timestamp) ? 0 : timestamp;
}

function daysFromToday(value?: string | null): number | null {
  if (!value) return null;
  const timestamp = dateTimestamp(value);
  if (!timestamp) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((timestamp - today.getTime()) / 86_400_000);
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

function createPestForm(): PestForm {
  return {
    farm_id: "",
    crop_zone_id: "",
    crop_plan_id: "",
    pest_name: "",
    pest_type: "Insect Pest",
    pest_severity: "low",
    reported_by: "",
    affected_area: "",
    date_reported: todayDate(),
    location: "",
    pest_control_notes: "",
    status: "active",
  };
}

function createTreatmentForm(): TreatmentForm {
  return {
    treated_by: "",
    treatment_used: "",
    application_method: "",
    treatment_date: todayDate(),
    treatment_notes: "",
    dosage_used: "",
    dosage_unit: "",
    treatment_effectiveness: "Not evaluated",
    treatment_cost: "",
    weather_conditions: "",
    next_treatment_date: "",
    status: "active",
  };
}

function createEvaluationForm(): EvaluationForm {
  return {
    evaluated_by: "",
    evaluation_date: todayDate(),
    treatment_effectiveness: "Not evaluated",
    current_pest_severity: "low",
    followup_required: false,
    followup_date: "",
    evaluation_notes: "",
    status: "completed",
  };
}

function dateIsDueWithin(value: string | null | undefined, days: number): boolean {
  const distance = daysFromToday(value);
  return distance != null && distance <= days;
}

function pestStatusClass(status: string): string {
  if (status === "controlled" || status === "resolved") {
    return "bg-emerald-50 text-emerald-800 ring-emerald-200";
  }
  if (status === "active") {
    return "bg-gray-100 text-gray-700 ring-gray-200";
  }
  if (status === "monitoring") {
    return "bg-amber-50 text-amber-800 ring-amber-200";
  }
  return "bg-gray-100 text-gray-700 ring-gray-200";
}

function severityClass(severity: string): string {
  switch (normalized(severity)) {
    case "critical":
      return "bg-red-50 text-red-700 ring-red-200";
    case "high":
      return "bg-orange-50 text-orange-800 ring-orange-200";
    case "moderate":
      return "bg-amber-50 text-amber-800 ring-amber-200";
    default:
      return "bg-emerald-50 text-emerald-800 ring-emerald-200";
  }
}

function isFollowupRequired(value: EvaluationRecord["followup_required"]): boolean {
  return value === true || value === 1 || value === "1";
}

function displayLabel(value: string): string {
  return value
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export default function PestDiseaseManagement() {
  usePageTitle("pest-disease", "Pest & Disease");

  const [farms, setFarms] = useState<FarmRecord[]>([]);
  const [cropZones, setCropZones] = useState<CropZoneRecord[]>([]);
  const [cropPlans, setCropPlans] = useState<CropPlanRecord[]>([]);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([]);
  const [farmInputs, setFarmInputs] = useState<FarmInputRecord[]>([]);
  const [pests, setPests] = useState<PestRecord[]>([]);
  const [treatments, setTreatments] = useState<TreatmentRecord[]>([]);
  const [evaluations, setEvaluations] = useState<EvaluationRecord[]>([]);
  const [selectedFarmId, setSelectedFarmId] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isPestModalOpen, setIsPestModalOpen] = useState(false);
  const [editingPestId, setEditingPestId] = useState<number | string | null>(
    null,
  );
  const [pestForm, setPestForm] = useState<PestForm>(createPestForm);
  const [isSavingPest, setIsSavingPest] = useState(false);

  const [treatmentTarget, setTreatmentTarget] = useState<PestRecord | null>(
    null,
  );
  const [treatmentForm, setTreatmentForm] =
    useState<TreatmentForm>(createTreatmentForm);
  const [isSavingTreatment, setIsSavingTreatment] = useState(false);

  const [evaluationTarget, setEvaluationTarget] = useState<PestRecord | null>(
    null,
  );
  const [evaluationForm, setEvaluationForm] =
    useState<EvaluationForm>(createEvaluationForm);
  const [isSavingEvaluation, setIsSavingEvaluation] = useState(false);

  const [pendingAction, setPendingAction] = useState<RecordAction | null>(null);
  const [selectedPestId, setSelectedPestId] = useState("");

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [
        farmResponse,
        zoneResponse,
        planResponse,
        employeeResponse,
        inputResponse,
        pestResponse,
        treatmentResponse,
        evaluationResponse,
      ] = await Promise.all([
        apiGet<ApiResponse<FarmRecord[]>>("/api/farms"),
        apiGet<ApiResponse<CropZoneRecord[]>>("/api/crop-zones"),
        apiGet<ApiResponse<CropPlanRecord[]>>("/api/crop-plans"),
        apiGet<ApiResponse<EmployeeRecord[]>>("/api/employees"),
        apiGet<ApiResponse<FarmInputRecord[]>>("/api/farm-inputs"),
        apiGet<ApiResponse<PestRecord[]>>("/api/farm-pests"),
        apiGet<ApiResponse<TreatmentRecord[]>>("/api/farm-pest-treatments"),
        apiGet<ApiResponse<EvaluationRecord[]>>("/api/farm-pest-evaluations"),
      ]);
      if (
        !farmResponse.success ||
        !Array.isArray(farmResponse.data) ||
        !zoneResponse.success ||
        !Array.isArray(zoneResponse.data) ||
        !planResponse.success ||
        !Array.isArray(planResponse.data) ||
        !employeeResponse.success ||
        !Array.isArray(employeeResponse.data) ||
        !inputResponse.success ||
        !Array.isArray(inputResponse.data) ||
        !pestResponse.success ||
        !Array.isArray(pestResponse.data) ||
        !treatmentResponse.success ||
        !Array.isArray(treatmentResponse.data) ||
        !evaluationResponse.success ||
        !Array.isArray(evaluationResponse.data)
      ) {
        throw new Error("Pest, treatment, and evaluation records could not be loaded.");
      }

      setFarms(farmResponse.data);
      setCropZones(zoneResponse.data);
      setCropPlans(planResponse.data);
      setEmployees(employeeResponse.data);
      setFarmInputs(inputResponse.data);
      setPests(pestResponse.data);
      setTreatments(treatmentResponse.data);
      setEvaluations(evaluationResponse.data);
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

  const refreshFarmInputs = useCallback(async () => {
    try {
      const response =
        await apiGet<ApiResponse<FarmInputRecord[]>>("/api/farm-inputs");
      if (!response.success || !Array.isArray(response.data)) {
        throw new Error("Farm input balances could not be refreshed.");
      }
      setFarmInputs(response.data);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }, []);

  const pestItems = useMemo(() => {
    const farmsById = new Map(farms.map((farm) => [String(farm.id), farm]));
    const zonesById = new Map(
      cropZones.map((zone) => [String(zone.id), zone]),
    );
    const plansById = new Map(
      cropPlans.map((plan) => [String(plan.id), plan]),
    );
    const employeesById = new Map(
      employees.map((employee) => [String(employee.id), employee]),
    );
    const inputsById = new Map(
      farmInputs.map((input) => [String(input.id), input]),
    );
    const latestTreatments = new Map<string, TreatmentRecord>();
    for (const treatment of treatments) {
      const key = String(treatment.farm_pest_id);
      const existing = latestTreatments.get(key);
      if (
        !existing ||
        dateTimestamp(treatment.treatment_date) >
          dateTimestamp(existing.treatment_date) ||
        (dateTimestamp(treatment.treatment_date) ===
          dateTimestamp(existing.treatment_date) &&
          Number(treatment.id) > Number(existing.id))
      ) {
        latestTreatments.set(key, treatment);
      }
    }
    const latestEvaluations = new Map<string, EvaluationRecord>();
    for (const evaluation of evaluations) {
      const key = String(evaluation.farm_pest_id);
      const existing = latestEvaluations.get(key);
      if (
        !existing ||
        dateTimestamp(evaluation.evaluation_date) >
          dateTimestamp(existing.evaluation_date) ||
        (dateTimestamp(evaluation.evaluation_date) ===
          dateTimestamp(existing.evaluation_date) &&
          Number(evaluation.id) > Number(existing.id))
      ) {
        latestEvaluations.set(key, evaluation);
      }
    }

    return pests.map((pest) => {
      const plan = plansById.get(String(pest.crop_plan_id));
      const zone =
        zonesById.get(String(pest.crop_zone_id)) ??
        (plan ? zonesById.get(String(plan.crop_zone_id)) : undefined);
      const farm = farmsById.get(String(pest.farm_id));
      const reporter = pest.reported_by
        ? employeesById.get(String(pest.reported_by))
        : undefined;
      const treatment = latestTreatments.get(String(pest.id));
      const evaluation = latestEvaluations.get(String(pest.id));
      const input = treatment
        ? inputsById.get(String(treatment.treatment_used))
        : undefined;
      return {
        pest,
        farm,
        zone,
        plan,
        reporter,
        treatment,
        evaluation,
        input,
        currentSeverity:
          evaluation?.current_pest_severity || pest.pest_severity || "Unknown",
      };
    });
  }, [
    cropPlans,
    cropZones,
    employees,
    evaluations,
    farmInputs,
    farms,
    pests,
    treatments,
  ]);

  const visiblePestItems = useMemo(
    () =>
      pestItems
        .filter(
          (item) =>
            selectedFarmId === "all" ||
            String(item.pest.farm_id) === selectedFarmId,
        )
        .sort(
          (left, right) =>
            dateTimestamp(right.pest.date_reported) -
            dateTimestamp(left.pest.date_reported),
        ),
    [pestItems, selectedFarmId],
  );

  const summaryCounts = useMemo(() => {
    return {
      total: pests.length,
      active: pests.filter((pest) =>
        ["active", "monitoring"].includes(normalized(pest.status)),
      ).length,
      controlled: pests.filter((pest) =>
        ["controlled", "resolved"].includes(normalized(pest.status)),
      ).length,
      critical: pestItems.filter(
        (item) => normalized(item.currentSeverity) === "critical",
      ).length,
      dueMonitoring: pestItems.filter(
        ({ evaluation }) =>
          evaluation &&
          isFollowupRequired(evaluation.followup_required) &&
          dateIsDueWithin(evaluation.followup_date, 7),
      ).length,
      dueTreatment: pestItems.filter(
        ({ treatment }) =>
          treatment &&
          dateIsDueWithin(treatment.next_treatment_date, 14) &&
          !["completed", "cancelled"].includes(normalized(treatment.status)),
      ).length,
    };
  }, [pestItems, pests]);

  const availableZones = useMemo(
    () =>
      cropZones.filter(
        (zone) => String(zone.farm_id) === pestForm.farm_id,
      ),
    [cropZones, pestForm.farm_id],
  );
  const availablePlans = useMemo(
    () =>
      cropPlans.filter(
        (plan) => String(plan.crop_zone_id) === pestForm.crop_zone_id,
      ),
    [cropPlans, pestForm.crop_zone_id],
  );
  const pestTypeFormOptions = [
    ...new Set([pestForm.pest_type, ...pestTypeOptions].filter(Boolean)),
  ];
  const pestSeverityFormOptions = [
    ...new Set([pestForm.pest_severity, ...severityOptions].filter(Boolean)),
  ];
  const selectedTreatmentInput = farmInputs.find(
    (input) => String(input.id) === treatmentForm.treatment_used,
  );
  const availableTreatmentInputs = farmInputs.filter(
    (input) =>
      String(input.farm_id) === String(treatmentTarget?.farm_id ?? ""),
  );

  const openNewPestForm = () => {
    setEditingPestId(null);
    setPestForm(createPestForm());
    setIsPestModalOpen(true);
  };

  const openEditPestForm = (pest: PestRecord) => {
    setEditingPestId(pest.id);
    setPestForm({
      farm_id: String(pest.farm_id),
      crop_zone_id: String(pest.crop_zone_id),
      crop_plan_id: String(pest.crop_plan_id),
      pest_name: pest.pest_name,
      pest_type: pest.pest_type || "Other",
      pest_severity: normalized(pest.pest_severity) || "low",
      reported_by: pest.reported_by == null ? "" : String(pest.reported_by),
      affected_area:
        pest.affected_area == null ? "" : String(pest.affected_area),
      date_reported: pest.date_reported.slice(0, 10),
      location: pest.location || "",
      pest_control_notes: pest.pest_control_notes || "",
      status: pest.status || "active",
    });
    setIsPestModalOpen(true);
  };

  const closePestForm = () => {
    setIsPestModalOpen(false);
    setEditingPestId(null);
    setPestForm(createPestForm());
  };

  const openTreatmentForm = (pest: PestRecord) => {
    setTreatmentTarget(pest);
    setTreatmentForm(createTreatmentForm());
  };

  const openEvaluationForm = (pest: PestRecord) => {
    setEvaluationTarget(pest);
    setEvaluationForm(createEvaluationForm());
  };

  const openRecordSelector = (action: RecordAction) => {
    if (pests.length === 0) {
      toast.error("Report a pest or disease before recording follow-up activity.");
      return;
    }
    setSelectedPestId(String(pests[0].id));
    setPendingAction(action);
  };

  const continueSelectedAction = () => {
    const pest = pests.find((item) => String(item.id) === selectedPestId);
    if (!pest || !pendingAction) {
      toast.error("Choose a pest or disease record.");
      return;
    }
    const action = pendingAction;
    setPendingAction(null);
    if (action === "treatment") {
      openTreatmentForm(pest);
    } else {
      openEvaluationForm(pest);
    }
  };

  const savePest = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const selectedZone = cropZones.find(
      (zone) =>
        String(zone.id) === pestForm.crop_zone_id &&
        String(zone.farm_id) === pestForm.farm_id,
    );
    const selectedPlan = cropPlans.find(
      (plan) =>
        String(plan.id) === pestForm.crop_plan_id &&
        String(plan.crop_zone_id) === pestForm.crop_zone_id,
    );
    const affectedArea = pestForm.affected_area.trim()
      ? Number(pestForm.affected_area)
      : null;
    if (!selectedZone || !selectedPlan) {
      toast.error("Choose a farm, its crop zone, and a crop plan in that zone.");
      return;
    }
    if (
      affectedArea != null &&
      (!Number.isFinite(affectedArea) || affectedArea < 0)
    ) {
      toast.error("Affected area must be a non-negative number.");
      return;
    }

    const payload = {
      farm_id: Number(pestForm.farm_id),
      crop_zone_id: Number(pestForm.crop_zone_id),
      crop_plan_id: Number(pestForm.crop_plan_id),
      pest_name: pestForm.pest_name.trim(),
      pest_type: pestForm.pest_type,
      pest_severity: pestForm.pest_severity,
      reported_by: pestForm.reported_by
        ? Number(pestForm.reported_by)
        : null,
      affected_area: affectedArea,
      date_reported: pestForm.date_reported,
      location: pestForm.location.trim() || null,
      pest_control_notes: pestForm.pest_control_notes.trim(),
      status: pestForm.status,
    };

    try {
      setIsSavingPest(true);
      const response = editingPestId
        ? await apiPut<ApiResponse<PestRecord>>(
            `/api/farm-pests/${editingPestId}`,
            payload,
          )
        : await apiPost<ApiResponse<PestRecord>>("/api/farm-pests", payload);
      if (!response.success || !response.data) {
        throw new Error(response.message || "The pest report could not be saved.");
      }
      setPests((current) =>
        editingPestId
          ? current.map((pest) =>
              String(pest.id) === String(editingPestId)
                ? response.data!
                : pest,
            )
          : [response.data!, ...current],
      );
      toast.success(
        editingPestId
          ? "Pest report updated successfully."
          : "Pest or disease reported successfully.",
      );
      closePestForm();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSavingPest(false);
    }
  };

  const saveTreatment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!treatmentTarget || !selectedTreatmentInput) {
      toast.error("Select a treatment input from this farm.");
      return;
    }
    const quantity = Number(treatmentForm.dosage_used);
    const availableStock = numberValue(selectedTreatmentInput.current_stock);
    if (!Number.isFinite(quantity) || quantity <= 0) {
      toast.error("Enter a treatment quantity greater than zero.");
      return;
    }
    if (quantity > availableStock) {
      toast.error("Treatment quantity exceeds available input stock.");
      return;
    }
    if (!selectedTreatmentInput.input_unit) {
      toast.error("Set a unit for this farm input before recording treatment.");
      return;
    }
    const treatmentCost = treatmentForm.treatment_cost.trim()
      ? Number(treatmentForm.treatment_cost)
      : null;
    if (
      treatmentCost != null &&
      (!Number.isFinite(treatmentCost) || treatmentCost < 0)
    ) {
      toast.error("Treatment cost must be a non-negative number.");
      return;
    }

    const payload = {
      farm_pest_id: Number(treatmentTarget.id),
      farm_id: Number(treatmentTarget.farm_id),
      treated_by: Number(treatmentForm.treated_by),
      treatment_used: Number(treatmentForm.treatment_used),
      application_method: treatmentForm.application_method.trim(),
      treatment_date: treatmentForm.treatment_date,
      treatment_notes: treatmentForm.treatment_notes.trim() || null,
      dosage_used: quantity,
      dosage_unit: treatmentForm.dosage_unit,
      treatment_effectiveness: treatmentForm.treatment_effectiveness,
      treatment_cost: treatmentCost,
      weather_conditions: treatmentForm.weather_conditions.trim() || null,
      next_treatment_date: treatmentForm.next_treatment_date || null,
      status: treatmentForm.status,
    };

    try {
      setIsSavingTreatment(true);
      const response = await apiPost<ApiResponse<TreatmentRecord>>(
        "/api/farm-pest-treatments",
        payload,
      );
      if (!response.success || !response.data) {
        throw new Error(response.message || "The treatment could not be saved.");
      }
      setTreatments((current) => [response.data!, ...current]);
      toast.success("Treatment recorded and farm-input stock updated.");
      setTreatmentTarget(null);
      await refreshFarmInputs();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSavingTreatment(false);
    }
  };

  const saveEvaluation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!evaluationTarget) return;
    if (evaluationForm.followup_required && !evaluationForm.followup_date) {
      toast.error("Select a follow-up date.");
      return;
    }
    const payload = {
      farm_pest_id: Number(evaluationTarget.id),
      farm_id: Number(evaluationTarget.farm_id),
      evaluated_by: Number(evaluationForm.evaluated_by),
      evaluation_date: evaluationForm.evaluation_date,
      treatment_effectiveness: evaluationForm.treatment_effectiveness,
      current_pest_severity: evaluationForm.current_pest_severity,
      followup_required: evaluationForm.followup_required,
      followup_date: evaluationForm.followup_required
        ? evaluationForm.followup_date
        : null,
      evaluation_notes: evaluationForm.evaluation_notes.trim() || null,
      status: evaluationForm.status,
    };

    try {
      setIsSavingEvaluation(true);
      const response = await apiPost<ApiResponse<EvaluationRecord>>(
        "/api/farm-pest-evaluations",
        payload,
      );
      if (!response.success || !response.data) {
        throw new Error(response.message || "The evaluation could not be saved.");
      }
      setEvaluations((current) => [response.data!, ...current]);
      toast.success("Pest evaluation recorded successfully.");
      setEvaluationTarget(null);
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setIsSavingEvaluation(false);
    }
  };

  const summaryCards = [
    {
      label: "Total Records",
      value: summaryCounts.total,
      icon: Bug,
      tone: "text-[#076935] bg-emerald-50",
    },
    {
      label: "Active Cases",
      value: summaryCounts.active,
      icon: AlertTriangle,
      tone: "text-amber-700 bg-amber-50",
    },
    {
      label: "Controlled",
      value: summaryCounts.controlled,
      icon: ShieldCheck,
      tone: "text-emerald-700 bg-emerald-50",
    },
    {
      label: "Critical Cases",
      value: summaryCounts.critical,
      icon: Sprout,
      tone: "text-red-700 bg-red-50",
    },
    {
      label: "Due Monitoring",
      value: summaryCounts.dueMonitoring,
      icon: Eye,
      tone: "text-blue-700 bg-blue-50",
    },
    {
      label: "Due Treatment",
      value: summaryCounts.dueTreatment,
      icon: Droplet,
      tone: "text-violet-700 bg-violet-50",
    },
  ];

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <div className="flex items-center gap-2 text-sm text-gray-500">
            <Sprout size={16} className="text-[#076935]" />
            Farm management
          </div>
          <h1 className="mt-1 text-2xl font-bold text-gray-900">
            Pest &amp; Disease
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-gray-500">
            Track field reports, treatments, and follow-up evaluations across
            your farms.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openRecordSelector("treatment")}
            disabled={pests.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-[#076935] px-4 py-2.5 text-sm font-semibold text-[#076935] transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Droplet size={17} />
            Record Treatment
          </button>
          <button
            type="button"
            onClick={() => openRecordSelector("evaluation")}
            disabled={pests.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ClipboardCheck size={17} />
            Record Evaluation
          </button>
          <button
            type="button"
            onClick={openNewPestForm}
            className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#05582c]"
          >
            <Plus size={18} />
            Report Pest / Disease
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
        {summaryCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-gray-500 sm:text-sm">
                  {card.label}
                </span>
                <span className={`rounded-lg p-2 ${card.tone}`}>
                  <Icon size={18} />
                </span>
              </div>
              <p className="mt-3 text-2xl font-bold text-gray-900">
                {card.value}
              </p>
            </div>
          );
        })}
      </div>

      {loadError && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-800 sm:flex-row sm:items-center sm:justify-between"
        >
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadData()}
            className="font-semibold underline underline-offset-2"
          >
            Retry
          </button>
        </div>
      )}

      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-gray-200 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-gray-900">
              Pest &amp; disease records
            </h2>
            <p className="mt-0.5 text-sm text-gray-500">
              {visiblePestItems.length}{" "}
              {visiblePestItems.length === 1 ? "record" : "records"}
              {selectedFarmId !== "all" ? " for the selected farm" : ""}
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm text-gray-600">
            <span className="whitespace-nowrap">Farm</span>
            <select
              value={selectedFarmId}
              onChange={(event) => setSelectedFarmId(event.target.value)}
              className="min-w-48 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#076935]"
            >
              <option value="all">All farms</option>
              {farms.map((farm) => (
                <option key={farm.id} value={String(farm.id)}>
                  {farm.farm_name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {isLoading ? (
          <div className="flex min-h-56 items-center justify-center gap-2 text-sm text-gray-500">
            <LoaderCircle size={20} className="animate-spin text-[#076935]" />
            Loading pest and disease records…
          </div>
        ) : visiblePestItems.length === 0 ? (
          <div className="flex min-h-64 flex-col items-center justify-center px-6 text-center">
            <span className="rounded-full bg-emerald-50 p-4 text-[#076935]">
              <Bug size={28} />
            </span>
            <h3 className="mt-4 font-semibold text-gray-900">
              {selectedFarmId === "all"
                ? "No pest or disease reports yet"
                : "No records for this farm"}
            </h3>
            <p className="mt-1 max-w-md text-sm text-gray-500">
              Report a field observation to begin tracking treatment and
              monitoring activity.
            </p>
            <button
              type="button"
              onClick={openNewPestForm}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2 text-sm font-semibold text-white hover:bg-[#05582c]"
            >
              <Plus size={16} />
              Report Pest / Disease
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-[1360px] w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Pest / Disease</th>
                  <th className="px-4 py-3 font-semibold">Farm &amp; location</th>
                  <th className="px-4 py-3 font-semibold">Severity</th>
                  <th className="px-4 py-3 font-semibold">Affected area</th>
                  <th className="px-4 py-3 font-semibold">Reported</th>
                  <th className="px-4 py-3 font-semibold">Latest treatment</th>
                  <th className="px-4 py-3 font-semibold">Evaluation</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {visiblePestItems.map((item) => {
                  const pestStatus = normalized(item.pest.status) || "active";
                  const followupDays = daysFromToday(
                    item.evaluation?.followup_date,
                  );
                  const treatmentDays = daysFromToday(
                    item.treatment?.next_treatment_date,
                  );
                  return (
                    <tr
                      key={item.pest.id}
                      className="align-top transition hover:bg-gray-50/70"
                    >
                      <td className="px-4 py-4">
                        <div className="font-semibold text-gray-900">
                          {item.pest.pest_name}
                        </div>
                        <div className="mt-1 text-xs capitalize text-gray-500">
                          {displayLabel(item.pest.pest_type || "Other")}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-medium text-gray-800">
                          {item.farm?.farm_name || "Farm unavailable"}
                        </div>
                        <div className="mt-1 text-xs text-gray-500">
                          {item.zone?.zone_name || "Zone unavailable"}
                          {item.plan ? ` · ${item.plan.crop_name}` : ""}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${severityClass(item.currentSeverity)}`}
                        >
                          {displayLabel(item.currentSeverity)}
                        </span>
                        {item.evaluation?.current_pest_severity && (
                          <div className="mt-1 text-[11px] text-gray-500">
                            Latest evaluation
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-4 text-gray-700">
                        {item.pest.affected_area == null
                          ? "—"
                          : `${numberValue(item.pest.affected_area).toLocaleString()} ha`}
                      </td>
                      <td className="px-4 py-4">
                        <div className="text-gray-800">
                          {formatDate(item.pest.date_reported)}
                        </div>
                        <div className="mt-1 text-xs text-gray-500">
                          {item.reporter?.fullname || "Reporter not set"}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        {item.treatment ? (
                          <>
                            <div className="font-medium text-gray-800">
                              {item.input?.input_name || "Input unavailable"}
                            </div>
                            <div className="mt-1 text-xs text-gray-500">
                              {numberValue(item.treatment.dosage_used)}{" "}
                              {item.treatment.dosage_unit || ""}
                              {" · "}
                              {formatDate(item.treatment.treatment_date)}
                            </div>
                            {item.treatment.next_treatment_date && (
                              <div
                                className={`mt-1 text-xs ${treatmentDays != null && treatmentDays <= 14 ? "font-medium text-amber-700" : "text-gray-500"}`}
                              >
                                {treatmentDays != null && treatmentDays < 0
                                  ? `Overdue by ${Math.abs(treatmentDays)} days`
                                  : treatmentDays === 0
                                    ? "Next treatment due today"
                                    : `Next treatment ${formatDate(item.treatment.next_treatment_date)}`}
                              </div>
                            )}
                          </>
                        ) : (
                          <span className="text-gray-400">No treatment yet</span>
                        )}
                      </td>
                      <td className="px-4 py-4">
                        <div className="font-medium text-gray-800">
                          {item.evaluation?.treatment_effectiveness ||
                            item.treatment?.treatment_effectiveness ||
                            "Not evaluated"}
                        </div>
                        {item.evaluation && (
                          <div className="mt-1 text-xs text-gray-500">
                            {formatDate(item.evaluation.evaluation_date)}
                          </div>
                        )}
                        {item.evaluation &&
                          isFollowupRequired(
                            item.evaluation.followup_required,
                          ) &&
                          item.evaluation.followup_date && (
                            <div
                              className={`mt-1 text-xs ${followupDays != null && followupDays <= 7 ? "font-medium text-blue-700" : "text-gray-500"}`}
                            >
                              {followupDays != null && followupDays < 0
                                ? `Monitoring overdue by ${Math.abs(followupDays)} days`
                                : followupDays === 0
                                  ? "Monitoring due today"
                                  : `Monitor ${formatDate(item.evaluation.followup_date)}`}
                            </div>
                          )}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ring-1 ring-inset ${pestStatusClass(pestStatus)}`}
                        >
                          {pestStatus.replace(/_/g, " ")}
                        </span>
                      </td>
                      <td className="px-4 py-4 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                            >
                              Actions
                              <ChevronDown size={15} />
                            </button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent
                            align="end"
                            side="bottom"
                            collisionPadding={8}
                            className="max-h-[min(60vh,24rem)] w-52 max-w-[calc(100vw-1rem)] overflow-y-auto"
                          >
                            <DropdownMenuItem
                              onSelect={() => openEditPestForm(item.pest)}
                              className="text-gray-700"
                            >
                              <Pencil size={15} />
                              Edit report
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onSelect={() => openTreatmentForm(item.pest)}
                              className="text-gray-700"
                            >
                              <Droplet size={15} />
                              Record treatment
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onSelect={() => openEvaluationForm(item.pest)}
                              className="text-gray-700"
                            >
                              <ClipboardCheck size={15} />
                              Record evaluation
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

      <Modal
        open={isPestModalOpen}
        onClose={closePestForm}
        title={editingPestId ? "Edit pest / disease report" : "Report pest / disease"}
        size="lg"
      >
        <form onSubmit={savePest} className="space-y-5">
          <p className="text-sm text-gray-500">
            Link each observation to a farm, crop zone, and crop plan.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-medium text-gray-700">
              Farm <span className="text-red-600">*</span>
              <select
                required
                value={pestForm.farm_id}
                onChange={(event) =>
                  setPestForm((current) => ({
                    ...current,
                    farm_id: event.target.value,
                    crop_zone_id: "",
                    crop_plan_id: "",
                  }))
                }
                className={inputClass}
              >
                <option value="">Select farm</option>
                {farms.map((farm) => (
                  <option key={farm.id} value={String(farm.id)}>
                    {farm.farm_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-gray-700">
              Crop zone <span className="text-red-600">*</span>
              <select
                required
                disabled={!pestForm.farm_id}
                value={pestForm.crop_zone_id}
                onChange={(event) =>
                  setPestForm((current) => ({
                    ...current,
                    crop_zone_id: event.target.value,
                    crop_plan_id: "",
                  }))
                }
                className={inputClass}
              >
                <option value="">Select crop zone</option>
                {availableZones.map((zone) => (
                  <option key={zone.id} value={String(zone.id)}>
                    {zone.zone_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-gray-700">
              Crop plan <span className="text-red-600">*</span>
              <select
                required
                disabled={!pestForm.crop_zone_id}
                value={pestForm.crop_plan_id}
                onChange={(event) =>
                  setPestForm((current) => ({
                    ...current,
                    crop_plan_id: event.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="">Select crop plan</option>
                {availablePlans.map((plan) => (
                  <option key={plan.id} value={String(plan.id)}>
                    {plan.crop_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-gray-700">
              Pest or disease name <span className="text-red-600">*</span>
              <input
                required
                maxLength={150}
                value={pestForm.pest_name}
                onChange={(event) =>
                  setPestForm((current) => ({
                    ...current,
                    pest_name: event.target.value,
                  }))
                }
                placeholder="e.g. Fall armyworm"
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-gray-700">
              Type
              <select
                value={pestForm.pest_type}
                onChange={(event) =>
                  setPestForm((current) => ({
                    ...current,
                    pest_type: event.target.value,
                  }))
                }
                className={inputClass}
              >
                {pestTypeFormOptions.map((option) => (
                  <option key={option} value={option}>
                    {displayLabel(option)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-gray-700">
              Severity
              <select
                value={pestForm.pest_severity}
                onChange={(event) =>
                  setPestForm((current) => ({
                    ...current,
                    pest_severity: event.target.value,
                  }))
                }
                className={inputClass}
              >
                {pestSeverityFormOptions.map((option) => (
                  <option key={option} value={option}>
                    {displayLabel(option)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-gray-700">
              Date reported <span className="text-red-600">*</span>
              <input
                required
                type="date"
                value={pestForm.date_reported}
                onChange={(event) =>
                  setPestForm((current) => ({
                    ...current,
                    date_reported: event.target.value,
                  }))
                }
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-gray-700">
              Affected area (ha)
              <input
                type="number"
                min="0"
                step="0.01"
                value={pestForm.affected_area}
                onChange={(event) =>
                  setPestForm((current) => ({
                    ...current,
                    affected_area: event.target.value,
                  }))
                }
                placeholder="Optional"
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-gray-700">
              Reported by
              <select
                value={pestForm.reported_by}
                onChange={(event) =>
                  setPestForm((current) => ({
                    ...current,
                    reported_by: event.target.value,
                  }))
                }
                className={inputClass}
              >
                <option value="">Not specified</option>
                {employees.map((employee) => (
                  <option key={employee.id} value={String(employee.id)}>
                    {employee.fullname}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-gray-700">
              Field location
              <input
                value={pestForm.location}
                onChange={(event) =>
                  setPestForm((current) => ({
                    ...current,
                    location: event.target.value,
                  }))
                }
                placeholder="Block, row, or field reference"
                className={inputClass}
              />
            </label>
            <label className="text-sm font-medium text-gray-700">
              Case status
              <select
                value={pestForm.status}
                onChange={(event) =>
                  setPestForm((current) => ({
                    ...current,
                    status: event.target.value,
                  }))
                }
                className={inputClass}
              >
                {pestStatusOptions.map((option) => (
                  <option key={option} value={option}>
                    {displayLabel(option)}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm font-medium text-gray-700 sm:col-span-2">
              Observation / control notes{" "}
              <span className="text-red-600">*</span>
              <textarea
                required
                rows={3}
                value={pestForm.pest_control_notes}
                onChange={(event) =>
                  setPestForm((current) => ({
                    ...current,
                    pest_control_notes: event.target.value,
                  }))
                }
                placeholder="Describe symptoms, signs, or action already taken"
                className={inputClass}
              />
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={closePestForm}
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingPest}
              className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#05582c] disabled:opacity-60"
            >
              {isSavingPest && (
                <LoaderCircle size={16} className="animate-spin" />
              )}
              {editingPestId ? "Save report" : "Submit report"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(treatmentTarget)}
        onClose={() => setTreatmentTarget(null)}
        title="Record pest treatment"
        size="lg"
      >
        {treatmentTarget && (
          <form onSubmit={saveTreatment} className="space-y-5">
            <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-3 text-sm">
              <div className="font-semibold text-emerald-900">
                {treatmentTarget.pest_name}
              </div>
              <div className="mt-0.5 text-emerald-800">
                {farms.find(
                  (farm) =>
                    String(farm.id) === String(treatmentTarget.farm_id),
                )?.farm_name || "Farm"}
                {" · "}
                {cropPlans.find(
                  (plan) =>
                    String(plan.id) === String(treatmentTarget.crop_plan_id),
                )?.crop_name || "Crop plan"}
              </div>
            </div>
            {availableTreatmentInputs.length === 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                This farm has no inputs available for treatment. Add a farm
                input before recording treatment so the stock ledger stays
                accurate.
              </div>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-gray-700">
                Treatment input <span className="text-red-600">*</span>
                <select
                  required
                  value={treatmentForm.treatment_used}
                  onChange={(event) => {
                    const input = farmInputs.find(
                      (item) => String(item.id) === event.target.value,
                    );
                    setTreatmentForm((current) => ({
                      ...current,
                      treatment_used: event.target.value,
                      dosage_unit: input?.input_unit || "",
                    }));
                  }}
                  className={inputClass}
                >
                  <option value="">Select farm input</option>
                  {availableTreatmentInputs.map((input) => (
                    <option key={input.id} value={String(input.id)}>
                      {input.input_name}
                      {input.input_unit ? ` (${input.input_unit})` : ""}
                    </option>
                  ))}
                </select>
                {selectedTreatmentInput && (
                  <span className="mt-1 block text-xs font-normal text-gray-500">
                    Available stock:{" "}
                    {numberValue(
                      selectedTreatmentInput.current_stock,
                    ).toLocaleString()}{" "}
                    {selectedTreatmentInput.input_unit || ""}
                  </span>
                )}
              </label>
              <label className="text-sm font-medium text-gray-700">
                Applied by <span className="text-red-600">*</span>
                <select
                  required
                  value={treatmentForm.treated_by}
                  onChange={(event) =>
                    setTreatmentForm((current) => ({
                      ...current,
                      treated_by: event.target.value,
                    }))
                  }
                  className={inputClass}
                >
                  <option value="">Select employee</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={String(employee.id)}>
                      {employee.fullname}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium text-gray-700">
                Quantity used <span className="text-red-600">*</span>
                <input
                  required
                  type="number"
                  min="0.001"
                  step="any"
                  value={treatmentForm.dosage_used}
                  onChange={(event) =>
                    setTreatmentForm((current) => ({
                      ...current,
                      dosage_used: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium text-gray-700">
                Unit
                <input
                  readOnly
                  value={treatmentForm.dosage_unit}
                  placeholder="Choose an input first"
                  className={`${inputClass} bg-gray-50`}
                />
              </label>
              <label className="text-sm font-medium text-gray-700">
                Application method <span className="text-red-600">*</span>
                <input
                  required
                  value={treatmentForm.application_method}
                  onChange={(event) =>
                    setTreatmentForm((current) => ({
                      ...current,
                      application_method: event.target.value,
                    }))
                  }
                  placeholder="e.g. foliar spray"
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium text-gray-700">
                Treatment date <span className="text-red-600">*</span>
                <input
                  required
                  type="date"
                  value={treatmentForm.treatment_date}
                  onChange={(event) =>
                    setTreatmentForm((current) => ({
                      ...current,
                      treatment_date: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium text-gray-700">
                Effectiveness
                <select
                  value={treatmentForm.treatment_effectiveness}
                  onChange={(event) =>
                    setTreatmentForm((current) => ({
                      ...current,
                      treatment_effectiveness: event.target.value,
                    }))
                  }
                  className={inputClass}
                >
                  {effectivenessOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium text-gray-700">
                Treatment cost
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={treatmentForm.treatment_cost}
                  onChange={(event) =>
                    setTreatmentForm((current) => ({
                      ...current,
                      treatment_cost: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium text-gray-700">
                Next treatment date
                <input
                  type="date"
                  value={treatmentForm.next_treatment_date}
                  onChange={(event) =>
                    setTreatmentForm((current) => ({
                      ...current,
                      next_treatment_date: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium text-gray-700">
                Record status
                <select
                  value={treatmentForm.status}
                  onChange={(event) =>
                    setTreatmentForm((current) => ({
                      ...current,
                      status: event.target.value,
                    }))
                  }
                  className={inputClass}
                >
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </label>
              <label className="text-sm font-medium text-gray-700 sm:col-span-2">
                Weather conditions
                <input
                  value={treatmentForm.weather_conditions}
                  onChange={(event) =>
                    setTreatmentForm((current) => ({
                      ...current,
                      weather_conditions: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium text-gray-700 sm:col-span-2">
                Treatment notes
                <textarea
                  rows={3}
                  value={treatmentForm.treatment_notes}
                  onChange={(event) =>
                    setTreatmentForm((current) => ({
                      ...current,
                      treatment_notes: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
              <button
                type="button"
                onClick={() => setTreatmentTarget(null)}
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  isSavingTreatment ||
                  availableTreatmentInputs.length === 0 ||
                  !selectedTreatmentInput?.input_unit
                }
                className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#05582c] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSavingTreatment && (
                  <LoaderCircle size={16} className="animate-spin" />
                )}
                Record treatment
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(evaluationTarget)}
        onClose={() => setEvaluationTarget(null)}
        title="Record pest evaluation"
        size="lg"
      >
        {evaluationTarget && (
          <form onSubmit={saveEvaluation} className="space-y-5">
            <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm">
              <div className="font-semibold text-blue-900">
                {evaluationTarget.pest_name}
              </div>
              <div className="mt-0.5 text-blue-800">
                {farms.find(
                  (farm) =>
                    String(farm.id) === String(evaluationTarget.farm_id),
                )?.farm_name || "Farm"}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-medium text-gray-700">
                Evaluated by <span className="text-red-600">*</span>
                <select
                  required
                  value={evaluationForm.evaluated_by}
                  onChange={(event) =>
                    setEvaluationForm((current) => ({
                      ...current,
                      evaluated_by: event.target.value,
                    }))
                  }
                  className={inputClass}
                >
                  <option value="">Select employee</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={String(employee.id)}>
                      {employee.fullname}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium text-gray-700">
                Evaluation date <span className="text-red-600">*</span>
                <input
                  required
                  type="date"
                  value={evaluationForm.evaluation_date}
                  onChange={(event) =>
                    setEvaluationForm((current) => ({
                      ...current,
                      evaluation_date: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </label>
              <label className="text-sm font-medium text-gray-700">
                Current severity
                <select
                  value={evaluationForm.current_pest_severity}
                  onChange={(event) =>
                    setEvaluationForm((current) => ({
                      ...current,
                      current_pest_severity: event.target.value,
                    }))
                  }
                  className={inputClass}
                >
                  {severityOptions.map((option) => (
                    <option key={option} value={option}>
                      {displayLabel(option)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium text-gray-700">
                Treatment effectiveness
                <select
                  value={evaluationForm.treatment_effectiveness}
                  onChange={(event) =>
                    setEvaluationForm((current) => ({
                      ...current,
                      treatment_effectiveness: event.target.value,
                    }))
                  }
                  className={inputClass}
                >
                  {effectivenessOptions.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex items-center gap-2 self-end rounded-lg border border-gray-200 p-3 text-sm font-medium text-gray-700 sm:col-span-2">
                <input
                  type="checkbox"
                  checked={evaluationForm.followup_required}
                  onChange={(event) =>
                    setEvaluationForm((current) => ({
                      ...current,
                      followup_required: event.target.checked,
                      followup_date: event.target.checked
                        ? current.followup_date
                        : "",
                    }))
                  }
                  className="h-4 w-4 rounded border-gray-300 accent-[#076935]"
                />
                Follow-up monitoring is required
              </label>
              {evaluationForm.followup_required && (
                <label className="text-sm font-medium text-gray-700 sm:col-span-2">
                  Follow-up date <span className="text-red-600">*</span>
                  <input
                    required
                    type="date"
                    value={evaluationForm.followup_date}
                    onChange={(event) =>
                      setEvaluationForm((current) => ({
                        ...current,
                        followup_date: event.target.value,
                      }))
                    }
                    className={inputClass}
                  />
                </label>
              )}
              <label className="text-sm font-medium text-gray-700">
                Evaluation status
                <select
                  value={evaluationForm.status}
                  onChange={(event) =>
                    setEvaluationForm((current) => ({
                      ...current,
                      status: event.target.value,
                    }))
                  }
                  className={inputClass}
                >
                  <option value="completed">Completed</option>
                  <option value="follow_up">Follow-up required</option>
                  <option value="monitoring">Monitoring</option>
                </select>
              </label>
              <label className="text-sm font-medium text-gray-700 sm:col-span-2">
                Evaluation notes
                <textarea
                  rows={3}
                  value={evaluationForm.evaluation_notes}
                  onChange={(event) =>
                    setEvaluationForm((current) => ({
                      ...current,
                      evaluation_notes: event.target.value,
                    }))
                  }
                  className={inputClass}
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
              <button
                type="button"
                onClick={() => setEvaluationTarget(null)}
                className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingEvaluation}
                className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#05582c] disabled:opacity-60"
              >
                {isSavingEvaluation && (
                  <LoaderCircle size={16} className="animate-spin" />
                )}
                Record evaluation
              </button>
            </div>
          </form>
        )}
      </Modal>

      <Modal
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        title={
          pendingAction === "treatment"
            ? "Choose a pest for treatment"
            : "Choose a pest for evaluation"
        }
        size="sm"
      >
        <div className="space-y-4">
          <label className="block text-sm font-medium text-gray-700">
            Pest / disease record
            <select
              value={selectedPestId}
              onChange={(event) => setSelectedPestId(event.target.value)}
              className={inputClass}
            >
              {pests.map((pest) => (
                <option key={pest.id} value={String(pest.id)}>
                  {pest.pest_name}
                  {" — "}
                  {farms.find(
                    (farm) => String(farm.id) === String(pest.farm_id),
                  )?.farm_name || "Farm"}
                </option>
              ))}
            </select>
          </label>
          <div className="flex justify-end gap-2 border-t border-gray-100 pt-4">
            <button
              type="button"
              onClick={() => setPendingAction(null)}
              className="rounded-lg border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={continueSelectedAction}
              className="inline-flex items-center gap-2 rounded-lg bg-[#076935] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#05582c]"
            >
              {pendingAction === "treatment" ? (
                <Droplet size={16} />
              ) : (
                <CalendarDays size={16} />
              )}
              Continue
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
