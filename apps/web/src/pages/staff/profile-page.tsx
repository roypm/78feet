import { ProfilePhotoEditor } from "@/components/account/profile-photo-editor";
import { BoxPreferencePanel } from "@/components/account/box-preference-panel";
import { ThemePreferencePanel } from "@/components/account/theme-preference-panel";
import { LoadingState } from "@/components/common/feedback/loading-state";
import {
  ModuleBody,
  ModuleHeader,
  ModulePage,
} from "@/components/common/layout/module-page";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HelpPopover } from "@/components/common/feedback/help-popover";
import { displayPhone, emptyField } from "@/lib/box/format";
import { listBoxes } from "@/lib/server/queries";
import { QueryBody, useAccountQuery } from "@/lib/spa/screen";

const pending = (
  <ModulePage>
    <ModuleHeader title="Mi perfil" />
    <ModuleBody width="full" inset="content">
      <LoadingState variant="profile" label="Cargando tu perfil…" />
    </ModuleBody>
  </ModulePage>
);

export default function Page() {
  const { account, query } = useAccountQuery(["boxes", "staff-profile"], () =>
    listBoxes(),
  );
  return (
    <QueryBody
      query={query}
      accountReady={account !== null}
      pending={pending}
      home="/staff/hoy"
    >
      {(boxes) => {
        if (!account) return pending;
        const rows = [
          { label: "Nombre", value: account.firstName },
          { label: "Apellidos", value: account.lastName },
          { label: "DNI", value: account.dni },
          { label: "Teléfono", value: displayPhone(account.phone) },
          { label: "Correo", value: account.email },
          { label: "Usuario de acceso", value: account.loginId },
        ];
        return (
          <ModulePage>
            <ModuleHeader
              title="Mi perfil"
              description="Tus datos personales y de acceso."
            />
            <ModuleBody width="full" inset="content">
              <ProfilePhotoEditor
                name={`${account.firstName} ${account.lastName}`.trim()}
                imageUrl={account.profileImageUrl}
                roleLabel={account.role === "admin" ? "Admin" : "Coach"}
              />
              <section aria-label="Información personal">
                <Card>
                  <CardHeader className="border-b">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle>
                        <h2>Información personal</h2>
                      </CardTitle>
                      <HelpPopover label="Cambiar tus datos">
                        Para cambiar tus datos personales o de acceso, pedí
                        ayuda a un admin.
                      </HelpPopover>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <dl className="grid min-w-0 grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
                      {rows.map((row) => (
                        <div key={row.label} className="min-w-0">
                          <dt className="text-sm text-muted-foreground">
                            {row.label}
                          </dt>
                          <dd className="min-w-0 wrap-anywhere">
                            {emptyField(row.value)}
                          </dd>
                        </div>
                      ))}
                    </dl>
                    <p className="mt-4 border-t border-border pt-3 text-sm text-muted-foreground">
                      Los datos personales los actualiza un admin.
                    </p>
                  </CardContent>
                </Card>
              </section>
              <div className="grid min-w-0 grid-cols-1 items-start gap-3 md:gap-4 xl:grid-cols-2">
                <ThemePreferencePanel />
                <BoxPreferencePanel
                  boxes={boxes}
                  preferenceBoxId={account.preferenceBoxId}
                />
              </div>
            </ModuleBody>
          </ModulePage>
        );
      }}
    </QueryBody>
  );
}
