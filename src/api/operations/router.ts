import { Router } from "express";

import {
  requireAuthentication,
  requireOrganizationAccess,
  type AuthenticatedRequest,
} from "../auth/middleware";

import {
  listOperationalEvents,
} from "../../control-plane/operations/service";

export const operationsRouter = Router();

operationsRouter.get(
  "/events",
  requireAuthentication,
  requireOrganizationAccess,
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    try {
      const events =
        await listOperationalEvents(
          req.organization!.id,
          {
            correlationId:
              typeof req.query.correlationId ===
                "string"
                ? req.query.correlationId
                : undefined,

            callId:
              typeof req.query.callId ===
                "string"
                ? req.query.callId
                : undefined,

            deploymentId:
              typeof req.query.deploymentId ===
                "string"
                ? req.query.deploymentId
                : undefined,

            level:
              typeof req.query.level ===
                "string"
                ? req.query.level as
                    | "debug"
                    | "info"
                    | "warn"
                    | "error"
                : undefined,

            limit:
              typeof req.query.limit ===
                "string"
                ? Number(req.query.limit)
                : undefined,
          }
        );

      res.json({
        events,
      });
    } catch {
      res.status(500).json({
        error:
          "internal_server_error",
        message:
          "Failed to list operational events",
      });
    }
  }
);
