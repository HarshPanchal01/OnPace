import { Hono } from "hono";
import { requireLogin } from "./login.ts";

const app = new Hono<{ Bindings: Env }>();

// Keep this above every route, so that none can be reached without it.
app.use(requireLogin);

app.get("/api/hello", (c) => c.json({ message: "Hello from the OnPace API" }));

app.notFound((c) => c.json({ error: "There is nothing at this address" }, 404));

app.onError((error, c) => {
  // Details go to the server log. The caller only learns that something failed.
  console.error(error);
  return c.json({ error: "Something went wrong" }, 500);
});

export default app;
