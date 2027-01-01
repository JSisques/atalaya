import type { SessionState } from "@jsisques/react-kit/session";
import { createStore } from "zustand/vanilla";
import type { IActivity, IAppSession } from "@/core/session/app-session";

export interface IFakeSession {
  readonly status?: SessionState["status"];
  readonly activity?: IActivity;
  readonly signIn?: () => Promise<void>;
  readonly signOut?: () => Promise<void>;
}

/** A session for the specs and the stories, signed in unless it says so. */
export function fakeSession({
  status = "signed-in",
  activity = {},
  signIn = async () => {},
  signOut = async () => {},
}: IFakeSession = {}): IAppSession {
  const state = (
    status === "signed-in"
      ? { status, accessToken: "token" }
      : { status, accessToken: null }
  ) as SessionState;

  return {
    store: createStore<SessionState>(() => state),
    activity: createStore<IActivity>(() => activity),
    start: async () => {},
    refresh: async () => status === "signed-in",
    signIn,
    signOut,
  };
}
