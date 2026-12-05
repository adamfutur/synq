import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { initializeStorage } from "./storage";
import { setupVite, serveStatic, log } from "./vite";

const app = express();
app.use(express.json());
app.use(express.urlencoded({ extended: false }));

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
   res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      log(`${req.method} ${path} ${res.statusCode} in ${duration}ms`);
    }
  });

  next();
});

(async () => {
  await initializeStorage();
  const server = await registerRoutes(app);

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(err);
    const candidate = err.status || err.statusCode;
    const status = Number.isInteger(candidate) && candidate >= 400 && candidate < 600 ? candidate : 500;
    if (status >= 500) console.error("API request failed", { status });
    res.status(status).json({ message: status >= 500 ? "Internal Server Error" : "Invalid request" });
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // ALWAYS serve the app on the port specified in the environment variable PORT
  // Other ports are firewalled. Default to 5000 if not specified.
  // this serves both the API and the client.
  // It is the only port that is not firewalled.
  const port = parseInt(process.env.PORT || '5000', 10);
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
  });
})().catch(() => {
  console.error("Synq startup failed. Verify SESSION_SECRET, DATABASE_URL and run npm run db:migrate.");
  process.exit(1);
});
