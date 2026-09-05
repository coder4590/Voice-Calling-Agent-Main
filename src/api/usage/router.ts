import { Router } from "express";
import {
  requireAuthentication,
  requireOrganizationAccess,
  type AuthenticatedRequest,
} from "../auth/middleware";
import {
  getOrganizationUsageSummary,
  getUsageByAgent,
  getUsageByProvider,
  getUsageByMetric,
  listUsageEvents,
} from "../../control-plane/usage/service";

export const usageRouter = Router();

function parseDate(
  value: unknown,
  fallback: Date,
): Date {
  if (typeof value !== "string") {
    return fallback;
  }

  const parsed = new Date(value);

  return Number.isNaN(parsed.getTime())
    ? fallback
    : parsed;
}

usageRouter.get(
  "/",
  requireAuthentication,
  requireOrganizationAccess,
  async (
    req: AuthenticatedRequest,
    res,
  ) => {
    try {
      const now = new Date();

      const defaultFrom =
        new Date(
          now.getTime() -
            30 *
              24 *
              60 *
              60 *
              1000,
        );

      const from = parseDate(
        req.query.from,
        defaultFrom,
      );

      const to = parseDate(
        req.query.to,
        now,
      );

      if (from >= to) {
        res.status(400).json({
          error: "invalid_period",
          message:
            "Usage 'from' must be earlier than 'to'.",
        });
        return;
      }

      const [
        summary,
        byAgent,
        byProvider,
        byMetric,
        events,
      ] = await Promise.all([
        getOrganizationUsageSummary(
          req.organization!.id,
          from,
          to,
        ),
        getUsageByAgent(
          req.organization!.id,
          from,
          to,
        ),
        getUsageByProvider(
          req.organization!.id,
          from,
          to,
        ),
        getUsageByMetric(
          req.organization!.id,
          from,
          to,
        ),
        listUsageEvents(
          req.organization!.id,
          {
            from,
            to,
            limit: 100,
          },
        ),
      ]);

      res.json({
        from: from.toISOString(),
        to: to.toISOString(),
        summary,
        byAgent,
        byProvider,
        byMetric,
        events,
      });
    } catch (cause) {
      console.error(
        "Failed to load organization usage:",
        cause,
      );

      res.status(500).json({
        error: "usage_failed",
        message:
          "Failed to load organization usage.",
      });
    }
  },
);
