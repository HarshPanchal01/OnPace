import { useEffect, useState } from "react";

type ApiState =
  | { status: "loading" }
  | { status: "ready"; message: string }
  | { status: "failed" };

export function App() {
  const [api, setApi] = useState<ApiState>({ status: "loading" });

  useEffect(() => {
    const request = new AbortController();

    async function load() {
      try {
        const response = await fetch("/api/hello", { signal: request.signal });
        if (!response.ok) throw new Error(`The API answered ${response.status}`);
        const body = (await response.json()) as { message: string };
        setApi({ status: "ready", message: body.message });
      } catch (error) {
        // The page closed before the answer arrived, so there is nothing to show.
        if (request.signal.aborted) return;
        console.error(error);
        setApi({ status: "failed" });
      }
    }

    void load();
    return () => request.abort();
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-3 p-6 text-slate-900">
      <h1 className="text-3xl font-semibold">OnPace</h1>
      <p role="status" className="text-lg text-slate-600">
        {api.status === "loading" && "Asking the API…"}
        {api.status === "ready" && api.message}
        {api.status === "failed" && "Couldn't reach the API. Refresh to try again."}
      </p>
    </main>
  );
}
