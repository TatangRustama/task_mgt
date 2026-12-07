"use client";

import { useMemo, useState } from "react";
import { Check, Search, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isSameOrHigherUnitLevel } from "@/lib/unit-level";
import { cn } from "@/lib/utils";

export type UnitCandidate = {
  id: string;
  name: string;
  type: string;
  eselonId: string | null;
  perangkatDaerahNama: string | null;
  pimpinanName: string | null;
};

export function UnitAtasanPanel({
  unitId,
  unitType,
  unitEselonId,
  parentName,
  automaticLeaderName,
  initialMode,
  initialManualUnitId,
  allUnits,
  canManage,
  onSaved,
}: {
  unitId: string;
  unitType: string;
  unitEselonId: string | null;
  parentName: string | null;
  automaticLeaderName: string | null;
  initialMode: "otomatis" | "manual";
  initialManualUnitId: string | null;
  allUnits: UnitCandidate[];
  canManage: boolean;
  onSaved: (result: {
    atasanMode: "otomatis" | "manual";
    manualAtasanUnitId: string | null;
    manualAtasanUnitName: string | null;
  }) => void;
}) {
  const [savedMode, setSavedMode] = useState<"otomatis" | "manual">(initialMode);
  const [mode, setMode] = useState<"otomatis" | "manual">(initialMode);
  const [savedManualUnitId, setSavedManualUnitId] = useState<string | null>(initialManualUnitId);
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(initialManualUnitId);
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const unitMap = useMemo(() => new Map(allUnits.map((u) => [u.id, u])), [allUnits]);
  const selectedUnit = selectedUnitId ? unitMap.get(selectedUnitId) ?? null : null;
  const savedManualUnit = savedManualUnitId ? unitMap.get(savedManualUnitId) ?? null : null;

  const filteredCandidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = allUnits.filter(
      (u) =>
        u.id !== unitId &&
        isSameOrHigherUnitLevel({ type: unitType, eselonId: unitEselonId }, u),
    );
    if (!q) {
      // Prioritaskan unit yang sudah memiliki pimpinan/Plt agar mudah ditemukan
      return [...list]
        .sort((a, b) => Number(Boolean(b.pimpinanName)) - Number(Boolean(a.pimpinanName)))
        .slice(0, 30);
    }
    return list
      .filter(
        (u) =>
          u.name.toLowerCase().includes(q) ||
          (u.perangkatDaerahNama?.toLowerCase().includes(q) ?? false) ||
          (u.pimpinanName?.toLowerCase().includes(q) ?? false),
      )
      .slice(0, 30);
  }, [allUnits, query, unitId, unitType, unitEselonId]);

  const dirty =
    mode !== savedMode || (mode === "manual" && selectedUnitId !== savedManualUnitId);

  async function save() {
    setError("");
    setNotice("");
    if (mode === "manual" && !selectedUnitId) {
      setError("Pilih salah satu UNOR sebagai atasan penilai");
      return;
    }
    setSaving(true);
    const res = await fetch(`/api/units/${unitId}/atasan`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode,
        manualAtasanUnitId: mode === "manual" ? selectedUnitId : null,
      }),
    });
    const data = await res.json().catch(() => ({}));
    setSaving(false);
    if (!res.ok) {
      setError(data.error || "Gagal menyimpan atasan penilai unit");
      return;
    }
    setSavedMode(data.atasanMode);
    setMode(data.atasanMode);
    setSavedManualUnitId(data.manualAtasanUnitId ?? null);
    setSelectedUnitId(data.manualAtasanUnitId ?? null);
    setNotice(
      data.atasanMode === "manual"
        ? `Atasan penilai unit diarahkan ke ${data.manualAtasanUnitName || "UNOR terpilih"}.`
        : "Atasan penilai unit dikembalikan ke mode otomatis.",
    );
    onSaved({
      atasanMode: data.atasanMode,
      manualAtasanUnitId: data.manualAtasanUnitId ?? null,
      manualAtasanUnitName: data.manualAtasanUnitName ?? null,
    });
  }

  return (
    <div className="space-y-2.5 rounded-lg border border-outline-variant bg-surface-container-lowest p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <UserCheck className="h-4 w-4 text-primary" />
          <p className="text-sm font-semibold text-on-surface">Atasan Penilai Unit</p>
        </div>
        <span
          className={cn(
            "rounded px-2 py-0.5 text-[11px] font-medium",
            savedMode === "manual"
              ? "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
              : "bg-surface-container-highest text-on-surface-variant",
          )}
        >
          {savedMode === "manual" ? "Manual" : "Otomatis"}
        </span>
      </div>

      <div className="rounded-md bg-surface-container-low px-3 py-2 text-xs">
        {savedMode === "manual" && savedManualUnit ? (
          <div>
            <p className="font-medium text-on-surface">UNOR Penilai: {savedManualUnit.name}</p>
            <p className="text-on-surface-variant">
              Pejabat saat ini:{" "}
              {savedManualUnit.pimpinanName || "Belum ada pimpinan/Plt di UNOR ini"}
            </p>
          </div>
        ) : (
          <div>
            <p className="font-medium text-on-surface">
              Mengikuti induk UNOR: {parentName || "-"}
            </p>
            <p className="text-on-surface-variant">
              Pejabat penilai otomatis:{" "}
              {automaticLeaderName || "Tidak ada atasan definitif / Plt"}
            </p>
          </div>
        )}
      </div>

      {canManage ? (
        <div className="space-y-2 pt-1">
          <p className="text-xs font-medium text-on-surface-variant">
            Metode penetapan atasan penilai
          </p>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-outline-variant p-2.5 text-xs transition hover:bg-surface-container-low">
            <input
              type="radio"
              name={`unit-atasan-mode-${unitId}`}
              value="otomatis"
              checked={mode === "otomatis"}
              onChange={() => {
                setMode("otomatis");
                setError("");
                setNotice("");
              }}
              className="mt-0.5"
            />
            <div className="min-w-0 flex-1">
              <p className="font-medium text-on-surface">Otomatis</p>
              <p className="text-on-surface-variant">
                Mengikuti struktur induk UNOR dari SIMPEG ({parentName || "-"}).
              </p>
            </div>
          </label>

          <label className="flex cursor-pointer items-start gap-2.5 rounded-md border border-outline-variant p-2.5 text-xs transition hover:bg-surface-container-low">
            <input
              type="radio"
              name={`unit-atasan-mode-${unitId}`}
              value="manual"
              checked={mode === "manual"}
              onChange={() => {
                setMode("manual");
                setError("");
                setNotice("");
              }}
              className="mt-0.5"
            />
            <div className="min-w-0 flex-1">
              <p className="font-medium text-on-surface">Manual</p>
              <p className="text-on-surface-variant">
                Pilih UNOR yang menempatkan pejabat penilai.
              </p>
            </div>
          </label>

          {mode === "manual" ? (
            <div className="space-y-2 rounded-md border border-outline-variant/80 bg-surface-container-low p-2.5">
              {selectedUnit ? (
                <div className="rounded border border-primary/40 bg-surface-container-lowest px-2.5 py-2 text-xs">
                  <p className="text-[11px] font-medium text-primary">UNOR penilai terpilih</p>
                  <p className="font-semibold text-on-surface">{selectedUnit.name}</p>
                  <p className="text-on-surface-variant">
                    {selectedUnit.perangkatDaerahNama ? `${selectedUnit.perangkatDaerahNama} · ` : ""}
                    Pejabat: {selectedUnit.pimpinanName || "Belum ada pimpinan/Plt"}
                  </p>
                </div>
              ) : null}

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-on-surface-variant" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Cari nama UNOR, perangkat daerah, atau pejabat..."
                  className="h-8 pl-8 text-xs"
                />
              </div>

              <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
                {filteredCandidates.length === 0 ? (
                  <p className="py-2 text-center text-xs text-on-surface-variant">
                    Tidak ada UNOR ditemukan.
                  </p>
                ) : (
                  filteredCandidates.map((candidate) => {
                    const selected = selectedUnitId === candidate.id;
                    return (
                      <button
                        key={candidate.id}
                        type="button"
                        onClick={() => setSelectedUnitId(candidate.id)}
                        className={cn(
                          "flex w-full items-start justify-between gap-2 rounded px-2.5 py-1.5 text-left text-xs transition",
                          selected
                            ? "bg-primary-container text-on-primary-container"
                            : "hover:bg-surface-container",
                        )}
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium">{candidate.name}</p>
                          <p className="truncate text-[11px] opacity-80">
                            {candidate.pimpinanName
                              ? `Pejabat: ${candidate.pimpinanName}`
                              : "Belum ada pimpinan/Plt"}
                            {candidate.perangkatDaerahNama ? ` · ${candidate.perangkatDaerahNama}` : ""}
                          </p>
                        </div>
                        {selected ? <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : null}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          ) : null}

          {error ? <p className="text-xs text-error">{error}</p> : null}
          {notice ? <p className="text-xs text-emerald-700 dark:text-emerald-400">{notice}</p> : null}

          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              disabled={saving || !dirty}
              onClick={() => void save()}
            >
              {saving ? "Menyimpan..." : "Simpan Atasan Penilai"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
