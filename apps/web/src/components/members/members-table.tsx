import { useMemo, useRef, useState, type ReactNode } from "react";
import { useActionFeedback } from "@/hooks/use-action-feedback";
import { Spinner } from "@/components/ui/spinner";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { MemberListSearch } from "@/components/members/member-list-search";
import { ListSearchToolbar } from "@/components/common/lists/list-search-toolbar";
import { SearchEmptyState } from "@/components/common/lists/search-empty-state";
import { displayPhone, emptyField, memberFullName } from "@/lib/box/format";
import { matchesMemberSearch, memberHaystack } from "@/lib/staff/member-search";
import { cn } from "cn";
import { ProfileAvatar } from "@/components/common/media/profile-avatar";

export type MemberListRow = {
  id: string;
  status: "active" | "inactive";
  firstName: string;
  lastName: string;
  dni: string | null;
  phone: string | null;
  email: string | null;
  profileImageUrl: string | null;
  membership: {
    tariffName: string;
    consumptionModel: import("@78feet/domain").TariffConsumption;
    billingPeriod: import("@78feet/domain").TariffBilling;
  } | null;
  packBalances: { directed: number; open: number; mixed: number };
  paymentBoxName: string | null;
};

function memberAriaLabel(member: MemberListRow): string {
  const name = memberFullName(member.firstName, member.lastName);
  const parts = [
    name,
    member.status === "inactive" ? "Dado de baja" : "Activo",
    member.dni,
    member.phone,
    member.email,
    member.paymentBoxName,
    member.membership?.tariffName ?? null,
    Object.values(member.packBalances).some((balance) => balance > 0)
      ? `Bonos · ${formatPackBalances(member.packBalances)}`
      : null,
  ].filter((part): part is string => Boolean(part));
  return parts.join(", ");
}

function TariffLabels({
  membership,
  packBalances,
}: {
  membership: MemberListRow["membership"];
  packBalances: MemberListRow["packBalances"];
}) {
  const showPackLine = Object.values(packBalances).some((balance) => balance > 0);
  if (!membership && !showPackLine) {
    return <span className="text-sm text-muted-foreground">—</span>;
  }

  return (
    <div className="min-w-0">
      <span className="block min-w-0 truncate text-sm" title={membership?.tariffName}>
        {membership?.tariffName ?? "Sin tarifa"}
      </span>
      {showPackLine ? (
        <span className="mt-0.5 block truncate text-sm tabular-nums text-muted-foreground">
          Bonos · {formatPackBalances(packBalances)}
        </span>
      ) : null}
    </div>
  );
}

function formatPackBalances(balances: MemberListRow["packBalances"]): string {
  return [
    balances.directed > 0 ? `${balances.directed} dir.` : null,
    balances.open > 0 ? `${balances.open} Open` : null,
    balances.mixed > 0 ? `${balances.mixed} mixto` : null,
  ].filter(Boolean).join(" · ");
}

function CellText({
  value,
  className,
  title,
}: {
  value: string;
  className?: string;
  title?: string;
}) {
  return (
    <span className={cn("block min-w-0 truncate text-sm", className)} title={title ?? (value !== "—" ? value : undefined)}>
      {value}
    </span>
  );
}

export function MembersTable({
  members,
  action,
  filters,
  emptyState,
}: {
  members: MemberListRow[];
  action?: ReactNode;
  filters?: ReactNode;
  emptyState: ReactNode;
}) {
  const searchRef = useRef<HTMLInputElement>(null);
  const { router, pending } = useActionFeedback();
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const filtered = useMemo(
    () =>
      members.filter((member) =>
        matchesMemberSearch(
          query,
          memberHaystack([
            member.firstName,
            member.lastName,
            member.dni,
            member.phone,
            member.email,
            member.membership?.tariffName,
          ]),
        ),
      ),
    [members, query],
  );

  function openMember(id: string) {
    setOpeningId(id);
    router.push(`/staff/socios/${id}`);
  }

  function clearQuery() {
    setQuery("");
    searchRef.current?.focus({ preventScroll: true });
  }

  return (
    <div className="flex flex-col gap-3">
      <ListSearchToolbar action={action} filters={filters}>
        <MemberListSearch ref={searchRef} value={query} onChange={setQuery} />
      </ListSearchToolbar>
      {members.length === 0 ? (
        emptyState
      ) : filtered.length === 0 ? (
        <SearchEmptyState
          onClear={clearQuery}
        />
      ) : null}
      {filtered.length > 0 ? (
    <div className="overflow-x-auto rounded-lg bg-card ring-1 ring-foreground/10">
      <Table className="min-w-[20rem] md:min-w-[44rem]">
        <TableHeader>
          <TableRow className="pointer-hover:bg-transparent">
            <TableHead className="h-10 w-[30%] min-w-[9rem] px-3">Socio</TableHead>
            <TableHead className="hidden h-10 w-[14%] min-w-[6.5rem] px-3 sm:table-cell">Teléfono</TableHead>
            <TableHead className="hidden h-10 w-[26%] min-w-[10rem] px-3 md:table-cell">Email</TableHead>
            <TableHead className="hidden h-10 w-[10%] min-w-[5.5rem] px-3 lg:table-cell">DNI</TableHead>
            <TableHead className="h-10 w-[16%] min-w-[6rem] px-3">Box</TableHead>
            <TableHead className="h-10 w-[30%] min-w-[9rem] px-3">Tarifa</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {filtered.map((member) => {
            const fullName = memberFullName(member.firstName, member.lastName);
            const phone = displayPhone(member.phone);
            const email = emptyField(member.email);
            const dni = emptyField(member.dni);

            return (
              <TableRow
                key={member.id}
                tabIndex={0}
                role="link"
                aria-busy={pending && openingId === member.id}
                aria-label={memberAriaLabel(member)}
                className="cursor-pointer border-border pointer-hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 focus-visible:ring-inset"
                onClick={() => openMember(member.id)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openMember(member.id);
                  }
                }}
              >
                <TableCell className="min-w-[9rem] px-3 py-2.5 align-middle">
                  <div className="flex min-w-0 items-center gap-2">
                    <ProfileAvatar name={fullName} imageUrl={member.profileImageUrl} size="sm" />
                    <div className="min-w-0">
                    <span className="inline-flex items-center gap-2 font-medium wrap-break-word">{fullName}{pending && openingId === member.id && <Spinner aria-label="Abriendo socio" />}</span>
                    {member.status === "inactive" ? (
                      <span className="mt-0.5 block text-sm text-muted-foreground">Dado de baja</span>
                    ) : null}
                    <span className="mt-0.5 block truncate text-sm text-muted-foreground sm:hidden">
                      {[member.dni, member.phone ? displayPhone(member.phone) : null].filter(Boolean).join(" · ") || null}
                    </span>
                    {member.email ? (
                      <span className="mt-0.5 block truncate text-sm text-muted-foreground sm:hidden" title={member.email}>
                        {member.email}
                      </span>
                    ) : null}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="hidden max-w-[8rem] px-3 py-2.5 align-middle sm:table-cell">
                  <CellText value={phone} title={member.phone ?? undefined} />
                </TableCell>
                <TableCell className="hidden max-w-[16rem] px-3 py-2.5 align-middle md:table-cell">
                  <CellText value={email} title={member.email ?? undefined} />
                </TableCell>
                <TableCell className="hidden px-3 py-2.5 align-middle lg:table-cell">
                  <CellText value={dni} className="tabular-nums" title={member.dni ?? undefined} />
                </TableCell>
                <TableCell className="max-w-[8rem] px-3 py-2.5 align-middle">
                  <CellText value={emptyField(member.paymentBoxName)} title={member.paymentBoxName ?? undefined} />
                </TableCell>
                <TableCell className="max-w-[14rem] px-3 py-2.5 align-middle">
                  <TariffLabels membership={member.membership} packBalances={member.packBalances} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
      ) : null}
    </div>
  );
}
