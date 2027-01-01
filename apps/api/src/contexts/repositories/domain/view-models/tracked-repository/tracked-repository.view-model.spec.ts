import { describe, expect, it } from "vitest";
import { TrackedRepositoryViewModel } from "./tracked-repository.view-model";

describe("TrackedRepositoryViewModel", () => {
  it("has the data of the tracked repository", () => {
    const props = {
      id: "01920000-0000-7000-8000-000000000001",
      externalId: "42",
      active: true,
      createdAt: new Date(0),
      version: 1,
    };

    expect({ ...new TrackedRepositoryViewModel(props) }).toEqual(props);
  });
});
