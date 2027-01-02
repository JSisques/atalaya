import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { BoardIssueCreateForm } from "./board-issue-create-form.component";

const repository = (id: string, name: string) => ({
  id,
  name,
  url: `https://github.example/acme/${name}`,
  private: false,
  fork: false,
  pushedAt: null,
  active: true,
});
const repositories = [repository("2", "web"), repository("1", "api")];

const renderForm = (project = "") => {
  const onSubmit = vi.fn();
  render(
    <BoardIssueCreateForm
      repositories={repositories}
      project={project}
      isPending={false}
      error={null}
      onSubmit={onSubmit}
      onCancel={() => {}}
    />,
  );
  return { onSubmit, user: userEvent.setup() };
};

const field = <T extends HTMLElement = HTMLInputElement>(name: string) =>
  screen.getByRole(
    name === "Repository" || name === "Type" ? "combobox" : "textbox",
    {
      name,
    },
  ) as T;
const submit = () => screen.getByRole("button", { name: "Create issue" });

describe("BoardIssueCreateForm", () => {
  it("offers the repositories by name, with none chosen", () => {
    renderForm();

    const select = field<HTMLSelectElement>("Repository");
    expect([...select.options].map((option) => option.textContent)).toEqual([
      "Choose a repository",
      "api",
      "web",
    ]);
    expect(select.value).toBe("");
    expect(select.required).toBe(true);
    expect(
      [...field<HTMLSelectElement>("Type").options].map((o) => o.textContent),
    ).toEqual(["Feature", "Bug"]);
  });

  it.each([
    ["web", "2"],
    ["gone", ""],
  ])("preselects the project %s of the board", (project, value) => {
    renderForm(project);

    expect(field("Repository").value).toBe(value);
  });

  it("requires a repository and a title", async () => {
    const { onSubmit, user } = renderForm();
    await user.type(field("Title"), "   ");

    await user.click(submit());

    expect(screen.getAllByRole("alert").map((a) => a.textContent)).toEqual([
      "This field is required",
      "This field is required",
    ]);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it.each([
    ["Title", 257, "At most 256 characters"],
    ["Description", 65_537, "At most 65536 characters"],
  ])("limits the %s", async (name, length, message) => {
    const { onSubmit, user } = renderForm("web");
    if (name !== "Title") await user.type(field("Title"), "a");
    await user.click(field(name));
    await user.paste("a".repeat(length));

    await user.click(submit());

    expect(screen.getByRole("alert").textContent).toBe(message);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("gives what was typed, with the title trimmed", async () => {
    const { onSubmit, user } = renderForm();
    await user.selectOptions(field("Repository"), "api");
    await user.selectOptions(field("Type"), "Bug");
    await user.type(field("Title"), "  Broken  ");
    await user.type(field("Description"), "  one{Enter}two ");

    await user.click(submit());

    expect(onSubmit).toHaveBeenCalledExactlyOnceWith({
      repositoryId: "1",
      type: "bug",
      title: "Broken",
      description: "  one\ntwo ",
    });
  });
});
