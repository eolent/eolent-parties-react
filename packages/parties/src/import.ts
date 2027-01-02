// What _Import from Excel_ of the companies and people lists needs (hub spec/import.md): the columns of the file and the call of the import operation.
import { useMemo } from "react";
import { useT } from "@eolent/shell";
import type { ImportDescription } from "@eolent/shell";
import type { PartiesOperations } from "./api.ts";
import { useClient } from "./client.tsx";

type CompanyImportBody =
  PartiesOperations["partiesCompaniesImport"]["requestBody"]["content"]["application/json"];
type PersonImportBody =
  PartiesOperations["partiesPeopleImport"]["requestBody"]["content"]["application/json"];

// One Idempotency-Key per confirmed import: a repeat of it creates nothing twice.
const keyed = (idempotencyKey: string | undefined): { headers?: { "Idempotency-Key": string } } =>
  idempotencyKey === undefined ? {} : { headers: { "Idempotency-Key": idempotencyKey } };

/** A company is told apart by its registration number in its country; the person of a company is written by the e-mail address. One address, the primary one, is in the file; further addresses and further numbers are not. */
export function useCompanyImport(): ImportDescription {
  const t = useT();
  const client = useClient();
  return useMemo<ImportDescription>(
    () => ({
      permissions: ["Parties.Companies.Import", "Parties.Companies.Create"],
      columns: [
        { name: "name", label: t("parties.field.name"), type: "string", required: true },
        {
          name: "kind",
          label: t("parties.field.kind"),
          type: "string",
          required: true,
          options: ["legalEntity", "naturalPerson"].map((value) => ({
            value,
            label: t(`parties.kind.${value}`),
          })),
        },
        { name: "registrationNumber", label: t("parties.field.registrationNumber"), type: "string" },
        { name: "taxNumber", label: t("parties.field.taxNumber"), type: "string" },
        { name: "country", label: t("parties.field.country"), type: "string" },
        { name: "email", label: t("parties.field.email"), type: "string" },
        { name: "phone", label: t("parties.field.phone"), type: "string" },
        { name: "language", label: t("parties.field.language"), type: "string" },
        { name: "note", label: t("parties.field.note"), type: "string" },
        { name: "personId", label: t("parties.import.person"), type: "guid", textName: "person" },
        // The one address a create takes: the primary one of the company.
        { name: "addressLine1", label: t("parties.field.line1"), type: "string" },
        { name: "addressLine2", label: t("parties.field.line2"), type: "string" },
        { name: "addressCity", label: t("parties.field.city"), type: "string" },
        { name: "addressPostalCode", label: t("parties.field.postalCode"), type: "string" },
        { name: "addressRegion", label: t("parties.field.region"), type: "string" },
        { name: "addressCountry", label: t("parties.import.addressCountry"), type: "string" },
      ],
      keyName: ["registrationNumber", "country"],
      run: (rows, { dryRun, idempotencyKey, signal }) =>
        client.post("/api/v1/companies/actions/import", {
          body: { dryRun, rows } as unknown as CompanyImportBody,
          ...keyed(idempotencyKey),
          signal,
        }),
    }),
    [client, t],
  );
}

/** A person is told apart by the e-mail address. */
export function usePersonImport(): ImportDescription {
  const t = useT();
  const client = useClient();
  return useMemo<ImportDescription>(
    () => ({
      permissions: ["Parties.People.Import", "Parties.People.Create"],
      columns: [
        { name: "firstName", label: t("parties.field.firstName"), type: "string", required: true },
        { name: "lastName", label: t("parties.field.lastName"), type: "string", required: true },
        { name: "title", label: t("parties.field.title"), type: "string" },
        { name: "email", label: t("parties.field.email"), type: "string" },
        { name: "phone", label: t("parties.field.phone"), type: "string" },
        { name: "language", label: t("parties.field.language"), type: "string" },
        { name: "note", label: t("parties.field.note"), type: "string" },
      ],
      keyName: "email",
      run: (rows, { dryRun, idempotencyKey, signal }) =>
        client.post("/api/v1/people/actions/import", {
          body: { dryRun, rows } as unknown as PersonImportBody,
          ...keyed(idempotencyKey),
          signal,
        }),
    }),
    [client, t],
  );
}
