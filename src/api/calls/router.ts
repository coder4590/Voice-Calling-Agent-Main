import { Router } from "express";
import {
  requireAuthentication,
  requireOrganizationAccess,
  type AuthenticatedRequest,
} from "../auth/middleware";
import { getCallLogs } from "../../db/ordersStore";

export const callsRouter = Router();

callsRouter.get(
  "/usage",
  requireAuthentication,
  requireOrganizationAccess,
  async (req: AuthenticatedRequest, res) => {
    try {
      const calls = await getCallLogs(
        req.organization!.id
      );

      const totalVoiceSeconds =
        calls.reduce(
          (total, call) =>
            total +
            (call.durationSeconds || 0),
          0
        );

      const totalTokens =
        calls.reduce(
          (total, call) =>
            total +
            (call.tokenMetrics?.totalTokens || 0),
          0
        );

      const estimatedCostUSD =
        calls.reduce(
          (total, call) =>
            total +
            (call.tokenMetrics?.estimatedCostUSD || 0),
          0
        );

      const estimatedCostPKR =
        calls.reduce(
          (total, call) =>
            total +
            (call.tokenMetrics?.estimatedCostPKR || 0),
          0
        );

      res.json({
        usage: {
          organizationId:
            req.organization!.id,
          totalCalls: calls.length,
          totalVoiceSeconds,
          totalTokens,
          estimatedCostUSD:
            Number(
              estimatedCostUSD.toFixed(6)
            ),
          estimatedCostPKR:
            Number(
              estimatedCostPKR.toFixed(4)
            ),
        },
      });
    } catch {
      res.status(500).json({
        error: "internal_server_error",
        message: "Failed to calculate usage",
      });
    }
  }
);

callsRouter.get(
  "/",
  requireAuthentication,
  requireOrganizationAccess,
  async (req: AuthenticatedRequest, res) => {
    try {
      const calls = await getCallLogs(
        req.organization!.id
      );

      res.json({
        calls,
      });
    } catch {
      res.status(500).json({
        error: "internal_server_error",
        message: "Failed to list calls",
      });
    }
  }
);
