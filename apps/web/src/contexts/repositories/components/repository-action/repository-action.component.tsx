import { translateError } from "@jsisques/react-kit/i18n";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  Button,
} from "@jsisques/ui-kit";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { RepositoryRestResponseDto } from "@/core/api/api.types";
import { useRepositoryActivation } from "@/contexts/repositories/hooks/use-repository-activation/use-repository-activation.hook";

export interface IRepositoryActionProps {
  readonly repository: Pick<
    RepositoryRestResponseDto,
    "id" | "name" | "active"
  >;
  /** Runs before the change is sent. */
  readonly onAct: () => void;
}

/** The button that activates a repository, or deactivates it after a question. */
export function RepositoryAction({
  repository: { id, name, active },
  onAct,
}: IRepositoryActionProps) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);
  const { mutate, isPending, error } = useRepositoryActivation();

  const send = (next: boolean) => {
    onAct();
    mutate({ id, active: next });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      {/* The same button for both, so it keeps the focus. */}
      <Button
        variant="outline"
        size="sm"
        className="max-md:h-11"
        loading={isPending}
        aria-label={t(
          `repositories.action.${active ? "deactivate" : "activate"}Name`,
          { name },
        )}
        onClick={() => (active ? setAsking(true) : send(true))}
      >
        {t(`repositories.action.${active ? "deactivate" : "activate"}`)}
      </Button>
      {error && (
        <p role="alert" className="text-right text-xs text-destructive">
          {translateError(t, error)}
        </p>
      )}
      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent>
          <AlertDialogTitle>
            {t("repositories.deactivate.title", { name })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t("repositories.deactivate.description")}
          </AlertDialogDescription>
          <div className="flex flex-wrap justify-end gap-2">
            <AlertDialogClose
              render={<Button variant="outline" className="max-md:h-11" />}
            >
              {t("repositories.deactivate.cancel")}
            </AlertDialogClose>
            <Button
              className="max-md:h-11"
              onClick={() => {
                setAsking(false);
                send(false);
              }}
            >
              {t("repositories.deactivate.confirm")}
            </Button>
          </div>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
