// @vitest-environment jsdom
import { cleanup, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { ApiError } from "@eolent/api-client";
import type { PartiesClient } from "./api.ts";
import { createAccess, createModuleRegistry } from "@eolent/core";
import { AccessProvider } from "@eolent/core/react";
import { I18nProvider, createTranslator, shellMessages } from "@eolent/shell";
import type { ReactNode } from "react";
import {
  CompaniesPage,
  CompanySectionsProvider,
  MembershipsPage,
  PartiesClientProvider,
  PeoplePage,
  RelationshipNamesPage,
  partiesMessages,
  partiesModule,
} from "./index.ts";
import { useCompanyImport, usePersonImport } from "./import.ts";

afterEach(cleanup);

beforeAll(() => {
  // jsdom has no showModal and close: the stubs set the `open` attribute like a browser and fire the close event.
  const proto = HTMLDialogElement.prototype as unknown as { showModal: () => void; close: () => void };
  proto.showModal = function (this: HTMLDialogElement) {
    this.setAttribute("open", "");
  };
  proto.close = function (this: HTMLDialogElement) {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});

interface Call {
  readonly method: string;
  readonly path: string;
  readonly options: Record<string, unknown> | undefined;
}

const problem = (status: number, code: string, errors?: readonly Record<string, string>[]): ApiError =>
  new ApiError({
    type: `urn:eolent:error:${code}`,
    title: "Refused",
    status,
    code,
    traceId: "trace-1",
    ...(errors === undefined ? {} : { errors: errors as unknown as Record<string, never>[] }),
  });

const acme = {
  id: "c1",
  name: "Acme",
  kind: "legalEntity",
  registrationNumber: "12345678",
  taxNumber: null,
  country: "CZ",
  email: null,
  phone: null,
  language: null,
  note: null,
  tradeName: null,
  taxRegime: null,
  stateRegistration: null,
  status: "active",
  isErased: false,
  addresses: [],
  personId: null,
  numbers: [],
  version: "v1",
  createdAt: "2026-11-25T10:00:00Z",
  updatedAt: "2026-11-25T10:00:00Z",
};

/** A client that answers from a table of `METHOD path` to a function, and records every call. */
function fakeClient(answers: Record<string, (options: Record<string, unknown> | undefined) => unknown>): {
  client: PartiesClient;
  calls: Call[];
} {
  const calls: Call[] = [];
  const on =
    (method: string) =>
    (path: string, options?: Record<string, unknown>): Promise<unknown> => {
      calls.push({ method, path, options });
      const answer = answers[`${method} ${path}`];
      if (answer === undefined) {
        return Promise.reject(new Error(`unexpected ${method} ${path}`));
      }
      try {
        return Promise.resolve(answer(options));
      } catch (error) {
        return Promise.reject(error instanceof Error ? error : new Error("failed"));
      }
    };
  return {
    client: {
      get: on("GET"),
      post: on("POST"),
      put: on("PUT"),
      patch: on("PATCH"),
      delete: on("DELETE"),
    } as unknown as PartiesClient,
    calls,
  };
}

function Wrapper(props: {
  readonly client: PartiesClient;
  readonly permissions: readonly string[];
  readonly children: ReactNode;
}): ReactNode {
  const translator = createTranslator({
    culture: "en",
    messages: partiesMessages.en ?? {},
    fallback: shellMessages,
  });
  return (
    <I18nProvider translator={translator}>
      <AccessProvider access={createAccess({ tenantId: "t", permissions: props.permissions, features: {} })}>
        <PartiesClientProvider client={props.client}>{props.children}</PartiesClientProvider>
      </AccessProvider>
    </I18nProvider>
  );
}

const all = [
  "Parties.Companies.Read",
  "Parties.Companies.Create",
  "Parties.Companies.Update",
  "Parties.Companies.Deactivate",
  "Parties.Erase",
  "Parties.People.Read",
  "Parties.People.Create",
  "Parties.People.Update",
  "Parties.People.ConfirmDistinct",
];

describe("the texts", () => {
  it("has every English text in Czech too", () => {
    expect(Object.keys(partiesMessages.cs ?? {}).sort()).toEqual(
      Object.keys(partiesMessages.en ?? {}).sort(),
    );
  });
});

describe("the module", () => {
  it("registers in a registry with the permissions of the backend manifest, and every menu entry has a route", () => {
    const registry = createModuleRegistry();
    registry.register(partiesModule());
    const access = createAccess({ tenantId: "t", permissions: ["Parties.Companies.Read"], features: {} });
    expect(registry.routes(access).map((route) => route.path)).toEqual(["/companies", "/companies/:id"]);
    expect(registry.menu(access).map((item) => item.label)).toEqual(["parties.menu.companies"]);
    expect(registry.routes().length).toBe(6);
  });
});

describe("the companies screen", () => {
  it("lists the companies, searches with q and the state filter, and offers a new company only to who may create one", async () => {
    const { client, calls } = fakeClient({
      "GET /api/v1/companies": () => ({ items: [acme], nextCursor: null }),
    });
    const view = render(
      <Wrapper client={client} permissions={["Parties.Companies.Read"]}>
        <CompaniesPage />
      </Wrapper>,
    );
    expect(await screen.findByText("Acme")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "New company" })).toBeNull();
    fireEvent.change(screen.getByLabelText("Search by name, number or e-mail"), { target: { value: "acm" } });
    await waitFor(() => {
      expect(calls.at(-1)?.options).toMatchObject({
        query: { limit: 25, q: "acm" },
        filter: { status: "active" },
      });
    });
    fireEvent.change(screen.getByLabelText("Filter by State"), { target: { value: "active,deactivated" } });
    await waitFor(() => {
      expect(calls.at(-1)?.options).toMatchObject({ filter: { status: "active,deactivated" } });
    });
    // The created column sorts the list: one click is ascending, the request carries it.
    fireEvent.click(screen.getByRole("button", { name: /Created/ }));
    await waitFor(() => {
      expect(calls.at(-1)?.options).toMatchObject({ sort: ["createdAt"] });
    });
    view.unmount();
    render(
      <Wrapper client={client} permissions={all}>
        <CompaniesPage />
      </Wrapper>,
    );
    expect(await screen.findByRole("button", { name: "New company" })).toBeTruthy();
  });

  it("saves only the changed fields, with the version of the loaded company, and shows a refused change as stale with the typed input kept", async () => {
    let refuse = false;
    let current: Record<string, unknown> = acme;
    const { client, calls } = fakeClient({
      "GET /api/v1/companies": () => ({ items: [acme], nextCursor: null }),
      "GET /api/v1/companies/{companyId}": () => current,
      "PATCH /api/v1/companies/{companyId}": () => {
        if (refuse) {
          throw problem(412, "Eolent.PreconditionFailed");
        }
        return { ...acme, name: "Acme Ltd", version: "v2" };
      },
    });
    render(
      <Wrapper client={client} permissions={all}>
        <CompaniesPage />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("link", { name: "Acme" }));
    const name = await screen.findByLabelText("Name");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled).toBe(true);
    for (const label of ["Trade name", "Tax regime", "State registration"]) {
      expect(screen.getByRole("textbox", { name: label })).toBeTruthy();
    }
    fireEvent.change(name, { target: { value: "Acme Ltd" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Registration number" }), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(calls.some((call) => call.method === "PATCH")).toBe(true);
    });
    const patch = calls.find((call) => call.method === "PATCH");
    expect(patch?.options).toMatchObject({
      path: { companyId: "c1" },
      body: { name: "Acme Ltd", registrationNumber: null },
      headers: { "If-Match": '"v1"' },
    });
    expect(Object.keys((patch?.options as { body: object }).body)).toEqual(["name", "registrationNumber"]);

    refuse = true;
    fireEvent.change(await screen.findByLabelText("Name"), { target: { value: "Acme Group" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Someone changed this record")).toBeTruthy();
    expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("Acme Group");

    // Load the current version: the form stays mounted with what was typed, a field that was left alone takes the value somebody else saved, and the next save sends the new version.
    current = { ...acme, version: "v3", phone: "+420 111" };
    refuse = false;
    fireEvent.click(screen.getByRole("button", { name: "Load the current version" }));
    await waitFor(() => {
      expect(screen.getByLabelText<HTMLInputElement>("Phone").value).toBe("+420 111");
    });
    expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("Acme Group");
    expect(screen.queryByText("Someone changed this record")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "PATCH").length).toBe(3);
    });
    const last = calls.filter((call) => call.method === "PATCH")[2];
    expect(last?.options).toMatchObject({ headers: { "If-Match": '"v3"' }, body: { name: "Acme Group" } });
    expect(Object.keys((last?.options as { body: object }).body)).toEqual(["name"]);
  });

  it("creates a company with an idempotency key, nulls for empty fields and the error of a field under it", async () => {
    let attempt = 0;
    const { client, calls } = fakeClient({
      "GET /api/v1/companies": () => ({ items: [], nextCursor: null }),
      "GET /api/v1/companies/{companyId}": () => acme,
      "POST /api/v1/companies": () => {
        attempt += 1;
        if (attempt === 1) {
          throw problem(400, "Eolent.Validation", [
            { code: "Eolent.Validation.Required", pointer: "/name", detail: "A name is required." },
          ]);
        }
        return acme;
      },
    });
    render(
      <Wrapper client={client} permissions={all}>
        <CompaniesPage />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "New company" }));
    const dialog = await screen.findByRole("dialog", { name: "New company", hidden: true });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    expect(await screen.findByText("A name is required.")).toBeTruthy();
    fireEvent.change(within(dialog).getByLabelText("Name"), { target: { value: "Acme" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "POST").length).toBe(2);
    });
    const [first, second] = calls.filter((call) => call.method === "POST");
    expect(first?.options).toMatchObject({
      body: { name: null, kind: "legalEntity", registrationNumber: null },
    });
    expect(second?.options).toMatchObject({ body: { name: "Acme" } });
    // A retry after a refusal reuses the key, so it cannot create twice.
    expect((first?.options as { headers: Record<string, string> }).headers["Idempotency-Key"]).toBe(
      (second?.options as { headers: Record<string, string> }).headers["Idempotency-Key"],
    );
  });

  it("asks for the name before it erases, and sends the erase with the version and a key", async () => {
    const { client, calls } = fakeClient({
      "GET /api/v1/companies": () => ({ items: [acme], nextCursor: null }),
      "GET /api/v1/companies/{companyId}": () => acme,
      "POST /api/v1/companies/{companyId}/erase": () => ({ ...acme, isErased: true }),
    });
    render(
      <Wrapper client={client} permissions={all}>
        <CompaniesPage />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("link", { name: "Acme" }));
    fireEvent.click(await screen.findByRole("tab", { name: "Actions" }));
    // Each action says what it does, so that Deactivate and Erase are not mistaken for each other.
    expect(await screen.findByText(/Nothing is deleted, and it can be reactivated/)).toBeTruthy();
    expect(screen.getByText(/Removes the personal data for good/)).toBeTruthy();
    // The sentence also describes its button for assistive technology.
    const describedBy = screen.getByRole("button", { name: "Erase" }).getAttribute("aria-describedby") ?? "";
    expect(document.getElementById(describedBy)?.textContent).toContain("Removes the personal data for good");
    fireEvent.click(await screen.findByRole("button", { name: "Erase" }));
    const dialog = await screen.findByRole("dialog", { name: "Erase Acme", hidden: true });
    const confirm = within(dialog).getByRole<HTMLButtonElement>("button", { name: "Erase" });
    expect(confirm.disabled).toBe(true);
    fireEvent.change(within(dialog).getByLabelText("Name to confirm"), { target: { value: "Acme" } });
    expect(confirm.disabled).toBe(false);
    fireEvent.click(confirm);
    await waitFor(() => {
      expect(calls.some((call) => call.path.endsWith("/erase"))).toBe(true);
    });
    expect(calls.find((call) => call.path.endsWith("/erase"))?.options).toMatchObject({
      path: { companyId: "c1" },
      headers: { "If-Match": '"v1"' },
    });
  });
});

describe("a section of another module", () => {
  it("is a tab of the company for who holds its permission, and is told the company and its version", async () => {
    const { client } = fakeClient({
      "GET /api/v1/companies": () => ({ items: [acme], nextCursor: null }),
      "GET /api/v1/companies/{companyId}": () => acme,
    });
    const sections = [
      {
        id: "other.checks",
        label: "Checks",
        permission: "Other.Checks.Read",
        component: (props: { readonly companyId: string; readonly version: string }) => (
          <p>{`checks of ${props.companyId} at ${props.version}`}</p>
        ),
      },
    ];
    const open = async (permissions: readonly string[]): Promise<void> => {
      render(
        <Wrapper client={client} permissions={permissions}>
          <CompanySectionsProvider sections={sections}>
            <CompaniesPage />
          </CompanySectionsProvider>
        </Wrapper>,
      );
      fireEvent.click(await screen.findByRole("link", { name: "Acme" }));
      await screen.findByRole("tab", { name: "Actions" });
    };
    await open(all);
    expect(screen.queryByRole("tab", { name: "Checks" })).toBeNull();
    cleanup();
    await open([...all, "Other.Checks.Read"]);
    fireEvent.click(screen.getByRole("tab", { name: "Checks" }));
    expect(await screen.findByText("checks of c1 at v1")).toBeTruthy();
  });
});

describe("a section with a taken id", () => {
  it("is left out, whether it names a built-in tab or an earlier section", async () => {
    const { client } = fakeClient({
      "GET /api/v1/companies": () => ({ items: [acme], nextCursor: null }),
      "GET /api/v1/companies/{companyId}": () => acme,
    });
    const section = (id: string, label: string) => ({
      id,
      label,
      permission: "Parties.Companies.Read",
      component: () => <p>{label}</p>,
    });
    render(
      <Wrapper client={client} permissions={all}>
        <CompanySectionsProvider
          sections={[section("actions", "Taken"), section("other", "First"), section("other", "Second")]}
        >
          <CompaniesPage />
        </CompanySectionsProvider>
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("link", { name: "Acme" }));
    expect(await screen.findByRole("tab", { name: "First" })).toBeTruthy();
    expect(screen.queryByRole("tab", { name: "Taken" })).toBeNull();
    expect(screen.queryByRole("tab", { name: "Second" })).toBeNull();
  });
});

describe("deactivating a company", () => {
  it("asks first, does nothing on Cancel, and sends the deactivate with the version after Deactivate", async () => {
    const { client, calls } = fakeClient({
      "GET /api/v1/companies": () => ({ items: [acme], nextCursor: null }),
      "GET /api/v1/companies/{companyId}": () => acme,
      "POST /api/v1/companies/{companyId}/deactivate": () => ({ ...acme, status: "deactivated" }),
    });
    render(
      <Wrapper client={client} permissions={all}>
        <CompaniesPage />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("link", { name: "Acme" }));
    fireEvent.click(await screen.findByRole("tab", { name: "Actions" }));
    fireEvent.click(await screen.findByRole("button", { name: "Deactivate" }));
    const question = await screen.findByRole("dialog", { name: "Deactivate Acme?", hidden: true });
    fireEvent.click(within(question).getByRole("button", { name: "Cancel" }));
    expect(calls.some((call) => call.path.endsWith("/deactivate"))).toBe(false);
    fireEvent.click(await screen.findByRole("button", { name: "Deactivate" }));
    const again = await screen.findByRole("dialog", { name: "Deactivate Acme?", hidden: true });
    fireEvent.click(within(again).getByRole("button", { name: "Deactivate" }));
    await waitFor(() => {
      expect(calls.some((call) => call.path.endsWith("/deactivate"))).toBe(true);
    });
    expect(calls.find((call) => call.path.endsWith("/deactivate"))?.options).toMatchObject({
      path: { companyId: "c1" },
      headers: { "If-Match": '"v1"' },
    });
  });
});

describe("the hierarchy tab of a company", () => {
  const boss = {
    id: "m1",
    companyId: "c1",
    personId: "p1",
    relationshipNameId: "n1",
    position: "Director",
    validFrom: "2026-01-01",
    validTo: null,
    reportsToMembershipId: null,
    isCurrent: true,
    version: "v1",
    createdAt: "x",
    updatedAt: "x",
  };
  const report = { ...boss, id: "m2", personId: "p2", position: "Clerk", reportsToMembershipId: "m1" };
  const answers = (): Record<string, (options: Record<string, unknown> | undefined) => unknown> => ({
    "GET /api/v1/companies": () => ({ items: [acme], nextCursor: null }),
    "GET /api/v1/companies/{companyId}": () => acme,
    // The report comes first in the answer: the tree still puts the manager above.
    "GET /api/v1/companies/{companyId}/hierarchy": () => ({ items: [report, boss] }),
    "GET /api/v1/relationship-names": () => ({
      items: [{ id: "n1", code: "employee", isActive: true, texts: { en: "Employee" }, version: "v1" }],
      nextCursor: null,
    }),
    "GET /api/v1/people/{personId}": (options) => ({
      id: (options?.path as { personId: string }).personId,
      firstName: "Jan",
      lastName: (options?.path as { personId: string }).personId === "p1" ? "Nowak" : "Svoboda",
    }),
  });

  it("indents each membership under the one it reports to, and asks for a day or the whole history", async () => {
    const { client, calls } = fakeClient(answers());
    render(
      <Wrapper client={client} permissions={["Parties.Companies.Read", "Parties.Memberships.Read"]}>
        <CompaniesPage />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("link", { name: "Acme" }));
    fireEvent.click(await screen.findByRole("tab", { name: "Reporting" }));
    const list = await screen.findByRole("list", { name: "Reporting" });
    await waitFor(() => {
      expect(
        within(list)
          .getAllByRole("listitem")
          .map((item) => item.getAttribute("data-depth")),
      ).toEqual(["0", "1"]);
    });
    await waitFor(() => {
      expect(within(list).getAllByRole("listitem")[0]?.textContent).toContain("Nowak Jan, Director");
    });
    expect(within(list).getAllByRole("listitem")[1]?.textContent).toContain("Svoboda Jan, Clerk");
    expect(calls.find((call) => call.path.endsWith("/hierarchy"))?.options).toMatchObject({
      path: { companyId: "c1" },
      query: {},
    });
    fireEvent.change(screen.getByLabelText("Show"), { target: { value: "all" } });
    await waitFor(() => {
      expect(calls.filter((call) => call.path.endsWith("/hierarchy")).at(-1)?.options).toMatchObject({
        query: { asOf: "all" },
      });
    });
    const before = calls.filter((call) => call.path.endsWith("/hierarchy")).length;
    fireEvent.change(screen.getByLabelText("Show"), { target: { value: "day" } });
    // No day yet: nothing is asked, and the list says so instead of showing today's tree.
    expect(await screen.findByText("Choose a day to see who reported to whom on it.")).toBeTruthy();
    expect(calls.filter((call) => call.path.endsWith("/hierarchy")).length).toBe(before);
    expect(screen.queryByRole("list", { name: "Reporting" })).toBeNull();
    fireEvent.change(await screen.findByLabelText("Day"), { target: { value: "2026-03-01" } });
    await waitFor(() => {
      expect(calls.filter((call) => call.path.endsWith("/hierarchy")).at(-1)?.options).toMatchObject({
        query: { asOf: "2026-03-01" },
      });
    });
  });

  it("has no Reporting tab for who may not read memberships", async () => {
    const { client } = fakeClient(answers());
    render(
      <Wrapper client={client} permissions={["Parties.Companies.Read"]}>
        <CompaniesPage />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("link", { name: "Acme" }));
    await screen.findByRole("tab", { name: "Details" });
    expect(screen.queryByRole("tab", { name: "Reporting" })).toBeNull();
  });
});

describe("the people screen", () => {
  const jan = {
    id: "p1",
    firstName: "Jan",
    lastName: "Nowak",
    title: null,
    email: null,
    phone: null,
    language: null,
    note: null,
    tradeName: null,
    taxRegime: null,
    stateRegistration: null,
    status: "active",
    isErased: false,
    linkedCompanyId: null,
    companyIds: [],
    version: "v1",
    createdAt: "x",
    updatedAt: "x",
  };

  it("offers the confirmation of a namesake only after the backend says the name exists, and only to who may confirm", async () => {
    let first = true;
    const { client, calls } = fakeClient({
      "GET /api/v1/people": () => ({ items: [jan], nextCursor: null }),
      "GET /api/v1/people/{personId}": () => jan,
      "POST /api/v1/people": () => {
        if (first) {
          first = false;
          throw problem(400, "Eolent.Validation", [
            {
              code: "Parties.Person.NameExists",
              pointer: "/lastName",
              detail: "A person with this name exists.",
            },
          ]);
        }
        return jan;
      },
    });
    render(
      <Wrapper client={client} permissions={all}>
        <PeoplePage />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "New person" }));
    const dialog = await screen.findByRole("dialog", { name: "New person", hidden: true });
    expect(within(dialog).queryByLabelText("This is a different person with the same name")).toBeNull();
    fireEvent.change(within(dialog).getByLabelText("First name"), { target: { value: "Jan" } });
    fireEvent.change(within(dialog).getByLabelText("Last name"), { target: { value: "Nowak" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    fireEvent.click(await within(dialog).findByLabelText("This is a different person with the same name"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "POST").length).toBe(2);
    });
    expect(calls.filter((call) => call.method === "POST")[1]?.options).toMatchObject({
      body: { firstName: "Jan", lastName: "Nowak", confirmDistinct: true },
    });
  });
});

describe("the memberships screen", () => {
  const membership = {
    id: "m1",
    companyId: "c1",
    personId: "p1",
    relationshipNameId: "n1",
    position: "Director",
    validFrom: "2026-01-01",
    validTo: null,
    reportsToMembershipId: null,
    isCurrent: true,
    version: "v1",
    createdAt: "x",
    updatedAt: "x",
  };
  const answers = (
    names: unknown,
  ): Record<string, (options: Record<string, unknown> | undefined) => unknown> => ({
    "GET /api/v1/memberships": () => ({ items: [membership], nextCursor: null }),
    "GET /api/v1/companies": () => ({ items: [{ ...acme, status: "deactivated" }], nextCursor: null }),
    "GET /api/v1/companies/{companyId}": () => ({ ...acme, status: "deactivated" }),
    "GET /api/v1/people": () => ({
      items: [{ id: "p1", firstName: "Jan", lastName: "Nowak" }],
      nextCursor: null,
    }),
    "GET /api/v1/people/{personId}": () => ({ id: "p1", firstName: "Jan", lastName: "Nowak" }),
    "GET /api/v1/relationship-names": () => names,
  });

  it("names a membership of a deactivated company and a deactivated relationship name, and offers only the active names for a new one", async () => {
    const { client, calls } = fakeClient(
      answers({
        items: [
          { id: "n1", code: "director", isActive: false, texts: { en: "Director" }, version: "v1" },
          { id: "n2", code: "owner", isActive: true, texts: { en: "Owner" }, version: "v1" },
        ],
        nextCursor: null,
      }),
    );
    render(
      <Wrapper client={client} permissions={["Parties.Memberships.Read", "Parties.Memberships.Create"]}>
        <MembershipsPage />
      </Wrapper>,
    );
    expect(await screen.findByText("Director, Director")).toBeTruthy();
    await waitFor(() => {
      expect(screen.getAllByText("Acme").some((element) => element.tagName === "TD")).toBe(true);
    });
    expect(calls.some((call) => call.path === "/api/v1/companies/{companyId}")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "New membership" }));
    const dialog = await screen.findByRole("dialog", { name: "New membership", hidden: true });
    const options = within(within(dialog).getByLabelText("Relationship"))
      .getAllByRole("option", { hidden: true })
      .map((option) => option.textContent);
    expect(options).toEqual(["", "Owner"]);
  });

  it("shows the failure of the lookups with a retry instead of empty selects", async () => {
    const { client } = fakeClient({
      ...answers({ items: [] }),
      "GET /api/v1/people": () => {
        throw problem(503, "Eolent.Unavailable");
      },
    });
    render(
      <Wrapper client={client} permissions={["Parties.Memberships.Read"]}>
        <MembershipsPage />
      </Wrapper>,
    );
    expect(await screen.findByRole("button", { name: "Try again" })).toBeTruthy();
  });
});

describe("a change that was refused because the record changed", () => {
  it("editing a person keeps what was typed through a reload and sends the new version", async () => {
    const jan = {
      id: "p1",
      firstName: "Jan",
      lastName: "Nowak",
      title: null,
      email: null,
      phone: null,
      language: null,
      note: null,
      tradeName: null,
      taxRegime: null,
      stateRegistration: null,
      status: "active",
      isErased: false,
      linkedCompanyId: null,
      companyIds: [],
      version: "v1",
      createdAt: "x",
      updatedAt: "x",
    };
    let current: Record<string, unknown> = jan;
    let refuse = true;
    const { client, calls } = fakeClient({
      "GET /api/v1/people": () => ({ items: [jan], nextCursor: null }),
      "GET /api/v1/people/{personId}": () => current,
      "PATCH /api/v1/people/{personId}": () => {
        if (refuse) {
          refuse = false;
          throw problem(412, "Eolent.PreconditionFailed");
        }
        return current;
      },
    });
    render(
      <Wrapper client={client} permissions={all}>
        <PeoplePage />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("link", { name: "Nowak Jan" }));
    fireEvent.change(await screen.findByLabelText("Title"), { target: { value: "Dr." } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    current = { ...jan, version: "v2", email: "jan@example.com" };
    fireEvent.click(await screen.findByRole("button", { name: "Load the current version" }));
    await waitFor(() => {
      expect(screen.getByRole<HTMLInputElement>("textbox", { name: "E-mail" }).value).toBe("jan@example.com");
    });
    expect(screen.getByLabelText<HTMLInputElement>("Title").value).toBe("Dr.");
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "PATCH").length).toBe(2);
    });
    expect(calls.filter((call) => call.method === "PATCH")[1]?.options).toMatchObject({
      headers: { "If-Match": '"v2"' },
      body: { title: "Dr." },
    });
  });

  it("a form of a user without the permission to change does not submit", async () => {
    const { client, calls } = fakeClient({
      "GET /api/v1/companies": () => ({ items: [acme], nextCursor: null }),
      "GET /api/v1/companies/{companyId}": () => acme,
    });
    render(
      <Wrapper client={client} permissions={["Parties.Companies.Read"]}>
        <CompaniesPage />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("link", { name: "Acme" }));
    const name = await screen.findByLabelText<HTMLInputElement>("Name");
    expect(name.disabled).toBe(true);
    const form = name.closest("form");
    if (form === null) {
      throw new Error("no form");
    }
    fireEvent.submit(form);
    expect(calls.some((call) => call.method === "PATCH")).toBe(false);
  });

  it("renaming a relationship name sends the new version after the reload and keeps what was typed", async () => {
    let version = "v1";
    let refuse = true;
    const { client, calls } = fakeClient({
      "GET /api/v1/relationship-names": () => ({
        items: [{ id: "n1", code: "owner", isActive: true, texts: { en: "Owner" }, version }],
        nextCursor: null,
      }),
      "PATCH /api/v1/relationship-names/{relationshipNameId}": () => {
        if (refuse) {
          refuse = false;
          version = "v2";
          throw problem(412, "Eolent.PreconditionFailed");
        }
        return { id: "n1", code: "owner", isActive: true, texts: { en: "Boss" }, version: "v3" };
      },
    });
    render(
      <Wrapper client={client} permissions={["Parties.RelationshipNames.Manage"]}>
        <RelationshipNamesPage />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Rename" }));
    const dialog = await screen.findByRole("dialog", { name: "Rename", hidden: true });
    fireEvent.change(within(dialog).getByLabelText("Name in en"), { target: { value: "Boss" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    fireEvent.click(await within(dialog).findByRole("button", { name: "Load the current version" }));
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "GET").length).toBe(2);
    });
    await waitFor(() => {
      expect(within(dialog).getByLabelText<HTMLInputElement>("Name in en").value).toBe("Boss");
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(calls.filter((call) => call.method === "PATCH").length).toBe(2);
    });
    const [first, second] = calls.filter((call) => call.method === "PATCH");
    expect(first?.options).toMatchObject({ headers: { "If-Match": '"v1"' } });
    expect(second?.options).toMatchObject({
      headers: { "If-Match": '"v2"' },
      body: { texts: { en: "Boss", cs: null } },
    });
  });

  it("ending a membership reads only that membership again, keeps the typed day and sends the new version", async () => {
    const membership = {
      id: "m1",
      companyId: "c1",
      personId: "p1",
      relationshipNameId: "n1",
      position: null,
      validFrom: "2026-01-01",
      validTo: null,
      reportsToMembershipId: null,
      isCurrent: true,
      version: "v1",
      createdAt: "x",
      updatedAt: "x",
    };
    let refuse = true;
    const { client, calls } = fakeClient({
      "GET /api/v1/memberships": () => ({ items: [membership], nextCursor: null }),
      "GET /api/v1/memberships/{membershipId}": () => ({ ...membership, version: "v2" }),
      "GET /api/v1/companies": () => ({ items: [acme], nextCursor: null }),
      "GET /api/v1/people": () => ({
        items: [{ id: "p1", firstName: "Jan", lastName: "Nowak" }],
        nextCursor: null,
      }),
      "GET /api/v1/relationship-names": () => ({
        items: [{ id: "n1", code: "owner", isActive: true, texts: { en: "Owner" }, version: "v1" }],
      }),
      "POST /api/v1/memberships/{membershipId}/end": () => {
        if (refuse) {
          refuse = false;
          throw problem(412, "Eolent.PreconditionFailed");
        }
        return { ...membership, validTo: "2026-06-30", version: "v3" };
      },
    });
    render(
      <Wrapper client={client} permissions={["Parties.Memberships.Read", "Parties.Memberships.End"]}>
        <MembershipsPage />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "End" }));
    const dialog = await screen.findByRole("dialog", { name: "End", hidden: true });
    fireEvent.change(within(dialog).getByLabelText("To"), { target: { value: "2026-06-30" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "End" }));
    fireEvent.click(await within(dialog).findByRole("button", { name: "Load the current version" }));
    await waitFor(() => {
      expect(calls.some((call) => call.path === "/api/v1/memberships/{membershipId}")).toBe(true);
    });
    expect(within(dialog).getByLabelText<HTMLInputElement>("To").value).toBe("2026-06-30");
    fireEvent.click(within(dialog).getByRole("button", { name: "End" }));
    await waitFor(() => {
      expect(calls.filter((call) => call.path.endsWith("/end")).length).toBe(2);
    });
    expect(calls.filter((call) => call.path.endsWith("/end"))[1]?.options).toMatchObject({
      headers: { "If-Match": '"v2"' },
      body: { validTo: "2026-06-30" },
    });
  });
});

describe("the record searches of the palette", () => {
  it("finds companies and people with the backend's q and gives the path of their pages", async () => {
    const { client, calls } = fakeClient({
      "GET /api/v1/companies": () => ({ items: [{ id: "c1", name: "Acme Ltd" }], nextCursor: null }),
      "GET /api/v1/people": () => ({
        items: [{ id: "p1", firstName: "Una", lastName: "Novak", email: "una@example.com" }],
        nextCursor: null,
      }),
    });
    const wrapper = ({ children }: { children: ReactNode }): ReactNode => (
      <Wrapper client={client} permissions={[]}>
        {children}
      </Wrapper>
    );
    const [companies, people] = partiesModule().search ?? [];
    const signal = new AbortController().signal;
    const company = renderHook(() => companies?.useSearch(), { wrapper }).result.current;
    const person = renderHook(() => people?.useSearch(), { wrapper }).result.current;
    expect(await company?.("acme", signal)).toEqual([{ id: "c1", label: "Acme Ltd", path: "/companies/c1" }]);
    expect(await person?.("una", signal)).toEqual([
      { id: "p1", label: "Una Novak", detail: "una@example.com", path: "/people/p1" },
    ]);
    expect(calls.map((call) => call.options?.query)).toEqual([
      { limit: 5, q: "acme" },
      { limit: 5, q: "una" },
    ]);
    expect(companies?.permission).toBe("Parties.Companies.Read");
    expect(people?.permission).toBe("Parties.People.Read");
  });
});

const otherId = "0190a1b2-0000-7000-8000-000000000002";
const other = { ...acme, id: otherId, name: "Zeta" };
// The API puts the id of the company that has a number into the text of the violation only.
const held = (code: string, pointer: string): ApiError =>
  problem(400, "Eolent.Validation", [{ code, pointer, detail: `It is taken: ${otherId}.` }]);
const jana = {
  id: "p1",
  firstName: "Jana",
  lastName: "Mala",
  title: null,
  email: null,
  phone: null,
  language: null,
  note: null,
  tradeName: null,
  taxRegime: null,
  stateRegistration: null,
  status: "active",
  isErased: false,
  linkedCompanyId: null,
  companyIds: [],
  version: "v1",
  createdAt: "x",
  updatedAt: "x",
};
const sole = { ...acme, name: "Jana Mala, trader", kind: "naturalPerson" };

type Answers = Record<string, (options: Record<string, unknown> | undefined) => unknown>;

const companyAnswers = (company: Record<string, unknown>): Answers => ({
  "GET /api/v1/companies": () => ({ items: [company], nextCursor: null }),
  "GET /api/v1/companies/{companyId}": (options) =>
    (options?.path as { companyId: string }).companyId === otherId ? other : company,
  "GET /api/v1/people": () => ({ items: [jana], nextCursor: null }),
  "GET /api/v1/people/{personId}": () => jana,
});

const show = (client: PartiesClient, permissions: readonly string[], page = <CompaniesPage />): void => {
  render(
    <Wrapper client={client} permissions={permissions}>
      {page}
    </Wrapper>,
  );
};

const open = async (name: string, tab?: string): Promise<void> => {
  fireEvent.click(await screen.findByRole("link", { name }));
  await screen.findByRole("tab", { name: "Details" });
  if (tab !== undefined) {
    fireEvent.click(screen.getByRole("tab", { name: tab }));
  }
};

const sent = (calls: readonly Call[], method: string): Call[] =>
  calls.filter((call) => call.method === method);

const newCompanyDialog = async (): Promise<HTMLElement> => {
  fireEvent.click(await screen.findByRole("button", { name: "New company" }));
  return screen.findByRole("dialog", { name: "New company", hidden: true });
};

const pick = async (within_: HTMLElement, name: string): Promise<void> => {
  const box = within(within_).getByRole("combobox", { name: "This company is this person" });
  fireEvent.change(box, { target: { value: name.slice(0, 3) } });
  fireEvent.click(await within(within_).findByRole("option", { name, hidden: true }));
};

describe("the tax number of a company", () => {
  it("is refused at the field with the name of the company that has it, and a way to it", async () => {
    const { client } = fakeClient({
      ...companyAnswers(acme),
      "POST /api/v1/companies": () => {
        throw held("Parties.Company.TaxNumberExists", "/taxNumber");
      },
    });
    show(client, all);
    const dialog = await newCompanyDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    expect(await within(dialog).findByText("Zeta already has this tax number.")).toBeTruthy();
    expect(within(dialog).getByLabelText("Tax number").getAttribute("aria-invalid")).toBe("true");
    fireEvent.click(within(dialog).getByRole("link", { name: "Open Zeta" }));
    expect(await screen.findByRole("region", { name: /Zeta/ })).toBeTruthy();
  });

  it("keeps the text of the backend for who may not read companies", async () => {
    const { client, calls } = fakeClient({
      ...companyAnswers(acme),
      "POST /api/v1/companies": () => {
        throw held("Parties.Company.TaxNumberExists", "/taxNumber");
      },
    });
    show(client, ["Parties.Companies.Create"]);
    const dialog = await newCompanyDialog();
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    expect(await within(dialog).findByText(`It is taken: ${otherId}.`)).toBeTruthy();
    expect(calls.some((call) => call.path === "/api/v1/companies/{companyId}")).toBe(false);
  });

  it("can be listed, and the list can be limited to the companies that share one", async () => {
    const { client, calls } = fakeClient(companyAnswers({ ...acme, taxNumber: "CZ99" }));
    show(client, ["Parties.Companies.Read"]);
    expect(await screen.findByRole("cell", { name: "CZ99" })).toBeTruthy();
    const only = screen.getByRole("checkbox", { name: "Only shared tax numbers" });
    fireEvent.click(only);
    await waitFor(() => {
      expect(calls.at(-1)?.options).toMatchObject({
        filter: { status: "active", duplicateTaxNumber: "true" },
      });
    });
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => {
      expect((calls.at(-1)?.options as { filter: object }).filter).toEqual({ status: "active" });
    });
  });
});

describe("a company of a natural person", () => {
  it("is created with the person picked in the form, and a legal entity has no picker", async () => {
    const { client, calls } = fakeClient({ ...companyAnswers(sole), "POST /api/v1/companies": () => sole });
    show(client, all);
    const dialog = await newCompanyDialog();
    expect(within(dialog).queryByRole("combobox", { name: "This company is this person" })).toBeNull();
    fireEvent.change(within(dialog).getByLabelText("Kind"), { target: { value: "naturalPerson" } });
    await pick(dialog, "Mala Jana");
    expect(calls.find((call) => call.path === "/api/v1/people")?.options).toMatchObject({
      filter: { status: "active" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    await waitFor(() => {
      expect(sent(calls, "POST")[0]?.options).toMatchObject({ body: { personId: "p1" } });
    });
  });

  it("does not send a person picked before the kind was changed", async () => {
    const { client, calls } = fakeClient({ ...companyAnswers(sole), "POST /api/v1/companies": () => sole });
    show(client, all);
    const dialog = await newCompanyDialog();
    fireEvent.change(within(dialog).getByLabelText("Kind"), { target: { value: "naturalPerson" } });
    await pick(dialog, "Mala Jana");
    fireEvent.change(within(dialog).getByLabelText("Kind"), { target: { value: "legalEntity" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    await waitFor(() => {
      expect(sent(calls, "POST").length).toBe(1);
    });
    expect(Object.keys((sent(calls, "POST")[0]?.options as { body: object }).body)).not.toContain("personId");
  });

  it("has no picker for who may not read people", async () => {
    const { client } = fakeClient(companyAnswers(sole));
    show(client, ["Parties.Companies.Read", "Parties.Companies.Create", "Parties.Companies.Update"]);
    const dialog = await newCompanyDialog();
    fireEvent.change(within(dialog).getByLabelText("Kind"), { target: { value: "naturalPerson" } });
    expect(screen.queryByRole("combobox", { name: "This company is this person" })).toBeNull();
  });

  it("is linked and unlinked on its screen, which says what an erasure leaves", async () => {
    let current: Record<string, unknown> = sole;
    const { client, calls } = fakeClient({
      ...companyAnswers(sole),
      "GET /api/v1/companies/{companyId}": () => current,
      "PATCH /api/v1/companies/{companyId}": (options) => {
        current = { ...current, ...(options?.body as object), version: "v2" };
        return current;
      },
    });
    show(client, all);
    await open(sole.name);
    const note = /erasing a person will not erase this company/;
    expect(await screen.findByText(note)).toBeTruthy();
    await pick(document.body, "Mala Jana");
    expect(screen.queryByText(note)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(sent(calls, "PATCH")[0]?.options).toMatchObject({
        body: { personId: "p1" },
        headers: { "If-Match": '"v1"' },
      });
    });
    await waitFor(() => {
      expect(screen.getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled).toBe(true);
    });
    const box = screen.getByRole("combobox", { name: "This company is this person" });
    fireEvent.change(box, { target: { value: "x" } });
    fireEvent.click(await screen.findByRole("option", { name: "No person", hidden: true }));
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(sent(calls, "PATCH")[1]?.options).toMatchObject({
        body: { personId: null },
        headers: { "If-Match": '"v2"' },
      });
    });
  });

  it("cannot become a legal entity while a person is linked", async () => {
    const { client, calls } = fakeClient(companyAnswers({ ...sole, personId: "p1" }));
    show(client, all);
    await open(sole.name);
    fireEvent.change(screen.getByLabelText("Kind"), { target: { value: "legalEntity" } });
    expect(screen.getByText(/Only a natural person company can be linked/)).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled).toBe(true);
    expect(sent(calls, "PATCH").length).toBe(0);
  });

  it("names the company the person is already linked to", async () => {
    const { client } = fakeClient({
      ...companyAnswers(sole),
      "POST /api/v1/companies": () => {
        throw held("Parties.Company.PersonAlreadyLinked", "/personId");
      },
    });
    show(client, all);
    const dialog = await newCompanyDialog();
    fireEvent.change(within(dialog).getByLabelText("Kind"), { target: { value: "naturalPerson" } });
    await pick(dialog, "Mala Jana");
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    expect(await within(dialog).findByText("This person is already linked to Zeta.")).toBeTruthy();
  });

  it("is named on the person, and each erasure names the record erased with it", async () => {
    const linked = { ...jana, linkedCompanyId: "c1" };
    const { client } = fakeClient({
      ...companyAnswers({ ...sole, personId: "p1" }),
      "GET /api/v1/people": () => ({ items: [linked], nextCursor: null }),
      "GET /api/v1/people/{personId}": () => linked,
    });
    show(client, all, <PeoplePage />);
    fireEvent.click(await screen.findByRole("link", { name: "Mala Jana" }));
    expect((await screen.findByRole("link", { name: sole.name })).getAttribute("href")).toBe("/companies/c1");
    fireEvent.click(screen.getByRole("button", { name: "Erase" }));
    expect(await screen.findByText(`The company ${sole.name} is erased too.`)).toBeTruthy();
    expect(screen.getByText("Memberships of the person stay, without the position.")).toBeTruthy();
    cleanup();

    show(client, all);
    await open(sole.name, "Actions");
    fireEvent.click(await screen.findByRole("button", { name: "Erase" }));
    expect(await screen.findByText(/The person Jana Mala is erased too\./)).toBeTruthy();
  });

  it("is not named on the person for who may not read companies", async () => {
    const linked = { ...jana, linkedCompanyId: "c1" };
    const { client, calls } = fakeClient({
      "GET /api/v1/people": () => ({ items: [linked], nextCursor: null }),
      "GET /api/v1/people/{personId}": () => linked,
    });
    show(client, ["Parties.People.Read", "Parties.Erase"], <PeoplePage />);
    fireEvent.click(await screen.findByRole("link", { name: "Mala Jana" }));
    fireEvent.click(await screen.findByRole("button", { name: "Erase" }));
    expect(await screen.findByText("The company of this person is erased too.")).toBeTruthy();
    expect(calls.some((call) => call.path.startsWith("/api/v1/companies"))).toBe(false);
  });
});

describe("the further numbers of a company", () => {
  const vat = { id: "n1", type: "vat", value: "SK4455", country: "SK", label: null };
  const company = { ...acme, numbers: [vat] };
  const url = "/api/v1/companies/{companyId}/numbers";
  const country = (): HTMLElement => screen.getByRole("combobox", { name: "Country" });

  it("are added with the version and a key, with the fields their type has", async () => {
    const { client, calls } = fakeClient({ ...companyAnswers(company), [`POST ${url}`]: () => company });
    show(client, all);
    await open("Acme", "Numbers");
    expect(screen.getByRole("cell", { name: "SK4455" })).toBeTruthy();
    expect(screen.queryByLabelText("Label")).toBeNull();
    // What is required is said at the field, before anything is sent.
    fireEvent.click(screen.getByRole("button", { name: "Add a number" }));
    expect(screen.getByLabelText("Number").getAttribute("aria-invalid")).toBe("true");
    expect(country().getAttribute("aria-invalid")).toBe("true");
    expect(sent(calls, "POST").length).toBe(0);
    fireEvent.change(country(), { target: { value: "DE" } });
    fireEvent.change(screen.getByLabelText("Type"), { target: { value: "lei" } });
    expect(screen.queryByRole("combobox", { name: "Country" })).toBeNull();
    fireEvent.change(screen.getByLabelText("Number"), { target: { value: "LEI1" } });
    fireEvent.click(screen.getByRole("button", { name: "Add a number" }));
    await waitFor(() => {
      expect(sent(calls, "POST").length).toBe(1);
    });
    const options = sent(calls, "POST")[0]?.options as {
      body: object;
      headers: Record<string, string>;
    };
    expect(options.body).toEqual({ type: "lei", value: "LEI1", country: null, label: null });
    expect(options.headers["If-Match"]).toBe('"v1"');
    expect(options.headers["Idempotency-Key"]).toBeTruthy();
    await waitFor(() => {
      expect(screen.getByLabelText<HTMLInputElement>("Number").value).toBe("");
    });
    fireEvent.change(screen.getByLabelText("Type"), { target: { value: "other" } });
    expect(screen.getByLabelText("Label")).toBeTruthy();
  });

  it("show a refusal at the field, with the company that has the number", async () => {
    let code = "Parties.Company.NumberExists";
    let pointer = "/value";
    const { client } = fakeClient({
      ...companyAnswers(company),
      [`POST ${url}`]: () => {
        throw held(code, pointer);
      },
    });
    show(client, all);
    await open("Acme", "Numbers");
    fireEvent.change(country(), { target: { value: "DE" } });
    fireEvent.change(screen.getByLabelText("Number"), { target: { value: "1" } });
    fireEvent.click(screen.getByRole("button", { name: "Add a number" }));
    expect(await screen.findByText("Zeta already has this number.")).toBeTruthy();
    code = "Parties.Company.TaxNumberExists";
    fireEvent.click(screen.getByRole("button", { name: "Add a number" }));
    expect(await screen.findByText("Zeta already has this tax number.")).toBeTruthy();
    code = "Parties.Company.NumberTypeExists";
    pointer = "/type";
    fireEvent.click(screen.getByRole("button", { name: "Add a number" }));
    await waitFor(() => {
      expect(screen.getByLabelText("Type").getAttribute("aria-invalid")).toBe("true");
    });
  });

  it("are edited in place, sending what changed, and a refused change is stale with the input kept", async () => {
    let refuse = true;
    let current = company;
    const { client, calls } = fakeClient({
      ...companyAnswers(company),
      "GET /api/v1/companies/{companyId}": () => current,
      [`PATCH ${url}/{numberId}`]: () => {
        if (refuse) {
          refuse = false;
          current = { ...company, version: "v2" };
          throw problem(412, "Eolent.PreconditionFailed");
        }
        return current;
      },
    });
    show(client, all);
    await open("Acme", "Numbers");
    fireEvent.click(screen.getByRole("button", { name: "Edit VAT registration SK4455" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit the number", hidden: true });
    expect(within(dialog).getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled).toBe(true);
    fireEvent.change(within(dialog).getByLabelText("Type"), { target: { value: "gln" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    fireEvent.click(await within(dialog).findByRole("button", { name: "Load the current version" }));
    await waitFor(() => {
      expect(calls.filter((call) => call.path === "/api/v1/companies/{companyId}").length).toBe(2);
    });
    expect(within(dialog).getByLabelText<HTMLSelectElement>("Type").value).toBe("gln");
    await waitFor(() => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
      expect(sent(calls, "PATCH").length).toBe(2);
    });
    expect(sent(calls, "PATCH")[1]?.options).toMatchObject({
      path: { companyId: "c1", numberId: "n1" },
      headers: { "If-Match": '"v2"' },
    });
    expect((sent(calls, "PATCH")[1]?.options as { body: object }).body).toEqual({
      type: "gln",
      country: null,
    });
  });

  it("are removed after a question", async () => {
    const { client, calls } = fakeClient({
      ...companyAnswers(company),
      [`DELETE ${url}/{numberId}`]: () => acme,
    });
    show(client, all);
    await open("Acme", "Numbers");
    fireEvent.click(screen.getByRole("button", { name: "Remove VAT registration SK4455" }));
    const question = await screen.findByRole("dialog", { name: "Remove this number?", hidden: true });
    expect(sent(calls, "DELETE").length).toBe(0);
    fireEvent.click(within(question).getByRole("button", { name: "Remove" }));
    await waitFor(() => {
      expect(sent(calls, "DELETE")[0]?.options).toMatchObject({
        path: { companyId: "c1", numberId: "n1" },
        headers: { "If-Match": '"v1"' },
      });
    });
  });

  it("are only read by who may not change the company", async () => {
    const { client } = fakeClient(companyAnswers(company));
    show(client, ["Parties.Companies.Read"]);
    await open("Acme", "Numbers");
    expect(screen.getByRole("cell", { name: "SK4455" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Edit|Remove|Add a number/ })).toBeNull();
  });
});

describe("editing an address", () => {
  const address = {
    id: "a1",
    type: "postal",
    line1: "Long 1",
    line2: null,
    city: "Brno",
    postalCode: "60200",
    region: null,
    country: "CZ",
    isPrimary: true,
  };
  const company = { ...acme, addresses: [address] };

  it("changes the fields of that address, so it keeps its identifier", async () => {
    const { client, calls } = fakeClient({
      ...companyAnswers(company),
      "PATCH /api/v1/companies/{companyId}/addresses/{addressId}": () => company,
    });
    show(client, all);
    await open("Acme", "Addresses");
    fireEvent.click(screen.getByRole("button", { name: "Edit the address Long 1, 60200, Brno, CZ" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit the address", hidden: true });
    fireEvent.change(within(dialog).getByLabelText("City"), { target: { value: "Praha" } });
    fireEvent.change(within(dialog).getByLabelText("Postal code"), { target: { value: "" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(sent(calls, "PATCH").length).toBe(1);
    });
    expect(sent(calls, "PATCH")[0]?.options).toMatchObject({
      path: { companyId: "c1", addressId: "a1" },
      headers: { "If-Match": '"v1"' },
    });
    expect((sent(calls, "PATCH")[0]?.options as { body: object }).body).toEqual({
      city: "Praha",
      postalCode: null,
    });
    expect(sent(calls, "POST").length + sent(calls, "DELETE").length).toBe(0);
  });
});

describe("a new membership", () => {
  it("offers active people only, so an erased person gets no position", async () => {
    const { client, calls } = fakeClient({
      ...companyAnswers(acme),
      "GET /api/v1/memberships": () => ({ items: [], nextCursor: null }),
      "GET /api/v1/relationship-names": () => ({ items: [] }),
    });
    show(client, ["Parties.Memberships.Read", "Parties.Memberships.Create"], <MembershipsPage />);
    fireEvent.click(await screen.findByRole("button", { name: "New membership" }));
    await waitFor(() => {
      expect(
        calls.filter((call) => call.path === "/api/v1/people").map((call) => call.options?.filter),
      ).toContainEqual({ status: "active" });
    });
  });
});

describe("Import from Excel", () => {
  const lists = {
    "GET /api/v1/companies": () => ({ items: [acme], nextCursor: null }),
    "GET /api/v1/people": () => ({ items: [], nextCursor: null }),
  };

  it("is offered on both lists to who may import and create, and to nobody else", async () => {
    for (const [page, permission] of [
      [<CompaniesPage key="c" />, "Parties.Companies"],
      [<PeoplePage key="p" />, "Parties.People"],
    ] as const) {
      const { client } = fakeClient(lists);
      show(client, [`${permission}.Read`, `${permission}.Create`, `${permission}.Import`], page);
      fireEvent.click(await screen.findByRole("button", { name: "Import from Excel" }));
      expect(await screen.findByRole("dialog", { name: /Companies|People/, hidden: true })).toBeDefined();
      cleanup();

      show(client, [`${permission}.Read`, `${permission}.Create`], page);
      await screen.findByRole("button", { name: /^New / });
      expect(screen.queryByRole("button", { name: "Import from Excel" })).toBeNull();
      cleanup();
    }
  });

  it("sends the rows to the import of the entity, with the key of the confirmed import", async () => {
    const answer = { dryRun: false, created: 1, skipped: 0, errors: [] };
    const { client, calls } = fakeClient({
      "POST /api/v1/companies/actions/import": () => answer,
      "POST /api/v1/people/actions/import": () => answer,
    });
    for (const [hook, path, key] of [
      [useCompanyImport, "/api/v1/companies/actions/import", ["registrationNumber", "country"]],
      [usePersonImport, "/api/v1/people/actions/import", "email"],
    ] as const) {
      const { result } = renderHook(hook, {
        wrapper: ({ children }) => (
          <Wrapper client={client} permissions={all}>
            {children}
          </Wrapper>
        ),
      });
      expect(result.current.keyName).toEqual(key);
      const signal = new AbortController().signal;
      await result.current.run([{ name: "A" }], { dryRun: false, idempotencyKey: "k1", signal });
      expect(calls.at(-1)).toEqual({
        method: "POST",
        path,
        options: {
          body: { dryRun: false, rows: [{ name: "A" }] },
          headers: { "Idempotency-Key": "k1" },
          signal,
        },
      });
    }
  });
});
