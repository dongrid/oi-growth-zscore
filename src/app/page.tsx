"use client";

import { useEffect, useMemo, useState } from "react";
import { Printer } from "lucide-react";
import AppShell from "@/components/AppShell";
import GrowthChart, { type ChartRange, type Point } from "@/components/GrowthChart";
import SeriesInput from "@/components/SeriesInput";
import { ageLabel, decimalAge, parsePositive, type Row } from "@/lib/series";
import {
  getLms,
  calcZScore,
  isAgeInRange,
  AGE_MAX,
  type Sex,
  type OiType,
  type Measure,
} from "@/lib/oiGrowth";
import { OI_TYPE_LABEL } from "@/lib/oiLmsData";

const OI_TYPES: OiType[] = ["I", "IV", "III"];

function zColor(z: number): string {
  const abs = Math.abs(z);
  if (abs <= 1) return "text-emerald-600 dark:text-emerald-400";
  if (abs <= 2) return "text-amber-600 dark:text-amber-400";
  return "text-red-600 dark:text-red-400";
}

function zInterpret(z: number): string {
  if (z < -2) return "低値（−2 SD 未満）";
  if (z < -1) return "やや低値（−2〜−1 SD）";
  if (z <= 1) return "正常範囲（±1 SD 以内）";
  if (z <= 2) return "やや高値（+1〜+2 SD）";
  return "高値（+2 SD 超）";
}

function formatSds(z: number): string {
  return `${z >= 0 ? "+" : ""}${z.toFixed(2)}`;
}

const inputCls =
  "w-full rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-100 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500";

export default function Home() {
  const [oiType, setOiType] = useState<OiType>("I");
  const [sex, setSex] = useState<Sex>("male");
  const [ageMode, setAgeMode] = useState<"simple" | "series">("simple");
  const [ageYear, setAgeYear] = useState<number>(5);
  const [ageMonth, setAgeMonth] = useState<number>(0);
  const [heightInput, setHeightInput] = useState<string>("");
  const [weightInput, setWeightInput] = useState<string>("");
  const [chartRange, setChartRange] = useState<ChartRange>("all");
  const [birthDate, setBirthDate] = useState<string>("");
  const [rows, setRows] = useState<Row[]>(() => [
    { id: 1, date: new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" }), height: "", weight: "" },
  ]);

  // ダークモードのままだと印刷で文字が薄くなるので、印刷の間だけ外す
  useEffect(() => {
    let wasDark = false;
    const before = () => {
      wasDark = document.documentElement.classList.contains("dark");
      document.documentElement.classList.remove("dark");
    };
    const after = () => {
      if (wasDark) document.documentElement.classList.add("dark");
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);

  const simpleAge = ageYear + ageMonth / 12;

  // 1時点の入力も経過入力も、同じ形の測定値の並びにする（年齢の昇順）
  const records = useMemo(() => {
    const entries =
      ageMode === "simple"
        ? [{ id: 0, date: "", age: simpleAge, ageText: `${ageYear}歳${ageMonth}か月`, height: heightInput, weight: weightInput }]
        : birthDate
          ? rows
              .filter((r) => r.date !== "")
              .map((r) => ({ ...r, age: decimalAge(birthDate, r.date), ageText: ageLabel(birthDate, r.date) }))
          : [];

    return entries
      .map((e) => {
        const inRange = isAgeInRange(e.age);
        const calc = (measure: Measure, input: string) => {
          const value = parsePositive(input);
          if (value === null) return null;
          const lms = getLms(oiType, sex, measure, e.age);
          return { value, lms, z: inRange ? calcZScore(value, lms) : null };
        };
        return {
          id: e.id,
          date: e.date,
          age: e.age,
          ageText: e.ageText,
          inRange,
          height: calc("height", e.height),
          weight: calc("weight", e.weight),
        };
      })
      .filter((r) => r.height || r.weight)
      .sort((a, b) => a.age - b.age);
  }, [oiType, sex, ageMode, simpleAge, ageYear, ageMonth, heightInput, weightInput, birthDate, rows]);

  const points = useMemo(() => {
    const of = (measure: Measure): Point[] =>
      records.flatMap((r) => {
        const m = r[measure];
        return m && m.z !== null ? [{ age: r.age, value: m.value, zScore: m.z }] : [];
      });
    return { height: of("height"), weight: of("weight") };
  }, [records]);

  // 上の SDS カードは、対象年齢内の最新の値を出す
  const latest = (["height", "weight"] as Measure[]).map((measure) => {
    const record = [...records].reverse().find((r) => r[measure] && r[measure].z !== null);
    return { measure, record, result: record?.[measure] ?? null };
  });

  const ageOutOfRange =
    ageMode === "simple" ? !isAgeInRange(simpleAge) : records.some((r) => !r.inRange);

  return (
    <AppShell
      title="骨形成不全症 身長体重SDS"
      subtitle="OI type I・III・IV別・性別標準成長曲線（Robinson 2023）"
      maxWidth="6xl"
    >
      <div className="grid grid-cols-1 lg:grid-cols-[360px_1fr] print:grid-cols-1 gap-6">
        {/* Left: inputs */}
        <div className="flex flex-col gap-4 print:hidden">
          {/* OI type */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 sm:p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">OIタイプ</p>
            <div className="flex flex-col gap-2">
              {OI_TYPES.map((t) => (
                <button
                  key={t}
                  onClick={() => setOiType(t)}
                  className={`w-full py-2 rounded-lg text-sm font-medium transition-colors text-left px-3 ${
                    oiType === t
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600"
                  }`}
                >
                  {OI_TYPE_LABEL[t]}
                </button>
              ))}
            </div>
          </div>

          {/* Sex */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 sm:p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">性別</p>
            <div className="flex gap-2">
              {(["male", "female"] as Sex[]).map((s) => (
                <button
                  key={s}
                  onClick={() => setSex(s)}
                  className={`flex-1 py-2 rounded-lg text-sm font-medium transition-colors ${
                    sex === s
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600"
                  }`}
                >
                  {s === "male" ? "男児" : "女児"}
                </button>
              ))}
            </div>
          </div>

          {/* Age + measurements */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 sm:p-5 shadow-sm">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-3">年齢 / 身長・体重</p>

            <div className="flex gap-2 mb-3">
              {(["simple", "series"] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setAgeMode(mode)}
                  className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    ageMode === mode
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600"
                  }`}
                >
                  {mode === "simple" ? "1時点（年齢で入力）" : "経過（日付で入力）"}
                </button>
              ))}
            </div>

            {ageMode === "simple" ? (
              <div className="flex flex-col gap-1 min-w-0">
                <div className="flex gap-3">
                  <div className="flex-1 min-w-0">
                    <select value={ageYear} onChange={(e) => setAgeYear(Number(e.target.value))} className={inputCls}>
                      {Array.from({ length: 21 }, (_, i) => i).map((y) => (
                        <option key={y} value={y}>{y} 歳</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex-1 min-w-0">
                    <select value={ageMonth} onChange={(e) => setAgeMonth(Number(e.target.value))} className={inputCls}>
                      {Array.from({ length: 12 }, (_, i) => i).map((m) => (
                        <option key={m} value={m}>{m} か月</option>
                      ))}
                    </select>
                  </div>
                </div>
                <p className="text-xs text-slate-400 dark:text-slate-500 text-right">
                  {ageYear} 歳 {ageMonth} か月（{simpleAge.toFixed(2)} 歳）
                </p>
                <div className="mt-3 flex flex-col gap-3">
                  <div>
                    <label className="text-xs text-slate-400 dark:text-slate-500 mb-1 block">身長 (cm)</label>
                    <input type="number" value={heightInput} onChange={(e) => setHeightInput(e.target.value)} placeholder="100.0" step={0.1} min={0} className={inputCls} />
                  </div>
                  <div>
                    <label className="text-xs text-slate-400 dark:text-slate-500 mb-1 block">体重 (kg)</label>
                    <input type="number" value={weightInput} onChange={(e) => setWeightInput(e.target.value)} placeholder="15.0" step={0.1} min={0} className={inputCls} />
                  </div>
                </div>
              </div>
            ) : (
              <SeriesInput
                birthDate={birthDate}
                onBirthDateChange={setBirthDate}
                rows={rows}
                onRowsChange={setRows}
                inputCls={inputCls}
              />
            )}

            {ageMode === "series" && !birthDate && (
              <p className="mt-2 text-xs text-amber-500">生年月日を入力してください</p>
            )}
            {ageOutOfRange && (
              <p className="mt-2 text-xs text-red-500 font-medium">
                対象年齢範囲外です（3か月〜{AGE_MAX.toFixed(0)}歳のみ）
              </p>
            )}
          </div>
        </div>

        {/* Right: chart + results */}
        <div className="flex flex-col gap-4 min-w-0">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 sm:p-5 shadow-sm print:border-0 print:shadow-none print:p-0">
            <div className="mb-3 flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                身長・体重 標準曲線 — {OI_TYPE_LABEL[oiType]}・{sex === "male" ? "男児" : "女児"}
              </p>
              <button
                onClick={() => window.print()}
                className="shrink-0 flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600 print:hidden"
              >
                <Printer size={14} />
                印刷
              </button>
            </div>

            <div className="mb-3 grid grid-cols-2 gap-2 print:hidden">
              {latest.map(({ measure, record, result }) => (
                <div key={measure} className="rounded-xl bg-slate-50 dark:bg-slate-900 px-4 py-3">
                  <p className={`text-xs font-medium ${measure === "height" ? "text-blue-600 dark:text-blue-400" : "text-orange-600 dark:text-orange-400"}`}>
                    {measure === "height" ? "身長" : "体重"}SDS
                    {ageMode === "series" && record ? `（最新 ${record.ageText}）` : ""}
                  </p>
                  {result && result.z !== null ? (
                    <>
                      <p className={`text-2xl font-bold tabular-nums ${zColor(result.z)}`}>
                        {formatSds(result.z)}
                      </p>
                      <p className="text-xs font-medium text-slate-600 dark:text-slate-400">{zInterpret(result.z)}</p>
                      <p className="mt-1 text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                        L {result.lms.L.toFixed(3)} / M {result.lms.M.toFixed(2)} / S {result.lms.S.toFixed(3)}
                      </p>
                    </>
                  ) : (
                    <p className="text-2xl font-bold text-slate-300 dark:text-slate-600">—</p>
                  )}
                </div>
              ))}
            </div>

            <div className="mb-2 flex justify-end gap-1 print:hidden">
              {(["all", "infant"] as ChartRange[]).map((r) => (
                <button
                  key={r}
                  onClick={() => setChartRange(r)}
                  className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                    chartRange === r
                      ? "bg-blue-600 text-white"
                      : "bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                  }`}
                >
                  {r === "all" ? "全体" : "0〜3歳"}
                </button>
              ))}
            </div>

            <div className="print:[&>svg]:max-h-[130mm]">
              <GrowthChart range={chartRange} oiType={oiType} sex={sex} height={points.height} weight={points.weight} />
            </div>

            {records.length > 0 && (
              <table className="mt-4 w-full text-[11px] sm:text-xs tabular-nums text-slate-700 dark:text-slate-200 print:text-[10px] print:[&_td]:py-0.5">
                <thead>
                  <tr className="border-b border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400">
                    {ageMode === "series" && <th className="py-1 text-left font-medium">測定日</th>}
                    <th className="py-1 text-left font-medium">年齢</th>
                    <th className="py-1 text-right font-medium">身長 cm</th>
                    <th className="py-1 text-right font-medium">身長SDS</th>
                    <th className="py-1 text-right font-medium">体重 kg</th>
                    <th className="py-1 text-right font-medium">体重SDS</th>
                  </tr>
                </thead>
                <tbody>
                  {records.map((r) => (
                    <tr key={r.id} className="border-b border-slate-100 dark:border-slate-700 break-inside-avoid">
                      {ageMode === "series" && <td className="py-1 pr-2">{r.date.replaceAll("-", "/")}</td>}
                      <td className="py-1">
                        {r.ageText}
                        {!r.inRange && <span className="ml-1 text-red-500">範囲外</span>}
                      </td>
                      <td className="py-1 text-right">{r.height?.value ?? "—"}</td>
                      <td className="py-1 text-right">{r.height && r.height.z !== null ? formatSds(r.height.z) : "—"}</td>
                      <td className="py-1 text-right">{r.weight?.value ?? "—"}</td>
                      <td className="py-1 text-right">{r.weight && r.weight.z !== null ? formatSds(r.weight.z) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
