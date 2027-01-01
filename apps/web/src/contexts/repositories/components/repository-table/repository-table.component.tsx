import {
  Badge,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@jsisques/ui-kit";
import { useTranslation } from "react-i18next";
import type { RepositoryRestResponseDto } from "@/core/api/api.types";
import { RepositoryAction } from "@/contexts/repositories/components/repository-action/repository-action.component";

export interface IRepositoryTableProps {
  readonly repositories: readonly RepositoryRestResponseDto[];
  /** Runs before a repository is activated or deactivated. */
  readonly onAct: () => void;
}

// On a narrow screen each row is a block. The roles keep what it is as a table.
const CELL = "max-md:p-0";
const WIDE_CELL = `${CELL} max-md:col-span-2`;

export function RepositoryTable({
  repositories,
  onAct,
}: IRepositoryTableProps) {
  const { t, i18n } = useTranslation();
  const day = (iso: string) => {
    const date = new Date(iso);
    const thisYear = date.getFullYear() === new Date().getFullYear();
    return date.toLocaleDateString(i18n.resolvedLanguage, {
      month: "short",
      day: "numeric",
      ...(!thisYear && { year: "numeric" }),
    });
  };

  return (
    <Table
      role="table"
      aria-label={t("repositories.list.title")}
      className="max-md:block md:table-fixed"
    >
      <TableHeader role="rowgroup" className="max-md:sr-only">
        <TableRow role="row">
          <TableHead role="columnheader" className="md:w-2/5">
            {t("repositories.list.columns.name")}
          </TableHead>
          <TableHead role="columnheader">
            {t("repositories.list.columns.status")}
          </TableHead>
          <TableHead role="columnheader">
            {t("repositories.list.columns.pushedAt")}
          </TableHead>
          <TableHead role="columnheader" className="md:w-36">
            <span className="sr-only">
              {t("repositories.list.columns.action")}
            </span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody role="rowgroup" className="max-md:block">
        {repositories.map((repository) => (
          <TableRow
            role="row"
            key={repository.id}
            className="max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto] max-md:gap-x-2 max-md:gap-y-1 max-md:py-3"
          >
            <TableHead
              role="rowheader"
              scope="row"
              className={`h-auto py-2.5 wrap-anywhere ${WIDE_CELL}`}
            >
              <a
                href={repository.url}
                target="_blank"
                rel="noopener noreferrer"
                className="underline-offset-4 hover:underline max-md:inline-flex max-md:min-h-11 max-md:items-center"
              >
                {repository.name}
              </a>
              {repository.fork && (
                <Badge variant="secondary" className="ml-2">
                  {t("repositories.list.fork")}
                </Badge>
              )}
            </TableHead>
            <TableCell role="cell" className={WIDE_CELL}>
              <span
                className={
                  repository.active ? undefined : "text-muted-foreground"
                }
              >
                {t(
                  `repositories.list.status.${repository.active ? "active" : "pending"}`,
                )}
              </span>
            </TableCell>
            <TableCell
              role="cell"
              className={`max-md:self-center max-md:text-muted-foreground ${CELL}`}
            >
              <span aria-hidden="true" className="md:hidden">
                {t("repositories.list.columns.pushedAt")}{" "}
              </span>
              <span>
                {repository.pushedAt ? day(repository.pushedAt) : "—"}
              </span>
            </TableCell>
            <TableCell role="cell" className={`text-right ${CELL}`}>
              <RepositoryAction repository={repository} onAct={onAct} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
