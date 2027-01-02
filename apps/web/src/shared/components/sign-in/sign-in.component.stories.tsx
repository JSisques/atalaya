import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import type { Meta } from "@storybook/react-vite";
import { SignIn } from "./sign-in.component";

const problem = (status: number, code: string) =>
  new ProblemDetailsError({
    type: "about:blank",
    title: "Error",
    status,
    detail: "Any error",
    code,
  });

export default {
  component: SignIn,
  args: { onSignIn: () => {} },
} satisfies Meta<typeof SignIn>;

export function SignedOut() {
  return <SignIn onSignIn={() => {}} />;
}

export function SigningIn() {
  return <SignIn signingIn onSignIn={() => {}} />;
}

export function AccountNotAllowed() {
  return (
    <SignIn error={problem(403, "ACCOUNT_NOT_ALLOWED")} onSignIn={() => {}} />
  );
}

export function GitHubDidNotAnswer() {
  return (
    <SignIn error={problem(503, "PROVIDER_UNAVAILABLE")} onSignIn={() => {}} />
  );
}

export function NotFinished() {
  return <SignIn error={problem(401, "SIGN_IN_FAILED")} onSignIn={() => {}} />;
}

export function SessionEnded() {
  return <SignIn ended onSignIn={() => {}} />;
}
