import { useState } from "react";
import type { ChangeEvent } from "react";
import { Download, FileSpreadsheet, Loader2, Upload } from "lucide-react";
import { toast } from "sonner";
import Modal from "../../../components/ui/Modal";
import { apiPost } from "../../../api/client";
import type { Employee } from "./EmployeeProfiles";
import type { ImportRow, RowResult } from "./employeeImport";

interface Props {
  employees: Employee[];
  departments: string[];
  onClose: () => void;
  onImported: () => Promise<void>;
}

const statusLabels: Record<RowResult["status"], [string, string]> = {
  new: ["New", "bg-emerald-100 text-emerald-800"],
  exists: ["Skipped", "bg-gray-100 text-gray-700"],
  problem: ["Problem", "bg-rose-100 text-rose-800"],
};

const errorText = (error: unknown) =>
  error instanceof Error ? error.message : "Something went wrong. Please try again.";

async function sendRows(rows: ImportRow[], dryRun: boolean): Promise<RowResult[]> {
  if (rows.length === 0) return [];
  const response = await apiPost<{ data: Omit<RowResult, "name">[] }>(
    "/api/employees/import",
    { employees: rows, dry_run: dryRun },
  );
  return response.data.map((result, index) => ({ ...result, name: rows[index].fullname }));
}

/** Imports employees from a spreadsheet after showing what will happen. */
export default function EmployeeImportModal({
  employees,
  departments,
  onClose,
  onImported,
}: Props) {
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [results, setResults] = useState<RowResult[]>([]);
  const [fileError, setFileError] = useState("");
  const [busy, setBusy] = useState<"template" | "check" | "import" | null>(null);

  const newRows = results.filter((result) => result.status === "new");
  const newDepartments = results.flatMap((result) => result.new_department ?? []);
  const count = (status: RowResult["status"]) =>
    results.filter((result) => result.status === status).length;

  const downloadTemplate = async () => {
    setBusy("template");
    try {
      const { createEmployeeTemplate } = await import("./employeeImport");
      const url = URL.createObjectURL(createEmployeeTemplate(employees, departments));
      const link = document.createElement("a");
      link.href = url;
      link.download = "kainafresh_employee_import_template.xlsx";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(null);
    }
  };

  const chooseFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Lets the same file be chosen again after it was corrected.
    event.target.value = "";
    if (!file) return;
    setFileName(file.name);
    setFileError("");
    setResults([]);
    setRows([]);
    setBusy("check");
    try {
      const { readEmployeeFile } = await import("./employeeImport");
      const read = await readEmployeeFile(file);
      const checked = await sendRows(read.rows, true);
      setRows(read.rows);
      setResults([...read.problems, ...checked].sort((a, b) => a.row - b.row));
    } catch (error) {
      setFileError(errorText(error));
    } finally {
      setBusy(null);
    }
  };

  const importRows = async () => {
    setBusy("import");
    try {
      const accepted = new Set(newRows.map((result) => result.row));
      const saved = await sendRows(
        rows.filter((row) => accepted.has(row.row)),
        false,
      );
      const imported = saved.filter((result) => result.status === "new").length;
      await onImported();
      if (imported < saved.length) {
        setRows([]);
        setResults(saved.filter((result) => result.status !== "new"));
        toast.warning(`${imported} imported. ${saved.length - imported} could not be imported.`);
        return;
      }
      toast.success(`${imported} employee${imported === 1 ? "" : "s"} imported.`);
      onClose();
    } catch (error) {
      toast.error(errorText(error));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal
      open
      onClose={busy === "import" ? () => {} : onClose}
      size="lg"
      title="Import Employees"
    >
      <div className="space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="flex items-center gap-2 text-amber-900">
            <FileSpreadsheet size={16} className="shrink-0 text-[#F39927]" />
            {employees.length > 0
              ? "The template shows one of your employees as an example, with their real details. The import skips that row."
              : "Fill in the template, then choose the file below."}
          </p>
          <button
            type="button"
            onClick={() => void downloadTemplate()}
            disabled={busy !== null}
            className="inline-flex items-center gap-1.5 font-bold text-[#076935] hover:underline disabled:opacity-50"
          >
            <Download size={14} /> Download template (.xlsx)
          </button>
        </div>

        <label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-[#076935]/30 bg-[#F4FAF7] p-6 text-center transition focus-within:border-[#076935] hover:border-[#076935]">
          <input
            type="file"
            accept=".xlsx,.csv"
            onChange={(event) => void chooseFile(event)}
            disabled={busy !== null}
            className="sr-only"
          />
          <span className="flex size-12 items-center justify-center rounded-full bg-[#076935]/10 text-[#076935]">
            {busy === "check" ? (
              <Loader2 size={22} className="animate-spin" />
            ) : (
              <Upload size={22} />
            )}
          </span>
          <span className="text-sm font-bold text-gray-900">
            {fileName || "Choose an Excel or CSV file"}
          </span>
          <span className="text-gray-500">
            .xlsx or .csv, up to 500 employees. Nothing is saved until you confirm.
          </span>
        </label>

        {fileError && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-rose-800">
            {fileError}
          </p>
        )}

        {results.length > 0 && (
          <div>
            <p className="font-bold text-gray-900">
              {count("new")} new, {count("exists")} already registered, {count("problem")} with a
              problem
            </p>
            {count("problem") > 0 && (
              <p className="mt-1 text-gray-600">
                Rows with a problem are not imported. Correct them in the file and choose it again.
              </p>
            )}
            {newDepartments.length > 0 && (
              <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
                <strong>
                  {newDepartments.length === 1
                    ? "This department does not exist yet and will be created: "
                    : "These departments do not exist yet and will be created: "}
                </strong>
                {newDepartments.join(", ")}. Check the spelling first.
              </p>
            )}
            <div className="mt-2 max-h-72 overflow-auto rounded-xl border border-gray-200">
              <table className="w-full text-left">
                <thead className="sticky top-0 bg-gray-50 font-bold text-gray-700">
                  <tr>
                    <th className="px-3 py-2">Row</th>
                    <th className="px-3 py-2">Employee</th>
                    <th className="px-3 py-2">Result</th>
                    <th className="px-3 py-2">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {results.map((result) => {
                    const [label, color] = statusLabels[result.status];
                    return (
                      <tr key={result.row}>
                        <td className="px-3 py-2 text-gray-500">{result.row}</td>
                        <td className="px-3 py-2 font-semibold text-gray-900">
                          {result.name || "—"}
                        </td>
                        <td className="px-3 py-2">
                          <span className={`rounded-full px-2 py-0.5 font-bold ${color}`}>
                            {label}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-gray-700">{result.message}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 border-t pt-3">
          <button
            type="button"
            onClick={onClose}
            disabled={busy === "import"}
            className="rounded-md border border-gray-300 px-4 py-2 font-semibold text-gray-600 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => void importRows()}
            disabled={busy !== null || rows.length === 0 || newRows.length === 0}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#076935] px-4 py-2 font-bold text-white hover:bg-[#055028] disabled:opacity-50"
          >
            {busy === "import" && <Loader2 size={14} className="animate-spin" />}
            {newRows.length > 0
              ? `Import ${newRows.length} employee${newRows.length === 1 ? "" : "s"}`
              : "Import"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
