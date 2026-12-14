import { RepoActivities } from "../iol/RepoActivities";
import { InvestmentsScreen } from "./InvestmentsScreen";

type CaucionesScreenProps = {
  refreshToken: number;
  enabled: boolean;
};

export function CaucionesScreen({
  refreshToken,
  enabled,
}: CaucionesScreenProps) {
  return (
    <>
      <InvestmentsScreen refreshToken={refreshToken} enabled={enabled} />
      <RepoActivities enabled={enabled} refreshToken={refreshToken} />
    </>
  );
}
