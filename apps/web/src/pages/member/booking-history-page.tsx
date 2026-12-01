import { useSearchParams } from "react-router";
import { Badge } from "@/components/ui/badge";
import { LoadingState } from "@/components/common/feedback/loading-state";
import { HelpPopover } from "@/components/common/feedback/help-popover";
import { ListEmptyBlock } from "@/components/common/lists/list-empty-block";
import { ListPagination } from "@/components/common/lists/list-pagination";
import { NavigationLink as Link } from "@/components/common/navigation/navigation-link";
import { ProfileAvatar } from "@/components/common/media/profile-avatar";
import { ModuleBody, ModuleHeader, ModulePage } from "@/components/common/layout/module-page";
import { formatDay, formatMonth, formatTime, kindLabel } from "@/lib/box/format";
import { groupHistoryByMonth } from "@/lib/box/history";
import { pageNumber } from "@/lib/box/pagination";
import { listBookingHistoryPage, type HistoryBookingView } from "@/lib/server/queries";
import { QueryBody, useAccountQuery } from "@/lib/spa/screen";

function historyNote(booking: HistoryBookingView): string | null {
  if (booking.boxCancelled) return "Cancelada por el box";
  if (booking.status === "cancelled") return "Cancelada";
  return null;
}

const pending = (
  <ModulePage>
    <ModuleHeader title="Historial" description="Clases pasadas agrupadas por mes." />
    <ModuleBody width="full">
      <LoadingState variant="list" label="Cargando tu historial…" />
    </ModuleBody>
  </ModulePage>
);

export default function Page() {
  const [params] = useSearchParams();
  const page = pageNumber(params.get("pagina") ?? undefined);
  const { account, query } = useAccountQuery(["history", page], () => listBookingHistoryPage(page));
  return (
    <QueryBody query={query} accountReady={account !== null} pending={pending} home="/calendario">
      {({ items: bookings, pageInfo }) => {
        const months = groupHistoryByMonth(bookings);
        return (
          <ModulePage>
            <ModuleHeader
              title="Historial"
              description={
                <div className="flex min-w-0 items-center gap-1">
                  <p className="min-w-0 wrap-break-word text-sm leading-5 text-muted-foreground">
                    Clases pasadas agrupadas por mes.
                  </p>
                  <HelpPopover label="Sobre el historial">
                    Muestra tus reservas de clases que ya empezaron. No registra
                    si asististe o no.
                  </HelpPopover>
                </div>
              }
            />
            <ModuleBody width="full">
              {months.length === 0 ? (
                <ListEmptyBlock title="Todavía no hay reservas anteriores" href="/calendario" action="Ver calendario" />
              ) : (
                <div className="flex flex-col gap-8">
                  {months.map((group) => (
                    <section key={group.month} className="flex flex-col gap-3">
                      <h2 className="text-sm font-medium text-muted-foreground">{formatMonth(group.month)}</h2>
                      <ul className="flex flex-col gap-3">
                        {group.items.map((booking) => {
                          const note = historyNote(booking);
                          return (
                            <li key={booking.id} className="flex flex-col gap-3 rounded-lg bg-card p-3 ring-1 ring-foreground/10">
                              <div className="flex items-start gap-3">
                                <div className="min-w-0 flex-1">
                                  <p className="truncate font-medium">{booking.instance.name}</p>
                                  <p className="text-sm text-muted-foreground tabular-nums">
                                    {booking.instance.boxName} · {formatDay(booking.instance.date)} · {formatTime(new Date(booking.instance.startAt))}–{formatTime(new Date(booking.instance.endAt))}
                                  </p>
                                  {booking.coachName ? (
                                    <div className="mt-1 flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
                                      <ProfileAvatar name={booking.coachName} imageUrl={booking.coachProfileImageUrl} size="sm" />
                                      <span className="min-w-0 wrap-break-word">{booking.coachName}</span>
                                    </div>
                                  ) : null}
                                </div>
                                <Badge variant={booking.instance.kind === "directed" ? "default" : "secondary"}>{kindLabel(booking.instance.kind)}</Badge>
                              </div>
                              {note ? <p className="text-sm text-muted-foreground">{note}</p> : null}
                              <Link href={`/clases/${booking.instanceId}`} className="text-sm text-primary">Ver clase</Link>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ))}
                  <ListPagination pageInfo={pageInfo} path="/historial" />
                </div>
              )}
            </ModuleBody>
          </ModulePage>
        );
      }}
    </QueryBody>
  );
}
