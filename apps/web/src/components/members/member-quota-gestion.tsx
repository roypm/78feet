import { PendingButton } from "@/components/common/feedback/pending-button";
import { useState, type FormEvent, type ReactNode } from "react";
import { Spinner } from "@/components/ui/spinner";
import { EmptyState } from "@/components/common/feedback/empty-state";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { toast } from "sonner";
import {
  isUnlimitedQuota,
  type PackScope,
  type QuotaLimit,
  type QuotaTarget,
} from "@78feet/domain";
import { api } from "@/lib/box/api";
import { formatAvailableQuota, formatEffectiveQuotaRemaining, formatPrice } from "@/lib/box/format";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { FormInput } from "@/components/common/forms/form-control";
import { FormSelect } from "@/components/common/forms/form-select";
import { QuantityField } from "@/components/common/forms/numeric-field";
import { FormDialog } from "@/components/common/dialogs/form-dialog";
import { cn } from "cn";

type BonoPack = {
  id: string;
  name: string;
  packClasses: number | null;
  packScope: PackScope | null;
  priceCents: number;
};

type MemberPack = {
  id: string;
  scope: PackScope;
  balance: number;
  sourceName: string | null;
  createdAt: string;
};

type PackBalances = { directed: number; open: number; mixed: number };

function gestionTrigger(disabled: boolean, label: string) {
  return (
    <Button type="button" variant="outline" className="min-h-11 md:min-h-8" disabled={disabled}>
      {label}
    </Button>
  );
}

function GestionActualBox({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("rounded-md bg-muted/40 p-3", className)}>{children}</div>;
}

function KindAdjustRow({
  label,
  kind,
  memberId,
  pending,
  note,
  onPending,
  onBegin,
  activeDelta,
  onDone,
}: {
  label: string;
  kind: QuotaTarget;
  memberId: string;
  pending: boolean;
  note: string;
  onPending: (value: boolean) => void;
  onBegin: (kind: QuotaTarget, delta: number) => boolean;
  activeDelta?: number;
  onDone: () => void;
}) {
  async function adjust(delta: number) {
    if (pending) return;
    if (!note.trim()) {
      toast.error("Escribe el motivo del ajuste antes de continuar");
      return;
    }
    if (!onBegin(kind, delta)) return;
    onPending(true);
    try {
      await api(`/api/v1/admin/members/${memberId}/quota-adjustments`, {
        method: "POST",
        body: JSON.stringify({ kind, delta, note: note.trim() }),
      });
      toast.success(delta > 0 ? "Cupo ampliado" : "Cupo reducido");
      onDone();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo ajustar");
    } finally {
      onPending(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm font-medium">{label}</p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="min-h-11" disabled={pending} aria-busy={pending && activeDelta === -1} onClick={() => void adjust(-1)}>
          {pending && activeDelta === -1 ? <Spinner aria-hidden="true" /> : null}Quitar 1
        </Button>
        <Button type="button" variant="outline" className="min-h-11" disabled={pending} aria-busy={pending && activeDelta === 1} onClick={() => void adjust(1)}>
          {pending && activeDelta === 1 ? <Spinner aria-hidden="true" /> : null}Añadir 1
        </Button>
      </div>
    </div>
  );
}

export function ConsumoGestionDialog({
  memberId,
  disabled,
  totalUsed,
  totalLimit,
  totalAdjustment,
  directedUsed,
  directedLimit,
  directedAdjustment,
  openUsed,
  openLimit,
  openAdjustment,
  directedIncluded,
  openIncluded,
  periodText,
  periodLabel,
}: {
  memberId: string;
  disabled: boolean;
  totalUsed: number;
  totalLimit: QuotaLimit;
  totalAdjustment: number;
  directedUsed: number;
  directedLimit: QuotaLimit;
  directedAdjustment: number;
  openUsed: number;
  openLimit: QuotaLimit;
  openAdjustment: number;
  directedIncluded: boolean;
  openIncluded: boolean;
  periodText: string;
  periodLabel: string;
}) {
  const { router, pending, begin, setPending } = useActionFeedback();
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [activeAdjustment, setActiveAdjustment] = useState<{ kind: QuotaTarget; delta: number } | null>(null);
  const canAdjustTotal = !isUnlimitedQuota(totalLimit);
  const canAdjustDirected = directedIncluded && !isUnlimitedQuota(directedLimit);
  const canAdjustOpen = openIncluded && !isUnlimitedQuota(openLimit);

  function beginAdjustment(kind: QuotaTarget, delta: number) {
    if (!begin()) return false;
    setActiveAdjustment({ kind, delta });
    return true;
  }

  function refresh() {
    setNote("");
    router.refresh("member");
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={setOpen}
      busy={pending}
      trigger={gestionTrigger(disabled, "Ajustar cupo")}
      title="Ajustar cupo"
      description="Ajusta por separado el máximo total y los máximos incluidos por tipo para el periodo actual."
    >
      <div className="flex flex-col gap-4">
        <GestionActualBox>
          <dl className="flex flex-col gap-2 text-sm">
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Total</dt><dd className="tabular-nums font-medium">{formatAvailableQuota(totalUsed, totalLimit, totalAdjustment)}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Dirigidas disponibles</dt><dd className="tabular-nums font-medium">{directedIncluded ? formatEffectiveQuotaRemaining(directedUsed, directedLimit, directedAdjustment, totalUsed, totalLimit, totalAdjustment) : "No incluidas"}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Open disponible</dt><dd className="tabular-nums font-medium">{openIncluded ? formatEffectiveQuotaRemaining(openUsed, openLimit, openAdjustment, totalUsed, totalLimit, totalAdjustment) : "No incluido"}</dd></div>
          </dl>
          <p className="mt-2 text-xs tabular-nums text-muted-foreground">{periodText} · {periodLabel}</p>
        </GestionActualBox>
        {(canAdjustTotal || canAdjustDirected || canAdjustOpen) ? (
          <FormInput label="Motivo del ajuste" value={note} onChange={(event) => setNote(event.currentTarget.value)} required disabled={pending} />
        ) : null}
        {canAdjustTotal ? <KindAdjustRow label="Cupo total" kind="total" memberId={memberId} pending={pending} note={note} onPending={setPending} onBegin={beginAdjustment} activeDelta={activeAdjustment?.kind === "total" ? activeAdjustment.delta : undefined} onDone={refresh} /> : null}
        {canAdjustDirected ? <KindAdjustRow label="Dirigidas" kind="directed" memberId={memberId} pending={pending} note={note} onPending={setPending} onBegin={beginAdjustment} activeDelta={activeAdjustment?.kind === "directed" ? activeAdjustment.delta : undefined} onDone={refresh} /> : null}
        {canAdjustOpen ? <KindAdjustRow label="Open" kind="open" memberId={memberId} pending={pending} note={note} onPending={setPending} onBegin={beginAdjustment} activeDelta={activeAdjustment?.kind === "open" ? activeAdjustment.delta : undefined} onDone={refresh} /> : null}
        <DialogFooter>
          <Button type="button" variant="outline" className="min-h-11" disabled={pending} onClick={() => setOpen(false)}>Cerrar</Button>
        </DialogFooter>
      </div>
    </FormDialog>
  );
}

export function BonoGestionDialog({
  memberId,
  disabled,
  bonoPacks,
  packBalances,
  packs,
}: {
  memberId: string;
  disabled: boolean;
  bonoPacks: BonoPack[];
  packBalances: PackBalances;
  packs: MemberPack[];
}) {
  const { router, pending, begin, setPending } = useActionFeedback();
  const [open, setOpen] = useState(false);
  const [addingPack, setAddingPack] = useState(false);
  const [activeAdjustment, setActiveAdjustment] = useState<number | null>(null);

  async function submitCredit(body: Record<string, unknown>, successMessage: string, closeOnSuccess = false): Promise<boolean> {
    if (!begin()) return false;
    setAddingPack(closeOnSuccess);
    try {
      await api(`/api/v1/admin/members/${memberId}/credits`, { method: "POST", body: JSON.stringify(body) });
      toast.success(successMessage);
      if (closeOnSuccess) setOpen(false);
      router.refresh("member");
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo ajustar el bono");
      return false;
    } finally {
      setPending(false);
    }
  }

  async function addPack(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const sourceTariffId = String(new FormData(event.currentTarget).get("packTariffId") ?? "");
    if (!sourceTariffId) return;
    await submitCredit({ action: "purchase", sourceTariffId }, "Pack añadido al saldo", true);
  }

  async function addManual(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const saved = await submitCredit({
      action: "add",
      scope: String(form.get("scope")),
      quantity: Number(form.get("quantity")),
      note: String(form.get("note") ?? "").trim(),
    }, "Saldo de bono ajustado");
    if (saved) formElement.reset();
  }

  async function correctPack(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const saved = await submitCredit({
      action: "correct",
      grantId: String(form.get("grantId")),
      quantity: Number(form.get("quantity")),
      note: String(form.get("note") ?? "").trim(),
    }, "Bono corregido");
    if (saved) formElement.reset();
  }

  return (
    <FormDialog open={open} onOpenChange={setOpen} busy={pending} trigger={gestionTrigger(disabled, "Gestionar bono")} title="Gestionar bonos" description="Cada saldo conserva su tipo y origen. Las reservas consumen el bono compatible más antiguo primero.">
      <GestionActualBox>
        <p className="text-sm font-medium">Saldo disponible por tipo</p>
        <dl className="mt-2 flex flex-col gap-1 text-sm">
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Dirigidas</dt><dd className="tabular-nums font-medium">{packBalances.directed}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Open</dt><dd className="tabular-nums font-medium">{packBalances.open}</dd></div>
          <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Mixtos</dt><dd className="tabular-nums font-medium">{packBalances.mixed}</dd></div>
        </dl>
        {packs.length > 0 ? <ul className="mt-3 flex flex-col gap-1 border-t border-border pt-2 text-sm">{packs.map((pack) => <li key={pack.id} className="flex justify-between gap-3"><span className="min-w-0 truncate">{pack.sourceName ?? (pack.scope === "mixed" ? "Bono mixto" : pack.scope === "open" ? "Bono Open" : "Bono de dirigidas")}</span><span className="shrink-0 tabular-nums">{pack.balance}</span></li>)}</ul> : <p className="mt-2 text-sm text-muted-foreground">No hay bonos disponibles.</p>}
      </GestionActualBox>

      <form onSubmit={(event) => void addPack(event)} className="flex flex-col gap-4 border-t border-border pt-4">
        <fieldset disabled={pending} aria-busy={pending} className="contents">
          <FormSelect label="Añadir pack del catálogo" name="packTariffId" required={bonoPacks.length > 0} defaultValue="" disabled={pending || bonoPacks.length === 0} options={bonoPacks.length === 0 ? [{ value: "", label: "Sin packs activos" }] : [{ value: "", label: "Elegí un pack…" }, ...bonoPacks.map((pack) => ({ value: pack.id, label: `${pack.name} · ${pack.packClasses} clases · ${pack.packScope === "mixed" ? "mixto" : pack.packScope === "open" ? "Open" : "dirigidas"} · ${formatPrice(pack.priceCents)}` }))]} />
          {bonoPacks.length === 0 ? <EmptyState compact title="No hay packs disponibles" description="El admin puede crear bonos para dirigidas, Open o mixtos desde Tarifas." /> : null}
          <PendingButton type="submit" className="min-h-11" disabled={pending || bonoPacks.length === 0} pending={pending && addingPack} pendingLabel="Aplicando…">Añadir pack</PendingButton>
        </fieldset>
      </form>

      <form onSubmit={(event) => void addManual(event)} className="flex flex-col gap-4 border-t border-border pt-4">
        <fieldset disabled={pending} aria-busy={pending} className="contents">
          <p className="text-sm font-medium">Añadir saldo manual</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <FormSelect label="Tipo de bono" name="scope" required defaultValue="mixed" options={[{ value: "directed", label: "Dirigidas" }, { value: "open", label: "Open" }, { value: "mixed", label: "Mixto" }]} />
            <QuantityField label="Clases" name="quantity" min={1} required defaultValue={1} disabled={pending} />
          </div>
          <FormInput label="Motivo" name="note" required disabled={pending} />
          <PendingButton type="submit" variant="outline" className="min-h-11" disabled={pending} pending={pending && !addingPack} pendingLabel="Guardando…">Añadir saldo manual</PendingButton>
        </fieldset>
      </form>

      <form onSubmit={(event) => void correctPack(event)} className="flex flex-col gap-4 border-t border-border pt-4">
        <fieldset disabled={pending || packs.length === 0} aria-busy={pending} className="contents">
          <p className="text-sm font-medium">Corregir saldo existente</p>
          {packs.length === 0 ? <p className="text-sm text-muted-foreground">No hay saldos positivos que corregir.</p> : <>
            <FormSelect label="Bono" name="grantId" required defaultValue="" options={[{ value: "", label: "Elegí el bono…" }, ...packs.map((pack) => ({ value: pack.id, label: `${pack.sourceName ?? pack.scope} · ${pack.balance} disponibles` }))]} />
            <QuantityField label="Clases que quitar" name="quantity" min={1} required defaultValue={1} disabled={pending} />
            <FormInput label="Motivo de la corrección" name="note" required disabled={pending} />
            <PendingButton type="submit" variant="outline" className="min-h-11" disabled={pending || packs.length === 0} pending={pending && !addingPack} pendingLabel="Guardando…">Guardar corrección</PendingButton>
          </>}
        </fieldset>
      </form>

      <DialogFooter>
        <Button type="button" variant="outline" className="min-h-11" disabled={pending} onClick={() => setOpen(false)}>Cerrar</Button>
      </DialogFooter>
    </FormDialog>
  );
}
