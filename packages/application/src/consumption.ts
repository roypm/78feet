import { sql } from 'drizzle-orm';
import { quotaPeriodStartDate, quotaPeriodEndDate, type AvailablePack, type QuotaPeriod } from '@78feet/domain';
import type { Transaction, Database } from '@78feet/db/connection';

export type MemberConsumption = {
  usedTotal: number;
  usedDirected: number;
  usedOpen: number;
  packGrants: AvailablePack[];
};

export async function memberConsumption(
  db: Transaction | Database,
  userId: string,
  date: string,
  period: QuotaPeriod | null,
): Promise<MemberConsumption> {
  const start = period ? quotaPeriodStartDate(date, period) : null;
  const end = period ? quotaPeriodEndDate(date, period) : null;
  const result = await db.execute<{
    usedTotal: number;
    usedDirected: number;
    usedOpen: number;
  }>(sql`
    SELECT
      count(*) FILTER (WHERE b.pool IN ('quota_directed','quota_open') AND i.date BETWEEN ${start}::date AND ${end}::date)::int AS "usedTotal",
      count(*) FILTER (WHERE b.pool = 'quota_directed' AND i.date BETWEEN ${start}::date AND ${end}::date)::int AS "usedDirected",
      count(*) FILTER (WHERE b.pool = 'quota_open' AND i.date BETWEEN ${start}::date AND ${end}::date)::int AS "usedOpen"
    FROM booking b JOIN class_instance i ON i.id=b.instance_id
    WHERE b.user_id=${userId}::uuid AND (b.status='active' OR b.quota_returned=false)`);

  const grants = await db.execute<{
    id: string;
    scope: AvailablePack['scope'];
    balance: number;
    createdAt: Date;
    sourceName: string | null;
  }>(sql`
    SELECT g.id,g.scope,
      (g.quantity + coalesce((SELECT sum(c.quantity) FROM credit_grant c WHERE c.correction_of_id=g.id),0)
        - (SELECT count(*) FROM booking b WHERE b.credit_grant_id=g.id AND (b.status='active' OR b.quota_returned=false)))::int AS balance,
      g.created_at AS "createdAt",g.source_tariff_name AS "sourceName"
    FROM credit_grant g
    WHERE g.user_id=${userId}::uuid AND g.correction_of_id IS NULL
    ORDER BY g.created_at,g.id`);

  return {
    ...result.rows[0],
    packGrants: grants.rows.filter((grant) => grant.balance > 0),
  };
}
