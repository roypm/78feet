import { billingPeriodKindLabel, consumptionModelLabel, usesPeriodicQuota } from "@78feet/domain";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LoadingState } from "@/components/common/feedback/loading-state";
import { ListEmptyBlock } from "@/components/common/lists/list-empty-block";
import { ModuleBody, ModuleHeader, ModulePage } from "@/components/common/layout/module-page";
import { formatEffectiveQuotaRemaining, formatAvailableQuota, formatPrice } from "@/lib/box/format";
import { getMemberSummary } from "@/lib/server/queries";
import { QueryBody, useAccountQuery } from "@/lib/spa/screen";

const pending = (
  <ModulePage>
    <ModuleHeader title="Mi tarifa" description="Tu tarifa activa, cupo disponible y bonos compatibles." />
    <ModuleBody width="full">
      <LoadingState variant="profile" label="Cargando tu tarifa…" />
    </ModuleBody>
  </ModulePage>
);

function accessText(access: "included" | "pack_only" | "prohibited") {
  if (access === "included") return null;
  if (access === "pack_only") return "Solo con un bono compatible";
  return "No incluida en la tarifa · los bonos compatibles dan acceso por separado";
}

export default function Page() {
  const { account, query } = useAccountQuery(["summary", "me"], (account) =>
    getMemberSummary(account.id, account.role),
  );
  return (
    <QueryBody query={query} accountReady={account !== null} pending={pending} home="/calendario">
      {(summary) => {
        const tariff = summary.tariff;
        const { quota } = summary;
        return (
          <ModulePage>
            <ModuleHeader title="Mi tarifa" description="Tu tarifa activa, cupo disponible y bonos compatibles." />
            <ModuleBody width="full">
              {tariff ? (
                <Card>
                  <CardHeader>
                    <CardTitle className="min-w-0 wrap-break-word">{tariff.name}</CardTitle>
                    <CardDescription className="tabular-nums">{formatPrice(tariff.priceCents)}</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4">
                    <div className="flex flex-wrap gap-2">
                      <Badge variant="secondary" className="w-fit">{consumptionModelLabel(tariff.consumptionModel)}</Badge>
                      <Badge variant="outline" className="w-fit">{billingPeriodKindLabel(tariff.billingPeriod)}</Badge>
                    </div>
                    {usesPeriodicQuota(tariff.consumptionModel) ? (
                      <>
                        <div>
                          <p className="text-sm text-muted-foreground">
                            {quota.period === "month" ? "Este mes" : "Esta semana"}
                            {quota.periodLabel ? ` · ${quota.periodLabel}` : ""}
                          </p>
                          <p className="mt-1 font-medium tabular-nums">
                            Cupo total: {formatAvailableQuota(quota.totalUsed, quota.totalLimit, quota.totalAdjustment)}
                          </p>
                        </div>
                        <dl className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <dt className="text-sm text-muted-foreground">Dirigidas</dt>
                            <dd className="font-medium tabular-nums">
                              {tariff.directedAccess === "included"
                                ? formatEffectiveQuotaRemaining(quota.directedUsed, quota.directedLimit, quota.directedAdjustment, quota.totalUsed, quota.totalLimit, quota.totalAdjustment)
                                : accessText(tariff.directedAccess)}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-sm text-muted-foreground">Open</dt>
                            <dd className="font-medium tabular-nums">
                              {tariff.openAccess === "included"
                                ? formatEffectiveQuotaRemaining(quota.openUsed, quota.openLimit, quota.openAdjustment, quota.totalUsed, quota.totalLimit, quota.totalAdjustment)
                                : accessText(tariff.openAccess)}
                            </dd>
                          </div>
                        </dl>
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Las reservas de esta tarifa se pagan con bonos compatibles. Cada reserva muestra el bono que se usará antes de confirmarla.
                      </p>
                    )}
                    {summary.payment ? (
                      <p className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                        <span>{summary.payment.periodLabel}</span>
                        <Badge className={summary.payment.status === "paid" ? "bg-success text-white" : "bg-warning text-primary-foreground"}>
                          {summary.payment.status === "paid" ? "Pagado" : "Pendiente"}
                        </Badge>
                      </p>
                    ) : null}
                  </CardContent>
                </Card>
              ) : (
                <ListEmptyBlock title="Sin membresía activa" description="Podés reservar sesiones con bonos compatibles. Hablá con el staff del box para que te asigne una tarifa." />
              )}

              <Card className="mt-3">
                <CardHeader>
                  <CardTitle>Bonos disponibles</CardTitle>
                  <CardDescription>Los bonos específicos sirven para un tipo; los mixtos comparten saldo entre ambos.</CardDescription>
                </CardHeader>
                <CardContent>
                  <dl className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <dt className="text-sm text-muted-foreground">Dirigidas</dt>
                      <dd className="font-medium tabular-nums">{quota.packBalances.directed} clases</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-muted-foreground">Open</dt>
                      <dd className="font-medium tabular-nums">{quota.packBalances.open} clases</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-muted-foreground">Mixtos</dt>
                      <dd className="font-medium tabular-nums">{quota.packBalances.mixed} clases</dd>
                    </div>
                  </dl>
                  {quota.packs.length > 0 ? (
                    <ul className="mt-4 flex flex-col gap-2 border-t border-border pt-3 text-sm">
                      {quota.packs.map((pack) => (
                        <li key={pack.id} className="flex justify-between gap-3">
                          <span className="min-w-0 wrap-anywhere">{pack.sourceName ?? (pack.scope === "mixed" ? "Bono mixto" : pack.scope === "open" ? "Bono Open" : "Bono de dirigidas")}</span>
                          <span className="shrink-0 tabular-nums">{pack.balance} disponibles</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </CardContent>
              </Card>
            </ModuleBody>
          </ModulePage>
        );
      }}
    </QueryBody>
  );
}
