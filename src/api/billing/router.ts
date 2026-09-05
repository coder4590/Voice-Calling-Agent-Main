import { Router } from "express";
import {
  requireAuthentication,
  requireOrganizationAccess,
  type AuthenticatedRequest,
} from "../auth/middleware";
import {
  getCommercialBillingOverview,
} from "../../control-plane/commercial/billing/facade";
import {
  getCurrentCommercialSubscription,
} from "../../control-plane/commercial/subscriptions/service";

export const billingRouter = Router();

billingRouter.get(
  "/",
  requireAuthentication,
  requireOrganizationAccess,
  async (
    req: AuthenticatedRequest,
    res,
  ) => {
    try {
      const subscription =
        await getCurrentCommercialSubscription(
          req.organization!.id,
        );

      if (!subscription) {
        res.json({
          billing: null,
          subscription: null,
        });
        return;
      }

      const overview =
        await getCommercialBillingOverview(
          req.organization!.id,
          subscription.id,
        );

      res.json({
        billing: overview,
        subscription,
      });
    } catch (cause) {
      console.error(
        "Failed to load billing overview:",
        cause,
      );

      res.status(500).json({
        error: "billing_failed",
        message:
          "Failed to load billing information.",
      });
    }
  },
);
