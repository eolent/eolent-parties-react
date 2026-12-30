import { createContext, use } from "react";
import type { ComponentType, ReactNode } from "react";
import { useAccess } from "@eolent/core/react";

/** What a section of another module is told about the open company. */
export interface CompanySectionProps {
  readonly companyId: string;
  /** The version of the company as loaded: it changes with every change, so a section can read again. */
  readonly version: string;
}

/** A tab of the company screen that another module brings, for example the party checks. */
export interface CompanySection {
  /** The id of the tab; prefix it with the module's name. A section with the id of a built-in tab (`details`, `addresses`, `numbers`, `hierarchy`, `actions`) or of an earlier section is left out. */
  readonly id: string;
  /** The message key of the tab's title; the module that brings the section registers its texts. */
  readonly label: string;
  /** The permission a person needs to see the tab. */
  readonly permission: string;
  readonly component: ComponentType<CompanySectionProps>;
}

// The screen's own tabs: a section cannot take their place.
const builtIn = ["details", "addresses", "numbers", "hierarchy", "actions"];

const SectionsContext = createContext<readonly CompanySection[]>([]);

/** Gives the company screen the sections of other modules; without it the screen shows its own tabs only. */
export function CompanySectionsProvider(props: {
  readonly sections: readonly CompanySection[];
  readonly children?: ReactNode;
}): ReactNode {
  return <SectionsContext value={props.sections}>{props.children}</SectionsContext>;
}

/** The sections the signed-in person may see. */
export function useCompanySections(): readonly CompanySection[] {
  const sections = use(SectionsContext);
  const access = useAccess();
  const taken = new Set(builtIn);
  return sections.filter((section) => {
    if (taken.has(section.id)) {
      return false;
    }
    taken.add(section.id);
    return access?.has(section.permission) === true;
  });
}
