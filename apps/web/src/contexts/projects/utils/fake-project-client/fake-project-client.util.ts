import type { IHttpClient } from "@jsisques/react-kit/http";
import type { IDependencies } from "@/core/dependencies/dependencies";

interface IFakeProjects {
  readonly find?: (signal?: AbortSignal) => Promise<unknown>;
}

/** The projects of the api for the specs and the stories of `projects`. */
export function fakeProjectClient({
  find = async () => ({ items: [] }),
}: IFakeProjects = {}): Pick<IDependencies, "http"> {
  return {
    http: {
      get: (_url: string, options: { signal?: AbortSignal }) =>
        find(options.signal),
    } as unknown as IHttpClient,
  };
}
