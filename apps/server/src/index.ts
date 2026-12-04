import express from "express";
import cors from "cors";
import { config } from "./config.js";
import { api } from "./routes.js";

const app = express();
app.use(cors({ origin: config.corsOrigin.split(",").map(x => x.trim()), credentials: false }));
app.use(express.json({ limit: "1mb" }));
app.get("/health", (_req, res) => res.json({ ok: true, service: "ai-council-api", timestamp: new Date().toISOString() }));
app.use("/api", api);
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const message = err instanceof Error ? err.message : "Unexpected server error.";
  const isValidation = err instanceof Error && err.name === "ZodError";
  res.status(isValidation ? 400 : 500).json({ error: message });
});
app.listen(config.port, () => console.log(`AI Council API listening on ${config.port}`));
