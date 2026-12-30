import { useState } from "react";
import type { ReactNode } from "react";
import { ifMatch } from "@eolent/api-client";
import { Allowed } from "@eolent/core/react";
import { ProblemAlert, RecordLink, useAsk, useIsoSuggestions, useT, useUnsavedChanges } from "@eolent/shell";
import { useChange } from "@eolent/shell/data";
import { Fields, FormActions, createBody, patchBody, useValidation, valuesOf } from "@eolent/shell/forms";
import type { FieldSpec, Values } from "@eolent/shell/forms";
import {
  Button,
  Dialog,
  Heading,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Text,
} from "@eolent/ui";
import { useClient } from "./client.tsx";
import { useHolder } from "./holder.tsx";
import { Stale } from "./stale.tsx";
import { asNumberBody } from "./types.ts";
import type { CompanyNumber, CompanyResponse } from "./types.ts";

const names = ["type", "value", "country", "label"] as const;
const types = ["vat", "tax", "eori", "lei", "gln", "dataBox", "other"] as const;

/** A `lei` and a `gln` are issued by no country, and only an `other` number has a label (PRD C8). */
const hasCountry = (type: string): boolean => type !== "lei" && type !== "gln";

/** The values as they are sent: what the type does not have is empty, so a change of type clears it. */
const fitted = (values: Values): Values => ({
  ...values,
  ...(hasCountry(values.type ?? "") ? {} : { country: "" }),
  ...(values.type === "other" ? {} : { label: "" }),
});

function useNumberSpecs(type: string): readonly FieldSpec[] {
  const t = useT();
  const iso = useIsoSuggestions();
  return [
    {
      name: "type",
      label: t("parties.field.numberType"),
      type: "select",
      options: types.map((value) => ({ value, label: t(`parties.numberType.${value}`) })),
    },
    ...(hasCountry(type)
      ? [
          {
            name: "country",
            label: t("parties.field.country"),
            help: t("parties.help.country"),
            suggestions: iso.countries,
            required: true,
          } satisfies FieldSpec,
        ]
      : []),
    { name: "value", label: t("parties.field.value"), required: true },
    ...(type === "other" ? [{ name: "label", label: t("parties.field.label") } satisfies FieldSpec] : []),
  ];
}

/** The form of one number, new or existing: its fields, the refusals at the field and the company that already has the number. */
function NumberForm(props: {
  readonly company: CompanyResponse;
  readonly number: CompanyNumber | undefined;
  readonly onSaved: () => void;
  readonly onReload: () => void;
  readonly onOpen: (id: string) => void;
  readonly onCancel?: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const { company, number } = props;
  const original = number === undefined ? { type: "vat" } : valuesOf(number, names);
  // What the user typed, field by field; the other fields follow the loaded number, so a reload brings in what someone else changed.
  const [edits, setEdits] = useState<Values>({});
  const values: Values = { ...original, ...edits };
  const specs = useNumberSpecs(values.type ?? "");
  const validation = useValidation(specs);
  const body = patchBody(fitted(values), original, names);
  useUnsavedChanges(number !== undefined && Object.keys(body).length > 0);
  const taxHolder = useHolder(change.problem, "Parties.Company.TaxNumberExists");
  const numberHolder = useHolder(change.problem, "Parties.Company.NumberExists");
  const holder = taxHolder ?? numberHolder;
  const errors = {
    ...validation.errors,
    ...change.fields,
    ...(taxHolder === undefined
      ? {}
      : { value: t("parties.company.taxNumberHeld", { name: taxHolder.name }) }),
    ...(numberHolder === undefined
      ? {}
      : { value: t("parties.company.numberHeld", { name: numberHolder.name }) }),
  };
  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!validation.check(fitted(values))) {
          return;
        }
        void change
          .run(
            (key) =>
              number === undefined
                ? client.post("/api/v1/companies/{companyId}/numbers", {
                    path: { companyId: company.id },
                    body: asNumberBody(createBody(fitted(values), names)),
                    headers: { "If-Match": ifMatch(company), "Idempotency-Key": key },
                  })
                : client.patch("/api/v1/companies/{companyId}/numbers/{numberId}", {
                    path: { companyId: company.id, numberId: number.id },
                    body,
                    headers: { "If-Match": ifMatch(company) },
                  }),
            { create: number === undefined },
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
          prefix={number === undefined ? "number" : "edit-number"}
          specs={specs}
          values={values}
          errors={errors}
          disabled={change.pending || company.isErased}
          onChange={(name, value) => {
            const next = { ...values, [name]: value };
            setEdits((previous) => ({ ...previous, [name]: value }));
            validation.edit(name, next);
          }}
        />
        {holder === undefined ? null : (
          <RecordLink
            base="/companies"
            id={holder.id}
            onSelect={() => {
              props.onOpen(holder.id);
            }}
          >
            {t("parties.company.openHolder", { name: holder.name })}
          </RecordLink>
        )}
        <Stale
          stale={change.stale}
          onReload={() => {
            change.clear();
            props.onReload();
          }}
        />
        {change.problem === undefined || change.stale ? null : <ProblemAlert problem={change.problem} />}
        {props.onCancel === undefined ? (
          <Stack direction="horizontal" justify="end">
            <Button type="submit" disabled={change.pending || company.isErased}>
              {t("parties.number.add")}
            </Button>
          </Stack>
        ) : (
          <FormActions>
            <Button variant="outline" onClick={props.onCancel}>
              {t("parties.cancel")}
            </Button>
            <Button type="submit" disabled={change.pending || Object.keys(body).length === 0}>
              {t("parties.save")}
            </Button>
          </FormActions>
        )}
      </Stack>
    </form>
  );
}

/** The further registration numbers of a company (PRD C8): the list, with add, edit and remove for who may change the company. */
export function Numbers(props: {
  readonly company: CompanyResponse;
  readonly onChanged: () => void;
  readonly onReload: () => void;
  readonly onOpen: (id: string) => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const [ask, asking] = useAsk();
  const [editing, setEditing] = useState<string | undefined>(undefined);
  // A new form after each added number: it starts empty.
  const [added, setAdded] = useState(0);
  const { company } = props;
  const edited = company.numbers.find((number) => number.id === editing);
  const nameOf = (number: CompanyNumber): string =>
    number.type === "other" && number.label !== null ? number.label : t(`parties.numberType.${number.type}`);
  return (
    <Stack gap="xl">
      {asking}
      {change.problem === undefined ? null : <ProblemAlert problem={change.problem} />}
      {company.numbers.length === 0 ? (
        <Text size="base" tone="muted">
          {t("parties.number.none")}
        </Text>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("parties.field.numberType")}</TableHead>
              <TableHead>{t("parties.field.country")}</TableHead>
              <TableHead>{t("parties.field.value")}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {company.numbers.map((number) => (
              <TableRow key={number.id}>
                <TableCell>{nameOf(number)}</TableCell>
                <TableCell>{number.country ?? ""}</TableCell>
                <TableCell>{number.value}</TableCell>
                <TableCell actions>
                  <Allowed permission="Parties.Companies.Update">
                    <Button
                      size="sm"
                      variant="outline"
                      aria-label={t("parties.number.editNamed", {
                        number: `${nameOf(number)} ${number.value}`,
                      })}
                      disabled={change.pending || company.isErased}
                      onClick={() => {
                        setEditing(number.id);
                      }}
                    >
                      {t("parties.edit")}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      aria-label={t("parties.number.removeNamed", {
                        number: `${nameOf(number)} ${number.value}`,
                      })}
                      disabled={change.pending || company.isErased}
                      onClick={() => {
                        ask(
                          {
                            title: t("parties.number.remove.title"),
                            detail: t("parties.number.remove.detail", {
                              number: `${nameOf(number)} ${number.value}`,
                              name: company.name,
                            }),
                            confirmLabel: t("parties.address.remove"),
                            cancelLabel: t("parties.cancel"),
                            destructive: true,
                          },
                          () => {
                            void change
                              .run(() =>
                                client.delete("/api/v1/companies/{companyId}/numbers/{numberId}", {
                                  path: { companyId: company.id, numberId: number.id },
                                  headers: { "If-Match": ifMatch(company) },
                                }),
                              )
                              .then((saved) => {
                                if (saved !== undefined) {
                                  props.onChanged();
                                }
                              });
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
      )}
      <Allowed permission="Parties.Companies.Update">
        <Stack>
          <Heading level={3}>{t("parties.number.add")}</Heading>
          <NumberForm
            key={added}
            company={company}
            number={undefined}
            onSaved={() => {
              setAdded((count) => count + 1);
              props.onChanged();
            }}
            onReload={props.onReload}
            onOpen={props.onOpen}
          />
        </Stack>
      </Allowed>
      <Dialog
        open={edited !== undefined}
        title={t("parties.number.edit")}
        onClose={() => {
          setEditing(undefined);
        }}
      >
        {edited === undefined ? null : (
          <NumberForm
            key={edited.id}
            company={company}
            number={edited}
            onSaved={() => {
              setEditing(undefined);
              props.onChanged();
            }}
            onReload={props.onReload}
            onOpen={props.onOpen}
            onCancel={() => {
              setEditing(undefined);
            }}
          />
        )}
      </Dialog>
    </Stack>
  );
}
