/** 経過入力（複数時点）の日付・年齢・貼り付けの処理。 */
export interface Row {
  id: number;
  date: string; // YYYY-MM-DD
  height: string;
  weight: string;
}

export function parsePositive(s: string): number | null {
  const n = Number(s.trim());
  return s.trim() !== "" && Number.isFinite(n) && n > 0 ? n : null;
}

/** SDS 計算用の年齢（日数 ÷ 365.25）。 */
export function decimalAge(birth: string, date: string): number {
  return (new Date(date).getTime() - new Date(birth).getTime()) / (365.25 * 24 * 60 * 60 * 1000);
}

/** 表示用の暦年齢。測定日が生年月日より前なら "—"。 */
export function ageLabel(birth: string, date: string): string {
  const [y1, m1, d1] = birth.split("-").map(Number);
  const [y2, m2, d2] = date.split("-").map(Number);
  const months = (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0);
  return months < 0 ? "—" : `${Math.floor(months / 12)}歳${months % 12}か月`;
}

function toIsoDate(s: string): string | null {
  const m = s.trim().match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?/);
  if (!m) return null;
  const iso = `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  const d = new Date(iso);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(iso) ? iso : null;
}

export type Measure2 = "height" | "weight";

/**
 * 複数行を読む。Excel のコピー（タブ区切り、空欄可）、カンマ区切り、空白区切りに対応。
 * 列は「測定日・身長・体重」。見出し行に 身長／体重 があれば、その列と順番に従う。
 * 「測定日・値」の2列で見出しもないときは身長か体重か決められないので、
 * needsColumn を返し、呼び出し側が single を指定して読み直す。
 * 読めない行は skipped に行番号を返す。
 */
export function parsePasted(
  text: string,
  single?: Measure2
): { rows: Omit<Row, "id">[]; skipped: number[]; needsColumn: boolean } {
  const rows: Omit<Row, "id">[] = [];
  const skipped: number[] = [];
  let header: Measure2[] = [];
  let needsColumn = false;

  text.split(/\r?\n/).forEach((line, i) => {
    if (line.trim() === "") return;
    const cells = (line.includes("\t") ? line.split("\t") : line.trim().split(/\s*,\s*|\s+/)).map((c) => c.trim());
    const [rawDate = "", first = "", second = "", ...rest] = cells;
    const date = toIsoDate(rawDate);

    if (!date && /身長|体重/.test(line)) {
      header = cells.flatMap<Measure2>((c) => (c.includes("身長") ? ["height"] : c.includes("体重") ? ["weight"] : []));
      return;
    }

    const value = { height: "", weight: "" };
    if (cells.length === 2) {
      const column = header.length === 1 ? header[0] : header.length === 0 ? single : undefined;
      if (column) value[column] = first;
      else if (header.length === 0 && date && parsePositive(first) !== null) needsColumn = true;
    } else {
      const [a, b]: Measure2[] = header[0] === "weight" ? ["weight", "height"] : ["height", "weight"];
      value[a] = first;
      value[b] = second;
    }

    const valid = [value.height, value.weight].every((v) => v === "" || parsePositive(v) !== null);
    const extra = rest.some((c) => c !== "");
    if (date && valid && !extra && (value.height !== "" || value.weight !== "")) rows.push({ date, ...value });
    else skipped.push(i + 1);
  });
  return { rows, skipped, needsColumn };
}
