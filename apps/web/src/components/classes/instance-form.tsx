import { FormActions } from "@/components/common/forms/form-actions";
import { TimePicker } from "@/components/common/forms/time-picker";
import { useEffect } from "react";

import { FormSelect } from "@/components/common/forms/form-select";
import { QuantityField } from "@/components/common/forms/numeric-field";
import { ConfirmDialog } from "@/components/common/dialogs/confirm-dialog";
import { useInstanceEdit } from "./use-instance-edit";
import type {
  EditableInstance,
  ClassType,
  Training,
  Coach,
} from "./instance-form-types";

export function InstanceForm({
  instance,
  classTypes,
  trainings,
  coaches,
  onSaved,
  onCancelEdit,
  onPendingChange,
}: {
  instance: EditableInstance;
  classTypes: ClassType[];
  trainings: Training[];
  coaches: Coach[];
  onSaved?: () => void;
  onCancelEdit?: () => void;
  onPendingChange?: (pending: boolean) => void;
}) {
  const {
    pending,
    capacityConfirmation,
    setCapacityConfirmation,
    onSubmit,
    confirmCapacityChange,
  } = useInstanceEdit(instance.id, onSaved);
  useEffect(() => {
    onPendingChange?.(pending);
  }, [pending, onPendingChange]);
  useEffect(() => () => onPendingChange?.(false), [onPendingChange]);
  const start = clock(instance.startAt);
  const end = clock(instance.endAt);

  return (
    <>
      <form
        onSubmit={(event) => void onSubmit(event)}
        className="flex flex-col gap-4"
      >
        <fieldset disabled={pending} aria-busy={pending} className="contents">
          <TimePicker
            label="Inicio"
            disabled={pending}
            name="startTime"
            required
            defaultValue={start}
          />
          <TimePicker
            label="Fin"
            disabled={pending}
            name="endTime"
            required
            defaultValue={end}
          />
          <FormSelect
            label="Tipo"
            name="classTypeId"
            required
            defaultValue={instance.classTypeId}
            disabled={pending}
            options={classTypes.map((type) => ({
              value: type.id,
              label: type.name,
            }))}
          />
          <FormSelect
            label="Coach"
            name="coachId"
            defaultValue={instance.coachId ?? ""}
            disabled={pending}
            options={[
              { value: "", label: "Sin coach" },
              ...coaches.map((coach) => ({
                value: coach.id,
                label: coach.name,
              })),
            ]}
          />
          <FormSelect
            label="Consumo de esta sesión"
            help="Sin consumo admite socios activos sin tarifa ni saldo. Cualquier cambio se confirma antes de aplicarlo."
            name="consumptionOverride"
            disabled={pending}
            defaultValue={
              instance.consumptionOverride === null
                ? "inherit"
                : String(instance.consumptionOverride)
            }
            options={[
              { value: "inherit", label: "Según el tipo de clase" },
              { value: "true", label: "Consume cupo o bono" },
              { value: "false", label: "Sin consumo" },
            ]}
          />
          <QuantityField
            label="Aforo"
            name="capacity"
            min={1}
            required
            defaultValue={instance.capacity}
            disabled={pending}
          />
          <FormSelect
            label="Entrenamiento"
            name="trainingId"
            defaultValue={instance.trainingId ?? ""}
            disabled={pending}
            options={[
              { value: "", label: "Ninguno" },
              ...trainings.map((training) => ({
                value: training.id,
                label: training.name,
              })),
            ]}
          >
            {trainings.length === 0 && (
              <p className="text-sm text-muted-foreground">
                No hay entrenamientos disponibles para este tipo. La clase puede
                quedar sin plan.
              </p>
            )}
          </FormSelect>
          <FormActions
            pending={pending}
            onCancel={onCancelEdit}
            submitLabel={"Guardar"}
            pendingLabel={"Guardando…"}
            cancelLabel="Cancelar edición"
          />
        </fieldset>
      </form>
      <ConfirmDialog
        open={capacityConfirmation !== null}
        onOpenChange={(open) => {
          if (!open) setCapacityConfirmation(null);
        }}
        title={
          capacityConfirmation?.token
            ? "Confirmar cambio de consumo"
            : "Confirmar cambio de aforo"
        }
        description={
          capacityConfirmation
            ? capacityConfirmation.token
              ? capacityConfirmation.message
              : `${capacityConfirmation.message}. Si continúas, se cancelarán todas las reservas de esta clase y se devolverá el cupo.`
            : ""
        }
        confirmLabel={
          capacityConfirmation?.token
            ? capacityConfirmation.count
              ? `Cambiar consumo y cancelar ${capacityConfirmation.count} reservas`
              : "Confirmar cambio de consumo"
            : "Cancelar reservas y guardar"
        }
        confirmVariant="destructive"
        busyLabel="Guardando…"
        busy={pending}
        onConfirm={confirmCapacityChange}
      />
    </>
  );
}

function clock(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Madrid",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
}
