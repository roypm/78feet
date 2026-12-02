import { createHash, randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import {
  assignPool,
  DomainError,
  evaluateMemberCancellation,
  quotaPeriodForConsumption,
  quotaPeriodStartDate,
  type BookingAssignment,
} from "@78feet/domain";
import type { Database, Transaction } from "@78feet/db/connection";
import {
  booking,
  classInstance,
  user,
  membership,
  tariff,
  classType,
} from "@78feet/db/schema";
import { memberConsumption } from "./consumption.ts";
import { lockConsumptionRules } from "./class-consumption.ts";

// Every writer takes class rows in UUID order before member rows in UUID order.
export async function lockRows(tx: Transaction, instances: string[], members: string[]) {
  for (const id of [...new Set(instances)].sort()) {
    await tx.execute(sql`SELECT id FROM class_instance WHERE id=${id}::uuid FOR UPDATE`);
  }
  for (const id of [...new Set(members)].sort()) {
    await tx.execute(sql`SELECT id FROM "user" WHERE id=${id}::uuid FOR UPDATE`);
  }
}

function bookingToken(params: {
  userId: string;
  instanceId: string;
  classKind: "directed" | "open";
  assignment: BookingAssignment;
  scope: string;
  balance: number;
  tariffId: string | null;
  used: { usedTotal: number; usedDirected: number; usedOpen: number };
  adjustments: { kind: string; delta: number }[];
}) {
  return createHash("sha256")
    .update(JSON.stringify([
      params.userId,
      params.instanceId,
      params.classKind,
      params.assignment.pool,
      params.assignment.creditGrantId,
      params.scope,
      params.balance,
      params.tariffId,
      params.used,
      params.adjustments,
    ]))
    .digest("hex");
}

export async function reserve(
  db: Database,
  instanceId: string,
  userId: string,
  actorId: string,
  now: Date,
  confirmationToken?: string,
) {
  return db.transaction(async (tx) => {
    await lockConsumptionRules(tx);
    await lockRows(tx, [instanceId], [userId]);
    const [instance] = await tx.select().from(classInstance).where(eq(classInstance.id, instanceId));
    const [member] = await tx
      .select({ role: user.role, status: user.status })
      .from(user)
      .where(eq(user.id, userId));
    if (
      !instance || instance.status !== "scheduled" || instance.startAt <= now ||
      !member || member.role !== "member" || member.status !== "active"
    ) throw new DomainError("FORBIDDEN");

    const [current] = await tx
      .select({ membership, tariff })
      .from(membership)
      .innerJoin(tariff, eq(membership.tariffId, tariff.id))
      .where(and(eq(membership.userId, userId), sql`${membership.endedAt} IS NULL`));
    const [type] = await tx.select().from(classType).where(eq(classType.id, instance.classTypeId));
    const consumesQuota = instance.consumptionOverride ?? type.consumesQuota;

    const overlaps = await tx.execute(
      sql`SELECT 1 FROM booking b JOIN class_instance i ON i.id=b.instance_id WHERE b.user_id=${userId}::uuid AND b.status='active' AND i.start_at<${instance.endAt} AND i.end_at>${instance.startAt} LIMIT 1`,
    );
    if (overlaps.rowCount) throw new DomainError("OVERLAP");
    const occupancy = await tx.execute<{ n: number }>(
      sql`SELECT count(*)::int n FROM booking WHERE instance_id=${instanceId}::uuid AND status='active'`,
    );
    if (occupancy.rows[0].n >= instance.capacity) throw new DomainError("FULL");

    let assignment: BookingAssignment = { pool: "free", creditGrantId: null, sourceName: null };
    if (consumesQuota) {
      const period = current ? quotaPeriodForConsumption(current.tariff.consumptionModel) : null;
      const consumption = await memberConsumption(tx, userId, instance.date, period);
      const adjustmentRows = period
        ? (await tx.execute<{ kind: string; delta: number }>(
            sql`SELECT kind,sum(delta)::int delta FROM quota_adjustment WHERE user_id=${userId}::uuid AND period=${period} AND period_start=${quotaPeriodStartDate(instance.date, period)}::date GROUP BY kind ORDER BY kind`,
          )).rows
        : [];
      assignment = assignPool({
        tariff: current?.tariff ?? null,
        classKind: instance.kind,
        ...consumption,
        totalAdjustment: adjustmentRows.find((row) => row.kind === "total")?.delta ?? 0,
        directedAdjustment: adjustmentRows.find((row) => row.kind === "directed")?.delta ?? 0,
        openAdjustment: adjustmentRows.find((row) => row.kind === "open")?.delta ?? 0,
      });

      if (assignment.pool === "pack") {
        const selected = consumption.packGrants.find((grant) => grant.id === assignment.creditGrantId);
        if (!selected) throw new DomainError("QUOTA_EXHAUSTED");
        const token = bookingToken({
          userId,
          instanceId,
          classKind: instance.kind,
          assignment,
          scope: selected.scope,
          balance: selected.balance,
          tariffId: current?.tariff.id ?? null,
          used: consumption,
          adjustments: adjustmentRows,
        });
        if (confirmationToken !== token) {
          const label = selected.sourceName
            ? ` «${selected.sourceName}»`
            : selected.scope === "mixed" ? " mixto" : selected.scope === "open" ? " de Open" : " de dirigidas";
          throw new DomainError(
            "CONFIRM_REQUIRED",
            `Esta reserva consumirá 1 clase del bono${label}. Quedarán ${selected.balance - 1}. Confirma para continuar.`,
            {
              confirmationToken: token,
              bookingConfirmation: {
                classKind: instance.kind,
                scope: selected.scope,
                sourceName: selected.sourceName,
                balanceAfter: selected.balance - 1,
              },
            },
          );
        }
      }
    }

    const [created] = await tx
      .insert(booking)
      .values({
        id: randomUUID(),
        instanceId,
        userId,
        pool: assignment.pool,
        creditGrantId: assignment.pool === "pack" ? assignment.creditGrantId : null,
        quotaTariffId:
          assignment.pool === "quota_directed" || assignment.pool === "quota_open"
            ? current?.tariff.id ?? null
            : null,
        status: "active",
        createdBy: actorId,
        createdAt: now,
      })
      .returning();
    return created;
  });
}

export async function cancel(
  db: Database,
  bookingId: string,
  actorId: string,
  memberOnly: boolean,
  returnQuota: boolean,
  now: Date,
) {
  const [target] = await db
    .select({ instanceId: booking.instanceId, userId: booking.userId })
    .from(booking)
    .where(eq(booking.id, bookingId));
  if (!target || (memberOnly && target.userId !== actorId)) throw new DomainError("FORBIDDEN");
  return db.transaction(async (tx) => {
    await lockRows(tx, [target.instanceId], [target.userId]);
    const [existing] = await tx
      .select({ booking, instance: classInstance })
      .from(booking)
      .innerJoin(classInstance, eq(booking.instanceId, classInstance.id))
      .where(eq(booking.id, bookingId));
    if (!existing || existing.booking.status !== "active") throw new DomainError("FORBIDDEN");
    const quotaReturned = memberOnly
      ? evaluateMemberCancellation(now, existing.instance.startAt).quotaReturned
      : returnQuota;
    return (
      await tx
        .update(booking)
        .set({ status: "cancelled", cancelledAt: now, cancelledBy: actorId, quotaReturned })
        .where(eq(booking.id, bookingId))
        .returning()
    )[0];
  });
}
