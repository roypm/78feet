import { z } from "zod";
import { ERROR_CODES } from "./errors";

export const STORAGE_INT_MAX = 2_147_483_647;
const storageInteger = z
  .number()
  .int()
  .min(-2_147_483_648, "El valor supera el mínimo permitido")
  .max(STORAGE_INT_MAX, "El valor supera el máximo permitido");

export const isoDateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "fecha inválida");

export const roleSchema = z.enum(["member", "coach", "admin"]);
export const userStatusSchema = z.enum(["active", "inactive"]);
export const userThemeSchema = z.enum(["system", "light", "dark"]);
export const ownPreferencesSchema = z
  .object({
    theme: userThemeSchema.optional(),
    preferenceBoxId: z.string().uuid().nullable().optional(),
  })
  .strict()
  .refine((body) => body.theme !== undefined || body.preferenceBoxId !== undefined, {
    message: "Indicá al menos una preferencia",
  });
export const tariffConsumptionSchema = z.enum(["weekly_quota", "monthly_quota", "pack"]);
export const tariffBillingSchema = z.enum(["monthly", "quarterly", "semiannual", "annual", "none", "one_time"]);
export const paymentBillingSchema = z.enum(["monthly", "quarterly", "semiannual", "annual", "one_time"]);
export const classKindSchema = z.enum(["directed", "open"]);
export const instanceStatusSchema = z.enum(["scheduled", "cancelled"]);
export const bookingPoolSchema = z.enum(["quota_directed", "quota_open", "pack", "free"]);
export const bookingStatusSchema = z.enum(["active", "cancelled"]);
export const errorCodeSchema = z.enum(ERROR_CODES);

export const apiErrorSchema = z.object({
  error: z.object({
    code: errorCodeSchema,
    message: z.string(),
  }),
});

export const loginRequestSchema = z.object({
  loginId: z.string().min(1),
  password: z.string().min(1),
});

export const sessionUserSchema = z.object({
  id: z.string().uuid(),
  loginId: z.string(),
  role: roleSchema,
  firstName: z.string(),
  lastName: z.string(),
});

export const loginResponseSchema = z.object({
  user: sessionUserSchema,
  theme: userThemeSchema,
});

export const meResponseSchema = z.object({
  user: sessionUserSchema,
});

export const calendarQuerySchema = z.object({
  from: isoDateSchema,
  to: isoDateSchema,
});

export const createBookingRequestSchema = z.object({
  instanceId: z.string().uuid(),
});

export const createAdminBookingRequestSchema = z.object({
  instanceId: z.string().uuid(),
  userId: z.string().uuid(),
});

export const cancelAdminBookingQuerySchema = z.object({
  returnQuota: z.enum(["true", "false"]).optional(),
});

const clockSchema = z
  .string()
  .regex(/^\d{2}:\d{2}(?::\d{2})?$/, "Hora inválida")
  .refine((value) => {
    const [hour, minute, second = 0] = value.split(":").map(Number);
    return hour! < 24 && minute! < 60 && second! < 60;
  }, "Hora inválida");

function usesPeriodicQuota(consumption: z.infer<typeof tariffConsumptionSchema>): boolean {
  return consumption === "weekly_quota" || consumption === "monthly_quota";
}

export const tariffWriteSchema = z
  .object({
    name: z.string().trim().min(1, "El nombre es obligatorio"),
    consumptionModel: tariffConsumptionSchema,
    billingPeriod: tariffBillingSchema,
    priceCents: storageInteger.min(0, "El precio no puede ser negativo"),
    quotaDirected: storageInteger.min(0).nullable().optional(),
    quotaOpen: storageInteger.min(0).nullable().optional(),
    packClasses: storageInteger.positive().nullable().optional(),
    active: z.boolean().optional(),
  })
  .superRefine((value, ctx) => {
    const quotaDirected = value.quotaDirected === undefined ? 0 : value.quotaDirected;
    const quotaOpen = value.quotaOpen === undefined ? 0 : value.quotaOpen;
    const packClasses = value.packClasses ?? null;
    if (usesPeriodicQuota(value.consumptionModel) && packClasses !== null) {
      ctx.addIssue({
        code: "custom",
        message: "El cupo por periodo no lleva tamaño de bono",
        path: ["packClasses"],
      });
    }
    if (value.consumptionModel === "pack" && packClasses === null) {
      ctx.addIssue({
        code: "custom",
        message: "Un bono necesita cuántas clases incluye",
        path: ["packClasses"],
      });
    }
    if (value.consumptionModel === "pack" && (quotaDirected !== 0 || quotaOpen !== 0)) {
      ctx.addIssue({
        code: "custom",
        message: "Un bono no tiene cupo periódico",
        path: ["quotaDirected"],
      });
    }
    if (value.consumptionModel === "pack" && value.billingPeriod !== "one_time") {
      ctx.addIssue({
        code: "custom",
        message: "Un bono se factura como pago único",
        path: ["billingPeriod"],
      });
    }
    if (usesPeriodicQuota(value.consumptionModel) && value.billingPeriod === "one_time") {
      ctx.addIssue({
        code: "custom",
        message: "El cupo por periodo no usa pago único",
        path: ["billingPeriod"],
      });
    }
  })
  .transform((value) => ({
    name: value.name,
    consumptionModel: value.consumptionModel,
    billingPeriod: value.billingPeriod,
    priceCents: value.priceCents,
    quotaDirected: usesPeriodicQuota(value.consumptionModel)
      ? value.quotaDirected === undefined
        ? 0
        : value.quotaDirected
      : 0,
    quotaOpen: usesPeriodicQuota(value.consumptionModel) ? (value.quotaOpen === undefined ? 0 : value.quotaOpen) : 0,
    packClasses: value.consumptionModel === "pack" ? (value.packClasses ?? null) : null,
    active: value.active ?? true,
  }));

export const patchTariffSchema = z
  .object({
    name: z.string().trim().min(1, "El nombre es obligatorio").optional(),
    consumptionModel: tariffConsumptionSchema.optional(),
    billingPeriod: tariffBillingSchema.optional(),
    priceCents: storageInteger.min(0, "El precio no puede ser negativo").optional(),
    quotaDirected: storageInteger.min(0).nullable().optional(),
    quotaOpen: storageInteger.min(0).nullable().optional(),
    packClasses: storageInteger.positive().nullable().optional(),
    active: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Nada para actualizar" });

export const createMemberSchema = z.object({
  dni: z.string().trim().min(1, "El DNI es obligatorio"),
  password: z.string().min(8, "La contraseña tiene que tener al menos 8 caracteres"),
  firstName: z.string().trim().min(1, "El nombre es obligatorio"),
  lastName: z.string().trim().min(1, "El apellido es obligatorio"),
  phone: z.string().trim().min(1).nullable().optional(),
  email: z.string().trim().email("Email inválido").nullable().optional(),
  tariffId: z.string().uuid(),
  paymentBoxId: z.string().uuid().optional(),
});

export const patchMemberSchema = z
  .object({
    dni: z.string().trim().min(1, "El DNI es obligatorio").optional(),
    firstName: z.string().trim().min(1, "El nombre es obligatorio").optional(),
    lastName: z.string().trim().min(1, "El apellido es obligatorio").optional(),
    phone: z.string().trim().min(1).nullable().optional(),
    email: z.string().trim().email("Email inválido").nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Nada para actualizar" });

export const changeTariffSchema = z.object({
  tariffId: z.string().uuid(),
});

export const grantCreditsSchema = z.object({
  quantity: z
    .number()
    .int()
    .min(-2_147_483_648)
    .max(STORAGE_INT_MAX, "El valor supera el máximo permitido")
    .refine((value) => value !== 0, { message: "La cantidad no puede ser cero" }),
  note: z.string().trim().min(1).nullable().optional(),
});

export const quotaAdjustmentSchema = z.object({
  kind: classKindSchema,
  delta: z
    .number()
    .int()
    .min(-2_147_483_648)
    .max(STORAGE_INT_MAX, "El valor supera el máximo permitido")
    .refine((value) => value !== 0, { message: "Indicá cuántas clases" }),
  note: z.string().trim().min(1).nullable().optional(),
});

export const resetPasswordSchema = z.object({
  password: z.string().min(8, "La contraseña tiene que tener al menos 8 caracteres"),
});

export const memberListQuerySchema = z.object({
  status: z.enum(["active", "inactive", "all"]).default("active"),
});

export const boxNameSchema = z
  .string()
  .trim()
  .min(1, "El nombre es obligatorio")
  .max(40, "El nombre puede tener hasta 40 caracteres");

export const createBoxSchema = z.object({ name: boxNameSchema });

export const paymentBoxSchema = z.object({
  paymentBoxId: z.string().uuid(),
});

export const templateWriteSchema = z.object({
  weekday: storageInteger.min(1).max(7),
  startTime: clockSchema,
  endTime: clockSchema,
  classTypeId: z.string().uuid(),
  coachId: z.string().uuid().nullable().optional(),
  defaultCapacity: storageInteger.positive("El aforo tiene que ser mayor que cero"),
  boxId: z.string().uuid().optional(),
});

export const patchTemplateSchema = templateWriteSchema
  .omit({ boxId: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, { message: "Nada para actualizar" });

export const applyTemplateDraftUpdatedSchema = patchTemplateSchema.and(z.object({ id: z.string().uuid() }));

export const applyTemplateDraftSchema = z.object({
  boxId: z.string().uuid(),
  deletedIds: z.array(z.string().uuid()),
  updated: z.array(applyTemplateDraftUpdatedSchema),
  created: z.array(templateWriteSchema.omit({ boxId: true })),
});

export const classTypeWriteSchema = z.object({
  name: z.string().trim().min(1, "El nombre es obligatorio"),
  kind: classKindSchema,
  consumesQuota: z.boolean().optional(),
});

export const classTypePatchSchema = z
  .object({
    consumesQuota: z.boolean().optional(),
    consumptionConfirmation: z.string().optional(),
    name: z.string().trim().min(1, "El nombre es obligatorio").optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Nada para actualizar" });

export const trainingPhaseSchema = z.object({
  name: z.string().trim().min(1, "Cada fase necesita un nombre"),
  blocks: z
    .array(z.object({ body: z.string().trim().min(1, "Un bloque no puede estar vacío") }))
    .min(1, "Cada fase necesita al menos un bloque"),
});

export const trainingWriteSchema = z.object({
  name: z.string(),
  classTypeId: z.string().uuid(),
  phases: z.array(trainingPhaseSchema).min(1, "Un entrenamiento necesita al menos una fase"),
  confirmDetach: z.boolean().optional(),
});

export const trainingPatchSchema = z
  .object({
    name: z.string().optional(),
    classTypeId: z.string().uuid().optional(),
    phases: z.array(trainingPhaseSchema).min(1, "Un entrenamiento necesita al menos una fase").optional(),
    confirmDetach: z.boolean().optional(),
  })
  .refine((value) => value.name !== undefined || value.classTypeId !== undefined || value.phases !== undefined, {
    message: "Nada para actualizar",
  });

export const trainingListQuerySchema = z.object({
  classTypeId: z.string().uuid().optional(),
});

export const patchInstanceSchema = z
  .object({
    consumptionOverride: z.boolean().nullable().optional(),
    consumptionConfirmation: z.string().optional(),
    startTime: clockSchema.optional(),
    endTime: clockSchema.optional(),
    classTypeId: z.string().uuid().optional(),
    coachId: z.string().uuid().nullable().optional(),
    capacity: storageInteger.positive("El aforo tiene que ser mayor que cero").optional(),
    status: instanceStatusSchema.optional(),
    cancelReason: z.string().trim().min(1).nullable().optional(),
    trainingId: z.string().uuid().nullable().optional(),
    confirmCapacity: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).some((key) => key !== "confirmCapacity"), {
    message: "Nada para actualizar",
  });

export const createInstanceSchema = z.object({
  consumptionOverride: z.boolean().nullable().optional(),
  date: isoDateSchema,
  startTime: clockSchema,
  endTime: clockSchema,
  classTypeId: z.string().uuid(),
  coachId: z.string().uuid().nullable().optional(),
  capacity: storageInteger.positive("El aforo tiene que ser mayor que cero"),
  boxId: z.string().uuid().optional(),
});

const openingIntervalSchema = z
  .object({
    openTime: clockSchema,
    closeTime: clockSchema,
  })
  .refine(
    (value) => {
      const seconds = (time: string) => {
        const [hour, minute, second = 0] = time.split(":").map(Number);
        return hour! * 3600 + minute! * 60 + second!;
      };
      return seconds(value.closeTime) > seconds(value.openTime);
    },
    {
      message: "La hora de cierre tiene que ser posterior a la apertura",
      path: ["closeTime"],
    },
  );

function validateNonOverlappingIntervals(intervals: { openTime: string; closeTime: string }[], ctx: z.RefinementCtx) {
  const sorted = [...intervals].sort((a, b) => a.openTime.localeCompare(b.openTime));
  for (let index = 1; index < sorted.length; index += 1) {
    const previous = sorted[index - 1];
    const current = sorted[index];
    if (previous && current && current.openTime < previous.closeTime) {
      ctx.addIssue({ code: "custom", message: "Los tramos abiertos no pueden solaparse" });
      return;
    }
  }
}

const openingIntervalsSchema = z.array(openingIntervalSchema).superRefine(validateNonOverlappingIntervals);

export const boxHoursConfigSchema = z
  .object({
    weekly: z
      .array(
        z.object({
          weekday: storageInteger.min(1).max(7),
          intervals: openingIntervalsSchema,
        }),
      )
      .length(7),
    exceptions: z.array(
      z.object({
        date: isoDateSchema,
        intervals: openingIntervalsSchema,
      }),
    ),
  })
  .superRefine((value, ctx) => {
    const weekdays = value.weekly.map((day) => day.weekday);
    if (new Set(weekdays).size !== 7) {
      ctx.addIssue({ code: "custom", message: "El horario debe incluir cada día de la semana una vez" });
    }
    const dates = value.exceptions.map((exception) => exception.date);
    if (new Set(dates).size !== dates.length) {
      ctx.addIssue({ code: "custom", message: "No puede haber dos excepciones para la misma fecha" });
    }
  });

export const createStaffSchema = z.object({
  loginId: z.string().trim().min(1, "El usuario es obligatorio"),
  password: z.string().min(8, "La contraseña tiene que tener al menos 8 caracteres"),
  firstName: z.string().trim().min(1, "El nombre es obligatorio"),
  lastName: z.string().trim().min(1, "El apellido es obligatorio"),
  role: z.enum(["coach", "admin"]),
  dni: z.string().trim().min(1, "El DNI es obligatorio"),
  phone: z.string().trim().min(1).nullable().optional(),
  email: z.string().trim().email("Email inválido").nullable().optional(),
});

export const patchStaffSchema = z
  .object({
    status: userStatusSchema.optional(),
    firstName: z.string().trim().min(1).optional(),
    lastName: z.string().trim().min(1).optional(),
    phone: z.string().trim().min(1).nullable().optional(),
    email: z.string().trim().email("Email inválido").nullable().optional(),
    password: z.string().min(8, "La contraseña tiene que tener al menos 8 caracteres").optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Nada para actualizar" });

export const unpaidQuerySchema = z.object({
  date: isoDateSchema.optional(),
});

export const createPaymentSchema = z
  .object({
    userId: z.string().uuid(),
    billingPeriod: paymentBillingSchema,
    periodStart: isoDateSchema.optional(),
    amountCents: storageInteger.min(0),
    method: z.string().trim().min(1).nullable().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.billingPeriod !== "one_time" && !value.periodStart) {
      ctx.addIssue({
        code: "custom",
        message: "Falta el inicio del periodo",
        path: ["periodStart"],
      });
    }
    if (value.billingPeriod === "one_time" && value.periodStart) {
      ctx.addIssue({
        code: "custom",
        message: "Un pago único no lleva periodo",
        path: ["periodStart"],
      });
    }
  });

export const patchPaymentSchema = z
  .object({
    amountCents: storageInteger.min(0).optional(),
    method: z.string().trim().min(1).nullable().optional(),
  })
  .refine((value) => value.amountCents !== undefined || value.method !== undefined, {
    message: "Nada para actualizar",
  });

export const adminPaymentsQuerySchema = z.object({
  box: z.string().uuid().optional(),
});

export const adminDayQuerySchema = z.object({
  date: isoDateSchema,
});

export const adminWeekQuerySchema = z.object({
  from: isoDateSchema,
});

export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type SessionUser = z.infer<typeof sessionUserSchema>;
export type LoginResponse = z.infer<typeof loginResponseSchema>;
export type MeResponse = z.infer<typeof meResponseSchema>;
export type CalendarQuery = z.infer<typeof calendarQuerySchema>;
export type CreateBookingRequest = z.infer<typeof createBookingRequestSchema>;
export type CreateAdminBookingRequest = z.infer<typeof createAdminBookingRequestSchema>;
export type ApiErrorBody = z.infer<typeof apiErrorSchema>;
export type TariffWrite = z.infer<typeof tariffWriteSchema>;
export type PatchTariff = z.infer<typeof patchTariffSchema>;
export type CreateBox = z.infer<typeof createBoxSchema>;
export type PaymentBoxChange = z.infer<typeof paymentBoxSchema>;
export type CreateMember = z.infer<typeof createMemberSchema>;
export type PatchMember = z.infer<typeof patchMemberSchema>;
export type ChangeTariff = z.infer<typeof changeTariffSchema>;
export type GrantCredits = z.infer<typeof grantCreditsSchema>;
export type QuotaAdjustment = z.infer<typeof quotaAdjustmentSchema>;
export type ResetPassword = z.infer<typeof resetPasswordSchema>;
export type TemplateWrite = z.infer<typeof templateWriteSchema>;
export type PatchTemplate = z.infer<typeof patchTemplateSchema>;
export type ApplyTemplateDraft = z.infer<typeof applyTemplateDraftSchema>;
export type ClassTypeWrite = z.infer<typeof classTypeWriteSchema>;
export type ClassTypePatch = z.infer<typeof classTypePatchSchema>;
export type TrainingWrite = z.infer<typeof trainingWriteSchema>;
export type TrainingPatch = z.infer<typeof trainingPatchSchema>;
export type PatchInstance = z.infer<typeof patchInstanceSchema>;
export type CreateInstance = z.infer<typeof createInstanceSchema>;
export type BoxHoursConfig = z.infer<typeof boxHoursConfigSchema>;
export type CreateStaff = z.infer<typeof createStaffSchema>;
export type PatchStaff = z.infer<typeof patchStaffSchema>;
export type CreatePayment = z.infer<typeof createPaymentSchema>;
export type PatchPayment = z.infer<typeof patchPaymentSchema>;
