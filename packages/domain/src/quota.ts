import { DomainError } from "./errors";
import { dateInMonth, dateInWeek } from "./time";
import type {
  AvailablePack,
  Booking,
  BookingPool,
  ClassInstance,
  ClassKind,
  PackScope,
  QuotaLimit,
  QuotaPeriod,
  QuotaTarget,
  TariffSnapshot,
} from "./types";

export function bookingCountsTowardQuota(booking: Pick<Booking, "status" | "quotaReturned">): boolean {
  return booking.status === "active" || booking.quotaReturned === false;
}

export function quotaUsed(params: {
  bookings: readonly Booking[];
  instancesById: ReadonlyMap<string, Pick<ClassInstance, "date">>;
  userId: string;
  periodDate: string;
  period: QuotaPeriod;
  kind: ClassKind;
}): number {
  const pool: BookingPool = params.kind === "directed" ? "quota_directed" : "quota_open";
  let used = 0;
  for (const booking of params.bookings) {
    if (booking.userId !== params.userId || booking.pool !== pool) continue;
    if (!bookingCountsTowardQuota(booking)) continue;
    const instance = params.instancesById.get(booking.instanceId);
    if (!instance) continue;
    const inPeriod = params.period === "week"
      ? dateInWeek(instance.date, params.periodDate)
      : dateInMonth(instance.date, params.periodDate);
    if (inPeriod) used += 1;
  }
  return used;
}

export function quotaTotalUsed(params: {
  bookings: readonly Booking[];
  instancesById: ReadonlyMap<string, Pick<ClassInstance, "date">>;
  userId: string;
  periodDate: string;
  period: QuotaPeriod;
}): number {
  let used = 0;
  for (const booking of params.bookings) {
    if (booking.userId !== params.userId) continue;
    if (booking.pool !== "quota_directed" && booking.pool !== "quota_open") continue;
    if (!bookingCountsTowardQuota(booking)) continue;
    const instance = params.instancesById.get(booking.instanceId);
    if (!instance) continue;
    const inPeriod = params.period === "week"
      ? dateInWeek(instance.date, params.periodDate)
      : dateInMonth(instance.date, params.periodDate);
    if (inPeriod) used += 1;
  }
  return used;
}

export function packBalancesByScope(packs: readonly Pick<AvailablePack, "scope" | "balance">[]) {
  const balances = { directed: 0, open: 0, mixed: 0 };
  for (const pack of packs) balances[pack.scope] += pack.balance;
  return balances;
}

export function selectPackGrant(
  packs: readonly AvailablePack[],
  kind: ClassKind,
): AvailablePack | null {
  const preferred: PackScope = kind;
  const ordered = packs
    .filter((pack) => pack.balance > 0 && (pack.scope === preferred || pack.scope === "mixed"))
    .sort((left, right) => {
      const leftRank = left.scope === preferred ? 0 : 1;
      const rightRank = right.scope === preferred ? 0 : 1;
      if (leftRank !== rightRank) return leftRank - rightRank;
      const dateOrder = new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime();
      return dateOrder || left.id.localeCompare(right.id);
    });
  return ordered[0] ?? null;
}

export function quotaAdjustmentTotal(
  adjustments: readonly { kind: QuotaTarget; delta: number }[],
  kind: QuotaTarget,
): number {
  let total = 0;
  for (const adjustment of adjustments) {
    if (adjustment.kind === kind) total += adjustment.delta;
  }
  return total;
}

export function isUnlimitedQuota(limit: QuotaLimit): limit is null {
  return limit === null;
}

export function quotaHasRoom(used: number, limit: QuotaLimit, adjustment = 0): boolean {
  if (limit === null) return true;
  return used < limit + adjustment;
}

export type BookingAssignment = {
  pool: BookingPool;
  creditGrantId: string | null;
  sourceName: string | null;
};

export function assignPool(params: {
  tariff: TariffSnapshot | null;
  classKind: ClassKind;
  usedTotal: number;
  usedDirected: number;
  usedOpen: number;
  totalAdjustment?: number;
  directedAdjustment?: number;
  openAdjustment?: number;
  packGrants: readonly AvailablePack[];
}): BookingAssignment {
  const compatiblePack = selectPackGrant(params.packGrants, params.classKind);
  const noMembership = !params.tariff;
  if (noMembership && !compatiblePack) throw new DomainError("NO_MEMBERSHIP");

  if (params.tariff && params.tariff.consumptionModel !== "pack") {
    const access = params.classKind === "directed"
      ? params.tariff.directedAccess
      : params.tariff.openAccess;
    const used = params.classKind === "directed" ? params.usedDirected : params.usedOpen;
    const limit = params.classKind === "directed" ? params.tariff.quotaDirected : params.tariff.quotaOpen;
    const adjustment = params.classKind === "directed"
      ? (params.directedAdjustment ?? 0)
      : (params.openAdjustment ?? 0);
    const hasTypeRoom = quotaHasRoom(used, limit, adjustment);
    const hasTotalRoom = quotaHasRoom(params.usedTotal, params.tariff.quotaTotal, params.totalAdjustment ?? 0);

    if (access === "included" && hasTypeRoom && hasTotalRoom) {
      return {
        pool: params.classKind === "directed" ? "quota_directed" : "quota_open",
        creditGrantId: null,
        sourceName: null,
      };
    }

    const overflow = params.classKind === "directed"
      ? params.tariff.directedOverflow
      : params.tariff.openOverflow;
    const canUsePack = access !== "included" || overflow === "pack";
    if (canUsePack && compatiblePack) {
      return { pool: "pack", creditGrantId: compatiblePack.id, sourceName: compatiblePack.sourceName };
    }
    if (!canUsePack && compatiblePack) throw new DomainError("QUOTA_EXHAUSTED");
    throw new DomainError("QUOTA_EXHAUSTED");
  }

  if (!compatiblePack) throw new DomainError(noMembership ? "NO_MEMBERSHIP" : "QUOTA_EXHAUSTED");
  return { pool: "pack", creditGrantId: compatiblePack.id, sourceName: compatiblePack.sourceName };
}
