import { DomainError } from "./errors";
import { assignPool, type BookingAssignment } from "./quota";
import { instanceHasStarted, intervalsOverlap, memberCanCancel } from "./time";
import type { AvailablePack, Booking, ClassInstance, MembershipSnapshot, TariffSnapshot } from "./types";

export function activeBookingsOnInstance(bookings: readonly Booking[], instanceId: string): Booking[] {
  return bookings.filter((booking) => booking.instanceId === instanceId && booking.status === "active");
}

export function memberHasOverlap(params: {
  candidate: Pick<ClassInstance, "startAt" | "endAt">;
  bookings: readonly Booking[];
  instancesById: ReadonlyMap<string, Pick<ClassInstance, "startAt" | "endAt">>;
  userId: string;
}): boolean {
  for (const booking of params.bookings) {
    if (booking.userId !== params.userId || booking.status !== "active") continue;
    const instance = params.instancesById.get(booking.instanceId);
    if (!instance) continue;
    if (intervalsOverlap(params.candidate.startAt, params.candidate.endAt, instance.startAt, instance.endAt)) {
      return true;
    }
  }
  return false;
}

export function evaluateBooking(params: {
  consumesQuota?: boolean;
  now: Date;
  instance: ClassInstance;
  membership: MembershipSnapshot | null;
  tariff: TariffSnapshot | null;
  userId: string;
  bookings: readonly Booking[];
  instancesById: ReadonlyMap<string, Pick<ClassInstance, "date" | "startAt" | "endAt">>;
  consumption: {
    usedTotal: number;
    usedDirected: number;
    usedOpen: number;
    packGrants: AvailablePack[];
  };
  totalAdjustment?: number;
  directedAdjustment?: number;
  openAdjustment?: number;
}): BookingAssignment {
  if (params.instance.status !== "scheduled") {
    throw new DomainError("FORBIDDEN");
  }
  if (instanceHasStarted(params.now, params.instance.startAt)) {
    throw new DomainError("FORBIDDEN");
  }
  if (
    memberHasOverlap({
      candidate: params.instance,
      bookings: params.bookings,
      instancesById: params.instancesById,
      userId: params.userId,
    })
  ) {
    throw new DomainError("OVERLAP");
  }
  if (activeBookingsOnInstance(params.bookings, params.instance.id).length >= params.instance.capacity) {
    throw new DomainError("FULL");
  }

  if (params.consumesQuota === false) return { pool: "free", creditGrantId: null, sourceName: null };
  if (
    (params.membership !== null && params.membership.endedAt !== null) ||
    (params.membership === null && params.tariff !== null) ||
    (params.membership !== null && (params.tariff === null || params.membership.tariffId !== params.tariff.id))
  ) {
    throw new DomainError("NO_MEMBERSHIP");
  }

  return assignPool({
    tariff: params.tariff,
    classKind: params.instance.kind,
    usedTotal: params.consumption.usedTotal,
    usedDirected: params.consumption.usedDirected,
    usedOpen: params.consumption.usedOpen,
    totalAdjustment: params.totalAdjustment,
    directedAdjustment: params.directedAdjustment,
    openAdjustment: params.openAdjustment,
    packGrants: params.consumption.packGrants,
  });
}

export function evaluateMemberCancellation(now: Date, startAt: Date): { quotaReturned: true } {
  if (!memberCanCancel(now, startAt)) {
    throw new DomainError("CANCELLATION_CLOSED");
  }
  return { quotaReturned: true };
}

export function evaluateStaffCancellation(returnQuota = true): { quotaReturned: boolean } {
  return { quotaReturned: returnQuota };
}

export function applyCancellation(
  booking: Booking,
  quotaReturned: boolean,
  cancelledAt: Date,
  cancelledBy: string,
): Booking {
  return {
    ...booking,
    status: "cancelled",
    quotaReturned,
    cancelledAt,
    cancelledBy,
  };
}

export function cancelInstanceBookings(
  bookings: readonly Booking[],
  instanceId: string,
  cancelledAt: Date,
  cancelledBy: string,
): Booking[] {
  return bookings.map((booking) => {
    if (booking.instanceId !== instanceId || booking.status !== "active") {
      return booking;
    }
    return applyCancellation(booking, true, cancelledAt, cancelledBy);
  });
}
