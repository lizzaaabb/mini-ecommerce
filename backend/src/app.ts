// Entry point for Vercel: the Express app with the real database, as a serverless function.
// Locally, src/server.ts starts the same app with app.listen().
import { config } from "./config.js";
import { pool } from "./db/pool.js";
import { createApp } from "./http.js";

export default createApp(pool, { corsOrigins: config.corsOrigins });
