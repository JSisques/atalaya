import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { RepositoryTable } from "./repository-table.component";

describe("RepositoryTable", () => {
  it("names its columns and each action", async () => {
    render(
      <TestProviders>
        <RepositoryTable
          repositories={[
            {
              id: "1",
              name: "api",
              url: "https://github.example/acme/api",
              private: true,
              fork: false,
              pushedAt: null,
              active: false,
            },
          ]}
          onAct={() => {}}
        />
      </TestProviders>,
    );

    for (const name of ["Repository", "Status", "Last push", "Action"]) {
      expect(screen.getByRole("columnheader", { name })).toBeDefined();
    }
    expect(screen.getByRole("rowheader", { name: "api" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Activate api" })).toBeDefined();
  });
});
