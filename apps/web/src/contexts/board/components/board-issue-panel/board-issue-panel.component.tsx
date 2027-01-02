import { Sheet, SheetContent } from "@jsisques/ui-kit";
import { useTranslation } from "react-i18next";
import {
  BoardIssueView,
  type IBoardIssueViewProps,
} from "@/contexts/board/components/board-issue-view/board-issue-view.component";

export interface IBoardIssuePanelProps extends IBoardIssueViewProps {
  readonly onClose: () => void;
  /** Where the focus goes when it closes. */
  readonly finalFocus: () => HTMLElement | null;
}

/** The panel of an issue, beside the board, which can still be used. */
export function BoardIssuePanel({
  item,
  onMove,
  onClose,
  finalFocus,
}: IBoardIssuePanelProps) {
  const { t } = useTranslation();

  return (
    <Sheet
      open
      modal={false}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        closeLabel={t("board.issue.closePanel")}
        finalFocus={finalFocus}
        className="pt-4 pb-3 sm:max-w-none md:max-w-105 md:border-l max-md:[&>button]:size-11"
      >
        {/* Another issue has its own forms. */}
        <BoardIssueView key={item.id} item={item} onMove={onMove} />
      </SheetContent>
    </Sheet>
  );
}
