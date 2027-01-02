import type { IHttpClient } from "@jsisques/react-kit/http";
import type { IDependencies } from "@/core/dependencies/dependencies";

interface IFakeBoard {
  readonly find?: (signal?: AbortSignal) => Promise<unknown>;
}

/** The board of the api for the specs and the stories of `board`. */
export function fakeBoardClient({
  find = async () => ({ items: [] }),
}: IFakeBoard = {}): Pick<IDependencies, "http"> {
  return {
    http: {
      get: (_url: string, options: { signal?: AbortSignal }) =>
        find(options.signal),
    } as unknown as IHttpClient,
  };
}
