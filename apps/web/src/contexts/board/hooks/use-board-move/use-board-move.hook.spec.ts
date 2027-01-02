import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import {
  act,
  cleanup,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import i18n from "i18next";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { BoardItemRestResponseDto } from "@/core/api/api.types";
import { TestProviders } from "@/core/testing/test-providers";
import { useBoard } from "@/contexts/board/hooks/use-board/use-board.hook";
import { fakeBoardClient } from "@/contexts/board/utils/fake-board-client/fake-board-client.util";
import { useBoardMove } from "./use-board-move.hook";

const item = (
  number: number,
  changes: Partial<BoardItemRestResponseDto> = {},
): BoardItemRestResponseDto => ({
  id: String(number),
  type: "issue",
  project: "api",
  number,
  title: `Issue ${number}`,
  url: `https://github.example/acme/api/issues/${number}`,
  column: "in-progress",
  status: "In progress",
  closeReason: null,
  draft: false,
  pullRequests: [],
  ...changes,
});

const problem = (code: string, status: number) =>
  new ProblemDetailsError({
    type: "about:blank",
    title: "Error",
    status,
    detail: "boom",
    code,
  });

/** Each move waits until the test answers it. */
async function setup(items = [item(1), item(2)]) {
  const calls: { resolve: () => void; reject: (error: Error) => void }[] = [];
  const find = vi.fn(async () => ({ items }));
  const move = vi.fn(
    () =>
      new Promise<void>((resolve, reject) => calls.push({ resolve, reject })),
  );
  const dependencies = fakeBoardClient({ find, move });
  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(TestProviders, { dependencies, children });
  const { result } = renderHook(
    () => ({ board: useBoard(), command: useBoardMove() }),
    { wrapper },
  );
  await waitFor(() => expect(result.current.board.data).toBeDefined());
  const card = (id: string) =>
    result.current.board.data!.items.find((each) => each.id === id)!;
  const start = async (
    id: string,
    column: BoardItemRestResponseDto["column"],
  ) => {
    act(() => result.current.command.mutate({ item: card(id), column }));
    await waitFor(() => expect(card(id).column).toBe(column));
  };
  const sent = (index: number) =>
    waitFor(() => expect(calls[index]).toBeDefined());
  const accept = async (index: number) => {
    await sent(index);
    await act(async () => calls[index]!.resolve());
  };
  const reject = async (
    index: number,
    error = problem("GITHUB_MOVE_FAILED", 503),
  ) => {
    await sent(index);
    await act(async () => calls[index]!.reject(error));
  };
  return { find, move, card, start, accept, reject };
}

describe("useBoardMove", () => {
  it.each([
    ["done", "In progress", "completed"],
    ["backlog", "Backlog", null],
    ["in-review", "In progress", null],
  ] as const)(
    "moves the card to %s before the api answers",
    async (column, status, closeReason) => {
      const { move, card, start } = await setup();

      await start("1", column);

      expect(move).toHaveBeenCalledWith({ id: "1", column });
      expect(card("1")).toEqual(item(1, { column, status, closeReason }));
      expect(card("2")).toEqual(item(2));
    },
  );

  it("removes the close reason of a card that leaves Done", async () => {
    const { card, start } = await setup([
      item(1, { column: "done", closeReason: "completed" }),
    ]);

    await start("1", "in-review");

    expect(card("1").closeReason).toBeNull();
  });

  it("says where the card went, and reads the board again", async () => {
    const { find, start, accept } = await setup();
    await start("1", "done");
    expect(find).toHaveBeenCalledTimes(1);

    await accept(0);

    expect(await screen.findByText("Moved to Done")).toBeDefined();
    expect(screen.getByText("api #1")).toBeDefined();
    await waitFor(() => expect(find).toHaveBeenCalledTimes(2));
  });

  it("reads the board again only after the last move on the way", async () => {
    const { find, card, start, accept, reject } = await setup();
    await start("1", "done");
    await start("2", "backlog");

    await reject(0);

    // Only the failed one goes back.
    await waitFor(() => expect(card("1")).toEqual(item(1)));
    expect(card("2").column).toBe("backlog");
    expect(find).toHaveBeenCalledTimes(1);
    await accept(1);
    await waitFor(() => expect(find).toHaveBeenCalledTimes(2));
  });

  it("sends the moves one after another, in their order", async () => {
    const { move, start, accept } = await setup();
    await start("1", "in-review");
    await start("1", "done");
    expect(move).toHaveBeenCalledTimes(1);

    await accept(0);

    await waitFor(() =>
      expect(move.mock.calls).toEqual([
        [{ id: "1", column: "in-review" }],
        [{ id: "1", column: "done" }],
      ]),
    );
  });

  it("keeps a later move of the same card when an earlier one fails", async () => {
    const { card, start, reject } = await setup();
    await start("1", "in-review");
    await start("1", "done");

    await reject(0);

    expect(card("1").column).toBe("done");
  });

  it.each([
    ["it was", "reject", item(1)],
    [
      "the last move took it",
      "accept",
      item(1, { column: "backlog", status: "Backlog" }),
    ],
  ] as const)(
    "puts a card back where %s when its last move fails",
    async (_, first, expected) => {
      const answers = await setup();
      const { find, card, start, reject } = answers;
      // The board that is read again does not hide where it goes back.
      find.mockImplementation(() => new Promise(() => {}));
      await start("1", "backlog");
      await start("1", "done");

      await answers[first](0);
      await reject(1);

      await waitFor(() => expect(card("1")).toEqual(expected));
      const stays = document.body.textContent.match(/stays in [A-Z][a-z ]+/g);
      expect(new Set(stays)).toEqual(
        new Set([`stays in ${first === "reject" ? "In progress" : "Backlog"}`]),
      );
    },
  );

  it.each([
    [
      "GITHUB_SIGN_IN_REQUIRED",
      403,
      "Sign out and sign in again, so that Atalaya can write to GitHub as you.",
      "Cierra sesión y vuelve a entrar para que Atalaya pueda escribir en GitHub en tu nombre.",
    ],
    [
      "GITHUB_MOVE_REJECTED",
      422,
      "GitHub does not allow this change.",
      "GitHub no permite este cambio.",
    ],
    [
      "GITHUB_MOVE_FAILED",
      503,
      "GitHub does not answer. Try again later.",
      "GitHub no responde. Inténtalo más tarde.",
    ],
    [
      "BOARD_ITEM_NOT_FOUND",
      404,
      "This issue is no longer on the board.",
      "Esta issue ya no está en el tablero.",
    ],
  ])("announces why a move failed: %s", async (code, status, en, es) => {
    for (const [language, title, text] of [
      [
        "en",
        "GitHub did not accept the change",
        `${en} api #1 stays in In progress.`,
      ],
      ["es", "GitHub no aceptó el cambio", `${es} api #1 sigue en En curso.`],
    ] as const) {
      await i18n.changeLanguage(language);
      const { start, reject } = await setup();
      await start("1", "done");

      await reject(0, problem(code, status));

      await waitFor(() =>
        expect(screen.getByRole("alert").textContent).toContain(text),
      );
      expect(screen.getByRole("alert").textContent).toContain(title);
      cleanup();
    }
  });
});
