# @eolent/parties

The screens of the Parties module: companies with their addresses, people, relationship names and memberships. It is a frontend module for the Eolent shell: it brings its routes, menu entries and permissions (the names of the backend manifest), and its texts in English and Czech.

An add-on module of [Eolent](https://github.com/eolent/eolent), the open-source modular framework for multi-tenant business applications (hub ADR 0013). It is released from its own repository, together with the .NET module of the same name ([eolent-parties-dotnet](https://github.com/eolent/eolent-parties-dotnet)) and with the same version. It is built on the kit (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui`), which it takes as peer dependencies at the same minor version: `0.2.x` of this package works with a `0.2` kit and a `0.2` backend.

```bash
npm install @eolent/parties
```

The backend needs the Parties module (`Eolent.Parties` on nuget.org).

```tsx
import {
  createPartiesClient,
  PartiesClientProvider,
  partiesLanguages,
  partiesMessages,
  partiesModule,
} from "@eolent/parties";

const partiesClient = createPartiesClient({
  baseUrl: "https://api.example.com",
  getToken: () => session.getToken(),
}); // the options of createClient of @eolent/api-client
registry.register(partiesModule());
catalog.register("parties", { ...partiesMessages, ...partiesLanguages });
// <PartiesClientProvider client={partiesClient}> around the shell
```

## How it appears in an application

The module does not render a page of its own. An Eolent application's web project (the one `eolent web add` writes from the kit's template) draws one shell, `Shell` of `@eolent/shell`: the header, the menu, and the page of the current address. A frontend module hands the shell a description of its screens, and the shell shows them inside its layout, next to the screens of the application and of the other modules.

1. **The backend has the module.** The application's host references `Eolent.Parties` from nuget.org and adds the module, so the API serves its operations and its permissions exist.
2. **Install the package** in the web project: `npm install @eolent/parties` (the kit is already there).
3. **Register it** in `src/modules/index.ts`, where the template keeps the application's `registry` and `catalog`: `registry.register(partiesModule())` and `catalog.register("parties", { ...partiesMessages, ...partiesLanguages })`.
4. **Give it its client** in `src/App.tsx`: wrap the `<Shell>` (next to the template's `TenantsClientProvider` and the others) in `<PartiesClientProvider client={createPartiesClient(options)}>`, with the same options (`baseUrl`, `getToken`) as the application's own client.

What happens then:

- `partiesModule()` gives the registry the companies, people, relationship names and memberships pages (`/companies`, `/companies/:id`, `/people`, ...), its menu entries, and the searches of the "Go to" palette. Each route and menu entry names a permission of the backend manifest, for example `Parties.Companies.Read`.
- The shell matches the address against the registered routes and renders the route's component in its layout. It shows only the menu entries whose permission the signed-in person holds (their access, `GET /api/v1/me/access`), and a route they may not open shows the shell's "no access" notice instead.
- The screens call the API through the client of the provider, with the person's token, so the backend applies the tenant and the permissions; the screen hides what the person may not do, the backend refuses it.
- The lists of companies and people offer **Import from Excel** (the kit's dialog, `ListImport` of `@eolent/shell`) to who may import and create; `partiesMessages` names the columns.
- The texts come from the catalog in the person's culture (English and Czech are in `partiesMessages`, ten more languages load lazily from `partiesLanguages`).

The kit's ERP sample (`apps/erp-sample` in [eolent-react](https://github.com/eolent/eolent-react)) wires Parties and Invoicing exactly this way.

## API

### `@eolent/parties`

- `createPartiesClient` (function): Creates the client of a backend with the Parties module; the options are those of `createClient` of `@eolent/api-client`.
- `PartiesClient` (type): The client of a backend with the Parties module: typed from `openapi/parties.v1.json`, the golden description of eolent-parties-dotnet at the same version.
- `PartiesComponents` (type): The schemas of that description (`components` of openapi-typescript).
- `PartiesFilterableProperties` (type): The properties each list operation can be filtered by (`x-eolent-filterable`).
- `PartiesSortableProperties` (type): The properties each list operation can be sorted by (`x-eolent-sortable`); they type the client's `sort` option.
- `PartiesOperations` (type): The operations of that description (`operations` of openapi-typescript).
- `PartiesPaths` (type): The paths of that description (`paths` of openapi-typescript).
- `MissingClientError` (class): Thrown when a screen of the module is used without its client: a wiring mistake, never "no data".
- `PartiesClientProvider` (function): Gives the screens of the module the client of the backend (`createPartiesClient`).
- `useClient` (function): The client of the nearest provider.
- `CompanySectionsProvider` (function): Gives the company screen tabs that other modules bring (`@eolent/party-checks`, or the application's own): wrap the `<Shell>` in it with `sections={[...]}`. A tab shows only to who holds its permission; that hides the tab, and the section's own calls are authorized by its backend. A section with the id of a built-in tab (`details`, `addresses`, `numbers`, `hierarchy`, `actions`) or of an earlier section is left out.
- `CompanySection` (type): A tab of the company screen: `id`, `label` (a message key), `permission` and the `component`.
- `CompanySectionProps` (type): What the component of a section is told: `companyId` and the loaded company's `version`.
- `CompaniesPage` (function): The companies of the tenant: a searchable list with a state filter and a filter of the companies that share a tax number, the form of a new company, and the detail of the selected one: its details (a company of a natural person can be linked to its person, for who may read people), its addresses (added, changed in place, made primary, removed), its further registration numbers, its reporting tree and its actions. A tax number or further number that another company has is refused at the field, with the name of that company for who may read companies.
- `MembershipsPage` (function): The memberships: who works where, in force today or in the whole history, with the form of a new one and the end and reopen of an existing one.
- `partiesLanguages` (value): The other languages of the Parties screens, one lazy file each (German, Spanish, French, Italian, Brazilian Portuguese, Polish, Dutch, Slovak, Japanese, Simplified Chinese; machine drafts, unreviewed): register with `catalog.register("parties", { ...partiesMessages, ...partiesLanguages })` and the catalog loads a language when the person chooses it. Needs `@eolent/shell` 0.2.0-alpha.16 or later.
- `partiesMessages` (value): The texts of the Parties screens, by culture; every key starts with `parties.` (register them with `createMessageCatalog().register("parties", { ...partiesMessages, ...partiesLanguages })`).
- `partiesModule` (function): The frontend module of Parties: six routes (the companies and people pages also at `/companies/:id` and `/people/:id`, which open one record), four menu entries and the searches of companies and people for the "Go to" palette, with the permissions of the backend manifest (`Parties.*`). Register it with `registry.register(partiesModule())`, give the shell a `PartiesClientProvider`, and register `partiesMessages` in the message catalog.
- `PeoplePage` (function): The people of the tenant: a searchable list, the form of a new person (a namesake needs a confirmation by someone who may give it), and the detail of the selected one, with the company that is the same human. The confirmation of an erasure, here and on a company, says what else is erased or cleared.
- `RelationshipNamesPage` (function): The relationship names of the tenant (owner, employee, ...): the list with the deactivated ones, a new name, a rename, deactivate and reactivate, and the starting set.
- `CompanyResponse` (type): A company as the API shows it (`GET /api/v1/companies/{companyId}`).
- `MembershipResponse` (type): A membership as the API shows it.
- `PersonResponse` (type): A person as the API shows it.
- `RelationshipNameResponse` (type): A relationship name as the API shows it.

Source and documentation: https://github.com/eolent/eolent-parties-react. Licence: Apache-2.0.
