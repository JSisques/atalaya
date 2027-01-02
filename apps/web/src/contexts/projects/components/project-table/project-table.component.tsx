import {
  Badge,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@jsisques/ui-kit";
import { Fragment, type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import type { ProjectRestResponseDto } from "@/core/api/api.types";

export interface IProjectTableProps {
  readonly projects: readonly ProjectRestResponseDto[];
}

// On a narrow screen each row is a block. The roles keep what it is as a table.
const CELL = "align-top max-md:block max-md:p-0";
const LINK =
  "inline-flex min-h-9 items-center font-medium wrap-anywhere underline-offset-4 hover:underline max-md:min-h-11 max-md:min-w-11";
const DAY = 24 * 60 * 60 * 1000;

/** The day of the calendar of the user, as a number that can be subtracted. */
const calendarDay = (date: Date) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY;

interface IVersion {
  readonly label: string;
  readonly url: string;
  readonly date: string;
  readonly prerelease?: boolean;
}

export function ProjectTable({ projects }: IProjectTableProps) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set<string>());

  const toggle = (id: string) => {
    const next = new Set(open);
    if (!next.delete(id)) next.add(id);
    setOpen(next);
  };
  const ago = (iso: string) =>
    new Intl.RelativeTimeFormat(i18n.resolvedLanguage, {
      numeric: "auto",
    }).format(calendarDay(new Date(iso)) - calendarDay(new Date()), "day");
  const shortDate = (iso: string) => {
    const date = new Date(iso);
    const thisYear = date.getFullYear() === new Date().getFullYear();
    return date.toLocaleDateString(i18n.resolvedLanguage, {
      month: "short",
      day: "numeric",
      ...(!thisYear && { year: "numeric" }),
    });
  };
  const link = (label: ReactNode, url: string) => (
    <a href={url} target="_blank" rel="noopener noreferrer" className={LINK}>
      {label}
    </a>
  );

  const versions = (
    project: string,
    kind: "releases" | "tags",
    items: readonly IVersion[],
  ) => (
    <section aria-label={t(`projects.list.${kind}.label`, { project })}>
      <h2 className="mb-2 text-sm font-semibold">
        {t(`projects.list.${kind}.title`)}
      </h2>
      {items.length === 0 ? (
        <p className="text-muted-foreground">
          {t(`projects.list.${kind}.empty`)}
        </p>
      ) : (
        <ul className="max-h-60 max-w-sm overflow-y-auto px-1">
          {items.map((item) => (
            <li
              // A release published again with its tag is another one.
              key={`${item.label} ${item.date}`}
              className="flex items-center justify-between gap-4 border-t first:border-t-0"
            >
              <span className="flex min-w-0 flex-wrap items-center gap-x-2">
                {link(item.label, item.url)}
                {item.prerelease && (
                  <Badge variant="secondary">
                    {t("projects.list.prerelease")}
                  </Badge>
                )}
              </span>
              <time
                dateTime={item.date}
                className="text-sm whitespace-nowrap text-muted-foreground"
              >
                {shortDate(item.date)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <Table
      role="table"
      aria-label={t("projects.list.title")}
      className="max-md:block md:table-fixed"
    >
      <TableHeader role="rowgroup" className="max-md:sr-only">
        <TableRow role="row">
          <TableHead role="columnheader" className="md:w-1/3">
            {t("projects.list.columns.name")}
          </TableHead>
          <TableHead role="columnheader">
            {t("projects.list.columns.currentVersion")}
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody role="rowgroup" className="max-md:block">
        {projects.map(({ id, name, currentVersion, releases, tags }) => {
          const expanded = open.has(id);
          const detail = `project-detail-${id}`;
          return (
            <Fragment key={id}>
              <TableRow role="row" className="max-md:block max-md:py-3">
                <TableHead
                  role="rowheader"
                  scope="row"
                  className={`h-auto py-2.5 ${CELL}`}
                >
                  <Button
                    variant="ghost"
                    className="-ml-2 h-auto min-h-9 justify-start gap-2 px-2 text-left font-semibold wrap-anywhere whitespace-normal max-md:min-h-11"
                    aria-expanded={expanded}
                    aria-controls={detail}
                    onClick={() => toggle(id)}
                  >
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className={`size-4 shrink-0 transition-transform motion-reduce:transition-none ${expanded ? "rotate-90" : ""}`}
                    >
                      <path d="m9 6 6 6-6 6" />
                    </svg>
                    {name}
                  </Button>
                </TableHead>
                <TableCell role="cell" className={CELL}>
                  <span
                    aria-hidden="true"
                    className="block text-xs text-muted-foreground md:hidden"
                  >
                    {t("projects.list.columns.currentVersion")}
                  </span>
                  {currentVersion ? (
                    <>
                      {link(currentVersion.tag, currentVersion.url)}
                      <time
                        dateTime={currentVersion.date}
                        className="block text-sm text-muted-foreground"
                      >
                        {ago(currentVersion.date)}
                      </time>
                    </>
                  ) : (
                    <span className="inline-flex min-h-9 items-center text-muted-foreground">
                      {t("projects.list.noVersion")}
                    </span>
                  )}
                </TableCell>
              </TableRow>
              <TableRow
                role="row"
                id={detail}
                hidden={!expanded}
                className="max-md:block"
              >
                <TableCell
                  role="cell"
                  colSpan={2}
                  className="pb-6 max-md:block max-md:px-0 md:pl-8"
                >
                  {expanded && (
                    <div className="grid gap-5 md:grid-cols-2 md:gap-8">
                      {versions(
                        name,
                        "releases",
                        releases.map((release) => ({
                          label: release.tag,
                          url: release.url,
                          date: release.publishedAt,
                          prerelease: release.prerelease,
                        })),
                      )}
                      {versions(
                        name,
                        "tags",
                        tags.map((tag) => ({
                          label: tag.name,
                          url: tag.url,
                          date: tag.taggedAt,
                        })),
                      )}
                    </div>
                  )}
                </TableCell>
              </TableRow>
            </Fragment>
          );
        })}
      </TableBody>
    </Table>
  );
}
