export const ERROR_CODES = [
  "FULL",
  "QUOTA_EXHAUSTED",
  "OVERLAP",
  "CANCELLATION_CLOSED",
  "NO_MEMBERSHIP",
  "FORBIDDEN",
  "ACCOUNT_LOCKED",
  "CLASS_TYPE_IN_USE",
  "CONFIRM_REQUIRED",
  "SCHEDULE_CLOSED",
] as const;

export type ErrorCode = (typeof ERROR_CODES)[number];

export const errorMessages: Record<ErrorCode, string> = {
  FULL: "Clase completa",
  QUOTA_EXHAUSTED: "Sin cupo disponible",
  OVERLAP: "Ya tenés otra reserva a esa hora",
  CANCELLATION_CLOSED: "Cancelación cerrada",
  NO_MEMBERSHIP: "Sin membresía activa",
  FORBIDDEN: "No permitido",
  ACCOUNT_LOCKED: "Cuenta bloqueada. Pedí el reset al staff.",
  CLASS_TYPE_IN_USE: "Ese tipo todavía se usa",
  CONFIRM_REQUIRED: "Hay que confirmar el cambio",
  SCHEDULE_CLOSED: "El box está cerrado en ese horario",
};

export class DomainError extends Error {
  readonly code: ErrorCode;
  readonly details: Record<string, unknown> | undefined;

  constructor(
    code: ErrorCode,
    message: string = errorMessages[code],
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "DomainError";
    this.code = code;
    this.details = details;
  }
}

export function apiErrorBody(error: DomainError): {
  error: { code: ErrorCode; message: string };
  detachCount?: number;
  confirmationToken?: string;
  bookingConfirmation?: {
    classKind: "directed" | "open";
    scope: "directed" | "open" | "mixed";
    sourceName: string | null;
    balanceAfter: number;
  };
} {
  const body: {
    error: { code: ErrorCode; message: string };
    detachCount?: number;
    confirmationToken?: string;
    bookingConfirmation?: {
      classKind: "directed" | "open";
      scope: "directed" | "open" | "mixed";
      sourceName: string | null;
      balanceAfter: number;
    };
  } = {
    error: { code: error.code, message: error.message },
  };
  const detachCount = error.details?.detachCount;
  if (typeof detachCount === "number") body.detachCount = detachCount;
  if (typeof error.details?.confirmationToken === "string")
    body.confirmationToken = error.details.confirmationToken;
  const bookingConfirmation = error.details?.bookingConfirmation;
  if (bookingConfirmation && typeof bookingConfirmation === "object") {
    const value = bookingConfirmation as Record<string, unknown>;
    if (
      (value.classKind === "directed" || value.classKind === "open") &&
      (value.scope === "directed" || value.scope === "open" || value.scope === "mixed") &&
      (value.sourceName === null || typeof value.sourceName === "string") &&
      typeof value.balanceAfter === "number"
    ) {
      body.bookingConfirmation = {
        classKind: value.classKind,
        scope: value.scope,
        sourceName: value.sourceName,
        balanceAfter: value.balanceAfter,
      };
    }
  }
  return body;
}
