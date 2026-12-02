import type { TariffBilling, TariffConsumption } from "@78feet/domain";

export type TariffView = {
  id: string;
  name: string;
  consumptionModel: TariffConsumption;
  billingPeriod: TariffBilling;
  priceCents: number;
  quotaTotal: number | null;
  quotaDirected: number | null;
  quotaOpen: number | null;
  packClasses: number | null;
  directedAccess: import("@78feet/domain").TariffAccess;
  openAccess: import("@78feet/domain").TariffAccess;
  directedOverflow: import("@78feet/domain").QuotaOverflow;
  openOverflow: import("@78feet/domain").QuotaOverflow;
  packScope: import("@78feet/domain").PackScope | null;
  active: boolean;
  createdAt: string;
};
