import type { Problem } from "@eolent/api-client";
import { useResource } from "@eolent/shell/data";
import { usePermission } from "@eolent/core/react";
import { useClient } from "./client.tsx";

const identifier = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** The company or person that a screen names: `undefined` until it is read, and for who may not read it. */
export interface Named {
  readonly id: string;
  readonly name: string;
}

/** The name of a company, for who may read companies. An empty id reads nothing. */
export function useCompanyName(id: string): Named | undefined {
  const client = useClient();
  const allowed = usePermission("Parties.Companies.Read");
  const { result } = useResource(
    async (signal) => {
      if (!allowed || id === "") {
        return undefined;
      }
      const company = await client.get("/api/v1/companies/{companyId}", { path: { companyId: id }, signal });
      return { id: company.id, name: company.name };
    },
    [client, id, allowed],
  );
  // A record read for an earlier id is not shown under this one.
  return result.state === "done" && result.value?.id === id ? result.value : undefined;
}

/** The name of a person, for who may read people. An empty id reads nothing. */
export function usePersonName(id: string): Named | undefined {
  const client = useClient();
  const allowed = usePermission("Parties.People.Read");
  const { result } = useResource(
    async (signal) => {
      if (!allowed || id === "") {
        return undefined;
      }
      const person = await client.get("/api/v1/people/{personId}", { path: { personId: id }, signal });
      return { id: person.id, name: `${person.firstName} ${person.lastName}` };
    },
    [client, id, allowed],
  );
  return result.state === "done" && result.value?.id === id ? result.value : undefined;
}

/**
 * The company that a refusal with this code is about (the one that has the number, or that the person is linked to). The API puts its id only into the text of the violation, so it is taken from there;
 * without an id, or for who may not read the company, the answer is `undefined` and the text of the backend stays.
 */
export function useHolder(problem: Problem | undefined, code: string): Named | undefined {
  const items = (problem?.errors ?? []) as readonly { readonly code?: string; readonly detail?: string }[];
  const detail = items.find((item) => item.code === code)?.detail ?? "";
  return useCompanyName(identifier.exec(detail)?.[0] ?? "");
}
