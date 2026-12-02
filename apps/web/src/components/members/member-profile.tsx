import { HelpPopover } from "@/components/common/feedback/help-popover";
import { FormActions } from "@/components/common/forms/form-actions";

import { PendingButton } from "@/components/common/feedback/pending-button";
import { EmptyState } from "@/components/common/feedback/empty-state";

import { useState, type FormEvent, type ReactNode } from "react";
import { ApiError } from "@78feet/api-client";
import { NavigationLink as Link } from "@/components/common/navigation/navigation-link";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { toast } from "sonner";
import { api } from "@/lib/box/api";
import type { MemberSummary } from "@/lib/box/summary";
import {
  billingPeriodKindLabel,
  formatQuotaLimit,
  isUnlimitedQuota,
  quotaPeriodForConsumption,
  usesPeriodicQuota,
} from "@78feet/domain";
import {
  formatAvailableQuota,
  formatEffectiveQuotaRemaining,
  displayPhone,
  emptyField,
  formatPrice,
  memberFullName,
} from "@/lib/box/format";
import { MarkPaidButton } from "@/components/payments/mark-paid-button";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { FormInput } from "@/components/common/forms/form-control";
import { FormSelect } from "@/components/common/forms/form-select";
import { FormDialog } from "@/components/common/dialogs/form-dialog";
import { ConfirmDialog } from "@/components/common/dialogs/confirm-dialog";
import {
  ConsumoGestionDialog,
  BonoGestionDialog,
} from "@/components/members/member-quota-gestion";
import { cn } from "cn";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
} from "@/components/ui/card";
import { ProfileAvatar } from "@/components/common/media/profile-avatar";

type Tariff = {
  id: string;
  name: string;
  active: boolean;
  consumptionModel: import("@78feet/domain").TariffConsumption;
  billingPeriod: import("@78feet/domain").TariffBilling;
  priceCents: number;
  quotaTotal: number | null;
  quotaDirected: number | null;
  quotaOpen: number | null;
  directedAccess: import("@78feet/domain").TariffAccess;
  openAccess: import("@78feet/domain").TariffAccess;
  directedOverflow: import("@78feet/domain").QuotaOverflow;
  openOverflow: import("@78feet/domain").QuotaOverflow;
  packClasses: number | null;
  packScope: import("@78feet/domain").PackScope | null;
};

export type MemberProfileData = {
  id: string;
  firstName: string;
  lastName: string;
  dni: string | null;
  phone: string | null;
  email: string | null;
  profileImageUrl: string | null;
  loginId: string;
  status: "active" | "inactive";
  membership: {
    tariffId: string;
    tariffName: string;
    consumptionModel: import("@78feet/domain").TariffConsumption;
    billingPeriod: import("@78feet/domain").TariffBilling;
    priceCents: number;
  } | null;
  paymentBoxId: string | null;
  paymentBoxName: string | null;
};

function ProfileSection({
  title,
  children,
  description,
  action,
}: {
  title: string;
  children: ReactNode;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <section aria-label={title} className="min-w-0">
      <Card>
        <CardHeader className="border-b border-border">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
              <CardTitle>
                <h2>{title}</h2>
              </CardTitle>
              {description ? (
                <CardDescription>{description}</CardDescription>
              ) : null}
            </div>
            {action ? (
              <div className="flex flex-wrap items-center gap-2">{action}</div>
            ) : null}
          </div>
        </CardHeader>
        <CardContent>{children}</CardContent>
      </Card>
    </section>
  );
}

function FieldRow({
  label,
  value,
  help,
}: {
  label: string;
  value: ReactNode;
  help?: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1 text-sm text-muted-foreground">
        {label}
        {help ? <HelpPopover label={label}>{help}</HelpPopover> : null}
      </dt>
      <dd className="min-w-0 wrap-anywhere">{value}</dd>
    </div>
  );
}

function ConsumoRow({
  label,
  used,
  limit,
  adjustment,
  total,
}: {
  label: string;
  used: number;
  limit: number | null;
  adjustment: number;
  total?: { used: number; limit: number | null; adjustment: number };
}) {
  const value = (
    <span className="tabular-nums">
      {total
        ? formatEffectiveQuotaRemaining(used, limit, adjustment, total.used, total.limit, total.adjustment)
        : formatAvailableQuota(used, limit, adjustment)}
    </span>
  );

  return <FieldRow label={label} value={value} />;
}

type MemberActionFeedback = ReturnType<typeof useActionFeedback>;

type MemberActionProps = {
  member: MemberProfileData;
  feedback: MemberActionFeedback;
};

function MemberDetailsDialog({ member, feedback }: MemberActionProps) {
  const { router, pending, begin, setPending } = feedback;
  const [open, setOpen] = useState(false);

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const phoneRaw = String(form.get("phone") ?? "").trim();
    const emailRaw = String(form.get("email") ?? "").trim();
    if (!begin()) return;
    try {
      await api(`/api/v1/admin/members/${member.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          firstName: String(form.get("firstName")),
          lastName: String(form.get("lastName")),
          dni: String(form.get("dni")),
          phone: phoneRaw || null,
          email: emailRaw || null,
        }),
      });
      toast.success("Datos del socio actualizados");
      setOpen(false);
      router.refresh("member");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "No se pudo guardar",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={(open) => setOpen(open)}
      busy={pending}
      trigger={
        <Button
          type="button"
          variant="outline"
          className="min-h-11 md:min-h-8"
          disabled={pending}
        >
          Editar datos
        </Button>
      }
      title="Editar datos del socio"
      description="Nombre, DNI, teléfono y email. Si cambiás el DNI, también cambia el usuario de acceso."
    >
      <form
        onSubmit={(event) => void saveProfile(event)}
        className="flex flex-col gap-4"
      >
        <fieldset disabled={pending} aria-busy={pending} className="contents">
          <FormInput
            label="Nombre"
            name="firstName"
            required
            defaultValue={member.firstName}
            autoComplete="given-name"
          />
          <FormInput
            label="Apellidos"
            name="lastName"
            required
            defaultValue={member.lastName}
            autoComplete="family-name"
          />
          <FormInput
            label="DNI"
            name="dni"
            required
            defaultValue={member.dni ?? member.loginId}
          />
          <FormInput
            label="Teléfono"
            name="phone"
            type="tel"
            defaultValue={member.phone ?? ""}
            autoComplete="tel"
          />
          <FormInput
            label="Email"
            name="email"
            type="email"
            required
            defaultValue={member.email ?? ""}
            autoComplete="email"
          />
          <FormActions
            pending={pending}
            onCancel={() => setOpen(false)}
            submitLabel={"Guardar cambios"}
            pendingLabel={"Guardando…"}
          />
        </fieldset>
      </form>
    </FormDialog>
  );
}

function MemberPasswordDialog({ member, feedback }: MemberActionProps) {
  const { pending, begin, setPending } = feedback;
  const [open, setOpen] = useState(false);
  const active = member.status === "active";

  async function resetPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const password = String(new FormData(formElement).get("password"));
    if (!begin()) return;
    try {
      await api(`/api/v1/admin/members/${member.id}/reset-password`, {
        method: "POST",
        body: JSON.stringify({ password }),
      });
      toast.success("Contraseña reseteada");
      formElement.reset();
      setOpen(false);
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "No se pudo resetear",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={(open) => setOpen(open)}
      busy={pending}
      trigger={
        <Button
          type="button"
          variant="outline"
          className="min-h-11 md:min-h-8"
          disabled={pending || !active}
        >
          Resetear contraseña
        </Button>
      }
      title="Resetear contraseña"
      description="Definí la nueva contraseña que usará el socio para entrar."
    >
      <form
        onSubmit={(event) => void resetPassword(event)}
        className="flex flex-col gap-4"
      >
        <fieldset disabled={pending} aria-busy={pending} className="contents">
          <FormInput
            label="Nueva contraseña"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
          />
          <FormActions
            pending={pending}
            onCancel={() => setOpen(false)}
            submitLabel={"Resetear contraseña"}
            pendingLabel={"Guardando…"}
          />
        </fieldset>
      </form>
    </FormDialog>
  );
}

function MemberTariffDialog({
  member,
  feedback,
  tariffs,
}: MemberActionProps & { tariffs: Tariff[] }) {
  const { router, pending, begin, setPending } = feedback;
  const [open, setOpen] = useState(false);
  const [tariffConfirmation, setTariffConfirmation] = useState<{
    tariffId: string;
    hasMembership: boolean;
    token?: string;
    message?: string;
    count?: number;
  } | null>(null);
  const assignable = tariffs.filter((tariff) => tariff.active);
  const active = member.status === "active";

  async function changeTariff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const tariffId = String(new FormData(event.currentTarget).get("tariffId"));
    const hasMembership = Boolean(member.membership);
    setTariffConfirmation({ tariffId, hasMembership });
  }

  async function confirmTariffChange() {
    if (!tariffConfirmation) return;
    const { tariffId, hasMembership, token } = tariffConfirmation;
    if (!begin()) return;
    try {
      const result = await api<{ cancelledBookingCount: number }>(
        `/api/v1/admin/members/${member.id}/tariff`,
        {
          method: "POST",
          body: JSON.stringify({ tariffId, ...(token ? { confirmationToken: token } : {}) }),
        },
      );
      toast.success(
        hasMembership
          ? `Tarifa actualizada. ${result.cancelledBookingCount} reservas canceladas y devueltas.`
          : result.cancelledBookingCount > 0
            ? `Tarifa asignada. ${result.cancelledBookingCount} reservas canceladas y devueltas.`
            : "Tarifa asignada.",
      );
      setTariffConfirmation(null);
      setOpen(false);
      router.refresh("tariff");
    } catch (error) {
      if (error instanceof ApiError && error.code === "CONFIRM_REQUIRED" && error.confirmationToken) {
        setTariffConfirmation((current) => current ? {
          ...current,
          token: error.confirmationToken,
          message: error.message,
          count: error.detachCount ?? 0,
        } : current);
        return;
      }
      toast.error(
        error instanceof Error ? error.message : "No se pudo cambiar",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={(open) => {
        setOpen(open);
        if (!open) setTariffConfirmation(null);
      }}
      busy={pending}
      trigger={
        <Button
          type="button"
          variant="outline"
          className="min-h-11 md:min-h-8"
          disabled={pending || !active || assignable.length === 0}
        >
          {member.membership ? "Cambiar tarifa" : "Asignar tarifa"}
        </Button>
      }
      title={
        tariffConfirmation
          ? "Confirmar cambio de tarifa"
          : member.membership
            ? "Cambiar tarifa"
            : "Asignar tarifa"
      }
      description={
        tariffConfirmation
          ? tariffConfirmation.message ?? (tariffConfirmation.hasMembership
            ? "El cambio cancelará las reservas futuras del socio y devolverá el cupo o bono utilizado. El servidor calculará cuántas hay antes de aplicarlo."
            : "Se asignará esta tarifa al socio.")
          : "Elige la tarifa que tendrá el socio."
      }
    >
      {tariffConfirmation ? (
        <>
          <p className="font-medium">
            {assignable.find((item) => item.id === tariffConfirmation.tariffId)
              ?.name ?? "Tarifa seleccionada"}
          </p>
          {tariffConfirmation.count !== undefined ? (
            <p className="text-sm text-muted-foreground">
              Se cancelarán {tariffConfirmation.count} reservas futuras y se devolverá el recurso utilizado.
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              className="min-h-11"
              disabled={pending}
              onClick={() => setTariffConfirmation(null)}
            >
              Volver
            </Button>
            <PendingButton
              type="button"
              variant={
                tariffConfirmation.hasMembership ? "destructive" : "default"
              }
              className="min-h-11"
              disabled={pending}
              onClick={() => void confirmTariffChange()}
              pending={pending}
              pendingLabel={"Guardando…"}
            >
              {!tariffConfirmation.token
                ? "Revisar impacto"
                : (tariffConfirmation.count ?? 0) > 0
                  ? "Confirmar y cancelar reservas"
                  : tariffConfirmation.hasMembership
                    ? "Confirmar cambio"
                    : "Asignar tarifa"}
            </PendingButton>
          </DialogFooter>
        </>
      ) : (
        <form
          onSubmit={(event) => void changeTariff(event)}
          className="flex flex-col gap-4"
        >
          <fieldset disabled={pending} aria-busy={pending} className="contents">
            <FormSelect
              label="Tarifa"
              name="tariffId"
              required
              defaultValue=""
              disabled={pending}
              options={[
                { value: "", label: "Elegí una tarifa…" },
                ...assignable.map((item) => ({
                  value: item.id,
                  label: item.name,
                })),
              ]}
            />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                disabled={pending}
                onClick={() => {
                  setTariffConfirmation(null);
                  setOpen(false);
                }}
              >
                Cancelar
              </Button>
              <Button type="submit" className="min-h-11" disabled={pending}>
                {member.membership ? "Cambiar tarifa" : "Asignar tarifa"}
              </Button>
            </DialogFooter>
          </fieldset>
        </form>
      )}
    </FormDialog>
  );
}

function MemberPaymentBoxForm({
  member,
  feedback,
  boxes,
}: MemberActionProps & { boxes: { id: string; name: string }[] }) {
  const { router, pending, begin, setPending } = feedback;
  const [open, setOpen] = useState(false);
  return (
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      busy={pending}
      trigger={
        <Button
          type="button"
          variant="outline"
          className="min-h-11 md:min-h-8"
          disabled={pending}
        >
          Cambiar box
        </Button>
      }
      title="Cambiar box de pago"
      description="Cambiarlo no cancela reservas ni modifica pagos ya registrados."
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const paymentBoxId = String(
            new FormData(event.currentTarget).get("paymentBoxId"),
          );
          if (!begin()) return;
          void api(`/api/v1/admin/members/${member.id}/payment-box`, {
            method: "POST",
            body: JSON.stringify({ paymentBoxId }),
          })
            .then(() => {
              toast.success("Box de pago actualizado");
              setOpen(false);
              router.refresh("member");
            })
            .catch((error: unknown) => {
              toast.error(
                error instanceof Error
                  ? error.message
                  : "No se pudo cambiar el box",
              );
            })
            .finally(() => setPending(false));
        }}
      >
        <FormSelect
          label="Box de pago"
          name="paymentBoxId"
          required
          disabled={pending}
          defaultValue={member.paymentBoxId ?? boxes[0]?.id ?? ""}
          options={boxes.map((box) => ({ value: box.id, label: box.name }))}
        />
        <FormActions
          pending={pending}
          onCancel={() => setOpen(false)}
          submitLabel="Guardar"
          pendingLabel="Guardando…"
        />
      </form>
    </FormDialog>
  );
}

function MemberStatusActions({
  member,
  feedback,
  isAdmin,
}: MemberActionProps & { isAdmin: boolean }) {
  const { router, pending, begin, setPending } = feedback;
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);
  const active = member.status === "active";

  async function deactivate() {
    if (!begin()) return;
    try {
      await api(`/api/v1/admin/members/${member.id}/deactivate`, {
        method: "POST",
      });
      setConfirmDeactivate(false);
      toast.success("Socio dado de baja");
      router.push("/staff/socios?estado=baja");
      router.refresh("tariff");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "No se pudo dar de baja",
      );
    } finally {
      setPending(false);
    }
  }

  async function reactivate() {
    if (!begin()) return;
    try {
      await api(`/api/v1/admin/members/${member.id}/reactivate`, {
        method: "POST",
      });
      toast.success("Socio reactivado. Asigná una tarifa si hace falta.");
      router.refresh("member");
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : "No se pudo reactivar",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      {!active && isAdmin ? (
        <div className="flex justify-start pt-1">
          <PendingButton
            type="button"
            className="min-h-11"
            disabled={pending}
            onClick={() => void reactivate()}
            pending={pending}
            pendingLabel={"Reactivando…"}
          >
            {"Reactivar socio"}
          </PendingButton>
        </div>
      ) : null}

      {active && isAdmin ? (
        <div>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 text-destructive md:min-h-8"
            disabled={pending}
            onClick={() => setConfirmDeactivate(true)}
          >
            Dar de baja
          </Button>
        </div>
      ) : null}
      <ConfirmDialog
        open={confirmDeactivate}
        onOpenChange={(open) => {
          if (!open && !pending) setConfirmDeactivate(false);
        }}
        title="Dar de baja al socio"
        description="Se cancelarán sus reservas futuras y se desactivará la cuenta. La ficha y el historial se conservarán."
        confirmLabel="Dar de baja"
        confirmVariant="destructive"
        busyLabel="Dando de baja…"
        busy={pending}
        onConfirm={() => void deactivate()}
      />
    </>
  );
}

export function MemberProfile({
  member,
  summary,
  tariffs,
  boxes,
  isAdmin,
}: {
  member: MemberProfileData;
  summary: MemberSummary;
  tariffs: Tariff[];
  boxes: { id: string; name: string }[];
  isAdmin: boolean;
}) {
  const feedback = useActionFeedback();
  const assignable = tariffs.filter((tariff) => tariff.active);
  const bonoPacks = tariffs
    .filter(
      (tariff) =>
        tariff.active &&
        tariff.consumptionModel === "pack" &&
        tariff.packClasses != null &&
        tariff.packClasses > 0 && tariff.packScope !== null,
    )
    .sort((left, right) => (left.packClasses ?? 0) - (right.packClasses ?? 0));
  const active = member.status === "active";
  const { tariff, quota } = summary;
  const directedAdjustment = quota.directedAdjustment ?? 0;
  const openAdjustment = quota.openAdjustment ?? 0;
  const canAdjustQuota = Boolean(tariff && usesPeriodicQuota(tariff.consumptionModel)) && (
    !isUnlimitedQuota(quota.totalLimit) ||
    (tariff?.directedAccess === "included" && !isUnlimitedQuota(quota.directedLimit)) ||
    (tariff?.openAccess === "included" && !isUnlimitedQuota(quota.openLimit))
  );
  const periodText = quota.period === "month" ? "Este mes" : "Esta semana";
  const periodLabel = quota.periodLabel ?? "";
  const showBonoSection =
    (tariff && usesPeriodicQuota(tariff.consumptionModel)) ||
    tariff?.consumptionModel === "pack" ||
    quota.packs.length > 0;
  const showConsumosSection = tariff
    ? usesPeriodicQuota(tariff.consumptionModel)
    : false;

  return (
    <div className="flex w-full min-w-0 flex-col gap-3 md:gap-4">
      <section aria-label="Identidad del socio">
        <Card>
          <CardContent>
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <ProfileAvatar
                  name={memberFullName(member.firstName, member.lastName)}
                  imageUrl={member.profileImageUrl}
                />
                <div className="min-w-0">
                  <h2 className="wrap-anywhere text-lg font-semibold">
                    {memberFullName(member.firstName, member.lastName)}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <span className="text-sm text-muted-foreground">Socio</span>
                    <Badge variant="outline">
                      {active ? "Activo" : "De baja"}
                    </Badge>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {active ? (
                  <MemberPasswordDialog member={member} feedback={feedback} />
                ) : null}
                <MemberStatusActions
                  member={member}
                  feedback={feedback}
                  isAdmin={isAdmin}
                />
              </div>
            </div>
          </CardContent>
        </Card>
      </section>
      <ProfileSection
        title="Información personal"
        action={<MemberDetailsDialog member={member} feedback={feedback} />}
      >
        <dl className="grid min-w-0 grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          <FieldRow label="Nombre" value={member.firstName} />
          <FieldRow label="Apellidos" value={member.lastName} />
          <FieldRow label="DNI" value={emptyField(member.dni)} />
          <FieldRow label="Email" value={emptyField(member.email)} />
          <FieldRow label="Teléfono" value={displayPhone(member.phone)} />
          <FieldRow label="Usuario de acceso" value={member.loginId} />
        </dl>
      </ProfileSection>
      <ProfileSection
        title="Tarifa y pagos"
        action={
          <>
            {active ? (
              <MemberTariffDialog
                member={member}
                feedback={feedback}
                tariffs={tariffs}
              />
            ) : null}
            <MemberPaymentBoxForm
              member={member}
              feedback={feedback}
              boxes={boxes}
            />
          </>
        }
      >
        {tariff ? (
          <dl className="grid min-w-0 grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
            <FieldRow
              label="Tarifa"
              value={tariff.name}
              help={
                tariff.consumptionModel === "pack" ? (
                  "Tarifa de bono; solo permite reservar si hay saldo de un bono compatible."
                ) : (
                  <>
                    Cada{" "}
                    {quotaPeriodForConsumption(tariff.consumptionModel) ===
                    "month"
                      ? "mes"
                      : "semana"}
                    :{" "}
                    {formatQuotaLimit(tariff.quotaTotal)} en total · Dirigidas {tariff.directedAccess === "included" ? formatQuotaLimit(tariff.quotaDirected) : tariff.directedAccess === "pack_only" ? "con bono" : "no incluidas"} · Open {tariff.openAccess === "included" ? formatQuotaLimit(tariff.quotaOpen) : tariff.openAccess === "pack_only" ? "con bono" : "no incluido"}. Los bonos compatibles son independientes.
                  </>
                )
              }
            />
            <FieldRow
              label="Importe"
              value={
                <span className="tabular-nums">
                  {formatPrice(tariff.priceCents)}
                </span>
              }
            />
            <FieldRow
              label="Facturación"
              value={billingPeriodKindLabel(tariff.billingPeriod)}
            />
            <FieldRow
              label="Box de pago"
              value={emptyField(member.paymentBoxName)}
            />
          </dl>
        ) : (
          <>
            <EmptyState
              compact
              title="Sin tarifa activa"
              description={
                active
                  ? assignable.length > 0
                    ? "Asigna una tarifa para empezar."
                    : "El admin tiene que crear o activar una tarifa para poder asignarla."
                  : "Podrás asignar una tarifa al reactivar la cuenta."
              }
            />
            <dl className="mt-4">
              <FieldRow
                label="Box de pago"
                value={emptyField(member.paymentBoxName)}
              />
            </dl>
          </>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-sm text-muted-foreground">
              Cobro del periodo
            </span>
            {summary.payment ? (
              <>
                <span>{summary.payment.periodLabel}</span>
                <Badge
                  variant="outline"
                  className={
                    summary.payment.status === "paid"
                      ? "text-success"
                      : "text-warning"
                  }
                >
                  {summary.payment.status === "paid" ? "Pagado" : "Pendiente"}
                </Badge>
              </>
            ) : (
              <span>Sin cobro periódico</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href={`/staff/socios/${member.id}/pagos`}
              className={cn(
                buttonVariants({ variant: "link" }),
                "min-h-11 px-0 md:min-h-8",
              )}
            >
              Pagos registrados
            </Link>
            {summary.payment && summary.payment.status !== "paid" && active ? (
              <MarkPaidButton
                variant="default"
                userId={member.id}
                billingPeriod={summary.payment.billingPeriod}
                periodStart={summary.payment.periodStart}
                periodLabel={summary.payment.periodLabel}
                amountCents={tariff?.priceCents ?? 0}
              />
            ) : null}
          </div>
        </div>
      </ProfileSection>
      {showConsumosSection || showBonoSection ? (
        <ProfileSection
          title="Cupo y bono"
          description={
            showConsumosSection ? `${periodText} · ${periodLabel}` : undefined
          }
          action={
            <>
              {active && showConsumosSection && canAdjustQuota ? (
                <ConsumoGestionDialog
                  memberId={member.id}
                  disabled={false}
                  directedUsed={quota.directedUsed}
                  directedLimit={quota.directedLimit}
                  directedAdjustment={directedAdjustment}
                  openUsed={quota.openUsed}
                  openLimit={quota.openLimit}
                  openAdjustment={openAdjustment}
                  totalUsed={quota.totalUsed}
                  totalLimit={quota.totalLimit}
                  totalAdjustment={quota.totalAdjustment}
                  directedIncluded={tariff?.directedAccess === "included"}
                  openIncluded={tariff?.openAccess === "included"}
                  periodText={periodText}
                  periodLabel={periodLabel}
                />
              ) : null}
              {active && showBonoSection ? (
                <BonoGestionDialog
                  memberId={member.id}
                  disabled={false}
                  bonoPacks={bonoPacks}
                  packBalances={quota.packBalances}
                  packs={quota.packs}
                />
              ) : null}
            </>
          }
        >
          <dl className="grid min-w-0 grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
            {showConsumosSection ? (
              <>
                <ConsumoRow label="Cupo total disponible" used={quota.totalUsed} limit={quota.totalLimit} adjustment={quota.totalAdjustment} />
                {tariff?.directedAccess === "included" ? <ConsumoRow label="Dirigidas disponibles" used={quota.directedUsed} limit={quota.directedLimit} adjustment={directedAdjustment} total={{ used: quota.totalUsed, limit: quota.totalLimit, adjustment: quota.totalAdjustment }} /> : null}
                {tariff?.openAccess === "included" ? <ConsumoRow label="Open disponible" used={quota.openUsed} limit={quota.openLimit} adjustment={openAdjustment} total={{ used: quota.totalUsed, limit: quota.totalLimit, adjustment: quota.totalAdjustment }} /> : null}
              </>
            ) : null}
            {showBonoSection ? (
              <>
                <FieldRow label="Bonos de dirigidas" value={`${quota.packBalances.directed} clases`} help="Solo sirven para dirigidas. Se consume primero el bono específico más antiguo." />
                <FieldRow label="Bonos de Open" value={`${quota.packBalances.open} clases`} help="Solo sirven para Open. Se consume primero el bono específico más antiguo." />
                <FieldRow label="Bonos mixtos" value={`${quota.packBalances.mixed} clases`} help="Comparten un mismo saldo entre dirigidas y Open. No caducan." />
              </>
            ) : null}
          </dl>
        </ProfileSection>
      ) : null}
    </div>
  );
}
