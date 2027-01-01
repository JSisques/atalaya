import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { fakeRepositoryClient } from "@/contexts/repositories/utils/fake-repository-client/fake-repository-client.util";
import { RepositoryAction } from "./repository-action.component";

describe("RepositoryAction", () => {
  it("says that it acts, and then activates", async () => {
    const activate = vi.fn();
    const onAct = vi.fn();
    render(
      <TestProviders dependencies={fakeRepositoryClient({ activate })}>
        <RepositoryAction
          repository={{ id: "7", name: "api", active: false }}
          onAct={onAct}
        />
      </TestProviders>,
    );

    await userEvent.click(screen.getByRole("button", { name: "Activate api" }));

    expect(onAct).toHaveBeenCalledOnce();
    await waitFor(() => expect(activate).toHaveBeenCalledWith("7"));
  });
});
