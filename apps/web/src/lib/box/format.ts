import { atBoxTime, formatQuotaUsedLimit, isUnlimitedQuota, type QuotaLimit } from "@78feet/domain";

const timeFormat = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  hour: "2-digit",
  minute: "2-digit",
});

const dayFormat = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  weekday: "long",
  day: "numeric",
  month: "short",
});

const weekdayFormat = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  weekday: "short",
});

const dayNumberFormat = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  day: "numeric",
});

const rangeFormat = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  day: "numeric",
  month: "short",
});

const chipDayFormat = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  day: "numeric",
});

const chipMonthFormat = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  month: "short",
});

const moneyFormat = new Intl.NumberFormat("es-ES", {
  style: "currency",
  currency: "EUR",
});

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function formatTime(value: Date): string {
  return timeFormat.format(value);
}

export function formatDay(isoDate: string): string {
  return capitalize(dayFormat.format(atBoxTime(isoDate, "12:00")));
}

export function formatWeekday(isoDate: string): string {
  return capitalize(weekdayFormat.format(atBoxTime(isoDate, "12:00")).replace(".", ""));
}

export function formatDayNumber(isoDate: string): string {
  return dayNumberFormat.format(atBoxTime(isoDate, "12:00"));
}

export function formatWeekRange(from: string, to: string): string {
  const start = rangeFormat.format(atBoxTime(from, "12:00"));
  const end = rangeFormat.format(atBoxTime(to, "12:00"));
  return `${start} – ${end}`;
}

export function formatWeekChip(isoDate: string): { day: string; month: string } {
  const at = atBoxTime(isoDate, "12:00");
  return {
    day: chipDayFormat.format(at),
    month: chipMonthFormat.format(at).replace(".", ""),
  };
}

const monthFormat = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  month: "long",
  year: "numeric",
});

export function formatMonth(isoMonth: string): string {
  const [year, month] = isoMonth.split("-");
  return capitalize(monthFormat.format(atBoxTime(`${year}-${month}-01`, "12:00")));
}

const recordedAtFormat = new Intl.DateTimeFormat("es-ES", {
  timeZone: "Europe/Madrid",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatRecordedAt(isoDateTime: string): string {
  return recordedAtFormat.format(new Date(isoDateTime)).replace(".", "");
}

export function formatPrice(cents: number): string {
  return moneyFormat.format(cents / 100);
}

export function freeSpotLabel(free: number): string {
  if (free <= 0) return "Completa";
  if (free === 1) return "1 libre";
  return `${free} libres`;
}

export function kindLabel(kind: "directed" | "open"): string {
  return kind === "directed" ? "Dirigida" : "Open";
}

export function kindGroupLabel(kind: "directed" | "open"): string {
  return kind === "directed" ? "Dirigidas" : "Open";
}

export function memberFullName(firstName: string, lastName: string): string {
  return `${firstName} ${lastName}`.trim();
}

export const EMPTY_FIELD = "—";

export function emptyField(value: string | null | undefined): string {
  const text = value?.trim() ?? "";
  return text || EMPTY_FIELD;
}

/** Solo lectura: agrupa móviles españoles de 9 cifras como `666 66 66 66` (o `+34 …`). */
export function displayPhone(value: string | null | undefined): string {
  const raw = value?.trim() ?? "";
  if (!raw) return EMPTY_FIELD;
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 0) return raw;

  const hasCountry = digits.startsWith("34") && digits.length >= 11;
  const national = hasCountry ? digits.slice(2, 11) : digits.length === 9 ? digits : null;
  if (national?.length === 9) {
    const grouped = `${national.slice(0, 3)} ${national.slice(3, 5)} ${national.slice(5, 7)} ${national.slice(7, 9)}`;
    return hasCountry ? `+34 ${grouped}` : grouped;
  }

  return raw;
}

export function formatAvailableQuota(used: number, limit: QuotaLimit, adjustment: number): string {
  if (isUnlimitedQuota(limit)) return formatQuotaUsedLimit(used, limit);
  const total = Math.max(0, limit + adjustment);
  const available = Math.max(0, limit - used + adjustment);
  if (total === 0) return "0 clases disponibles";
  return `${available} de ${total} clase${total === 1 ? "" : "s"} disponible${available === 1 ? "" : "s"}`;
}

export function formatEffectiveQuotaRemaining(
  used: number,
  limit: QuotaLimit,
  adjustment: number,
  totalUsed: number,
  totalLimit: QuotaLimit,
  totalAdjustment: number,
): string {
  const typeRemaining = limit === null ? null : Math.max(0, limit + adjustment - used);
  const totalRemaining = totalLimit === null ? null : Math.max(0, totalLimit + totalAdjustment - totalUsed);
  const remaining = typeRemaining === null
    ? totalRemaining
    : totalRemaining === null
      ? typeRemaining
      : Math.min(typeRemaining, totalRemaining);
  return remaining === null
    ? "Ilimitadas"
    : `${remaining} clase${remaining === 1 ? "" : "s"} disponible${remaining === 1 ? "" : "s"}`;
}
