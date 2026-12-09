"use client";

import { useState } from "react";
import { Trash2, Plus } from "lucide-react";
import { parsePasted, type Measure2, type Row } from "@/lib/series";

interface Props {
  birthDate: string;
  onBirthDateChange: (v: string) => void;
  rows: Row[];
  onRowsChange: (rows: Row[]) => void;
  inputCls: string;
}

const emptyRow = (id: number): Row => ({ id, date: "", height: "", weight: "" });
const nextId = (rows: Row[]) => rows.reduce((max, r) => Math.max(max, r.id), 0) + 1;

export default function SeriesInput({ birthDate, onBirthDateChange, rows, onRowsChange, inputCls }: Props) {
  const [paste, setPaste] = useState("");
  const [askColumn, setAskColumn] = useState(false);
  const [message, setMessage] = useState("");
  const cellCls = inputCls.replace("px-3", "px-1.5");
  const labelCls = "text-xs text-slate-400 dark:text-slate-500";

  const update = (id: number, key: "date" | "height" | "weight", value: string) =>
    onRowsChange(rows.map((r) => (r.id === id ? { ...r, [key]: value } : r)));

  const remove = (id: number) => {
    const rest = rows.filter((r) => r.id !== id);
    onRowsChange(rest.length > 0 ? rest : [emptyRow(id + 1)]);
  };

  const addPasted = (single?: Measure2) => {
    const parsed = parsePasted(paste, single);
    setAskColumn(parsed.needsColumn);
    if (parsed.needsColumn) {
      setMessage("");
      return;
    }
    if (parsed.rows.length > 0) {
      const kept = rows.filter((r) => r.height !== "" || r.weight !== "");
      const start = nextId(rows);
      onRowsChange([...kept, ...parsed.rows.map((r, i) => ({ ...r, id: start + i }))]);
    }
    // 読めなかった行だけを欄に残す（もう一度押しても二重に追加されないように）
    const lines = paste.split(/\r?\n/);
    setPaste(parsed.skipped.map((n) => lines[n - 1]).join("\n"));
    setMessage(
      `${parsed.rows.length}行を追加` +
        (parsed.skipped.length > 0 ? `。読めなかった${parsed.skipped.length}行は欄に残しています` : "")
    );
  };

  return (
    <div className="flex flex-col gap-3">
      <div>
        <label className={`${labelCls} mb-1 block`}>生年月日</label>
        <input type="date" value={birthDate} onChange={(e) => onBirthDateChange(e.target.value)} className={inputCls} />
      </div>

      <div className="flex flex-col gap-1.5">
        <div className={`grid grid-cols-[1fr_60px_60px_24px] gap-1.5 ${labelCls}`}>
          <span>測定日</span>
          <span>身長cm</span>
          <span>体重kg</span>
        </div>
        {rows.map((r) => (
          <div key={r.id} className="grid grid-cols-[1fr_60px_60px_24px] gap-1.5 items-center">
            <input type="date" aria-label="測定日" value={r.date} onChange={(e) => update(r.id, "date", e.target.value)} className={cellCls} />
            <input inputMode="decimal" aria-label="身長 (cm)" value={r.height} onChange={(e) => update(r.id, "height", e.target.value)} className={cellCls} />
            <input inputMode="decimal" aria-label="体重 (kg)" value={r.weight} onChange={(e) => update(r.id, "weight", e.target.value)} className={cellCls} />
            <button onClick={() => remove(r.id)} aria-label="行を削除" className="p-1 text-slate-400 hover:text-red-500">
              <Trash2 size={14} />
            </button>
          </div>
        ))}
        <button
          onClick={() => onRowsChange([...rows, emptyRow(nextId(rows))])}
          className="self-start flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400 py-1"
        >
          <Plus size={14} />
          行を追加
        </button>
      </div>

      <div>
        <label className={`${labelCls} mb-1 block`}>まとめて貼り付け（測定日・身長・体重の順）</label>
        <textarea
          value={paste}
          onChange={(e) => {
            setPaste(e.target.value);
            setAskColumn(false);
          }}
          rows={3}
          placeholder="2024/4/1 80.5 11.2"
          className={inputCls}
        />
        {askColumn ? (
          <div className="mt-1 flex items-center gap-1.5">
            <span className="text-xs text-amber-600 dark:text-amber-400">2列目は？</span>
            {(["height", "weight"] as Measure2[]).map((m) => (
              <button key={m} onClick={() => addPasted(m)} className="flex-1 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white">
                {m === "height" ? "身長として追加" : "体重として追加"}
              </button>
            ))}
          </div>
        ) : (
          <button
            onClick={() => addPasted()}
            disabled={paste.trim() === ""}
            className="mt-1 w-full py-1.5 rounded-lg text-xs font-medium bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-40"
          >
            表に追加
          </button>
        )}
        {message && <p className="mt-1 text-xs text-amber-600 dark:text-amber-400">{message}</p>}
      </div>
    </div>
  );
}
