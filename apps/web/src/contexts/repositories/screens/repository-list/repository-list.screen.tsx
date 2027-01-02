import { translateError } from "@jsisques/react-kit/i18n";
import {
  Alert,
  Button,
  buttonVariants,
  Empty,
  Input,
  Pagination,
  Skeleton,
} from "@jsisques/ui-kit";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ErrorMessage } from "@/shared/components/error-message/error-message.component";
import type { RepositoryRestResponseDto } from "@/core/api/api.types";
import { RepositoryTable } from "@/contexts/repositories/components/repository-table/repository-table.component";
import { useRepositoryList } from "@/contexts/repositories/hooks/use-repository-list/use-repository-list.hook";

const PAGE_SIZE = 20;
const FILTERS = ["all", "active", "pending"] as const;
// Where the user chooses the repositories of the App, and connects it again.
const INSTALLATIONS_URL = "https://github.com/settings/installations";

type Filter = (typeof FILTERS)[number];

const inFilter = (filter: Filter, { active }: RepositoryRestResponseDto) =>
  filter === "all" || active === (filter === "active");

export function RepositoryListScreen() {
  const { t } = useTranslation();
  const { data, error, refetch } = useRepositoryList();
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  // The order of when a repository was activated or deactivated, so its row
  // stays where it was pressed.
  const [held, setHeld] = useState<readonly string[]>();
  const searchInput = useRef<HTMLInputElement>(null);

  const repositories = data?.items ?? [];
  const byId = new Map(repositories.map((item) => [item.id, item]));
  const shown = held
    ? held.flatMap((id) => byId.get(id) ?? [])
    : repositories
        .filter(
          (item) =>
            inFilter(filter, item) &&
            item.name.toLowerCase().includes(search.trim().toLowerCase()),
        )
        // Active first. The sort is stable: the API gives the newest push first.
        .sort((a, b) => Number(b.active) - Number(a.active));
  const totalPages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  const current = Math.min(page, totalPages);

  const show = (next: { filter?: Filter; search?: string; page?: number }) => {
    setFilter(next.filter ?? filter);
    setSearch(next.search ?? search);
    setPage(next.page ?? 1);
    setHeld(undefined);
  };

  const body = () => {
    if (error?.code === "GITHUB_APP_NOT_CONNECTED") {
      return (
        <Alert
          role="alert"
          variant="destructive"
          title={translateError(t, error)}
          description={t("repositories.list.notConnected.description")}
          action={
            <div className="flex flex-wrap gap-2">
              <a
                href={INSTALLATIONS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonVariants({ className: "max-md:h-11" })}
              >
                {t("repositories.list.notConnected.connect")}
              </a>
              <Button
                variant="outline"
                className="max-md:h-11"
                onClick={() => void refetch()}
              >
                {t("errorMessage.retry")}
              </Button>
            </div>
          }
        />
      );
    }
    if (error) {
      return <ErrorMessage error={error} onRetry={() => void refetch()} />;
    }
    if (!data) {
      return (
        <div
          role="status"
          aria-label={t("repositories.list.loading")}
          className="flex flex-col gap-3"
        >
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-10" />
          ))}
        </div>
      );
    }

    const count = (value: Filter) =>
      repositories.filter((item) => inFilter(value, item)).length;

    return (
      <>
        {repositories.length > 0 && count("active") === 0 && (
          <Alert
            title={t("repositories.list.firstVisit.title")}
            description={t("repositories.list.firstVisit.description")}
          />
        )}
        <p className="text-sm text-muted-foreground">
          {t("repositories.list.visible")}{" "}
          <a
            href={INSTALLATIONS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-foreground underline underline-offset-4 max-md:inline-flex max-md:min-h-11 max-md:items-center"
          >
            {t("repositories.list.choose")}
          </a>
        </p>
        <div className="flex flex-wrap items-end justify-between gap-2 border-b">
          <fieldset className="max-md:w-full">
            <legend className="sr-only">
              {t("repositories.list.filter.label")}
            </legend>
            <div className="flex gap-1">
              {FILTERS.map((value) => (
                <label
                  key={value}
                  className="flex min-h-11 cursor-pointer items-center justify-center gap-1.5 border-b-2 border-transparent px-3 text-sm font-medium text-muted-foreground hover:text-foreground has-checked:border-primary has-checked:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring max-md:flex-1"
                >
                  <input
                    type="radio"
                    name="repository-filter"
                    className="sr-only"
                    checked={filter === value}
                    onChange={() => show({ filter: value })}
                  />
                  {t(`repositories.list.filter.${value}`)}{" "}
                  <span className="font-normal tabular-nums">
                    {count(value)}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <Input
            ref={searchInput}
            type="search"
            className="mb-2 max-md:h-11 md:w-64"
            aria-label={t("repositories.list.search.label")}
            placeholder={t("repositories.list.search.placeholder")}
            value={search}
            onChange={(event) => show({ search: event.target.value })}
          />
        </div>
        {shown.length === 0 ? (
          <Empty
            title={
              search
                ? t("repositories.list.empty.search", { search })
                : t("repositories.list.empty.none")
            }
            description={
              (search || filter !== "all") && t("repositories.list.empty.hint")
            }
            action={
              (search || filter !== "all") && (
                <Button
                  variant="outline"
                  className="max-md:h-11"
                  onClick={() => {
                    show({ filter: "all", search: "" });
                    searchInput.current?.focus();
                  }}
                >
                  {t("repositories.list.empty.clear")}
                </Button>
              )
            }
          />
        ) : (
          <RepositoryTable
            repositories={shown.slice(
              (current - 1) * PAGE_SIZE,
              current * PAGE_SIZE,
            )}
            onAct={() => setHeld(shown.map(({ id }) => id))}
          />
        )}
        {totalPages > 1 && (
          <Pagination
            className="max-md:[&_button]:h-11 max-md:[&_button]:min-w-10"
            page={{
              page: current,
              totalPages,
              hasPrevious: current > 1,
              hasNext: current < totalPages,
            }}
            list={{ setPage: (value) => show({ page: value }) }}
            labels={{
              nav: t("repositories.list.pages.name"),
              previous: t("repositories.list.pages.previous"),
              next: t("repositories.list.pages.next"),
              status: (page, total) =>
                t("repositories.list.pages.status", { page, total }),
              page: (page) => t("repositories.list.pages.page", { page }),
            }}
          />
        )}
      </>
    );
  };

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
      <h1 className="text-2xl font-semibold">
        {t("repositories.list.settings")}
      </h1>
      <h2 className="text-lg font-semibold">{t("repositories.list.title")}</h2>
      <p className="text-sm text-muted-foreground">
        {t("repositories.list.intro")}
      </p>
      {body()}
    </div>
  );
}
