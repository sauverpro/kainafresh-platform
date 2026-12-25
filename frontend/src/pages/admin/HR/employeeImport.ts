import type { Employee } from "./EmployeeProfiles";
import {
  CONTRACT_STATUS_TO_BACKEND,
  EMPLOYMENT_TYPE_TO_BACKEND,
  RELATIONSHIPS,
} from "./employeeOptions";
import { createXlsx, type SheetCell } from "./xlsxWriter";

type CellValue = string | number | boolean | Date | null | undefined;

export interface ImportRow {
  row: number;
  fullname: string;
  [field: string]: string | number;
}

export interface RowResult {
  row: number;
  name: string;
  status: "new" | "exists" | "problem";
  message: string;
  /** Set on the first row of a department that does not exist yet. */
  new_department?: string;
}

interface Column {
  header: string;
  /** Field sent to the API. First and last name are joined into `fullname`. */
  field: string;
  required?: boolean;
  /** Other headers that are accepted. */
  aliases?: string[];
  kind?: "date" | "amount" | "phone" | "nid";
  /** Labels to choose from, with the value the API stores. */
  options?: Record<string, string>;
  help: string;
  example: (employee: Employee) => string | number | null | undefined;
}

const COLUMNS: Column[] = [
  {
    header: "First Name",
    field: "first_name",
    required: true,
    help: "Required",
    example: (employee) => employee.first_name,
  },
  {
    header: "Last Name",
    field: "last_name",
    required: true,
    help: "Required",
    example: (employee) => employee.last_name,
  },
  {
    header: "National ID",
    field: "nid",
    required: true,
    kind: "nid",
    help: "Required. Keep the cell as text, because Excel changes long numbers",
    example: (employee) => employee.nid,
  },
  {
    header: "Phone Number",
    field: "phone",
    required: true,
    aliases: ["Phone"],
    kind: "phone",
    help: "Required",
    example: (employee) => employee.phone,
  },
  {
    header: "Email",
    field: "email",
    aliases: ["Email Address"],
    help: "Leave empty to create first.last@kainafresh.rw",
    example: (employee) => employee.email,
  },
  {
    header: "Department",
    field: "department",
    help: "Type an existing department (listed below) or a new one, which the import creates",
    example: (employee) => employee.department,
  },
  {
    header: "Job Title",
    field: "job_title",
    help: "Optional",
    example: (employee) => employee.job_title,
  },
  {
    header: "Employment Type",
    field: "employment_type",
    aliases: ["Contract Type"],
    options: EMPLOYMENT_TYPE_TO_BACKEND,
    help: "Choose from the list. Empty means Full-Time Permanent",
    example: (employee) => employee.employment_type,
  },
  {
    header: "Contract ID",
    field: "contract_ref",
    help: "Optional",
    example: (employee) => employee.contract_id,
  },
  {
    header: "Contract Start Date",
    field: "date_hired",
    aliases: ["Hire Date", "Date Hired"],
    kind: "date",
    help: "Year-month-day, such as 2026-02-28",
    example: (employee) => employee.contract_start_date,
  },
  {
    header: "Contract End Date",
    field: "contract_end_date",
    kind: "date",
    help: "Year-month-day. Leave empty for permanent staff",
    example: (employee) => employee.contract_end_date,
  },
  {
    header: "Contract Status",
    field: "contract_status",
    options: CONTRACT_STATUS_TO_BACKEND,
    help: "Choose from the list. Empty means Active",
    example: (employee) => employee.contract_status,
  },
  {
    header: "Monthly Salary (RWF)",
    field: "salary_rwf",
    aliases: ["Salary RWF", "Monthly Salary", "Salary"],
    kind: "amount",
    help: "Numbers only",
    example: (employee) => employee.salary_rwf,
  },
  {
    header: "Location",
    field: "address",
    help: "Optional",
    example: (employee) => employee.location,
  },
  {
    header: "Emergency Contact Name",
    field: "emergency_person_name",
    help: "Optional",
    example: (employee) => employee.emergency_contact.name,
  },
  {
    header: "Emergency Contact Relationship",
    field: "emergency_relationship",
    options: Object.fromEntries(RELATIONSHIPS.map((item) => [item, item])),
    help: "Choose from the list",
    example: (employee) => employee.emergency_contact.relationship,
  },
  {
    header: "Emergency Contact Phone",
    field: "emergency_phone_number",
    kind: "phone",
    help: "Optional",
    example: (employee) => employee.emergency_contact.phone,
  },
  {
    header: "Employee Number",
    field: "emp_number",
    help: "Leave empty for new employees to create it",
    example: (employee) => employee.code,
  },
];

const simplify = (text: string) => text.toLowerCase().replace(/[^a-z]/g, "");

/** Reads the text of a CSV file, including quoted cells and ";" separators. */
function parseCsv(text: string): string[][] {
  const firstLine = text.split(/\r?\n/, 1)[0];
  const separator = [",", ";", "\t"].reduce((best, candidate) =>
    firstLine.split(candidate).length > firstLine.split(best).length ? candidate : best,
  );
  const rows: string[][] = [[]];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const character = text[i];
    if (quoted) {
      if (character !== '"') cell += character;
      else if (text[i + 1] === '"') {
        cell += '"';
        i += 1;
      } else quoted = false;
    } else if (character === '"' && cell === "") quoted = true;
    else if (character === separator) {
      rows[rows.length - 1].push(cell);
      cell = "";
    } else if (character === "\n") {
      rows[rows.length - 1].push(cell);
      cell = "";
      rows.push([]);
    } else if (character !== "\r") cell += character;
  }
  rows[rows.length - 1].push(cell);
  return rows;
}

async function readCells(file: File): Promise<CellValue[][]> {
  if (/\.csv$/i.test(file.name)) {
    const bytes = await file.arrayBuffer();
    const text = new TextDecoder("utf-8").decode(bytes);
    // Older Excel versions save CSV files in Windows-1252.
    return parseCsv(text.includes("\uFFFD") ? new TextDecoder("windows-1252").decode(bytes) : text);
  }
  if (!/\.xlsx$/i.test(file.name)) {
    throw new Error("Choose an .xlsx or .csv file. Save an older .xls file as .xlsx first.");
  }
  const { readSheet } = await import("read-excel-file/universal-single-thread");
  try {
    return (await readSheet(await file.arrayBuffer())) as CellValue[][];
  } catch {
    throw new Error("The file could not be read. Check that it is an Excel workbook.");
  }
}

/** The value to send for a cell; throws an Error that explains a problem. */
function cellValue(column: Column, value: CellValue): string | number {
  if (value instanceof Date) {
    if (column.kind !== "date") {
      throw new Error(`${column.header} contains a date.`);
    }
    return value.toISOString().slice(0, 10);
  }
  const text = value == null ? "" : String(value).trim();
  if (text === "") return "";

  if (column.options) {
    const match = Object.keys(column.options).find(
      (label) => simplify(label) === simplify(text),
    );
    if (!match) {
      throw new Error(
        `${column.header} "${text}" is not one of: ${Object.keys(column.options).join(", ")}.`,
      );
    }
    return column.options[match];
  }
  if (column.kind === "date") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      throw new Error(`${column.header} "${text}" must be written like 2026-02-28.`);
    }
    return text;
  }
  if (column.kind === "amount") {
    const amount = Number(text.replace(/[\s,]/g, ""));
    if (!Number.isFinite(amount) || amount < 0) {
      throw new Error(`${column.header} "${text}" is not an amount.`);
    }
    return amount;
  }
  // Excel keeps only 15 digits of a number, so longer ones are already wrong.
  if (
    column.kind === "nid" &&
    ((typeof value === "number" && value >= 1e15) || /^\d[.,]?\d*e\+?\d+$/i.test(text))
  ) {
    throw new Error(
      "Excel changed the National ID. Format the cell as text and type the number again.",
    );
  }
  // A phone number typed as a number loses its first zero.
  if (column.kind === "phone" && /^7\d{8}$/.test(text)) return `0${text}`;
  return text;
}

/** Reads the employees in a spreadsheet, with the rows that have a problem. */
export async function readEmployeeFile(
  file: File,
): Promise<{ rows: ImportRow[]; problems: RowResult[] }> {
  const cells = await readCells(file);
  const headerIndex = cells.findIndex((row) =>
    row.some((cell) => typeof cell === "string" && simplify(cell) === "firstname"),
  );
  if (headerIndex < 0) {
    throw new Error('No "First Name" column was found. Use the template to fill in employees.');
  }
  const headers = cells[headerIndex].map((cell) => simplify(String(cell ?? "")));
  const positions = COLUMNS.map((column) => ({
    column,
    index: headers.findIndex((header) =>
      [column.header, ...(column.aliases ?? [])].some((name) => simplify(name) === header),
    ),
  }));
  const missing = positions.filter(({ column, index }) => column.required && index < 0);
  if (missing.length > 0) {
    throw new Error(
      `Missing columns: ${missing.map(({ column }) => column.header).join(", ")}. Use the template.`,
    );
  }

  const rows: ImportRow[] = [];
  const problems: RowResult[] = [];
  cells.slice(headerIndex + 1).forEach((cellsOfRow, offset) => {
    if (cellsOfRow.every((cell) => cell == null || String(cell).trim() === "")) return;
    const row = headerIndex + offset + 2;
    const data: Record<string, string | number> = {};
    const messages: string[] = [];
    positions.forEach(({ column, index }) => {
      if (index < 0) return;
      try {
        const value = cellValue(column, cellsOfRow[index]);
        if (value !== "") data[column.field] = value;
        else if (column.required) messages.push(`${column.header} is missing.`);
      } catch (error) {
        messages.push((error as Error).message);
      }
    });
    const { first_name: first = "", last_name: last = "", ...fields } = data;
    const fullname = `${first} ${last}`.trim();
    if (messages.length > 0) {
      problems.push({ row, name: fullname, status: "problem", message: messages.join(" ") });
    } else {
      rows.push({ ...fields, row, fullname });
    }
  });
  if (rows.length + problems.length === 0) {
    throw new Error("The file has no employees under the column headers.");
  }
  return { rows, problems };
}

/** The employee with the most details filled in, to use as the example. */
function bestExample(employees: Employee[]): Employee | undefined {
  const filled = (employee: Employee) =>
    COLUMNS.filter((column) => column.example(employee)).length;
  return [...employees].sort((a, b) => filled(b) - filled(a))[0];
}

/** An Excel template with one registered employee as the example row. */
export function createEmployeeTemplate(employees: Employee[], departments: string[]): Blob {
  const example = bestExample(employees);
  const rows: SheetCell[][] = [
    COLUMNS.map((column) => ({
      value: column.required ? `${column.header} *` : column.header,
      style: "header",
    })),
  ];
  if (example) {
    rows.push(
      COLUMNS.map((column) => ({
        value:
          // Employees without a department show a stand-in name on the page.
          column.field === "department" && !departments.includes(example.department)
            ? ""
            : (column.example(example) ?? ""),
        style: column.kind === "date" ? "exampleDate" : "example",
      })),
    );
  }

  const guide: SheetCell[][] = [
    [
      {
        value: example
          ? "Row 2 of the Employees sheet is an example. That employee is already registered, so the import skips it. Add new employees from row 3."
          : "Add employees from row 2 of the Employees sheet.",
      },
    ],
    [],
    [
      { value: "Column", style: "header" },
      { value: "How to fill it in", style: "header" },
    ],
    ...COLUMNS.map((column) => [{ value: column.header }, { value: column.help }]),
    [],
    [{ value: "Existing departments", style: "header" }],
    ...departments.map((department): SheetCell[] => [{ value: department }]),
  ];

  return createXlsx([
    {
      name: "Employees",
      rows,
      columns: COLUMNS.map((column) => ({
        width: Math.max(column.header.length + 5, column.kind === "nid" ? 22 : 18),
        style: column.kind === "date" ? "date" : column.kind === "amount" ? "number" : "text",
        choices: column.options && Object.keys(column.options),
      })),
      freezeHeader: true,
    },
    { name: "How to fill in", rows: guide, columns: [{ width: 34 }, { width: 70 }] },
  ]);
}
