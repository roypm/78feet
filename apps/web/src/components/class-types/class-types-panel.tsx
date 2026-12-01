import { PendingButton } from "@/components/common/feedback/pending-button";
import { ClassTypeThumb } from "@/components/class-types/class-type-thumb";

import { ListEmptyBlock } from "@/components/common/lists/list-empty-block";

import { useState, type FormEvent } from "react";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { toast } from "sonner";
import { ApiError, api } from "@/lib/box/api";
import { Field } from "@/components/common/forms/field";
import { FormInput } from "@/components/common/forms/form-control";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { FormSelect } from "@/components/common/forms/form-select";
import { ImageUploadField } from "@/components/common/forms/image-upload-field";
import { ModulePrimaryAction } from "@/components/common/layout/module-page";
import { ConfirmDialog } from "@/components/common/dialogs/confirm-dialog";

type ClassType = {
  consumesQuota: boolean;
  id: string;
  name: string;
  kind: "directed" | "open";
  imageUrl: string | null;
};

function kindName(kind: ClassType["kind"]): string {
  return kind === "directed" ? "Dirigida" : "Open";
}

export function ClassTypesPanel({ types }: { types: ClassType[] }) {
  const { router, pending, begin, setPending } = useActionFeedback();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ClassType | null>(null);
  const [consumptionConfirmation, setConsumptionConfirmation] = useState<{
    data: FormData;
    message: string;
    token: string;
    count: number;
  } | null>(null);
  const [deleting, setDeleting] = useState<ClassType | null>(null);

  function openCreate() {
    setConsumptionConfirmation(null);
    setEditing(null);
    setOpen(true);
  }

  function openEdit(type: ClassType) {
    setConsumptionConfirmation(null);
    setEditing(type);
    setOpen(true);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    await save(data);
  }

  async function save(data: FormData) {
    if (!begin()) return;
    try {
      if (editing) {
        await api(`/api/v1/admin/class-types/${editing.id}`, {
          method: "PATCH",
          body: data,
        });
        toast.success("Tipo actualizado");
      } else {
        await api("/api/v1/admin/class-types", { method: "POST", body: data });
        toast.success("Tipo creado");
      }
      setConsumptionConfirmation(null);
      setOpen(false);
      router.refresh("catalog");
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.code === "CONFIRM_REQUIRED" &&
        error.confirmationToken
      ) {
        setConsumptionConfirmation({
          data,
          message: error.message,
          token: error.confirmationToken,
          count: error.detachCount ?? 0,
        });
        return;
      }
      toast.error(
        error instanceof Error
          ? error.message
          : editing
            ? "No se pudo guardar"
            : "No se pudo crear",
      );
    } finally {
      setPending(false);
    }
  }

  async function onDelete() {
    if (!deleting) return;
    if (!begin()) return;
    try {
      await api(`/api/v1/admin/class-types/${deleting.id}`, {
        method: "DELETE",
      });
      setDeleting(null);
      toast.success("Tipo borrado");
      router.refresh("catalog");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo borrar");
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <ModulePrimaryAction>
        <Dialog
          open={open}
          onOpenChange={(nextOpen) => {
            if (pending) return;
            setOpen(nextOpen);
            if (!nextOpen) setEditing(null);
          }}
        >
          <DialogTrigger
            render={
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={openCreate}
              />
            }
          >
            Crear tipo
          </DialogTrigger>
          <DialogContent
            aria-busy={pending}
            showCloseButton={!pending}
            className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg"
          >
            <DialogHeader>
              <DialogTitle>
                {editing ? "Editar tipo de clase" : "Crear tipo de clase"}
              </DialogTitle>
              <DialogDescription>
                {editing
                  ? "Puedes cambiar el nombre, el consumo y la imagen. La grilla no se cambia y la imagen es opcional."
                  : "Elegí el nombre y la grilla. La imagen es opcional; sin foto, el bloque muestra el nombre del tipo."}
              </DialogDescription>
            </DialogHeader>
            <form
              onSubmit={(event) => void onSubmit(event)}
              className="flex flex-col gap-4"
            >
              <fieldset
                disabled={pending}
                aria-busy={pending}
                className="contents"
              >
                <FormInput
                  label="Nombre"
                  name="name"
                  required
                  defaultValue={editing?.name ?? ""}
                />
                {editing ? (
                  <Field label="Grilla">
                    <p className="text-sm text-muted-foreground">
                      {kindName(editing.kind)} · no se cambia
                    </p>
                  </Field>
                ) : (
                  <FormSelect
                    label="Grilla"
                    name="kind"
                    required
                    disabled={pending}
                    defaultValue=""
                    options={[
                      { value: "", label: "Elegí una grilla…" },
                      { value: "directed", label: "Dirigida" },
                      { value: "open", label: "Open" },
                    ]}
                  />
                )}
                <FormSelect
                  label="Consumo habitual"
                  help="Sin consumo permite reservar a socios activos sin tarifa ni saldo. Las sesiones pueden tener una excepción. Al cambiarlo se mostrará el impacto antes de guardar."
                  name="consumesQuota"
                  required
                  disabled={pending}
                  defaultValue={String(editing?.consumesQuota ?? true)}
                  options={[
                    { value: "true", label: "Consume cupo o bono" },
                    { value: "false", label: "Sin consumo" },
                  ]}
                />
                <ImageUploadField
                  key={editing?.id ?? "new"}
                  currentImageUrl={editing?.imageUrl ?? undefined}
                  disabled={pending}
                />
                <DialogFooter>
                  <DialogClose
                    render={
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-11"
                        disabled={pending}
                      />
                    }
                  >
                    Cancelar
                  </DialogClose>
                  <PendingButton
                    type="submit"
                    disabled={pending}
                    className="min-h-11"
                    pending={pending}
                    pendingLabel={"Guardando…"}
                  >
                    {editing ? "Guardar cambios" : "Crear tipo"}
                  </PendingButton>
                </DialogFooter>
              </fieldset>
            </form>
          </DialogContent>
        </Dialog>
      </ModulePrimaryAction>
      {types.length === 0 ? (
        <ListEmptyBlock title="Todavía no hay tipos de clase" />
      ) : (
        <div className="overflow-x-auto rounded-lg bg-card ring-1 ring-foreground/10">
          <Table className="min-w-[28rem]">
            <TableHeader>
              <TableRow className="pointer-hover:bg-transparent">
                <TableHead className="h-10 min-w-[12rem] px-3">
                  Tipo de clase
                </TableHead>
                <TableHead className="h-10 min-w-[6rem] px-3">Grilla</TableHead>
                <TableHead className="h-10 w-0 px-3 text-right">
                  Acciones
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {types.map((type) => (
                <TableRow key={type.id} className="border-border">
                  <TableCell className="min-w-[12rem] max-w-[24rem] px-3 py-2.5 align-middle">
                    <div className="flex min-w-0 items-center gap-3">
                      <ClassTypeThumb
                        imageUrl={type.imageUrl}
                        className="size-10 shrink-0 rounded-md"
                      />
                      <span
                        className="min-w-0 truncate font-medium"
                        title={type.name}
                      >
                        {type.name}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-3 py-2.5 align-middle text-sm text-muted-foreground">
                    {kindName(type.kind)}
                    {!type.consumesQuota ? (
                      <span className="block text-xs">Sin consumo</span>
                    ) : null}
                  </TableCell>
                  <TableCell className="w-0 whitespace-nowrap px-3 py-2.5 align-middle text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-11 sm:min-h-8"
                        disabled={pending}
                        aria-label={`Editar ${type.name}`}
                        onClick={() => openEdit(type)}
                      >
                        Editar
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="min-h-11 sm:min-h-8"
                        disabled={pending}
                        aria-label={`Borrar ${type.name}`}
                        onClick={() => setDeleting(type)}
                      >
                        Borrar
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <ConfirmDialog
        open={consumptionConfirmation !== null}
        onOpenChange={(open) => {
          if (!open && !pending) setConsumptionConfirmation(null);
        }}
        title="Cambiar consumo del tipo"
        description={consumptionConfirmation?.message ?? ""}
        confirmLabel={
          consumptionConfirmation?.count
            ? `Cambiar consumo y cancelar ${consumptionConfirmation.count} reservas`
            : "Confirmar cambio de consumo"
        }
        confirmVariant={
          consumptionConfirmation?.count ? "destructive" : "default"
        }
        busy={pending}
        busyLabel="Guardando…"
        onConfirm={() => {
          if (consumptionConfirmation) {
            const data = consumptionConfirmation.data;
            data.set("consumptionConfirmation", consumptionConfirmation.token);
            void save(data);
          }
        }}
      />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => {
          if (!open && !pending) setDeleting(null);
        }}
        title="Borrar tipo de clase"
        description={deleting ? `¿Borrar «${deleting.name}»?` : ""}
        confirmLabel="Borrar tipo"
        confirmVariant="destructive"
        busyLabel="Borrando…"
        busy={pending}
        onConfirm={() => void onDelete()}
      />
    </section>
  );
}
