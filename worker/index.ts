import { Hono } from "hono";

const app = new Hono();

app.get("/api/hello", (c) => c.json({ message: "Hello from the OnPace API" }));

app.notFound((c) => c.json({ error: "There is nothing at this address" }, 404));

app.onError((error, c) => {
  // Details go to the server log. The caller only learns that something failed.
  console.error(error);
  return c.json({ error: "Something went wrong" }, 500);
});

export default app;
