import type { IHttpClient } from "@jsisques/react-kit/http";
import type { IDependencies } from "@/core/dependencies/dependencies";
import { fakeIssueDetail } from "@/contexts/board/utils/fake-issue-detail/fake-issue-detail.util";

interface IFakeBoard {
  readonly find?: (signal?: AbortSignal) => Promise<unknown>;
  readonly move?: (body: unknown) => Promise<unknown>;
  /** The detail of the issue of this `id`. */
  readonly detail?: (id: string) => Promise<unknown>;
  readonly create?: (body: unknown) => Promise<unknown>;
  readonly edit?: (body: unknown) => Promise<unknown>;
  readonly comment?: (body: unknown) => Promise<unknown>;
  readonly repositories?: () => Promise<unknown>;
}

/** The board of the api for the specs and the stories of `board`. */
export function fakeBoardClient({
  find = async () => ({ items: [] }),
  move = async () => {},
  detail = async (id) => fakeIssueDetail({ id }),
  create = async () => ({ id: "1/issue/1", project: "api", number: 1 }),
  edit = async () => {},
  comment = async () => {},
  repositories = async () => ({ items: [] }),
}: IFakeBoard = {}): Pick<IDependencies, "http"> {
  const posts: Record<string, (body: unknown) => Promise<unknown>> = {
    "/v1/board/moves": move,
    "/v1/board/issues": create,
    "/v1/board/comments": comment,
  };
  return {
    http: {
      get: (url: string, options: { signal?: AbortSignal }) => {
        if (url === "/v1/repositories") return repositories();
        const [path, query] = url.split("?");
        return path === "/v1/board/issues/detail"
          ? detail(new URLSearchParams(query).get("id")!)
          : find(options.signal);
      },
      post: (url: string, options: { body?: unknown }) =>
        posts[url]!(options.body),
      patch: (_url: string, options: { body?: unknown }) => edit(options.body),
    } as unknown as IHttpClient,
  };
}
