import express, { type ErrorRequestHandler } from "express";
import cors from "cors";
import { ZodError } from "zod";
import type { Db } from "./db/pool.js";
import { apiRouter } from "./routes/api.js";
import { AppError } from "./lib/errors.js";

export function createApp(db: Db, opts: { corsOrigins?: string[] } = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.use(cors({ origin: opts.corsOrigins ?? true, allowedHeaders: ["Content-Type", "Idempotency-Key"] }));
  app.use(express.json({ limit: "100kb" }));

  const api = apiRouter(db);
  app.use("/api", api);
  // on Vercel the /api prefix may already be removed by the rewrite, so the routes also work without it
  app.use("/", api);
  app.use((_req, res) => res.status(404).json({ error: { code: "not_found", message: "Not found" } }));

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof ZodError) {
      return res.status(400).json({
        error: { code: "validation_error", message: "Invalid request", details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })) },
      });
    }
    if (err instanceof AppError) {
      return res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    }
    if (err?.type === "entity.parse.failed") {
      return res.status(400).json({ error: { code: "invalid_json", message: "Request body is not valid JSON" } });
    }
    console.error(err);
    res.status(500).json({ error: { code: "internal_error", message: "Something went wrong" } });
  };
  app.use(onError);
  return app;
}
