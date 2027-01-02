import { useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ifMatch } from "@eolent/api-client";
import type { PartiesFilterableProperties, PartiesSortableProperties } from "./api.ts";
import { Allowed, usePermission } from "@eolent/core/react";
import {
  ListImport,
  useAsk,
  ProblemAlert,
  RecordLink,
  useCulture,
  useDate,
  useGridQuery,
  useSearchState,
  useIsoSuggestions,
  useSelectedRecord,
  useT,
  useUnsavedChanges,
  useCreateRequest,
} from "@eolent/shell";
import { useChange, useList, useResource } from "@eolent/shell/data";
import {
  ActionRow,
  Badge,
  Button,
  Choice,
  DataGrid,
  Dialog,
  EmptyState,
  Heading,
  Input,
  LoadMore,
  Page,
  Section,
  Spinner,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  Text,
  Toolbar,
} from "@eolent/ui";
import type { GridColumn } from "@eolent/ui";
import { useClient } from "./client.tsx";
import { useCompanyImport } from "./import.ts";
import { statusFilter, useGridLabels } from "./grid.ts";
import { Hierarchy } from "./hierarchy.tsx";
import { useCompanySections } from "./sections.tsx";
import { useHolder, usePersonName } from "./holder.tsx";
import type { Named } from "./holder.tsx";
import { Numbers } from "./numbers.tsx";
import { PersonPicker } from "./pickers.tsx";
import { Stale } from "./stale.tsx";
import { Fields, FormActions, createBody, patchBody, valuesOf } from "@eolent/shell/forms";
import type { FieldSpec, Values } from "@eolent/shell/forms";
import { asAddressBody, asCompanyBody } from "./types.ts";
import type { CompanyResponse } from "./types.ts";

const names = [
  "name",
  "tradeName",
  "kind",
  "registrationNumber",
  "taxNumber",
  "taxRegime",
  "stateRegistration",
  "country",
  "email",
  "phone",
  "language",
  "note",
] as const;
// The link to a person (C4, C7) has a picker of its own, not a field of the specs.
const linkedNames = [...names, "personId"] as const;

function useCompanySpecs(): readonly FieldSpec[] {
  const t = useT();
  const iso = useIsoSuggestions();
  return [
    { name: "name", label: t("parties.field.name"), required: true },
    { name: "tradeName", label: t("parties.field.tradeName") },
    {
      name: "kind",
      label: t("parties.field.kind"),
      type: "select",
      options: [
        { value: "legalEntity", label: t("parties.kind.legalEntity") },
        { value: "naturalPerson", label: t("parties.kind.naturalPerson") },
      ],
    },
    { name: "registrationNumber", label: t("parties.field.registrationNumber") },
    { name: "taxNumber", label: t("parties.field.taxNumber") },
    { name: "taxRegime", label: t("parties.field.taxRegime") },
    { name: "stateRegistration", label: t("parties.field.stateRegistration") },
    {
      name: "country",
      label: t("parties.field.country"),
      help: t("parties.help.country"),
      suggestions: iso.countries,
    },
    { name: "email", label: t("parties.field.email"), type: "email" },
    { name: "phone", label: t("parties.field.phone") },
    {
      name: "language",
      label: t("parties.field.language"),
      help: t("parties.help.language"),
      suggestions: iso.languages,
    },
    { name: "note", label: t("parties.field.note"), type: "textarea" },
  ];
}

const addressNames = ["type", "line1", "line2", "city", "postalCode", "region", "country"] as const;

function useAddressSpecs(): readonly FieldSpec[] {
  const t = useT();
  const iso = useIsoSuggestions();
  return [
    {
      name: "type",
      label: t("parties.field.addressType"),
      type: "select",
      options: ["registeredOffice", "postal", "delivery", "other"].map((value) => ({
        value,
        label: t(`parties.addressType.${value}`),
      })),
    },
    { name: "line1", label: t("parties.field.line1"), required: true },
    { name: "line2", label: t("parties.field.line2") },
    { name: "city", label: t("parties.field.city"), required: true },
    { name: "postalCode", label: t("parties.field.postalCode") },
    { name: "region", label: t("parties.field.region") },
    { name: "country", label: t("parties.field.country"), required: true, suggestions: iso.countries },
  ];
}

type CompaniesPath = "/api/v1/companies";
// What the list declares (x-eolent-sortable and x-eolent-filterable); the search `q` is the list's own parameter and stays in the toolbar.
const sortable: readonly PartiesSortableProperties[CompaniesPath][] = ["createdAt"];
const filterable: readonly PartiesFilterableProperties[CompaniesPath][] = ["status", "duplicateTaxNumber"];

/** The companies of the tenant: a searchable list with a state filter, the form of a new company, and the detail of the selected one. */
export function CompaniesPage(): ReactNode {
  const t = useT();
  const culture = useCulture();
  const client = useClient();
  // The search is in the address (`?q=acme`); the sort and the state filter are too (`?sort=-createdAt&filter[status]=deactivated`), so a filtered list can be linked and reloaded.
  const [{ q }, setSearch] = useSearchState({ q: "" });
  const grid = useGridQuery<
    PartiesSortableProperties[CompaniesPath],
    PartiesFilterableProperties[CompaniesPath]
  >({
    sortable,
    filterable,
  });
  // Nothing chosen is the active ones: the status is always sent.
  const status = grid.apiFilter.status ?? "active";
  const duplicates = grid.apiFilter.duplicateTaxNumber === "true";
  const filtered = q.trim() !== "" || grid.filtered;
  const date = useDate();
  // The open company is in the address (`/companies/<id>`): it can be linked, reloaded and left with Back.
  const [selected, setSelected] = useSelectedRecord("/companies");
  const [creating, setCreating] = useState(false);
  useCreateRequest(() => {
    setCreating(true);
  });
  const list = useList(
    (cursor, signal) =>
      client.get("/api/v1/companies", {
        query: {
          limit: 25,
          ...(cursor === undefined ? {} : { cursor }),
          ...(q.trim() === "" ? {} : { q: q.trim() }),
        },
        sort: grid.apiSort,
        filter: { status, ...(duplicates ? { duplicateTaxNumber: "true" } : {}) },
        signal,
      }),
    [client, q, grid.key],
  );
  // The columns are built once per language, so they call the latest setter (it follows the address) through a ref.
  const select = useRef(setSelected);
  select.current = setSelected;
  const columns = useMemo<readonly GridColumn<CompanyResponse>[]>(
    () => [
      {
        id: "name",
        header: t("parties.field.name"),
        hideable: false,
        cell: (company) => (
          <RecordLink
            base="/companies"
            id={company.id}
            variant="ghost"
            size="sm"
            onSelect={() => {
              select.current(company.id);
            }}
          >
            {company.name}
          </RecordLink>
        ),
      },
      {
        id: "registrationNumber",
        header: t("parties.field.registrationNumber"),
        cell: (company) => company.registrationNumber ?? "",
      },
      { id: "taxNumber", header: t("parties.field.taxNumber"), cell: (company) => company.taxNumber ?? "" },
      { id: "country", header: t("parties.field.country"), cell: (company) => company.country ?? "" },
      {
        id: "status",
        header: t("parties.field.status"),
        filter: statusFilter(t),
        cell: (company) => <StatusBadge status={company.status} erased={company.isErased} />,
      },
      {
        id: "createdAt",
        header: t("parties.field.createdAt"),
        sortable: true,
        cell: (company) => date(company.createdAt),
      },
    ],
    [t, date],
  );
  const labels = useGridLabels("active");
  const importRows = useCompanyImport();
  return (
    <Page
      title={t("parties.companies.title")}
      actions={
        <>
          <ListImport
            title={t("parties.companies.title")}
            description={importRows}
            onImported={list.reload}
          />
          <Allowed permission="Parties.Companies.Create">
            <Button
              onClick={() => {
                setCreating(true);
              }}
            >
              {t("parties.companies.new")}
            </Button>
          </Allowed>
        </>
      }
      detail={
        <>
          {selected === undefined ? null : (
            <CompanyDetail
              key={selected}
              id={selected}
              culture={culture}
              onChanged={list.reload}
              onOpen={setSelected}
              onClose={() => {
                setSelected(undefined);
              }}
            />
          )}
          <Dialog
            open={creating}
            title={t("parties.companies.new")}
            onClose={() => {
              setCreating(false);
            }}
          >
            <NewCompany
              onOpen={(id) => {
                setCreating(false);
                setSelected(id);
              }}
              onCreated={(id) => {
                setCreating(false);
                setSelected(id);
                list.reload();
              }}
              onCancel={() => {
                setCreating(false);
              }}
            />
          </Dialog>
        </>
      }
    >
      <Toolbar>
        <Input
          aria-label={t("parties.search")}
          placeholder={t("parties.search")}
          maxWidth="lg"
          value={q}
          onChange={(event) => {
            setSearch({ q: event.target.value });
          }}
        />
        <Text as="div" size="base">
          <Choice
            label={t("parties.filter.duplicateTaxNumber")}
            checked={duplicates}
            onChange={(event) => {
              grid.onFiltersChange({ duplicateTaxNumber: event.target.checked ? "true" : "" });
            }}
          />
        </Text>
        {filtered ? (
          <Button
            variant="ghost"
            onClick={() => {
              setSearch({ q: "" });
              grid.clear();
            }}
          >
            {t("parties.filter.clear")}
          </Button>
        ) : null}
      </Toolbar>
      {list.problem === undefined ? null : <ProblemAlert problem={list.problem} onRetry={list.reload} />}
      <DataGrid
        columns={columns}
        rows={list.items}
        getRowId={(company) => company.id}
        labels={labels}
        sort={grid.sort}
        onSortChange={grid.onSortChange}
        filters={grid.filters}
        onFiltersChange={grid.onFiltersChange}
        selectedId={selected}
        loading={list.loading}
        empty={
          list.problem === undefined ? (
            <EmptyState
              action={
                filtered ? undefined : (
                  <Allowed permission="Parties.Companies.Create">
                    <Button
                      onClick={() => {
                        setCreating(true);
                      }}
                    >
                      {t("parties.companies.new")}
                    </Button>
                  </Allowed>
                )
              }
            >
              {t(filtered ? "parties.empty" : "parties.companies.none")}
            </EmptyState>
          ) : undefined
        }
      />
      <LoadMore
        hasMore={list.hasMore}
        loading={list.loading}
        onMore={list.more}
        label={t("parties.more")}
        loadingLabel={t("shell.loading")}
      />
    </Page>
  );
}

/** A badge for the state of a party. */
export function StatusBadge(props: { readonly status: string; readonly erased: boolean }): ReactNode {
  const t = useT();
  return props.erased ? (
    <Badge variant="destructive">{t("parties.status.erased")}</Badge>
  ) : (
    <Badge variant={props.status === "active" ? "default" : "secondary"}>
      {t(`parties.status.${props.status}`)}
    </Badge>
  );
}

/** "This company is this person" (C7): for who may read people, on a company of a natural person; a linked company of another kind shows why it is refused. */
function PersonLink(props: {
  readonly id: string;
  readonly kind: string;
  readonly personId: string;
  readonly disabled: boolean;
  readonly error: string | undefined;
  readonly onChange: (id: string) => void;
}): ReactNode {
  const t = useT();
  const mayReadPeople = usePermission("Parties.People.Read");
  const natural = props.kind === "naturalPerson";
  return !natural && props.personId === "" ? null : (
    <Stack gap="sm">
      {mayReadPeople ? (
        <PersonPicker
          id={props.id}
          label={t("parties.field.linkedPerson")}
          emptyLabel={t("parties.filter.noPerson")}
          activeOnly
          value={props.personId}
          onChange={props.onChange}
          disabled={props.disabled}
          error={props.error}
        />
      ) : null}
      {natural ? null : <Text size="base">{t("parties.company.kindLinked")}</Text>}
    </Stack>
  );
}

/** The refusals of a company form that name another company: the number it has, or the person it is linked to. */
function useCompanyRefusals(change: {
  readonly problem: Parameters<typeof useHolder>[0];
  readonly fields: Readonly<Record<string, string>>;
}): {
  readonly errors: Readonly<Record<string, string>>;
  readonly holders: readonly Named[];
} {
  const t = useT();
  const tax = useHolder(change.problem, "Parties.Company.TaxNumberExists");
  const person = useHolder(change.problem, "Parties.Company.PersonAlreadyLinked");
  return {
    errors: {
      ...change.fields,
      ...(tax === undefined ? {} : { taxNumber: t("parties.company.taxNumberHeld", { name: tax.name }) }),
      ...(person === undefined ? {} : { personId: t("parties.company.personHeld", { name: person.name }) }),
    },
    holders: [tax, person].filter((holder) => holder !== undefined),
  };
}

function Holders(props: {
  readonly holders: readonly Named[];
  readonly onOpen: (id: string) => void;
}): ReactNode {
  const t = useT();
  return props.holders.map((holder) => (
    <RecordLink
      key={holder.id}
      base="/companies"
      id={holder.id}
      onSelect={() => {
        props.onOpen(holder.id);
      }}
    >
      {t("parties.company.openHolder", { name: holder.name })}
    </RecordLink>
  ));
}

function NewCompany(props: {
  readonly onOpen: (id: string) => void;
  readonly onCreated: (id: string) => void;
  readonly onCancel: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const specs = useCompanySpecs();
  const change = useChange();
  const [values, setValues] = useState<Values>({ kind: "legalEntity" });
  const refusals = useCompanyRefusals(change);
  // A person picked before the kind was changed away from a natural person is not sent.
  const linked = values.kind === "naturalPerson" && (values.personId ?? "") !== "";
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void change
          .run(
            (key) =>
              client.post("/api/v1/companies", {
                body: asCompanyBody(createBody(values, linked ? linkedNames : names)),
                headers: { "Idempotency-Key": key },
              }),
            { create: true },
          )
          .then((company) => {
            if (company !== undefined) {
              props.onCreated(company.id);
            }
          });
      }}
    >
      <Stack>
        <Fields
          prefix="new-company"
          specs={specs}
          values={values}
          errors={refusals.errors}
          disabled={change.pending}
          onChange={(name, value) => {
            setValues((previous) => ({ ...previous, [name]: value }));
          }}
        />
        <PersonLink
          id="new-company-personId"
          kind={values.kind ?? ""}
          personId={linked ? (values.personId ?? "") : ""}
          disabled={change.pending}
          error={refusals.errors.personId}
          onChange={(personId) => {
            setValues((previous) => ({ ...previous, personId }));
          }}
        />
        <Holders holders={refusals.holders} onOpen={props.onOpen} />
        {change.problem === undefined ? null : <ProblemAlert problem={change.problem} />}
        <FormActions>
          <Button variant="outline" onClick={props.onCancel}>
            {t("parties.cancel")}
          </Button>
          <Button type="submit" disabled={change.pending}>
            {t("parties.create")}
          </Button>
        </FormActions>
      </Stack>
    </form>
  );
}

function CompanyDetail(props: {
  readonly id: string;
  readonly culture: string;
  readonly onChanged: () => void;
  readonly onOpen: (id: string) => void;
  readonly onClose: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const [tab, setTab] = useState("details");
  const mayReadMemberships = usePermission("Parties.Memberships.Read");
  const sections = useCompanySections();
  const { result, reload } = useResource(
    (signal) => client.get("/api/v1/companies/{companyId}", { path: { companyId: props.id }, signal }),
    [client, props.id],
  );
  if (result.state === "loading") {
    return <Spinner label={t("shell.loading")} />;
  }
  if (result.state === "failed") {
    return <ProblemAlert problem={result.problem} onRetry={reload} />;
  }
  const company = result.value;
  const section = sections.find((candidate) => candidate.id === tab);
  const done = (): void => {
    reload();
    props.onChanged();
  };
  return (
    <Section
      title={
        <>
          {company.name} <StatusBadge status={company.status} erased={company.isErased} />
        </>
      }
      actions={
        <Button variant="outline" size="sm" onClick={props.onClose}>
          {t("parties.close")}
        </Button>
      }
    >
      <Tabs
        label={t("parties.company.sections")}
        value={tab}
        onValueChange={setTab}
        tabs={[
          { id: "details", label: t("parties.tab.details") },
          { id: "addresses", label: t("parties.tab.addresses") },
          { id: "numbers", label: t("parties.tab.numbers") },
          ...(mayReadMemberships ? [{ id: "hierarchy", label: t("parties.tab.hierarchy") }] : []),
          ...sections.map(({ id, label }) => ({ id, label: t(label) })),
          { id: "actions", label: t("parties.tab.actions") },
        ]}
      >
        {tab === "details" ? (
          <CompanyForm company={company} onSaved={done} onReload={reload} onOpen={props.onOpen} />
        ) : null}
        {tab === "addresses" ? <Addresses company={company} onChanged={done} onReload={reload} /> : null}
        {tab === "numbers" ? (
          <Numbers company={company} onChanged={done} onReload={reload} onOpen={props.onOpen} />
        ) : null}
        {tab === "hierarchy" && mayReadMemberships ? <Hierarchy companyId={company.id} /> : null}
        {section === undefined ? null : (
          <section.component companyId={company.id} version={company.version} />
        )}
        {tab === "actions" ? <CompanyActions company={company} onChanged={done} /> : null}
      </Tabs>
    </Section>
  );
}

function CompanyForm(props: {
  readonly company: CompanyResponse;
  readonly onSaved: () => void;
  readonly onReload: () => void;
  readonly onOpen: (id: string) => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const specs = useCompanySpecs();
  const change = useChange();
  const original = valuesOf(props.company, linkedNames);
  // What the user typed, field by field; every other field shows the loaded record, so a reload brings in what someone else changed in a field this user left alone.
  const [edits, setEdits] = useState<Values>({});
  const values: Values = { ...original, ...edits };
  const allowed = usePermission("Parties.Companies.Update");
  const body = patchBody(values, original, linkedNames);
  const unchanged = Object.keys(body).length === 0;
  const refusals = useCompanyRefusals(change);
  const personId = values.personId ?? "";
  // Only a company of a natural person is linked to a person (C4): the screen says so before the backend refuses.
  const unlinkable = values.kind !== "naturalPerson" && personId !== "";
  useUnsavedChanges(!unchanged);
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!allowed || unlinkable) {
          return;
        }
        void change
          .run(() =>
            client.patch("/api/v1/companies/{companyId}", {
              path: { companyId: props.company.id },
              body,
              headers: { "If-Match": ifMatch(props.company) },
            }),
          )
          .then((saved) => {
            if (saved !== undefined) {
              setEdits({});
              props.onSaved();
            }
          });
      }}
    >
      <Stack>
        <Fields
          prefix="company"
          columns={2}
          specs={specs}
          values={values}
          errors={refusals.errors}
          disabled={change.pending || !allowed || props.company.isErased}
          onChange={(name, value) => {
            setEdits((previous) => ({ ...previous, [name]: value }));
          }}
        />
        <PersonLink
          id="company-personId"
          kind={values.kind ?? ""}
          personId={personId}
          disabled={change.pending || !allowed || props.company.isErased}
          error={refusals.errors.personId}
          onChange={(id) => {
            setEdits((previous) => ({ ...previous, personId: id }));
          }}
        />
        {values.kind === "naturalPerson" && personId === "" && !props.company.isErased ? (
          <Text size="base" tone="muted">
            {t("parties.company.noPerson")}
          </Text>
        ) : null}
        <Holders holders={refusals.holders} onOpen={props.onOpen} />
        <Stale
          stale={change.stale}
          onReload={() => {
            change.clear();
            props.onReload();
          }}
        />
        {change.problem === undefined || change.stale ? null : <ProblemAlert problem={change.problem} />}
        <Allowed permission="Parties.Companies.Update">
          <Stack direction="horizontal" justify="end">
            <Button
              type="submit"
              disabled={change.pending || unchanged || unlinkable || props.company.isErased}
            >
              {t("parties.save")}
            </Button>
          </Stack>
        </Allowed>
      </Stack>
    </form>
  );
}

const oneLine = (address: CompanyResponse["addresses"][number]): string =>
  [address.line1, address.line2, address.postalCode, address.city, address.country]
    .filter((part) => part !== null && part !== "")
    .join(", ");

/** The change of an address in place: it keeps its identifier and so its age (C2, C9). */
function EditAddress(props: {
  readonly company: CompanyResponse;
  readonly address: CompanyResponse["addresses"][number];
  readonly onSaved: () => void;
  readonly onReload: () => void;
  readonly onCancel: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const specs = useAddressSpecs();
  const change = useChange();
  const original = valuesOf(props.address, addressNames);
  const [edits, setEdits] = useState<Values>({});
  const values: Values = { ...original, ...edits };
  const body = patchBody(values, original, addressNames);
  const unchanged = Object.keys(body).length === 0;
  useUnsavedChanges(!unchanged);
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void change
          .run(() =>
            client.patch("/api/v1/companies/{companyId}/addresses/{addressId}", {
              path: { companyId: props.company.id, addressId: props.address.id },
              body,
              headers: { "If-Match": ifMatch(props.company) },
            }),
          )
          .then((saved) => {
            if (saved !== undefined) {
              props.onSaved();
            }
          });
      }}
    >
      <Stack>
        <Fields
          prefix="edit-address"
          specs={specs}
          values={values}
          errors={change.fields}
          disabled={change.pending}
          onChange={(name, value) => {
            setEdits((previous) => ({ ...previous, [name]: value }));
          }}
        />
        <Stale
          stale={change.stale}
          onReload={() => {
            change.clear();
            props.onReload();
          }}
        />
        {change.problem === undefined || change.stale ? null : <ProblemAlert problem={change.problem} />}
        <FormActions>
          <Button variant="outline" onClick={props.onCancel}>
            {t("parties.cancel")}
          </Button>
          <Button type="submit" disabled={change.pending || unchanged}>
            {t("parties.save")}
          </Button>
        </FormActions>
      </Stack>
    </form>
  );
}

function Addresses(props: {
  readonly company: CompanyResponse;
  readonly onChanged: () => void;
  readonly onReload: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const specs = useAddressSpecs();
  const change = useChange();
  const [ask, asking] = useAsk();
  const [values, setValues] = useState<Values>({ type: "postal" });
  const { company } = props;
  const [editing, setEditing] = useState<string | undefined>(undefined);
  const edited = company.addresses.find((address) => address.id === editing);
  const run = (call: () => Promise<unknown>): void => {
    void change.run(call).then((result) => {
      if (result !== undefined) {
        props.onChanged();
      }
    });
  };
  return (
    <Stack gap="xl">
      {asking}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("parties.field.addressType")}</TableHead>
            <TableHead>{t("parties.field.address")}</TableHead>
            <TableHead>{t("parties.field.primary")}</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {company.addresses.map((address) => (
            <TableRow key={address.id}>
              <TableCell>{t(`parties.addressType.${address.type}`)}</TableCell>
              <TableCell>{oneLine(address)}</TableCell>
              <TableCell>{address.isPrimary ? <Badge>{t("parties.field.primary")}</Badge> : null}</TableCell>
              <TableCell actions>
                <Allowed permission="Parties.Companies.Update">
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={t("parties.address.editNamed", { address: oneLine(address) })}
                    disabled={change.pending || company.isErased}
                    onClick={() => {
                      setEditing(address.id);
                    }}
                  >
                    {t("parties.edit")}
                  </Button>
                  {address.isPrimary ? null : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={change.pending || company.isErased}
                      onClick={() => {
                        run(() =>
                          client.patch("/api/v1/companies/{companyId}/addresses/{addressId}", {
                            path: { companyId: company.id, addressId: address.id },
                            body: { isPrimary: true },
                            headers: { "If-Match": ifMatch(company) },
                          }),
                        );
                      }}
                    >
                      {t("parties.address.makePrimary")}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={change.pending || company.isErased}
                    onClick={() => {
                      ask(
                        {
                          title: t("parties.address.remove.title"),
                          detail: t("parties.address.remove.detail", { name: company.name }),
                          confirmLabel: t("parties.address.remove"),
                          cancelLabel: t("parties.cancel"),
                          destructive: true,
                        },
                        () => {
                          run(() =>
                            client.delete("/api/v1/companies/{companyId}/addresses/{addressId}", {
                              path: { companyId: company.id, addressId: address.id },
                              headers: { "If-Match": ifMatch(company) },
                            }),
                          );
                        },
                      );
                    }}
                  >
                    {t("parties.address.remove")}
                  </Button>
                </Allowed>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Allowed permission="Parties.Companies.Update">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void change
              .run(
                (key) =>
                  client.post("/api/v1/companies/{companyId}/addresses", {
                    path: { companyId: company.id },
                    body: {
                      ...asAddressBody(createBody(values, addressNames)),
                      isPrimary: company.addresses.length === 0,
                    },
                    headers: { "If-Match": ifMatch(company), "Idempotency-Key": key },
                  }),
                { create: true },
              )
              .then((saved) => {
                if (saved !== undefined) {
                  setValues({ type: "postal" });
                  props.onChanged();
                }
              });
          }}
        >
          <Stack>
            <Heading level={3}>{t("parties.address.add")}</Heading>
            <Fields
              prefix="address"
              specs={specs}
              values={values}
              errors={change.fields}
              disabled={change.pending || company.isErased}
              onChange={(name, value) => {
                setValues((previous) => ({ ...previous, [name]: value }));
              }}
            />
            {change.problem === undefined ? null : <ProblemAlert problem={change.problem} />}
            <Stack direction="horizontal" justify="end">
              <Button type="submit" disabled={change.pending || company.isErased}>
                {t("parties.address.add")}
              </Button>
            </Stack>
          </Stack>
        </form>
      </Allowed>
      <Dialog
        open={edited !== undefined}
        title={t("parties.address.edit")}
        onClose={() => {
          setEditing(undefined);
        }}
      >
        {edited === undefined ? null : (
          <EditAddress
            key={edited.id}
            company={company}
            address={edited}
            onSaved={() => {
              setEditing(undefined);
              props.onChanged();
            }}
            onReload={props.onReload}
            onCancel={() => {
              setEditing(undefined);
            }}
          />
        )}
      </Dialog>
    </Stack>
  );
}

function CompanyActions(props: {
  readonly company: CompanyResponse;
  readonly onChanged: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const [ask, asking] = useAsk();
  const [erasing, setErasing] = useState(false);
  const [confirm, setConfirm] = useState("");
  const { company } = props;
  const person = usePersonName(erasing ? (company.personId ?? "") : "");
  const finish = (result: unknown): void => {
    if (result !== undefined) {
      setErasing(false);
      props.onChanged();
    }
  };
  return (
    <Stack>
      {asking}
      {change.problem === undefined ? null : <ProblemAlert problem={change.problem} />}
      <Stack>
        <Allowed permission="Parties.Companies.Deactivate">
          <ActionRow
            help={t(
              company.status === "active"
                ? "parties.action.deactivate.help"
                : "parties.action.reactivate.help",
            )}
          >
            {company.status === "active" ? (
              <Button
                variant="outline"
                disabled={change.pending || company.isErased}
                onClick={() => {
                  ask(
                    {
                      title: t("parties.deactivate.title", { name: company.name }),
                      detail: t("parties.deactivate.detail"),
                      confirmLabel: t("parties.action.deactivate"),
                      cancelLabel: t("parties.cancel"),
                    },
                    () => {
                      void change
                        .run(() =>
                          client.post("/api/v1/companies/{companyId}/deactivate", {
                            path: { companyId: company.id },
                            headers: { "If-Match": ifMatch(company) },
                          }),
                        )
                        .then(finish);
                    },
                  );
                }}
              >
                {t("parties.action.deactivate")}
              </Button>
            ) : (
              <Button
                variant="outline"
                disabled={change.pending || company.isErased}
                onClick={() => {
                  void change
                    .run(() =>
                      client.post("/api/v1/companies/{companyId}/reactivate", {
                        path: { companyId: company.id },
                        headers: { "If-Match": ifMatch(company) },
                      }),
                    )
                    .then(finish);
                }}
              >
                {t("parties.action.reactivate")}
              </Button>
            )}
          </ActionRow>
        </Allowed>
        <Allowed permission="Parties.Erase">
          <ActionRow help={t("parties.action.erase.help")}>
            <Button
              variant="destructive"
              disabled={change.pending || company.isErased}
              onClick={() => {
                setConfirm("");
                setErasing(true);
              }}
            >
              {t("parties.action.erase")}
            </Button>
          </ActionRow>
        </Allowed>
      </Stack>
      <Dialog
        open={erasing}
        title={t("parties.erase.title", { name: company.name })}
        onClose={() => {
          setErasing(false);
        }}
      >
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void change
              .run(
                (key) =>
                  client.post("/api/v1/companies/{companyId}/erase", {
                    path: { companyId: company.id },
                    headers: { "If-Match": ifMatch(company), "Idempotency-Key": key },
                  }),
                { create: true },
              )
              .then(finish);
          }}
        >
          <Stack>
            <Text size="base">{t("parties.erase.warning", { name: company.name })}</Text>
            {company.personId === null ? null : (
              <Text size="base">
                {person === undefined
                  ? t("parties.erase.alsoPersonUnnamed")
                  : t("parties.erase.alsoPerson", { name: person.name })}{" "}
                {t("parties.erase.positions")}
              </Text>
            )}
            <Input
              aria-label={t("parties.erase.confirmLabel")}
              value={confirm}
              onChange={(event) => {
                setConfirm(event.target.value);
              }}
            />
            <FormActions>
              <Button
                variant="outline"
                onClick={() => {
                  setErasing(false);
                }}
              >
                {t("parties.cancel")}
              </Button>
              <Button
                type="submit"
                variant="destructive"
                disabled={change.pending || confirm !== company.name}
              >
                {t("parties.action.erase")}
              </Button>
            </FormActions>
          </Stack>
        </form>
      </Dialog>
    </Stack>
  );
}
