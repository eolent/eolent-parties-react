import type { ReactNode } from "react";
import { useT } from "@eolent/shell";
import { StaleNotice } from "@eolent/shell/forms";

/** The notice of a refused change (`412`) with the texts of this module. */
export function Stale(props: { readonly stale: boolean; readonly onReload: () => void }): ReactNode {
  const t = useT();
  return (
    <StaleNotice
      stale={props.stale}
      onReload={props.onReload}
      title={t("parties.stale.title")}
      detail={t("parties.stale.detail")}
      reloadLabel={t("parties.stale.reload")}
    />
  );
}
