# @eolent/parties

## Unreleased

**Needs the backend with these rules** (further numbers, the person of a company and the filter of shared tax numbers); the screens do not work against `Eolent.Parties` `0.2.0-alpha.20`.

### Added

- **Import from Excel** on the lists of companies and people, for who may import and create (`Parties.Companies.Import`, `Parties.People.Import`). A company names its person by the e-mail address, and a row can carry its primary address (`addressLine1` … `addressCountry`); a company is told apart by the registration number and the country together. Needs `Eolent.Parties` with the import, and a kit release whose `@eolent/shell` exports `ListImport`.
- Companies: the fields **trade name**, **tax regime** and **state registration**, all free text.
- Companies: a **tax number** column and the filter **Only shared tax numbers**. A tax number that another company has is refused at the field with the name of that company and a link to it, for who may read companies.
- A company of a natural person: the picker **This company is this person**, on the form of a new company and on the company, for who may read people; without a link the screen says that erasing a person will not erase the company. A person shows the company that is them.
- A tab **Numbers** of a company: the further registration numbers, with add, edit and remove.
- An address can be **edited in place**, so it keeps its identifier.

### Changed

- The confirmation of an erasure names the record that is erased with it, and says that the memberships of an erased person lose their position.
- A new membership offers active people only.
- `numbers` is now the id of a built-in tab of a company: a section of another module with that id is left out.

## 0.2.0-alpha.20

**Upgrade from `0.2.0-alpha.19`:** raise `@eolent/parties` to `0.2.0-alpha.20`, and use it with the backend `Eolent.Parties` `0.2.0-alpha.20`. The kit range is unchanged (`>=0.2.0-alpha.16 <0.3.0`).

### Changed

- **Built and tested against the kit `0.2.0-alpha.20`** (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui`), one version for all of Eolent (hub ADR 0024). No change of its own since `0.2.0-alpha.19`: released with the kit at its version.

## 0.2.0-alpha.19

**Upgrade from `0.2.0-alpha.18`:** raise `@eolent/parties` to `0.2.0-alpha.19`, and use it with the backend `Eolent.Parties` `0.2.0-alpha.19`. The kit range is unchanged (`>=0.2.0-alpha.16 <0.3.0`).

### Changed

- **Built and tested against the kit `0.2.0-alpha.19`** (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui`), one version for all of Eolent (hub ADR 0024). Released with every kernel release at the kernel's version (hub ADR 0024); no change of its own.

## 0.2.0-alpha.18

**Upgrade from `0.2.0-alpha.17`:** raise `@eolent/parties` to `0.2.0-alpha.18`, and use it with the backend `Eolent.Parties` `0.2.0-alpha.18`. The kit range is now `>=0.2.0-alpha.16 <0.3.0` (see Changed).

### Added

- The screens in German, Spanish, French, Italian, Brazilian Portuguese, Polish, Dutch, Slovak, Japanese and Simplified Chinese: lazy files exported as `partiesLanguages`, machine drafts that are unreviewed. Register `{ ...partiesMessages, ...partiesLanguages }` and the catalog loads a language when the person chooses it.

### Changed

- **Built and tested against the kit `0.2.0-alpha.18`** (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui`), one version for all of Eolent (hub ADR 0024).
- **Breaking:** the peer range of `@eolent/shell` is now `>=0.2.0-alpha.16 <0.3.0`: the first release with the language picker and lazy languages. **Breaking for applications on the kit `0.2.0-alpha.6` to `0.2.0-alpha.15`:** raise the kit to `0.2.0-alpha.16` or later first (this version needs it to install).

## 0.2.0-alpha.17

**Upgrade from `0.2.0-alpha.15`:** raise `@eolent/parties` to `0.2.0-alpha.17`, and use it with the backend `Eolent.Parties` `0.2.0-alpha.17`. The kit range is unchanged (`>=0.2.0-alpha.6 <0.3.0`). Nothing in the module itself changed between `0.2.0-alpha.15` and this version. `0.2.0-alpha.16` was never released for this module.

### Changed

- **Built and tested against the kit `0.2.0-alpha.17`** (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui`), one version for all of Eolent (hub ADR 0024). The kernel's people lookup moved from `GET /api/v1/people` to `GET /api/v1/user-lookup` in that version, so it no longer clashes with the `/api/v1/people` route of `Eolent.Parties`, which these screens use unchanged. The screens, and the description they are generated from (the golden file of `Eolent.Parties` `0.2.0-alpha.17`, unchanged), did not change.

## 0.2.0-alpha.15

**Upgrade from `0.2.0-alpha.14`:** raise `@eolent/parties` to `0.2.0-alpha.15`, and use it with the backend `Eolent.Parties` `0.2.0-alpha.15`. The kit range is unchanged (`>=0.2.0-alpha.6 <0.3.0`). Nothing in the module itself changed between `0.2.0-alpha.14` and this version.

### Changed

- **Built and tested against the kit `0.2.0-alpha.15`** (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui`), one version for all of Eolent (hub ADR 0024). The screens, and the description they are generated from (the golden file of `Eolent.Parties` `0.2.0-alpha.15`, unchanged), did not change.

## 0.2.0-alpha.14

**Upgrade from `0.2.0-alpha.13`:** raise `@eolent/parties` to `0.2.0-alpha.14`, and use it with the backend `Eolent.Parties` `0.2.0-alpha.14`. The kit range is unchanged (`>=0.2.0-alpha.6 <0.3.0`). Nothing in the module itself changed between `0.2.0-alpha.13` and this version.

### Changed

- **Built and tested against the kit `0.2.0-alpha.14`** (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui`), one version for all of Eolent (hub ADR 0024). The screens, and the description they are generated from (the golden file of `Eolent.Parties` `0.2.0-alpha.14`, unchanged), did not change.

## 0.2.0-alpha.13

**Upgrade from `0.2.0-alpha.9`:** raise `@eolent/parties` to `0.2.0-alpha.13`, and use it with the backend `Eolent.Parties` `0.2.0-alpha.13`. The kit range is unchanged (`>=0.2.0-alpha.6 <0.3.0`). `0.2.0-alpha.10`, `-alpha.11` and `-alpha.12` were never released for this module.

### Changed

- **Built and tested against the kit `0.2.0-alpha.13`** (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui`), one version for all of Eolent (hub ADR 0024). The screens, and the description they are generated from (the golden file of `Eolent.Parties` `0.2.0-alpha.13`, unchanged), did not change.

## 0.2.0-alpha.9

**Upgrade from `0.2.0-alpha.8`:** raise `@eolent/parties` to `0.2.0-alpha.9`, and use it with the backend `Eolent.Parties` `0.2.0-alpha.9`. The kit range is unchanged (`>=0.2.0-alpha.6 <0.3.0`).

### Changed

- **Built and tested against the kit `0.2.0-alpha.9`** (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui`), one version for all of Eolent (hub ADR 0024). The screens, and the description they are generated from, did not change.

## 0.2.0-alpha.8

**Upgrade from `0.2.0-alpha.7`:** raise `@eolent/parties` to `0.2.0-alpha.8`, and use it with the backend `Eolent.Parties` `0.2.0-alpha.8`. The kit range is unchanged (`>=0.2.0-alpha.6 <0.3.0`).

### Changed

- **Built and tested against the kit `0.2.0-alpha.8`** (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui`), one version for all of Eolent (hub ADR 0024). The screens, and the description they are generated from, did not change.

## 0.2.0-alpha.7

**Upgrade from `0.2.0-alpha.6`:** raise `@eolent/parties` to `0.2.0-alpha.7`, and use it with the backend `Eolent.Parties` `0.2.0-alpha.7`. The kit range is unchanged (`>=0.2.0-alpha.6 <0.3.0`).

### Added

- **An extension point of the company screen**: `CompanySectionsProvider` takes `CompanySection`s, and the open company shows each as a tab (before "Actions") to who holds its permission. Without the provider nothing changes. `@eolent/party-checks` uses it.

### Changed

- **Built and tested against the kit `0.2.0-alpha.7`** (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui`), one version for all of Eolent (hub ADR 0024). The screens, and the description they are generated from, did not change.

## 0.2.0-alpha.6

**The version jumps from `0.2.0-alpha.2` to `0.2.0-alpha.6`:** from this release on, the whole of Eolent has one version (hub ADR 0024), so this module takes the version of the kit it is released with. Versions `0.2.0-alpha.3` to `0.2.0-alpha.5` of this package were never tagged or published (npm has `0.2.0-alpha.1` and `0.2.0-alpha.2` before this one).

The catch-up with the kit's frozen copy of the package (eolent-react's `packages/parties`, frozen at its `0.2.0-alpha.6`): every change the copy got since this repository was split from it is here, and `src/` now differs from that copy only by the package's own client.

**Upgrade:** install the kit at `0.2.0-alpha.6` (`@eolent/api-client`, `@eolent/core`, `@eolent/shell`, `@eolent/ui`); the screens need its `DataGrid` and the `@eolent/ui` contract. Links with `?status=deactivated` no longer filter: they are `?filter[status]=deactivated`.

### Breaking changes

- **The kit range is `>=0.2.0-alpha.6 <0.3.0`** (was `>=0.2.0-alpha.1`).
- **Old filter links stop filtering**, and the message key `parties.filter.status` is removed. The companies, people and memberships lists are a `DataGrid` (the kit's G1d, eolent/eolent-react#134). Companies and people: the state filter is in the header of its column (nothing chosen still shows the active ones), a "Created" column sorts the list, and the sort and the state are in the address as the API names them (`?sort=-createdAt&filter[status]=deactivated`); the search stays above the list. Memberships: a "Created" column sorts the list and the relationship is a filter in its column header; the company, the person and the whole history stay above the list. New texts `parties.grid.*` and `parties.field.createdAt`.

### Added

- `PartiesSortableProperties`: the properties each list can be sorted by (`x-eolent-sortable` of the description), generated next to the filterable ones; `PartiesClient` types its `sort` option with them.

### Changed

- **The screens draw only with the parts of the `@eolent/ui` contract** (the kit's DS1g), so an application that swaps `@eolent/ui` for its own implementation of the contract gets on-brand Parties screens. Nothing looks or behaves differently with the default kit. `ActionRow` comes from the kit, not from this package.
- **The kit's lint rules hold here**: the React hooks and React Compiler rules, ESLint React, zero warnings, and a class, `style` attribute or styling import in `packages/parties/src` fails the lint.

## 0.2.0-alpha.2

**Upgrade from `0.2.0-alpha.1`:** raise `@eolent/parties` to `0.2.0-alpha.2`; the kit range is unchanged (`>=0.2.0-alpha.1 <0.3.0`). Use it with the backend `Eolent.Parties` `0.2.0-alpha.2`.

### Changed

- **The API types come from the description of eolent-parties-dotnet built on the kernel `0.2.0-alpha.2`.** The `application/json` body of each PATCH no longer lists required properties (5 bodies), because the server reads every PATCH content type as a JSON Merge Patch (the kernel change, [eolent-dotnet#186](https://github.com/eolent/eolent-dotnet/pull/186)): the `application/json` and `application/merge-patch+json` body types are now the same partial shape. No runtime code changed.

## 0.2.0-alpha.1

The first release from this repository: `@eolent/parties` leaves the kit's repository (eolent-react) and is an add-on module with a repository of its own, released together with the .NET module (eolent-parties-dotnet) and with the same version (hub ADR 0013). The history of the package came along (`git filter-repo`). The screens are unchanged since `0.1.0-alpha.1`.

### Breaking changes

- **The client is the package's own**: `createPartiesClient` and `PartiesClient` (with `PartiesPaths`, `PartiesComponents`, `PartiesOperations`, `PartiesFilterableProperties`), typed from `openapi/parties.v1.json`, the golden description of eolent-parties-dotnet, instead of `createErpClient` / `ErpClient` of `@eolent/api-client/erp`, which described the ERP sample host. `PartiesClientProvider` takes a `PartiesClient`. **Upgrade:** create the client with `createPartiesClient(options)` (the same options as `createClient` of `@eolent/api-client`) and pass it to `PartiesClientProvider`.
- **The kit is a peer dependency**: `@eolent/api-client`, `@eolent/core`, `@eolent/shell` and `@eolent/ui` at `>=0.2.0-alpha.1 <0.3.0`, so the application's single copy of the kit (and of its React contexts) is the one the screens use. **Upgrade:** the application installs the kit at `0.2.0-alpha.1` (an application generated by `eolent new --web` has it already).

## 0.1.0-alpha.2

### Patch Changes

- Version only, for the lockstep (private, not published from this repository).

## 0.1.0-alpha.1

### Minor Changes

- 2426fdd: A company or a person is chosen with one combobox. The pickers (`EntityPicker`, `CompanyPicker`, `PersonPicker`) were a search box above a select of the first matches; they are now one box that shows the chosen name, searches the backend while the user types, and lists the matches to choose from with the mouse or the arrow keys, Enter and Escape (Enter does not submit the form; what was typed and not chosen is dropped when the box loses focus). The props and the backend calls are the same.
- 8a55700: A "+ Create" button in the header: modules register `create` entries (`CreateDefinition`, `registry.creates(access)`), a choice goes to the list page with `?new=1`, and the page opens its create dialog (`useCreateRequest`). Company, person, invoice and product are offered.
- 0fc4d38: Fewer pointless choices and clearer actions. A new invoice selects the only seller, and a new line selects the only tax rate and keeps the rate of the last line (the seller is marked required). The Actions tab of a company or a person says what Deactivate (hides, deletes nothing, can be undone) and Erase (removes the personal data for good, asks for the name) do.
- cc2e6cd: A searchable entity picker (`EntityPicker`, `useNamesById`) replaces the 200-item lookups: the memberships filters and form find companies and people by typing, and the list names its rows by reading each record, however many exist.
- cd52f32: The filters of a list are in the address. `useSearchState(defaults)` keeps the filters of a list page in the query string (`/invoices?status=draft&from=2026-01-01`): a filtered list can be linked, reloaded and left with Back, typing replaces the history entry, a filter at its default value is left out, and a record that opens keeps the filters. `Shell` takes an optional `search` and its `onNavigate` gets `{ replace }`; a host that gives neither keeps the filters as plain state. The companies, people, memberships and invoices lists use it and have a "Clear filters" button.
- 64bd24d: A company has a Reporting tab (for who may read memberships) that shows who reports to whom as an indented list: in force today, on a day, or the whole history. The typed client declares `asOf` of the hierarchy.
- 9ad8a1f: Countries, currencies and languages are chosen from a list. `FieldSpec.suggestions` shows a list that narrows while typing (a browser `datalist`) and `useIsoSuggestions()` gives the ISO 3166 countries, ISO 4217 currencies and ISO 639-1 languages named in the language of the user. The fields stay free text, so a value outside the list is still sent and the backend judges it. Used for the country and language of a company, address and person, the currency and print language of an invoice, the currencies of a seller and of a price list.
- 21918d2: Lists say what to do and read better. `EmptyState` (ui) shows a sentence and the create button of the list when it has no records yet (companies, people, invoices, master data); with filters set the list says "Nothing to show" instead. `useDate` (shell) writes calendar dates for the reader's culture; the invoice list and the read-only invoice use it. The invoice list has visible labels on its date filters, a Due date column, a Seller column when the tenant has more than one seller, and a muted draft number; the read-only invoice leaves out an empty language and note.
- 10a69a1: The menu has sections. A menu entry may name a `group` (`sales`, `directory`, `catalog`, `settings`; any lowercase id): the shell lists the entries without a group first, then each group under its heading (`shell.group.<id>`, English in the shell's messages) in the order of its first entry. Parties and Invoicing put their entries in Sales (Invoices), Directory (Companies, People, Memberships), Catalogue (Products, Price lists, Customer groups, Units, Tax rates) and Settings (Sellers, Customer settings, Relationship names), with the daily work first.
- bd0cc8c: New package: the Parties screens (companies with addresses, people, relationship names, memberships) as a frontend module for the shell, with English and Czech texts.
- e177122: People and sellers open in the address like companies and invoices: `/people/:id` and `/sellers/:id`. The name in the list is a real link, the open row is marked, and a person or seller can be linked, reloaded and left with Back.
- 9628e35: An open record is in the address. Route paths may have parameters (`/invoices/:id`; `matchRoute` returns the route and the decoded values, `RouteMatch`), the shell gives a page its parameters (`useRouteParams`), and `useSelectedRecord` / `RecordLink` keep the record of a list page in the URL. The companies and invoices pages are also served at `/companies/:id` and `/invoices/:id`: the row is a real link, and a record can be linked, reloaded, opened in a new tab and left with Back. The menu entry of a list stays current while one of its records is open, and the document title follows it.
- f00a1b7: The "Go to" palette finds records: a module registers searches (`ModuleRegistration.search`, `SearchDefinition` with a `useSearch` hook; `registry.searches(access)`), and the palette runs them after two characters, with a short delay, and lists the results after the pages. Companies, people and invoices (by document number) are searched.
- 530b642: Long forms use two columns. `Fields` takes `columns={2}` (two columns from the small breakpoint up; a textarea or a field marked `wide` takes the whole row); the detail forms of a company, person, seller and invoice, and the customer settings, use it, dialogs stay one column. The sentence of an action row (Deactivate, Erase) now describes its buttons for assistive technology.
- e41016d: Leave a form without losing it by accident, and a proper heading structure. `useUnsavedChanges(dirty)` tells the shell that a form holds input that is not saved: a move from the menu, the "Go to" palette or a record link asks "Leave without saving?", and closing the tab shows the browser's question. The edit forms of a company, person, seller and invoice header use it. `CardTitle` takes `as="h1" | "h2"`: the main card of every page is the page's `h1`, a record that opens under it an `h2`. The "Go to" button shows ⌘ K on Apple devices.

### Patch Changes

- 06521bf: Deactivating a company, person, seller, relationship name or catalog item, and removing a company address or a price, now ask first (ADR-0010-R2). `useAsk()` in the shell opens the question and runs the action only when it is confirmed; the texts are passed in by the caller.
- 4053db5: The buttons of a form in a dialog stay at the bottom of the dialog (`FormActions`) while a long form scrolls above them, so Create and Save are never below the fold. Used by the create and edit dialogs of companies, people, memberships, relationship names, sellers, invoices, master data and the line editor.
- Updated dependencies [e9ac85a]
- Updated dependencies [308ecf3]
- Updated dependencies [0b2eb74]
- Updated dependencies [3808e18]
- Updated dependencies [268d018]
- Updated dependencies [8fe4adc]
- Updated dependencies [7c115ed]
- Updated dependencies [2426fdd]
- Updated dependencies [06521bf]
- Updated dependencies [722553c]
- Updated dependencies [dda45f8]
- Updated dependencies [1f5880f]
- Updated dependencies [8a55700]
- Updated dependencies [cc2e6cd]
- Updated dependencies [d9bbe03]
- Updated dependencies [cd52f32]
- Updated dependencies [4053db5]
- Updated dependencies [69b49f5]
- Updated dependencies [ff743e0]
- Updated dependencies [124817d]
- Updated dependencies [64bd24d]
- Updated dependencies [0f58ce4]
- Updated dependencies [198b5c2]
- Updated dependencies [b34976b]
- Updated dependencies [2ca183e]
- Updated dependencies [9ad8a1f]
- Updated dependencies [21918d2]
- Updated dependencies [10a69a1]
- Updated dependencies [29c4ca5]
- Updated dependencies [9628e35]
- Updated dependencies [f00a1b7]
- Updated dependencies [b306869]
- Updated dependencies [6a7e35a]
- Updated dependencies [40953cf]
- Updated dependencies [8eea117]
- Updated dependencies [c5db28e]
- Updated dependencies [91297ed]
- Updated dependencies [530b642]
- Updated dependencies [b55e159]
- Updated dependencies [68b3800]
- Updated dependencies [e41016d]
- Updated dependencies [ecf8f78]
  - @eolent/api-client@0.1.0-alpha.1
  - @eolent/ui@0.1.0-alpha.1
  - @eolent/shell@0.1.0-alpha.1
  - @eolent/core@0.1.0-alpha.1
