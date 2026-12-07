const UNIT_TYPE_RANK: Record<string, number> = {
  kantor: 1,
  bidang: 2,
  sub_bidang: 3,
};

function typeRank(type: string | null | undefined) {
  return UNIT_TYPE_RANK[type ?? ""] ?? 99;
}

function eselonTier(eselonId: string | null | undefined) {
  const num = Number.parseInt(String(eselonId ?? "").trim(), 10);
  if (!Number.isFinite(num) || num <= 0) return null;
  return Math.floor(num / 10);
}

/**
 * Mengembalikan true jika `candidate` memiliki tingkatan UNOR yang sederajat atau di atas `target`.
 */
export function isSameOrHigherUnitLevel(
  target: { type: string; eselonId: string | null },
  candidate: { type: string; eselonId: string | null },
): boolean {
  const targetRank = typeRank(target.type);
  const candidateRank = typeRank(candidate.type);
  if (candidateRank < targetRank) return true;
  if (candidateRank > targetRank) return false;

  const targetTier = eselonTier(target.eselonId);
  const candidateTier = eselonTier(candidate.eselonId);
  if (targetTier !== null && candidateTier !== null) {
    return candidateTier <= targetTier;
  }
  return true;
}
