import { describe, expect, it } from "vitest";
import { RepositoryViewModel } from "./repository.view-model";

describe("RepositoryViewModel", () => {
  it("has the data of the repository and whether it is active", () => {
    const props = {
      id: "42",
      name: "sample-app",
      url: "https://github.example/acme/sample-app",
      private: true,
      fork: false,
      pushedAt: null,
      active: false,
    };

    expect({ ...new RepositoryViewModel(props) }).toEqual(props);
  });
});
