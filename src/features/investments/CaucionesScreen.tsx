import { InvestmentsScreen } from "./InvestmentsScreen";

type CaucionesScreenProps = {
  month: string;
  refreshToken: number;
  enabled: boolean;
};

export function CaucionesScreen({
  month,
  refreshToken,
  enabled,
}: CaucionesScreenProps) {
  return (
    <InvestmentsScreen
      month={month}
      refreshToken={refreshToken}
      enabled={enabled}
    />
  );
}
