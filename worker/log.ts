import { createMiddleware } from "hono/factory";

/**
 * Prints each request and its answer in the terminal, to follow a change from the page to the database.
 *
 * Only in `npm run dev`. The live build leaves this out, because what is sent is personal data.
 */
export const logRequests = createMiddleware(async (c, next) => {
  if (import.meta.env.MODE !== "development") return next();

  const start = performance.now();
  await next();
  const time = Math.round(performance.now() - start);
  const { pathname, search } = new URL(c.req.url);
  const sent = c.req.method === "PUT" ? ` ${await c.req.text()}` : "";
  // A refusal says why. Reading a copy leaves the answer itself for the page.
  const why = c.res.ok ? "" : ` ${await c.res.clone().text()}`;
  console.log(`${c.req.method} ${pathname}${search}${sent} -> ${c.res.status} (${time} ms)${why}`);
});
