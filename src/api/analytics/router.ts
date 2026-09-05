import { Router } from "express";
import {
  requireAuthentication,
  requireOrganizationAccess,
  type AuthenticatedRequest,
} from "../auth/middleware";
import { getOrganizationAnalytics } from "../../control-plane/analytics/service";

export const analyticsRouter = Router();

analyticsRouter.get(
  "/",
  requireAuthentication,
  requireOrganizationAccess,
  async (req: AuthenticatedRequest, res) => {
    try {
      const now = new Date();

      const fromParam =
        typeof req.query.from === "string"
          ? req.query.from
          : null;

      const toParam =
        typeof req.query.to === "string"
          ? req.query.to
          : null;

      const to = toParam
        ? new Date(toParam)
        : now;

      const from = fromParam
        ? new Date(fromParam)
        : new Date(
            to.getTime() -
              7 * 24 * 60 * 60 * 1000,
          );

      if (
        Number.isNaN(from.getTime()) ||
        Number.isNaN(to.getTime())
      ) {
        res.status(400).json({
          error: "invalid_period",
          message:
            "Analytics period must contain valid from/to dates.",
        });
        return;
      }

      if (from >= to) {
        res.status(400).json({
          error: "invalid_period",
          message:
            "Analytics 'from' must be earlier than 'to'.",
        });
        return;
      }

      const analytics =
        await getOrganizationAnalytics(
          req.organization!.id,
          {
            from,
            to,
          },
        );

      res.json({
        ...analytics,
        period: {
          from: from.toISOString(),
          to: to.toISOString(),
        },
      });
    } catch (cause) {
      console.error(
        "Failed to load organization analytics:",
        cause,
      );

      res.status(500).json({
        error: "analytics_failed",
        message:
          "Failed to load organization analytics.",
      });
    }
  },
);
