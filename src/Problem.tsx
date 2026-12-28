import { Button } from "@/components/ui/button";
import type { ApiError } from "./api.ts";

/** Shown when a month couldn't be loaded. */
export function Problem({ problem, stale, onRetry }: { problem: ApiError; stale: boolean; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 rounded-xl border border-destructive/40 p-4">
      <p>
        {problem.message}
        {stale && " This page may be out of date."}
      </p>
      {problem.code === "signed-out" ? (
        <SignInAgain />
      ) : (
        <Button variant="outline" size="lg" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}

/** Loading the page again goes through Cloudflare Access, which shows its login. */
export function SignInAgain() {
  return (
    <Button size="lg" onClick={() => location.reload()}>
      Sign in again
    </Button>
  );
}

/** Shown inside a form or panel when it couldn't load or save. */
export function FormProblem({ problem }: { problem: ApiError }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-3 text-base text-destructive">
      <p>{problem.message}</p>
      {problem.code === "signed-out" && <SignInAgain />}
    </div>
  );
}
