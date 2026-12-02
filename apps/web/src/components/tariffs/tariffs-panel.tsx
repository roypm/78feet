import { FormActions } from "@/components/common/forms/form-actions";


import { ListEmptyBlock } from "@/components/common/lists/list-empty-block";

import { useState, type FormEvent } from "react";
import { ApiError } from "@78feet/api-client";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { toast } from "sonner";
import {
  billingPeriodKindLabel,
  consumptionModelLabel,
  formatQuotaLimit,
  quotaPeriodForConsumption,
  usesPeriodicQuota,
  type TariffBilling,
  type TariffConsumption,
  type PackScope,
  type TariffAccess,
  type QuotaOverflow,
} from "@78feet/domain";
import { api } from "@/lib/box/api";
import type { TariffView } from "@/lib/box/tariffs";
import { formatPrice } from "@/lib/box/format";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormInput } from "@/components/common/forms/form-control";
import { MoneyField, QuantityField } from "@/components/common/forms/numeric-field";
import { parseEuroCents } from "@/lib/ui/numbers";
import { Switch } from "@/components/ui/switch";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Field } from "@/components/common/forms/field";
import { FormSelect } from "@/components/common/forms/form-select";
import { FormDialog } from "@/components/common/dialogs/form-dialog";
import { ConfirmDialog } from "@/components/common/dialogs/confirm-dialog";
import { ModulePrimaryAction } from "@/components/common/layout/module-page";
import { cn } from "cn";

const SUBSCRIPTION_BILLING: TariffBilling[] = ["monthly", "quarterly", "semiannual", "annual", "none"];

function parseQuotaLimit(form: FormData, name: string): number | null {
  const raw = String(form.get(name) ?? "");
  if (raw === "unlimited") return null;
  return Number(raw);
}

function tariffLimitSummary(tariff: TariffView): string {
  if (!usesPeriodicQuota(tariff.consumptionModel)) {
    const scope = tariff.packScope === "directed" ? "dirigidas" : tariff.packScope === "open" ? "Open" : "mixto";
    return `${tariff.packClasses ?? 0} clases · ${scope}`;
  }
  const directed = tariff.directedAccess === "included" ? `${formatQuotaLimit(tariff.quotaDirected)} dir.` : tariff.directedAccess === "pack_only" ? "dirigidas con bono" : "dirigidas no incluidas";
  const open = tariff.openAccess === "included" ? `${formatQuotaLimit(tariff.quotaOpen)} Open` : tariff.openAccess === "pack_only" ? "Open con bono" : "Open no incluidas";
  const period = quotaPeriodForConsumption(tariff.consumptionModel) === "month" ? "mes" : "semana";
  return `${formatQuotaLimit(tariff.quotaTotal)} total · ${directed} · ${open} / ${period}`;
}

function QuotaLimitField({
  label,
  name,
  defaultValue,
  disabled,
}: {
  label: string;
  name: string;
  defaultValue?: number | null;
  disabled?: boolean;
}) {
  const [unlimited, setUnlimited] = useState(defaultValue === null);
  return (
    <div className="flex flex-col gap-2">
      <FormSelect
        label={label}
        disabled={disabled}
        value={unlimited ? "unlimited" : "number"}
        onValueChange={(value) => setUnlimited(value === "unlimited")}
        options={[
          { value: "number", label: "Número" },
          { value: "unlimited", label: "Ilimitadas" },
        ]}
      />
      {unlimited ? (
        <input type="hidden" name={name} value="unlimited" />
      ) : (
        <QuantityField
          label={`Cuántas ${label.split(" / ")[0]!.toLowerCase()}`}
          name={name}
          min={0}
          required
          defaultValue={defaultValue ?? undefined}
          disabled={disabled}
        />
      )}
    </div>
  );
}

function TariffDialogForm({
  tariff,
  open,
  onOpenChange,
}: {
  tariff: TariffView | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { router, pending, begin, setPending } = useActionFeedback();
  const [consumptionModel, setConsumptionModel] = useState<TariffConsumption | "">(
    tariff?.consumptionModel ?? "",
  );
  const [billingPeriod, setBillingPeriod] = useState<TariffBilling | "">(
    tariff?.billingPeriod ?? "",
  );
  const [directedAccess, setDirectedAccess] = useState<TariffAccess>(tariff?.directedAccess ?? "included");
  const [openAccess, setOpenAccess] = useState<TariffAccess>(tariff?.openAccess ?? "included");
  const [directedOverflow, setDirectedOverflow] = useState<QuotaOverflow>(tariff?.directedOverflow ?? "pack");
  const [openOverflow, setOpenOverflow] = useState<QuotaOverflow>(tariff?.openOverflow ?? "pack");
  const [packScope, setPackScope] = useState<PackScope | "">(tariff?.packScope ?? "");
  const [impact, setImpact] = useState<{ body: Record<string, unknown>; token: string; message: string; count: number } | null>(null);

  const editing = tariff !== null;

  async function save(body: Record<string, unknown>, confirmationToken?: string) {
    if (!begin()) return;
    try {
      if (editing) {
        await api(`/api/v1/admin/tariffs/${tariff.id}`, {
          method: "PATCH",
          body: JSON.stringify({ ...body, ...(confirmationToken ? { consumptionConfirmation: confirmationToken } : {}) }),
        });
        toast.success("Tarifa actualizada");
      } else {
        await api("/api/v1/admin/tariffs", { method: "POST", body: JSON.stringify(body) });
        toast.success("Tarifa creada");
        setConsumptionModel("");
        setBillingPeriod("");
        setPackScope("");
      }
      setImpact(null);
      onOpenChange(false);
      router.refresh("catalog");
    } catch (error) {
      if (editing && error instanceof ApiError && error.code === "CONFIRM_REQUIRED" && error.confirmationToken) {
        setImpact({ body, token: error.confirmationToken, message: error.message, count: error.detachCount ?? 0 });
        return;
      }
      toast.error(error instanceof Error ? error.message : editing ? "No se pudo guardar" : "No se pudo crear");
    } finally {
      setPending(false);
    }
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const priceCents = parseEuroCents(String(form.get("price") ?? ""));
    if (priceCents === null) return;

    const effectiveConsumption = consumptionModel;
    const effectiveBilling = effectiveConsumption === "pack" ? "one_time" : billingPeriod;
    if (!effectiveConsumption) return;
    if (effectiveConsumption !== "pack" && !effectiveBilling) return;

    const body = {
      name: String(form.get("name")),
      consumptionModel: effectiveConsumption,
      billingPeriod: effectiveBilling,
      priceCents,
      quotaTotal: usesPeriodicQuota(effectiveConsumption) ? parseQuotaLimit(form, "quotaTotal") : 0,
      quotaDirected: usesPeriodicQuota(effectiveConsumption) && directedAccess === "included" ? parseQuotaLimit(form, "quotaDirected") : 0,
      quotaOpen: usesPeriodicQuota(effectiveConsumption) && openAccess === "included" ? parseQuotaLimit(form, "quotaOpen") : 0,
      directedAccess: usesPeriodicQuota(effectiveConsumption) ? directedAccess : "pack_only",
      openAccess: usesPeriodicQuota(effectiveConsumption) ? openAccess : "pack_only",
      directedOverflow: usesPeriodicQuota(effectiveConsumption) ? directedOverflow : "block",
      openOverflow: usesPeriodicQuota(effectiveConsumption) ? openOverflow : "block",
      packClasses: effectiveConsumption === "pack" ? Number(form.get("packClasses")) : null,
      packScope: effectiveConsumption === "pack" ? packScope : null,
    };
    await save(body);
  }

  const effectiveConsumption = consumptionModel;
  const hasPeriodicConsumption = effectiveConsumption !== "" && usesPeriodicQuota(effectiveConsumption);

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => {
        if (!pending) {
          if (!next) setImpact(null);
          onOpenChange(next);
        }
      }}
      busy={pending}
      title={impact ? "Confirmar cambio de consumo" : editing ? "Editar tarifa" : "Nueva tarifa"}
      description={
        impact
          ? impact.message
          : editing
          ? "Configura qué incluye la tarifa y qué ocurre al agotar los cupos. Los cambios de reglas requieren confirmar el impacto."
          : "Nombre, cupos, consumo, facturación y precio."
      }
    >
      {impact ? (
        <div className="flex flex-col gap-4">
          <p className="text-sm text-muted-foreground">Se cancelarán {impact.count} reservas futuras pagadas con esta tarifa. Las reservas gratuitas y las pagadas con bono se conservan.</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" className="min-h-11" disabled={pending} onClick={() => setImpact(null)}>Volver</Button>
            <Button type="button" className="min-h-11" disabled={pending} onClick={() => void save(impact.body, impact.token)}>{pending ? "Guardando…" : "Confirmar cambios"}</Button>
          </div>
        </div>
      ) : <form onSubmit={(event) => void onSubmit(event)} className="flex flex-col gap-4">
        <fieldset disabled={pending} aria-busy={pending} className="contents">
          <FormInput label="Nombre" name="name" required defaultValue={tariff?.name ?? ""} />
          <FormSelect
              label="Consumo"
              name="consumptionModel"
              required
              disabled={pending}
              value={consumptionModel}
              onValueChange={(value) => {
                const next = value as TariffConsumption | "";
                setConsumptionModel(next);
                if (next === "pack") { setBillingPeriod("one_time"); setPackScope(tariff?.packScope ?? ""); }
                else if (billingPeriod === "one_time") setBillingPeriod("");
              }}
              options={[
                { value: "", label: "Elegí un tipo de consumo…" },
                { value: "weekly_quota", label: "Cupo semanal" },
                { value: "monthly_quota", label: "Cupo mensual" },
                { value: "pack", label: "Bono" },
              ]}
            />
          {hasPeriodicConsumption ? (
            <>
              <QuotaLimitField label={`Máximo total / ${quotaPeriodForConsumption(effectiveConsumption as TariffConsumption) === "month" ? "mes" : "semana"}`} name="quotaTotal" defaultValue={tariff?.quotaTotal} disabled={pending} />
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-3">
                  <FormSelect label="Acceso a dirigidas" value={directedAccess} disabled={pending} onValueChange={(value) => setDirectedAccess(value as TariffAccess)} options={[
                    { value: "included", label: "Incluidas en el cupo" },
                    { value: "pack_only", label: "Solo con bono" },
                    { value: "prohibited", label: "No incluidas" },
                  ]} />
                  {directedAccess === "included" ? <QuotaLimitField label={`Máximo dirigidas / ${quotaPeriodForConsumption(effectiveConsumption as TariffConsumption) === "month" ? "mes" : "semana"}`} name="quotaDirected" defaultValue={tariff?.quotaDirected} disabled={pending} /> : <p className="text-sm text-muted-foreground">{directedAccess === "pack_only" ? "Se reserva usando un bono compatible." : "La tarifa no incluye dirigidas; un bono compatible da acceso por separado."}</p>}
                  {directedAccess === "included" ? <FormSelect label="Al agotar dirigidas" value={directedOverflow} disabled={pending} onValueChange={(value) => setDirectedOverflow(value as QuotaOverflow)} options={[{ value: "pack", label: "Ofrecer bono compatible" }, { value: "block", label: "Bloquear reservas" }]} /> : null}
                </div>
                <div className="flex flex-col gap-3">
                  <FormSelect label="Acceso a Open" value={openAccess} disabled={pending} onValueChange={(value) => setOpenAccess(value as TariffAccess)} options={[
                    { value: "included", label: "Incluidas en el cupo" },
                    { value: "pack_only", label: "Solo con bono" },
                    { value: "prohibited", label: "No incluidas" },
                  ]} />
                  {openAccess === "included" ? <QuotaLimitField label={`Máximo Open / ${quotaPeriodForConsumption(effectiveConsumption as TariffConsumption) === "month" ? "mes" : "semana"}`} name="quotaOpen" defaultValue={tariff?.quotaOpen} disabled={pending} /> : <p className="text-sm text-muted-foreground">{openAccess === "pack_only" ? "Se reserva usando un bono compatible." : "La tarifa no incluye Open; un bono compatible da acceso por separado."}</p>}
                  {openAccess === "included" ? <FormSelect label="Al agotar Open" value={openOverflow} disabled={pending} onValueChange={(value) => setOpenOverflow(value as QuotaOverflow)} options={[{ value: "pack", label: "Ofrecer bono compatible" }, { value: "block", label: "Bloquear reservas" }]} /> : null}
                </div>
              </div>
              <p className="text-sm text-muted-foreground">Se aplica el primer límite que se agote: total compartido o máximo del tipo de clase.</p>
            </>
          ) : effectiveConsumption === "pack" ? (
            <>
              <FormSelect label="Clases compatibles" value={packScope} required disabled={pending} onValueChange={(value) => setPackScope(value as PackScope)} options={[
                { value: "", label: "Elegí qué clases permite…" },
                { value: "directed", label: "Solo dirigidas" },
                { value: "open", label: "Solo Open" },
                { value: "mixed", label: "Mixto: dirigidas y Open" },
              ]} />
              <QuantityField label="Clases del bono" name="packClasses" min={1} required defaultValue={tariff?.packClasses ?? undefined} disabled={pending} />
            </>
          ) : null}
          {effectiveConsumption === "pack" ? (
            <Field label="Facturación">
              <p className="text-sm text-muted-foreground">Pago único</p>
            </Field>
          ) : (
            <FormSelect
              label="Facturación"
              name="billingPeriod"
              required
              disabled={pending}
              value={billingPeriod}
              onValueChange={(value) => setBillingPeriod(value as TariffBilling | "")}
              options={[
                { value: "", label: "Elegí un periodo de facturación…" },
                ...SUBSCRIPTION_BILLING.map((value) => ({ value, label: billingPeriodKindLabel(value) })),
              ]}
            />
          )}
          <MoneyField label="Precio (€)" name="price" required defaultCents={tariff?.priceCents ?? undefined} disabled={pending} />
          <FormActions pending={pending} onCancel={() => onOpenChange(false)} submitLabel={editing ? "Guardar cambios" : "Crear tarifa"} pendingLabel={"Guardando…"} />
        </fieldset>
      </form>}
    </FormDialog>
  );
}

export function TariffsPanel({ tariffs }: { tariffs: TariffView[] }) {
  const { router, pending, begin, setPending } = useActionFeedback();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<TariffView | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const pendingId = pending ? activeId : null;
  const [confirmingTariff, setConfirmingTariff] = useState<TariffView | null>(null);

  function openCreate() {
    setEditing(null);
    setDialogOpen(true);
  }

  function openEdit(tariff: TariffView) {
    setEditing(tariff);
    setDialogOpen(true);
  }

  async function setActive(tariff: TariffView, active: boolean, confirmed = false) {
    if (active === tariff.active) return;
    if (!active && !confirmed) {
      setConfirmingTariff(tariff);
      return;
    }
    if (!begin()) return;
    setActiveId(tariff.id);
    try {
      await api(`/api/v1/admin/tariffs/${tariff.id}`, {
        method: "PATCH",
        body: JSON.stringify({ active }),
      });
      toast.success(active ? "Tarifa activada" : "Tarifa desactivada");
      setConfirmingTariff(null);
      router.refresh("catalog");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo actualizar");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <ConfirmDialog
        open={confirmingTariff !== null}
        onOpenChange={(open) => { if (!open && pendingId === null) setConfirmingTariff(null); }}
        title="Desactivar tarifa"
        description={confirmingTariff
          ? `¿Desactivar «${confirmingTariff.name}»? No se podrá asignar a socios nuevos.`
          : ""}
        confirmLabel="Desactivar tarifa"
        confirmVariant="destructive"
        busyLabel="Desactivando…"
        busy={confirmingTariff !== null && pendingId === confirmingTariff.id}
        onConfirm={() => {
          if (confirmingTariff) void setActive(confirmingTariff, false, true);
        }}
      />
      <ModulePrimaryAction>
        <Button type="button" variant="outline" className="min-h-11" onClick={openCreate}>
          Nueva tarifa
        </Button>
      </ModulePrimaryAction>

      {tariffs.length === 0 ? (
        <ListEmptyBlock title="Todavía no hay tarifas" />
      ) : (
        <div className="overflow-x-auto rounded-lg bg-card ring-1 ring-foreground/10">
          <Table className="min-w-[44rem] text-sm">
            <TableHeader>
              <TableRow className="pointer-hover:bg-transparent">
                <TableHead className="h-10 min-w-[9rem] px-3">Tarifa</TableHead>
                <TableHead className="h-10 min-w-[15rem] px-3">Acceso y límites</TableHead>
                <TableHead className="h-10 min-w-[6.5rem] px-3">Consumo</TableHead>
                <TableHead className="h-10 min-w-[6.5rem] px-3">Facturación</TableHead>
                <TableHead className="h-10 min-w-[5rem] px-3 text-right">Precio</TableHead>
                <TableHead className="h-10 w-[4.5rem] px-3">Activa</TableHead>
                <TableHead className="h-10 w-0 px-3 text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tariffs.map((tariff) => (
                <TableRow
                  key={tariff.id}
                  className={cn("border-border", !tariff.active && "bg-muted/25")}
                >
                  <TableCell className="min-w-[9rem] max-w-[14rem] px-3 py-2.5 align-middle">
                    <span
                      className={cn("block min-w-0 truncate font-medium", !tariff.active && "text-muted-foreground")}
                      title={tariff.name}
                    >
                      {tariff.name}
                    </span>
                  </TableCell>
                  <TableCell
                    className="max-w-[22rem] px-3 py-2.5 align-middle text-sm tabular-nums text-muted-foreground"
                    title={tariffLimitSummary(tariff)}
                  >
                    {tariffLimitSummary(tariff)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-3 py-2.5 align-middle">
                    <Badge variant="secondary" className="shrink-0">
                      {consumptionModelLabel(tariff.consumptionModel)}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-3 py-2.5 align-middle">
                    <Badge variant="outline" className="shrink-0">
                      {billingPeriodKindLabel(tariff.billingPeriod)}
                    </Badge>
                  </TableCell>
                  <TableCell className="whitespace-nowrap px-3 py-2.5 align-middle text-right text-sm tabular-nums font-medium">
                    {formatPrice(tariff.priceCents)}
                  </TableCell>
                  <TableCell className="px-3 py-2.5 align-middle">
                    <Switch
                      size="sm"
                      checked={tariff.active}
                      disabled={pending}
                      aria-busy={pendingId === tariff.id}
                      aria-label={tariff.active ? `Desactivar ${tariff.name}` : `Activar ${tariff.name}`}
                      onCheckedChange={(checked) => void setActive(tariff, checked)}
                    />
                    {pendingId === tariff.id && <span role="status" className="mt-1 inline-flex items-center gap-1 text-xs text-muted-foreground"><Spinner aria-hidden="true" />Actualizando…</span>}
                  </TableCell>
                  <TableCell className="w-0 whitespace-nowrap px-3 py-2.5 align-middle text-right">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 shrink-0 px-2.5"
                      disabled={pending}
                      onClick={() => openEdit(tariff)}
                    >
                      Editar
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <TariffDialogForm
        key={editing?.id ?? "new"}
        tariff={editing}
        open={dialogOpen}
        onOpenChange={(next) => {
          setDialogOpen(next);
          if (!next) setEditing(null);
        }}
      />
    </>
  );
}
