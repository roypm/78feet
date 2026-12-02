import { beforeEach, describe, expect, it } from "vitest";
import { atBoxTime } from "./time";
import { DomainError, type ErrorCode } from "./errors";
import {
  cancelInstanceBookings,
  evaluateBooking,
  evaluateMemberCancellation,
  evaluateStaffCancellation,
} from "./booking";
import { bookingCountsTowardQuota, quotaUsed } from "./quota";
import { instanceMap, makeBooking, makeInstance, resetIds } from "./test/fixtures";
import type { MembershipSnapshot, TariffSnapshot } from "./types";

function expectCode(run: () => unknown, code: ErrorCode): void {
  try {
    run();
    throw new Error(`expected DomainError ${code}`);
  } catch (error) {
    expect(error).toBeInstanceOf(DomainError);
    expect((error as DomainError).code).toBe(code);
  }
}

const userId = "member-1";
const monthly: TariffSnapshot = {
  id: "tariff-monthly",
  consumptionModel: "weekly_quota",
  quotaTotal: 4,
  quotaDirected: 2,
  quotaOpen: 2,
  directedAccess: "included",
  openAccess: "included",
  directedOverflow: "pack",
  openOverflow: "pack",
};
const membership: MembershipSnapshot = {
  userId,
  tariffId: monthly.id,
  endedAt: null,
};

beforeEach(() => {
  resetIds();
});

describe("evaluateBooking", () => {
  it("reserves without consumption or membership while preserving capacity and overlap guards", () => {
    const instance=makeInstance({date:"2026-10-27",kind:"directed",capacity:1});
    const params={now:atBoxTime("2026-10-26","09:00"),instance,membership:null,tariff:null,userId,bookings:[],instancesById:instanceMap([instance]),consumption:{usedTotal:0,usedDirected:0,usedOpen:0,packGrants:[]},consumesQuota:false};
    expect(evaluateBooking(params)).toEqual({pool:"free", creditGrantId:null, sourceName:null});
    expectCode(()=>evaluateBooking({...params,bookings:[makeBooking({instanceId:instance.id,userId:"other",pool:"free"})]}),"FULL");
    expectCode(()=>evaluateBooking({...params,bookings:[makeBooking({instanceId:instance.id,userId,pool:"free"})]}),"OVERLAP");
  });

  it("assigns quota_directed while the weekly limit has room", () => {
    const instance = makeInstance({ date: "2026-10-27", kind: "directed", title: "WOD" });
    const result = evaluateBooking({
      now: atBoxTime("2026-10-26", "09:00"),
      instance,
      membership,
      tariff: monthly,
      userId,
      bookings: [],
      instancesById: instanceMap([instance]),
      consumption: { usedTotal: 0, usedDirected: 0, usedOpen: 0, packGrants: [] },
    });
    expect(result.pool).toBe("quota_directed");
  });

  it("uses aggregated consumption without requiring historical booking rows", () => {
    const instance = makeInstance({ date: "2026-10-27", kind: "directed", title: "WOD" });
    const params = {
      now: atBoxTime("2026-10-26", "09:00"),
      instance,
      membership,
      tariff: monthly,
      userId,
      bookings: [],
      instancesById: instanceMap([instance]),
      consumption: { usedTotal: 0, usedDirected: 0, usedOpen: 0, packGrants: [] },
    };
    expect(evaluateBooking({ ...params, consumption: { usedTotal: 2, usedDirected: 2, usedOpen: 0, packGrants: [{ id: "grant-1", scope: "mixed", balance: 1, createdAt: atBoxTime("2026-10-01", "00:00"), sourceName: "Bono" }] } }).pool).toBe(
      "pack",
    );
    expectCode(
      () => evaluateBooking({ ...params, consumption: { usedTotal: 2, usedDirected: 2, usedOpen: 0, packGrants: [] } }),
      "QUOTA_EXHAUSTED",
    );
  });

  it("rejects a class that already started", () => {
    const instance = makeInstance({ date: "2026-10-27", kind: "directed", title: "WOD" });
    expectCode(
      () =>
        evaluateBooking({
          now: instance.startAt,
          instance,
          membership,
          tariff: monthly,
          userId,
          bookings: [],
          instancesById: instanceMap([instance]),
          consumption: { usedTotal: 0, usedDirected: 0, usedOpen: 0, packGrants: [] },
        }),
      "FORBIDDEN",
    );
  });

  it("rejects without a current membership", () => {
    const instance = makeInstance({ date: "2026-10-27", kind: "directed", title: "WOD" });
    expectCode(
      () =>
        evaluateBooking({
          now: atBoxTime("2026-10-26", "09:00"),
          instance,
          membership: null,
          tariff: monthly,
          userId,
          bookings: [],
          instancesById: instanceMap([instance]),
          consumption: { usedTotal: 0, usedDirected: 0, usedOpen: 0, packGrants: [] },
        }),
      "NO_MEMBERSHIP",
    );
  });

  it("rejects an overlapping active booking", () => {
    const first = makeInstance({ date: "2026-10-27", kind: "directed", title: "WOD" });
    const second = makeInstance({
      date: "2026-10-27",
      kind: "open",
      title: "Open",
      templateId: "tpl-open",
      startAt: atBoxTime("2026-10-27", "18:30"),
      endAt: atBoxTime("2026-10-27", "19:30"),
    });
    const bookings = [makeBooking({ instanceId: first.id, userId, pool: "quota_directed" })];
    expectCode(
      () =>
        evaluateBooking({
          now: atBoxTime("2026-10-26", "09:00"),
          instance: second,
          membership,
          tariff: monthly,
          userId,
          bookings,
          instancesById: instanceMap([first, second]),
          consumption: { usedTotal: 0, usedDirected: 0, usedOpen: 0, packGrants: [] },
        }),
      "OVERLAP",
    );
  });

  it("rejects an overlapping booking even when the classes are in different boxes", () => {
    const first = makeInstance({
      date: "2026-10-27",
      kind: "directed",
      title: "WOD",
      boxId: "box-a",
    });
    const second = makeInstance({
      date: "2026-10-27",
      kind: "directed",
      title: "Fuerza",
      boxId: "box-b",
      templateId: "tpl-other",
      startAt: atBoxTime("2026-10-27", "18:30"),
      endAt: atBoxTime("2026-10-27", "19:30"),
    });
    const bookings = [makeBooking({ instanceId: first.id, userId, pool: "quota_directed" })];
    expectCode(
      () =>
        evaluateBooking({
          now: atBoxTime("2026-10-26", "09:00"),
          instance: second,
          membership,
          tariff: monthly,
          userId,
          bookings,
          instancesById: instanceMap([first, second]),
          consumption: { usedTotal: 0, usedDirected: 0, usedOpen: 0, packGrants: [] },
        }),
      "OVERLAP",
    );
  });

  it("allows back-to-back classes that only touch at the boundary", () => {
    const first = makeInstance({
      date: "2026-10-27",
      kind: "directed",
      title: "WOD",
      startAt: atBoxTime("2026-10-27", "18:00"),
      endAt: atBoxTime("2026-10-27", "19:00"),
    });
    const second = makeInstance({
      date: "2026-10-27",
      kind: "open",
      title: "Open",
      templateId: "tpl-open",
      startAt: atBoxTime("2026-10-27", "19:00"),
      endAt: atBoxTime("2026-10-27", "20:00"),
    });
    const bookings = [makeBooking({ instanceId: first.id, userId, pool: "quota_directed" })];
    const result = evaluateBooking({
      now: atBoxTime("2026-10-26", "09:00"),
      instance: second,
      membership,
      tariff: monthly,
      userId,
      bookings,
      instancesById: instanceMap([first, second]),
      consumption: { usedTotal: 0, usedDirected: 0, usedOpen: 0, packGrants: [] },
    });
    expect(result.pool).toBe("quota_open");
  });

  it("assigns quota_directed when that counter is unlimited, even if many are already used", () => {
    const first = makeInstance({ date: "2026-10-26", kind: "directed", title: "WOD", templateId: "tpl-a" });
    const second = makeInstance({ date: "2026-10-27", kind: "directed", title: "WOD", templateId: "tpl-b" });
    const target = makeInstance({ date: "2026-10-28", kind: "directed", title: "WOD", templateId: "tpl-c" });
    const result = evaluateBooking({
      now: atBoxTime("2026-10-26", "09:00"),
      instance: target,
      membership,
      tariff: { ...monthly, quotaDirected: null },
      userId,
      bookings: [
        makeBooking({ instanceId: first.id, userId, pool: "quota_directed" }),
        makeBooking({ instanceId: second.id, userId, pool: "quota_directed" }),
      ],
      instancesById: instanceMap([first, second, target]),
      consumption: { usedTotal: 2, usedDirected: 2, usedOpen: 0, packGrants: [] },
    });
    expect(result.pool).toBe("quota_directed");
  });

  it("still rejects a full class when the member has unlimited quota", () => {
    const instance = makeInstance({
      date: "2026-10-27",
      kind: "directed",
      title: "WOD",
      capacity: 1,
    });
    const bookings = [makeBooking({ instanceId: instance.id, userId: "other", pool: "quota_directed" })];
    expectCode(
      () =>
        evaluateBooking({
          now: atBoxTime("2026-10-26", "09:00"),
          instance,
          membership,
          tariff: { ...monthly, quotaTotal: null, quotaDirected: null, quotaOpen: null },
          userId,
          bookings,
          instancesById: instanceMap([instance]),
          consumption: { usedTotal: 0, usedDirected: 0, usedOpen: 0, packGrants: [] },
        }),
      "FULL",
    );
  });
});

describe("cancellation", () => {
  it("returns quota for a member inside the window", () => {
    const startAt = atBoxTime("2026-10-29", "18:00");
    expect(evaluateMemberCancellation(atBoxTime("2026-10-29", "16:00"), startAt)).toEqual({
      quotaReturned: true,
    });
  });

  it("blocks a member inside the last two hours", () => {
    const startAt = atBoxTime("2026-10-29", "18:00");
    try {
      evaluateMemberCancellation(atBoxTime("2026-10-29", "16:00:01"), startAt);
      throw new Error("expected DomainError");
    } catch (error) {
      expect(error).toBeInstanceOf(DomainError);
      expect((error as DomainError).code).toBe("CANCELLATION_CLOSED");
    }
  });

  it("lets staff keep or return quota", () => {
    expect(evaluateStaffCancellation()).toEqual({ quotaReturned: true });
    expect(evaluateStaffCancellation(false)).toEqual({ quotaReturned: false });
  });

  it("returns every booking when the box cancels the class", () => {
    const instance = makeInstance({ date: "2026-10-27", kind: "directed", title: "WOD" });
    const bookings = [
      makeBooking({ instanceId: instance.id, userId: "a", pool: "quota_directed" }),
      makeBooking({ instanceId: instance.id, userId: "b", pool: "pack" }),
      makeBooking({
        instanceId: instance.id,
        userId: "c",
        pool: "quota_directed",
        status: "cancelled",
        quotaReturned: false,
      }),
    ];
    const next = cancelInstanceBookings(bookings, instance.id, atBoxTime("2026-10-26", "09:00"), "admin-1");
    expect(next.filter((booking) => booking.status === "active")).toHaveLength(0);
    expect(next[0]?.quotaReturned).toBe(true);
    expect(next[1]?.quotaReturned).toBe(true);
    expect(next[2]?.quotaReturned).toBe(false);

    expect(
      quotaUsed({
        bookings: next,
        instancesById: instanceMap([instance]),
        userId: "a",
        period: "week", periodDate: instance.date,
        kind: "directed",
      }),
    ).toBe(0);
    expect(bookingCountsTowardQuota(next[1]!)).toBe(false);
  });
});
