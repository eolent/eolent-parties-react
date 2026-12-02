import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import type { PartiesClient } from "./api.ts";

const ClientContext = createContext<PartiesClient | undefined>(undefined);

/** Thrown when a screen of the module is used without its client: a wiring mistake, never "no data". */
export class MissingClientError extends Error {
  constructor() {
    super("The Parties screens need a PartiesClientProvider above them.");
    this.name = "MissingClientError";
  }
}

/** Gives the screens of the module the client of the backend (`createPartiesClient`). */
export function PartiesClientProvider(props: {
  readonly client: PartiesClient;
  readonly children?: ReactNode;
}): ReactNode {
  return <ClientContext value={props.client}>{props.children}</ClientContext>;
}

/** The client of the nearest provider. */
export function useClient(): PartiesClient {
  const client = useContext(ClientContext);
  if (client === undefined) {
    throw new MissingClientError();
  }
  return client;
}
