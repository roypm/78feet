import type { ComponentType } from "react";
import {
  Outlet,
  createBrowserRouter,
  isRouteErrorResponse,
  useLocation,
  useNavigate,
  useRouteError,
} from "react-router";
import { ErrorState } from "@/components/common/feedback/error-state";
import RootNotFound from "@/pages/not-found-page";
import MemberNotFound from "@/pages/member/not-found-page";
import StaffNotFound from "@/pages/staff/not-found-page";
import { queryClient } from "@/lib/spa/query";
import { NewTrainingVisitProvider } from "@/components/trainings/new-training-visit";
import { AdminGate, MemberGate, StaffGate } from "@/routes/gates";
import { HomeRoute } from "@/routes/home";
import { LoginRoute } from "@/routes/login";

function TrainingLibraryLayout() {
  return (
    <NewTrainingVisitProvider>
      <Outlet />
    </NewTrainingVisitProvider>
  );
}

function page(load: () => Promise<{ default: ComponentType }>) {
  return async () => ({ Component: (await load()).default });
}

function RouteError({ home }: { home: string }) {
  const error = useRouteError();
  const navigate = useNavigate();
  const location = useLocation();
  if (isRouteErrorResponse(error) && error.status === 404) {
    if (home === "/staff/hoy") return <StaffNotFound />;
    if (home === "/calendario") return <MemberNotFound />;
    return <RootNotFound />;
  }
  return (
    <ErrorState
      reset={() => {
        void queryClient.invalidateQueries();
        void navigate(`${location.pathname}${location.search}`, { replace: true });
      }}
      home={home}
    />
  );
}

export function createAppRouter(Root: ComponentType) {
  return createBrowserRouter([
    {
      Component: Root,
      children: [
        { index: true, Component: HomeRoute },
        { path: "login", Component: LoginRoute },
        {
          Component: MemberGate,
          errorElement: <RouteError home="/calendario" />,
          children: [
            { path: "calendario", lazy: page(() => import("@/pages/member/calendar-page")) },
            { path: "reservas", lazy: page(() => import("@/pages/member/bookings-page")) },
            { path: "historial", lazy: page(() => import("@/pages/member/booking-history-page")) },
            { path: "biblioteca", lazy: page(() => import("@/pages/member/library-page")) },
            { path: "biblioteca/:id", lazy: page(() => import("@/pages/member/library-item-page")) },
            { path: "tarifa", lazy: page(() => import("@/pages/member/tariff-page")) },
            { path: "cuenta", lazy: page(() => import("@/pages/member/account-page")) },
            { path: "clases/:id", lazy: page(() => import("@/pages/member/class-detail-page")) },
            { path: "*", Component: MemberNotFound },
          ],
        },
        {
          path: "staff",
          Component: StaffGate,
          errorElement: <RouteError home="/staff/hoy" />,
          children: [
            { path: "hoy", lazy: page(() => import("@/pages/staff/today-page")) },
            { path: "semana", lazy: page(() => import("@/pages/staff/week-page")) },
            { path: "excepciones", lazy: page(() => import("@/pages/staff/exceptions-page")) },
            { path: "clases/:id", lazy: page(() => import("@/pages/staff/class-detail-page")) },
            { path: "perfil", lazy: page(() => import("@/pages/staff/profile-page")) },
            { path: "socios", lazy: page(() => import("@/pages/staff/members-page")) },
            { path: "socios/:id", lazy: page(() => import("@/pages/staff/member-detail-page")) },
            { path: "socios/:id/pagos", lazy: page(() => import("@/pages/staff/member-payments-page")) },
            { path: "impagos", lazy: page(() => import("@/pages/staff/unpaid-members-page")) },
            { path: "cobros", lazy: page(() => import("@/pages/staff/payments-page")) },
            {
              path: "biblioteca",
              Component: TrainingLibraryLayout,
              children: [
                { index: true, lazy: page(() => import("@/pages/staff/training-library-page")) },
                { path: "nuevo", lazy: page(() => import("@/pages/staff/training-create-page")) },
                { path: ":id", lazy: page(() => import("@/pages/staff/training-detail-page")) },
                { path: ":id/editar", lazy: page(() => import("@/pages/staff/training-edit-page")) },
              ],
            },
            { path: "plantilla", lazy: page(() => import("@/pages/staff/template-page")) },
            {
              Component: AdminGate,
              children: [
                { path: "equipo", lazy: page(() => import("@/pages/staff/team-page")) },
                { path: "equipo/:id", lazy: page(() => import("@/pages/staff/team-member-page")) },
                { path: "boxes", lazy: page(() => import("@/pages/staff/boxes-page")) },
                { path: "tipos", lazy: page(() => import("@/pages/staff/class-types-page")) },
                { path: "horario", lazy: page(() => import("@/pages/staff/opening-hours-page")) },
                { path: "tarifas", lazy: page(() => import("@/pages/staff/tariffs-page")) },
              ],
            },
            { path: "*", Component: StaffNotFound },
          ],
        },
        { path: "*", Component: RootNotFound },
      ],
    },
  ]);
}
