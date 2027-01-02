import { buttonVariants, Empty, Skeleton } from "@jsisques/ui-kit";
import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { ErrorMessage } from "@/shared/components/error-message/error-message.component";
import { ProjectTable } from "@/contexts/projects/components/project-table/project-table.component";
import { useProjectList } from "@/contexts/projects/hooks/use-project-list/use-project-list.hook";

export function ProjectListScreen() {
  const { t } = useTranslation();
  const { data, error, refetch } = useProjectList();

  const body = () => {
    if (error) {
      return <ErrorMessage error={error} onRetry={() => void refetch()} />;
    }
    if (!data) {
      return (
        <div
          role="status"
          aria-label={t("projects.list.loading")}
          className="flex flex-col gap-3"
        >
          {Array.from({ length: 6 }, (_, index) => (
            <Skeleton key={index} className="h-10" />
          ))}
        </div>
      );
    }
    if (data.items.length === 0) {
      return (
        <Empty
          title={t("projects.list.empty.title")}
          description={t("projects.list.empty.description")}
          action={
            <Link
              to="/settings/repositories"
              className={buttonVariants({
                variant: "outline",
                className: "max-md:h-11",
              })}
            >
              {t("projects.list.empty.action")}
            </Link>
          }
        />
      );
    }
    return <ProjectTable projects={data.items} />;
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h1 className="text-lg font-semibold">{t("projects.list.title")}</h1>
        <p className="text-sm text-muted-foreground">
          {t("projects.list.lead")}
        </p>
      </div>
      {body()}
    </div>
  );
}
