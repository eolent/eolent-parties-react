import { createClientFor } from "@eolent/api-client";
import type { ClientOf, ClientOptions } from "@eolent/api-client";
import type { FilterableProperties } from "./generated/filterable.ts";
import type { SortableProperties } from "./generated/sortable.ts";
import type { components, operations, paths } from "./generated/schema.ts";

/** The client of a backend with the Parties module: typed from `openapi/parties.v1.json`, the golden description of eolent-parties-dotnet at the same version. */
export type PartiesClient = ClientOf<paths, FilterableProperties, SortableProperties>;

/** Creates the client of a backend with the Parties module; the options are those of `createClient` of `@eolent/api-client`. */
export function createPartiesClient(options: ClientOptions): PartiesClient {
  return createClientFor<paths, FilterableProperties, SortableProperties>(options);
}

export type {
  components as PartiesComponents,
  FilterableProperties as PartiesFilterableProperties,
  SortableProperties as PartiesSortableProperties,
  operations as PartiesOperations,
  paths as PartiesPaths,
};
