import { config } from "./config.js";
import { pool } from "./db/pool.js";
import { createApp } from "./http.js";

const app = createApp(pool, { corsOrigins: config.corsOrigins });
const server = app.listen(config.port, () => console.log(`API listening on http://localhost:${config.port}`));

function shutdown() {
  server.close(() => pool.end().then(() => process.exit(0)));
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
