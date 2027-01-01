import { describe, expect, it } from "vitest";
import { TrackedRepositoryViewModel } from "./tracked-repository.view-model";

describe("TrackedRepositoryViewModel", () => {
  it("has the data of the tracked repository", () => {
    const props = { id: 42, active: true, createdAt: new Date(0), version: 1 };

    expect({ ...new TrackedRepositoryViewModel(props) }).toEqual(props);
  });
});
