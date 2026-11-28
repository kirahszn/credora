import { isRouteErrorResponse, useRouteError } from "react-router";

import { ButtonLink } from "../components/Button.js";
import { EmptyState } from "../components/EmptyState.js";
import { useDocumentTitle } from "../hooks/useDocumentTitle.js";
import { PageColumn } from "../layout/AppShell.js";

export function NotFound(): JSX.Element {
  useDocumentTitle("Page not found");
  return (
    <PageColumn>
      <EmptyState
        headingLevel={1}
        title="Page not found"
        description="There's no page at this address. Check the link, or start again from the home page."
        action={<ButtonLink to="/">Go to the home page</ButtonLink>}
      />
    </PageColumn>
  );
}

/** Shown when a route throws while rendering. */
export function RouteError(): JSX.Element {
  const error = useRouteError();
  useDocumentTitle("Something went wrong");
  const detail = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : "Unknown error";
  return (
    <main className="mx-auto max-w-3xl px-4 py-14">
      <EmptyState
        headingLevel={1}
        title="Something went wrong"
        description={`This page couldn't be shown (${detail}). Reload the page or go back to the start.`}
        action={<ButtonLink to="/">Go to the home page</ButtonLink>}
      />
    </main>
  );
}
