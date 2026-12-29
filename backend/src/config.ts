import "dotenv/config";

function required(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (!v) throw new Error(`Missing environment variable ${name}`);
  return v;
}

export const config = {
  databaseUrl: required("DATABASE_URL", "postgres://postgres:postgres@localhost:5432/checkout"),
  port: Number(process.env.PORT ?? 4000),
  // comma-separated list of allowed frontend origins; not set = allow any origin (the API uses no cookies)
  corsOrigins: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(",").map((s) => s.trim()).filter(Boolean) : undefined,
  // managed databases (e.g. Render) require TLS; local Docker does not
  databaseSsl: process.env.DATABASE_SSL === "true",
};
