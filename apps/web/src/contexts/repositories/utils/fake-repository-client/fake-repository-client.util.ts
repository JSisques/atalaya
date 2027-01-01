import type { IHttpClient } from "@jsisques/react-kit/http";
import type { IDependencies } from "@/core/dependencies/dependencies";

interface IFakeRepositories {
  readonly find?: (signal?: AbortSignal) => Promise<unknown>;
  readonly activate?: (id: string) => unknown;
  readonly deactivate?: (id: string) => unknown;
}

const idOf = (url: string) => decodeURIComponent(url.split("/").at(-2)!);

/** The repositories of the api for the specs and the stories of `repositories`. */
export function fakeRepositoryClient({
  find = async () => ({ items: [] }),
  activate = async () => {},
  deactivate = async () => {},
}: IFakeRepositories = {}): Pick<IDependencies, "http"> {
  return {
    http: {
      get: (_url: string, options: { signal?: AbortSignal }) =>
        find(options.signal),
      put: async (url: string) => activate(idOf(url)),
      delete: async (url: string) => deactivate(idOf(url)),
    } as unknown as IHttpClient,
  };
}
