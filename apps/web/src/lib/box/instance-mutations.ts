import type { PatchInstance, CreateInstance } from "@78feet/domain";
import { api } from "./api";

export type InstanceEdit = Omit<PatchInstance, "confirmCapacity">;

export function patchInstance(
  instanceId: string,
  body: InstanceEdit,
  confirmCapacity = false,
  consumptionConfirmation?: string,
) {
  return api<{ cancelledBookingCount: number }>(
    `/api/v1/admin/instances/${instanceId}`,
    {
      method: "PATCH",
      body: JSON.stringify({
        ...body,
        confirmCapacity,
        consumptionConfirmation,
      }),
    },
  );
}

export function removeExtraInstance(instanceId: string) {
  return api<{ deleted: boolean; cancelledBookingCount: number }>(
    `/api/v1/admin/instances/${instanceId}`,
    {
      method: "DELETE",
    },
  );
}

export function restoreInstanceFromTemplate(instanceId: string) {
  return api<{ id: string; cancelledBookingCount: number }>(
    `/api/v1/admin/instances/${instanceId}/restore-template`,
    { method: "POST" },
  );
}

export function createExtraInstance(body: CreateInstance) {
  return api<{ id: string }>("/api/v1/admin/instances", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function instanceEditFromForm(form: FormData): InstanceEdit {
  const trainingId = String(form.get("trainingId") ?? "");
  return {
    consumptionOverride: form.has("consumptionOverride")
      ? form.get("consumptionOverride") === "inherit"
        ? null
        : form.get("consumptionOverride") === "true"
      : undefined,
    startTime: String(form.get("startTime")),
    endTime: String(form.get("endTime")),
    classTypeId: String(form.get("classTypeId")),
    coachId: String(form.get("coachId") || "") || null,
    capacity: Number(form.get("capacity")),
    trainingId: trainingId.length > 0 ? trainingId : null,
  };
}
