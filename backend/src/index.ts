// Entry point for Vercel (the Express app as a serverless function). Locally, src/server.ts is used.
import { config } from "./config.js";
import { pool } from "./db/pool.js";
import { createApp } from "./app.js";

export default createApp(pool, { corsOrigins: config.corsOrigins });
