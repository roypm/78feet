import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { DomainError } from "@78feet/domain";
import type { Transaction } from "@78feet/db/connection";

// Serialize rule changes and reservations before acquiring class/member locks.
export async function lockConsumptionRules(tx: Transaction) {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(783004)`);
}

export async function confirmConsumptionChange(
  tx: Transaction,
  ids: string[],
  context: string,
  token?: string,
) {
  const sorted = [...ids].sort();
  for (const id of sorted)
    await tx.execute(
      sql`SELECT id FROM class_instance WHERE id=${id}::uuid FOR UPDATE`,
    );
  const reservations = sorted.length
    ? (
        await tx.execute<{ id: string; userId: string }>(
          sql`SELECT id,user_id AS "userId" FROM booking WHERE instance_id IN (${sql.join(
            sorted.map((id) => sql`${id}::uuid`),
            sql`,`,
          )}) AND status='active' ORDER BY id`,
        )
      ).rows
    : [];
  const confirmationToken = createHash("sha256")
    .update(JSON.stringify([context, sorted, reservations]))
    .digest("hex");
  if (token !== confirmationToken)
    throw new DomainError(
      "CONFIRM_REQUIRED",
      `El cambio afecta a ${sorted.length} sesiones futuras y cancelará ${reservations.length} reservas. Se devolverá el cupo o bono consumido. Los socios tendrán que volver a reservar. ${context.startsWith("type:") ? "Las sesiones con una excepción propia y las clases ya empezadas se conservan." : "El cambio solo afecta a esta sesión."}`,
      { detachCount: reservations.length, confirmationToken },
    );
  for (const id of [...new Set(reservations.map((b) => b.userId))].sort())
    await tx.execute(
      sql`SELECT id FROM "user" WHERE id=${id}::uuid FOR UPDATE`,
    );
  return reservations.length;
}

export async function cancelConsumptionBookings(
  tx: Transaction,
  ids: string[],
  actorId: string,
  now: Date,
) {
  if (!ids.length) return;
  await tx.execute(
    sql`UPDATE booking SET status='cancelled',cancelled_at=${now},cancelled_by=${actorId}::uuid,quota_returned=true WHERE status='active' AND instance_id IN (${sql.join(
      ids.map((id) => sql`${id}::uuid`),
      sql`,`,
    )})`,
  );
}
