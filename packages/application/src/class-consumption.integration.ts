import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { Pool } from "pg";
import type { Database } from "@78feet/db/connection";
import { DomainError } from "@78feet/domain";
import { createClassType, updateClassType } from "./catalog.ts";
import { createExtraInstance, patchInstance } from "./instances.ts";
import { reserve, cancel } from "./bookings.ts";
import { memberConsumption } from "./consumption.ts";
import { getInstanceDetail } from "./calendar.ts";

async function confirmation(run: () => Promise<unknown>) {
  try {
    await run();
    assert.fail("Expected explicit confirmation");
  } catch (e) {
    assert.ok(e instanceof DomainError);
    assert.equal(e.code, "CONFIRM_REQUIRED");
    assert.equal(typeof e.details?.confirmationToken, "string");
    return e.details!.confirmationToken as string;
  }
}

async function reserveWithBonusConfirmation(db: Database, instanceId: string, userId: string, now: Date) {
  try {
    return await reserve(db, instanceId, userId, userId, now);
  } catch (error) {
    assert.ok(error instanceof DomainError);
    assert.equal(error.code, "CONFIRM_REQUIRED");
    const token = error.details?.confirmationToken;
    assert.equal(typeof token, "string");
    return reserve(db, instanceId, userId, userId, now, token as string);
  }
}
export async function verifyClassConsumption(db: Database, pool: Pool) {
  const now = new Date("2030-01-01T00:00:00Z");
  const box = randomUUID(),
    member = randomUUID(),
    other = randomUUID(),
    plan = randomUUID();
  await pool.query(
    `INSERT INTO box(id,name,slug,weekly_hours) VALUES($1::uuid,'Consumption QA',$1::text,$2)`,
    [
      box,
      JSON.stringify(
        Array.from({ length: 7 }, (_, i) => ({
          weekday: i + 1,
          intervals: [{ openTime: "07:00", closeTime: "21:00" }],
        })),
      ),
    ],
  );
  for (const id of [member, other]) {
    await pool.query(
      `INSERT INTO member_auth_user(id,name,email,username,created_at,updated_at) VALUES($1,'QA',$2,$1,now(),now())`,
      [id, id + "@example.org"],
    );
    await pool.query(
      `INSERT INTO "user"(id,auth_realm,auth_user_id,role,status,first_name,last_name,updated_at) VALUES($1::uuid,'member',$1::text,'member','active','QA','Consumption',now())`,
      [id],
    );
  }
  const type = await createClassType(db, {
    name: "Consumption test",
    kind: "directed",
    consumesQuota: false,
  });
  const extra = (time: string, override: boolean | null = null) =>
    createExtraInstance(
      db,
      {
        boxId: box,
        date: "2031-01-06",
        startTime: time + ":00",
        endTime: (Number(time) + 1).toString().padStart(2, "0") + ":00",
        classTypeId: type.id,
        capacity: 1,
        consumptionOverride: override,
      },
      now,
    );
  const inherited = await extra("09"),
    explicit = await extra("11", false),
    normal = await extra("13", true),
    empty = await extra("15");
  const before = await memberConsumption(db, member, "2031-01-06", "week");
  const booked = await reserve(db, inherited.id, member, member, now);
  assert.equal(booked.pool, "free");
  assert.deepEqual(
    await memberConsumption(db, member, "2031-01-06", "week"),
    before,
  );
  await assert.rejects(
    reserve(db, inherited.id, other, other, now),
    (e) => e instanceof DomainError && e.code === "FULL",
  );
  await assert.rejects(
    reserve(db, inherited.id, member, member, now),
    (e) => e instanceof DomainError && e.code === "OVERLAP",
  );
  await assert.rejects(
    reserve(db, normal.id, member, member, now),
    (e) => e instanceof DomainError && e.code === "NO_MEMBERSHIP",
  );
  await pool.query(`UPDATE "user" SET status='inactive' WHERE id=$1`, [other]);
  await assert.rejects(
    reserve(db, explicit.id, other, other, now),
    (e) => e instanceof DomainError && e.code === "FORBIDDEN",
  );
  await pool.query(`UPDATE "user" SET status='active' WHERE id=$1`, [other]);
  const token = await confirmation(() =>
    updateClassType(
      db,
      type.id,
      { consumesQuota: true },
      undefined,
      member,
      now,
    ),
  );
  const otherBooking = await reserve(db, empty.id, other, other, now);
  const fresh = await confirmation(() =>
    updateClassType(
      db,
      type.id,
      { consumesQuota: true, consumptionConfirmation: token },
      undefined,
      member,
      now,
    ),
  );
  assert.notEqual(
    fresh,
    token,
    "new bookings invalidate the impact confirmation",
  );
  assert.equal(
    (await pool.query("SELECT status FROM booking WHERE id=$1", [booked.id]))
      .rows[0].status,
    "active",
    "preview does not mutate",
  );
  await updateClassType(
    db,
    type.id,
    { consumesQuota: true, consumptionConfirmation: fresh },
    undefined,
    member,
    now,
  );
  for (const id of [booked.id, otherBooking.id])
    assert.equal(
      (await pool.query("SELECT status FROM booking WHERE id=$1", [id])).rows[0]
        .status,
      "cancelled",
    );
  assert.equal(
    (
      await getInstanceDetail(
        db,
        { id: member, role: "member" },
        explicit.id,
        now,
      )
    ).consumesQuota,
    false,
    "explicit override survives type edit",
  );
  const explicitBooking = await reserve(db, explicit.id, member, member, now);
  assert.equal(explicitBooking.pool, "free");
  await cancel(db, explicitBooking.id, member, true, true, now);
  assert.deepEqual(
    await memberConsumption(db, member, "2031-01-06", "week"),
    before,
    "free cancellation changes no balance",
  );
  const zeroToken = await confirmation(() =>
    patchInstance(db, empty.id, { consumptionOverride: false }, member, now),
  );
  await patchInstance(
    db,
    empty.id,
    { consumptionOverride: false, consumptionConfirmation: zeroToken },
    member,
    now,
  );
  assert.equal((await reserve(db, empty.id, other, other, now)).pool, "free");
  await pool.query(
    `INSERT INTO tariff(id,name,price_cents,consumption_model,billing_period,quota_total,quota_directed,quota_open,directed_access,open_access) VALUES($1,'QA plan',1000,'weekly_quota','monthly',1,1,0,'included','pack_only')`,
    [plan],
  );
  await pool.query(
    "INSERT INTO membership(user_id,tariff_id,started_at) VALUES($1,$2,$3)",
    [member, plan, now],
  );
  const paid = await reserve(db, normal.id, member, member, now);
  assert.equal(paid.pool, "quota_directed");
  assert.equal(
    (await memberConsumption(db, member, "2031-01-06", "week")).usedDirected,
    1,
  );
  const refundToken = await confirmation(() =>
    patchInstance(db, normal.id, { consumptionOverride: false }, member, now),
  );
  await patchInstance(
    db,
    normal.id,
    { consumptionOverride: false, consumptionConfirmation: refundToken },
    member,
    now,
  );
  assert.equal(
    (await memberConsumption(db, member, "2031-01-06", "week")).usedDirected,
    0,
    "consumption change refunds quota",
  );
  assert.equal(
    (await reserve(db, normal.id, member, member, now)).pool,
    "free",
  );
  const chargeToken = await confirmation(() =>
    patchInstance(db, normal.id, { consumptionOverride: true }, member, now),
  );
  await patchInstance(
    db,
    normal.id,
    { consumptionOverride: true, consumptionConfirmation: chargeToken },
    member,
    now,
  );
  await pool.query("UPDATE tariff SET quota_directed=0 WHERE id=$1", [plan]);
  await pool.query(
    "INSERT INTO credit_grant(user_id,quantity,scope,created_by) VALUES($1,1,'directed',$1)",
    [member],
  );
  assert.equal(
    (await reserveWithBonusConfirmation(db, normal.id, member, now)).pool,
    "pack",
  );
  assert.equal(
    (await memberConsumption(db, member, "2031-01-06", "week")).packGrants.reduce((total, grant) => total + grant.balance, 0),
    0,
  );
  const packRefund = await confirmation(() =>
    patchInstance(db, normal.id, { consumptionOverride: false }, member, now),
  );
  await patchInstance(
    db,
    normal.id,
    { consumptionOverride: false, consumptionConfirmation: packRefund },
    member,
    now,
  );
  assert.equal(
    (await memberConsumption(db, member, "2031-01-06", "week")).packGrants.reduce((total, grant) => total + grant.balance, 0),
    1,
    "consumption change refunds pack balance",
  );
  console.log(
    "PASS: free classes without membership/balance, overrides, occupancy/overlap/inactive guards, preview rollback, stale confirmations, refunds and free cancellation",
  );
}
