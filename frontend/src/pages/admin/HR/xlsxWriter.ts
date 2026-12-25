import { strToU8, zipSync } from "fflate";

/** Positions match the cell styles in STYLES below. */
const STYLE_IDS = {
  normal: 0,
  header: 1,
  text: 2,
  date: 3,
  number: 4,
  example: 5,
  exampleDate: 6,
} as const;

type Style = keyof typeof STYLE_IDS;

export interface SheetCell {
  /** With a date style, a date written as YYYY-MM-DD. */
  value: string | number;
  style?: Style;
}

interface Sheet {
  name: string;
  rows: SheetCell[][];
  columns: {
    width: number;
    /** Style of the empty cells below the rows. */
    style?: Style;
    /** Values offered in a drop-down list. */
    choices?: string[];
    /** Also accept values that are not in the list. */
    allowOther?: boolean;
  }[];
  freezeHeader?: boolean;
}

const MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
const RELATIONS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE = "http://schemas.openxmlformats.org/package/2006";
const DECLARATION = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const LAST_CHOICE_ROW = 1000;

const STYLES = `${DECLARATION}<styleSheet xmlns="${MAIN}">
<numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy\\-mm\\-dd"/></numFmts>
<fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><i/><sz val="11"/><color rgb="FF6B7280"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF076935"/></patternFill></fill></fills>
<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="7">
<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
<xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/>
<xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="1" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/>
<xf numFmtId="49" fontId="2" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>
<xf numFmtId="164" fontId="2" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1"/>
</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

const escapeXml = (text: string) =>
  text
    .replace(/[^\t\n\r\u0020-\uFFFD\u{10000}-\u{10FFFF}]/gu, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** 0 is A, 25 is Z, 26 is AA. */
const columnName = (index: number): string =>
  (index >= 26 ? columnName(Math.floor(index / 26) - 1) : "") +
  String.fromCharCode(65 + (index % 26));

function cellXml({ value, style = "normal" }: SheetCell, reference: string): string {
  const attributes = `r="${reference}" s="${STYLE_IDS[style]}"`;
  if (value === "") return `<c ${attributes}/>`;
  if (style === "date" || style === "exampleDate") {
    // Excel counts days from 30 December 1899.
    const days = (Date.parse(`${value}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86400000;
    if (Number.isFinite(days)) return `<c ${attributes}><v>${days}</v></c>`;
  }
  if (typeof value === "number") return `<c ${attributes}><v>${value}</v></c>`;
  return `<c ${attributes} t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
}

/** Creates an Excel workbook. Drop-down values are kept in a hidden sheet. */
export function createXlsx(sheets: Sheet[]): Blob {
  const lists: string[][] = [];
  const sheetXml = (sheet: Sheet) => {
    const validations = sheet.columns.flatMap(({ choices, allowOther }, index) => {
      if (!choices?.length) return [];
      const list = columnName(lists.push(choices) - 1);
      const column = columnName(index);
      return `<dataValidation type="list" allowBlank="1" showErrorMessage="${allowOther ? 0 : 1}" errorTitle="Not in the list" error="Choose a value from the list." sqref="${column}2:${column}${LAST_CHOICE_ROW}"><formula1>Lists!$${list}$1:$${list}$${choices.length}</formula1></dataValidation>`;
    });
    const view = sheet.freezeHeader
      ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
      : "";
    const columns = sheet.columns
      .map(
        ({ width, style = "normal" }, index) =>
          `<col min="${index + 1}" max="${index + 1}" width="${width}" style="${STYLE_IDS[style]}" customWidth="1"/>`,
      )
      .join("");
    const rows = sheet.rows
      .map(
        (row, rowIndex) =>
          `<row r="${rowIndex + 1}">${row
            .map((cell, index) => cellXml(cell, `${columnName(index)}${rowIndex + 1}`))
            .join("")}</row>`,
      )
      .join("");
    return `${DECLARATION}<worksheet xmlns="${MAIN}">${view}${columns && `<cols>${columns}</cols>`}<sheetData>${rows}</sheetData>${
      validations.length
        ? `<dataValidations count="${validations.length}">${validations.join("")}</dataValidations>`
        : ""
    }</worksheet>`;
  };

  const pages = sheets.map(sheetXml);
  const names = sheets.map((sheet) => `name="${escapeXml(sheet.name)}"`);
  if (lists.length > 0) {
    const longest = Math.max(...lists.map((list) => list.length));
    pages.push(
      sheetXml({
        name: "Lists",
        columns: [],
        rows: Array.from({ length: longest }, (_, row) =>
          lists.map((list) => ({ value: list[row] ?? "" })),
        ),
      }),
    );
    names.push('name="Lists" state="hidden"');
  }

  const files: Record<string, string> = {
    "[Content_Types].xml": `${DECLARATION}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${pages
      .map(
        (_, index) =>
          `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
      )
      .join("")}</Types>`,
    "_rels/.rels": `${DECLARATION}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${RELATIONS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${DECLARATION}<workbook xmlns="${MAIN}" xmlns:r="${RELATIONS}"><sheets>${names
      .map((name, index) => `<sheet ${name} sheetId="${index + 1}" r:id="rId${index + 1}"/>`)
      .join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${DECLARATION}<Relationships xmlns="${PACKAGE}/relationships">${pages
      .map(
        (_, index) =>
          `<Relationship Id="rId${index + 1}" Type="${RELATIONS}/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`,
      )
      .join("")}<Relationship Id="rIdStyles" Type="${RELATIONS}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": STYLES,
  };
  pages.forEach((page, index) => {
    files[`xl/worksheets/sheet${index + 1}.xml`] = page;
  });
  const archive = zipSync(
    Object.fromEntries(Object.entries(files).map(([path, text]) => [path, strToU8(text)])),
  );
  return new Blob([archive.slice()], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
