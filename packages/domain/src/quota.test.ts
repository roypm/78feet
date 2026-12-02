import { beforeEach, describe, expect, it } from "vitest";
import { DomainError } from "./errors";
import { assignPool, bookingCountsTowardQuota, quotaTotalUsed, quotaUsed, selectPackGrant } from "./quota";
import { instanceMap, makeBooking, makeInstance, resetIds } from "./test/fixtures";
import type { AvailablePack, TariffSnapshot } from "./types";

const userId = "member-1";
const tariff: TariffSnapshot = {
  id: "tariff-1",
  consumptionModel: "weekly_quota",
  quotaTotal: 4,
  quotaDirected: 2,
  quotaOpen: 4,
  directedAccess: "included",
  openAccess: "included",
  directedOverflow: "pack",
  openOverflow: "pack",
};

function pack(id: string, scope: AvailablePack["scope"], balance: number, createdAt: string): AvailablePack {
  return { id, scope, balance, createdAt, sourceName: id };
}

beforeEach(() => resetIds());

describe("quota usage", () => {
  it("uses the week of the class, not the week of the reservation", () => {
    const thisWeek = makeInstance({ date: "2026-10-27", kind: "directed" });
    const nextWeek = makeInstance({ date: "2026-11-02", kind: "directed" });
    const bookings = [makeBooking({ instanceId: nextWeek.id, userId, pool: "quota_directed" })];
    const instancesById = instanceMap([thisWeek, nextWeek]);

    expect(quotaUsed({ bookings, instancesById, userId, period: "week", periodDate: "2026-10-27", kind: "directed" })).toBe(0);
    expect(quotaUsed({ bookings, instancesById, userId, period: "week", periodDate: "2026-11-02", kind: "directed" })).toBe(1);
  });

  it("keeps total and per-kind quota usage distinct from pack and free bookings", () => {
    const directed = makeInstance({ date: "2026-10-27", kind: "directed" });
    const open = makeInstance({ date: "2026-10-28", kind: "open" });
    const free = makeInstance({ date: "2026-10-29", kind: "open" });
    const bookings = [
      makeBooking({ instanceId: directed.id, userId, pool: "quota_directed" }),
      makeBooking({ instanceId: open.id, userId, pool: "pack" }),
      makeBooking({ instanceId: free.id, userId, pool: "free" }),
    ];
    const instancesById = instanceMap([directed, open, free]);
    const period = { bookings, instancesById, userId, period: "week" as const, periodDate: directed.date };

    expect(quotaUsed({ ...period, kind: "directed" })).toBe(1);
    expect(quotaUsed({ ...period, kind: "open" })).toBe(0);
    expect(quotaTotalUsed(period)).toBe(1);
  });

  it("does not count a cancelled booking that returned its resource", () => {
    const instance = makeInstance({ date: "2026-10-27", kind: "directed" });
    const bookings = [makeBooking({ instanceId: instance.id, userId, pool: "quota_directed", status: "cancelled", quotaReturned: true })];
    expect(bookingCountsTowardQuota(bookings[0]!)).toBe(false);
    expect(quotaTotalUsed({ bookings, instancesById: instanceMap([instance]), userId, period: "week", periodDate: instance.date })).toBe(0);
  });

  it("still counts a staff cancellation that kept the resource", () => {
    const instance = makeInstance({ date: "2026-10-27", kind: "directed" });
    const bookings = [makeBooking({ instanceId: instance.id, userId, pool: "quota_directed", status: "cancelled", quotaReturned: false })];
    expect(bookingCountsTowardQuota(bookings[0]!)).toBe(true);
    expect(quotaTotalUsed({ bookings, instancesById: instanceMap([instance]), userId, period: "week", periodDate: instance.date })).toBe(1);
  });
});

describe("shared limits and compatible bonuses", () => {
  it("allows four total with no more than two directed classes", () => {
    expect(assignPool({ tariff, classKind: "directed", usedTotal: 1, usedDirected: 1, usedOpen: 0, packGrants: [] })).toEqual({ pool: "quota_directed", creditGrantId: null, sourceName: null });
    expect(assignPool({ tariff, classKind: "open", usedTotal: 3, usedDirected: 2, usedOpen: 1, packGrants: [] })).toEqual({ pool: "quota_open", creditGrantId: null, sourceName: null });
    expect(() => assignPool({ tariff, classKind: "directed", usedTotal: 2, usedDirected: 2, usedOpen: 0, packGrants: [] })).toThrow(DomainError);
    expect(() => assignPool({ tariff, classKind: "open", usedTotal: 4, usedDirected: 2, usedOpen: 2, packGrants: [] })).toThrow(DomainError);
  });

  it("uses a compatible specific pack before a mixed pack after quota is exhausted", () => {
    const packs = [
      pack("mixed-older", "mixed", 2, "2026-10-01T00:00:00.000Z"),
      pack("directed-newer", "directed", 1, "2026-10-02T00:00:00.000Z"),
    ];
    expect(selectPackGrant(packs, "directed")?.id).toBe("directed-newer");
    expect(assignPool({ tariff, classKind: "directed", usedTotal: 2, usedDirected: 2, usedOpen: 0, packGrants: packs })).toEqual({ pool: "pack", creditGrantId: "directed-newer", sourceName: "directed-newer" });
  });

  it("does not spend a pack when the exhausted tariff policy blocks overflow", () => {
    expect(() => assignPool({
      tariff: { ...tariff, directedOverflow: "block" },
      classKind: "directed",
      usedTotal: 2,
      usedDirected: 2,
      usedOpen: 0,
      packGrants: [pack("directed", "directed", 2, "2026-10-01T00:00:00.000Z")],
    })).toThrow(DomainError);
  });

  it("allows a member without an active tariff to use a compatible pack", () => {
    expect(assignPool({
      tariff: null,
      classKind: "open",
      usedTotal: 0,
      usedDirected: 0,
      usedOpen: 0,
      packGrants: [pack("open", "open", 1, "2026-10-01T00:00:00.000Z")],
    })).toEqual({ pool: "pack", creditGrantId: "open", sourceName: "open" });
    expect(() => assignPool({ tariff: null, classKind: "directed", usedTotal: 0, usedDirected: 0, usedOpen: 0, packGrants: [pack("open", "open", 1, "2026-10-01T00:00:00.000Z")] })).toThrow(DomainError);
  });

  it("treats a shared unlimited total and a finite type maximum independently", () => {
    const unlimitedTotal = { ...tariff, quotaTotal: null, quotaDirected: null };
    expect(assignPool({ tariff: unlimitedTotal, classKind: "directed", usedTotal: 40, usedDirected: 40, usedOpen: 0, packGrants: [] }).pool).toBe("quota_directed");
    expect(() => assignPool({ tariff: { ...tariff, quotaTotal: null }, classKind: "open", usedTotal: 100, usedDirected: 0, usedOpen: 4, packGrants: [] })).toThrow(DomainError);
  });
});
