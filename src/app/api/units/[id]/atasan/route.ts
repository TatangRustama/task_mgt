import { NextResponse } from "next/server";
import { AtasanMode } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { canManageAtasanPenilai } from "@/lib/roles";
import { getCurrentUser } from "@/lib/session";
import { isSameOrHigherUnitLevel } from "@/lib/unit-level";

async function createsHierarchyCycle(unitId: string, candidateParentId: string): Promise<boolean> {
  let currentId: string | null = candidateParentId;
  const visited = new Set<string>();
  while (currentId) {
    if (currentId === unitId) return true;
    if (visited.has(currentId)) break;
    visited.add(currentId);
    const unit: {
      parentId: string | null;
      atasanMode: AtasanMode;
      manualAtasanUnitId: string | null;
    } | null = await prisma.unit.findUnique({
      where: { id: currentId },
      select: { parentId: true, atasanMode: true, manualAtasanUnitId: true },
    });
    if (!unit) break;
    currentId =
      unit.atasanMode === "manual" && unit.manualAtasanUnitId
        ? unit.manualAtasanUnitId
        : unit.parentId;
  }
  return false;
}

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getCurrentUser();
  if (!actor) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!canManageAtasanPenilai(actor)) {
    return NextResponse.json(
      { error: "Hanya Super Admin dan Verifikator BKD yang dapat mengubah atasan penilai unit" },
      { status: 403 },
    );
  }

  const { id } = await params;
  const unit = await prisma.unit.findUnique({
    where: { id },
    select: { id: true, name: true, type: true, eselonId: true },
  });
  if (!unit) {
    return NextResponse.json({ error: "Unit organisasi tidak ditemukan" }, { status: 404 });
  }

  const body = await request.json().catch(() => ({}));
  const mode = String(body.mode || "") as AtasanMode;
  if (mode !== "otomatis" && mode !== "manual") {
    return NextResponse.json({ error: "Mode atasan penilai tidak valid" }, { status: 400 });
  }

  const manualAtasanUnitId =
    typeof body.manualAtasanUnitId === "string" ? body.manualAtasanUnitId.trim() : "";

  if (mode === "manual") {
    if (!manualAtasanUnitId) {
      return NextResponse.json({ error: "Pilih salah satu UNOR sebagai atasan penilai" }, { status: 400 });
    }
    if (manualAtasanUnitId === id) {
      return NextResponse.json({ error: "Unit tidak dapat menunjuk dirinya sendiri sebagai atasan penilai" }, { status: 400 });
    }
    const target = await prisma.unit.findUnique({
      where: { id: manualAtasanUnitId },
      select: { id: true, type: true, eselonId: true },
    });
    if (!target) {
      return NextResponse.json({ error: "UNOR penilai yang dipilih tidak ditemukan" }, { status: 404 });
    }
    if (!isSameOrHigherUnitLevel(unit, target)) {
      return NextResponse.json(
        { error: "UNOR penilai harus sederajat atau di atas tingkatan unit ini" },
        { status: 400 },
      );
    }
    if (await createsHierarchyCycle(id, manualAtasanUnitId)) {
      return NextResponse.json(
        { error: "Tidak dapat memilih UNOR ini karena menimbulkan siklus hierarki atasan" },
        { status: 400 },
      );
    }
  }

  const updated = await prisma.unit.update({
    where: { id },
    data: {
      atasanMode: mode,
      manualAtasanUnitId: mode === "manual" ? manualAtasanUnitId : null,
      manualAtasanUpdatedById: actor.id,
      manualAtasanUpdatedAt: new Date(),
    },
    select: {
      id: true,
      atasanMode: true,
      manualAtasanUnitId: true,
      manualAtasanUnit: { select: { name: true } },
    },
  });

  return NextResponse.json({
    id: updated.id,
    atasanMode: updated.atasanMode,
    manualAtasanUnitId: updated.manualAtasanUnitId,
    manualAtasanUnitName: updated.manualAtasanUnit?.name ?? null,
  });
}
