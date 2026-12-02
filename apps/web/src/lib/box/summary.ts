export type MemberSummary = {
  tariff: {
    name: string;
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
  } | null;
  quota: {
    period: import("@78feet/domain").QuotaPeriod | null;
    periodStart: string | null;
    periodEnd: string | null;
    periodLabel: string | null;
    totalUsed: number;
    totalLimit: number | null;
    totalAdjustment: number;
    directedUsed: number;
    directedLimit: number | null;
    directedAdjustment: number;
    openUsed: number;
    openLimit: number | null;
    openAdjustment: number;
    packBalances: { directed: number; open: number; mixed: number };
    packs: {
      id: string;
      scope: import("@78feet/domain").PackScope;
      balance: number;
      sourceName: string | null;
      createdAt: string;
    }[];
  };
  payment: {
    status: "paid" | "pending";
    billingPeriod: "monthly" | "quarterly" | "semiannual" | "annual";
    periodStart: string;
    periodLabel: string;
  } | null;
};

export type OwnProfile = {
  firstName: string;
  lastName: string;
  loginId: string;
  dni: string | null;
  phone: string | null;
  email: string | null;
  profileImageUrl: string | null;
};
