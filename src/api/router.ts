import { listAgentTypes } from "../control-plane/agent-types/service";
import { deploymentsRouter } from "./deployments/router";
import { agentsRouter } from "./agents/router";
import { callsRouter } from "./calls/router";
import { findOrganizationContext } from "../auth/organization-context";
import { findOrganizationById } from "../control-plane/organizations/service";
import { Router } from "express";
import {
  requireOrganizationAccess,
  requireOrganizationRole,
  requireAuthentication,
  type AuthenticatedRequest,
} from "./auth/middleware";
import { voiceProfilesRouter } from "./voice-profiles/router";
import { phoneNumbersRouter } from "./phone-numbers/router";
import { operationsRouter } from "./operations/router";
import { knowledgeRouter } from "./knowledge/router";
import { analyticsRouter } from "./analytics/router";
import { usageRouter } from "./usage/router";
import { billingRouter } from "./billing/router";
export const apiRouter = Router();

apiRouter.use("/agents", agentsRouter);
apiRouter.use("/calls", callsRouter);
apiRouter.use(
  "/deployments",
  deploymentsRouter
);
apiRouter.use(
  "/voice-profiles",
  voiceProfilesRouter
);
apiRouter.use(
  "/phone-numbers",
  phoneNumbersRouter
);
apiRouter.use(
  "/operations",
  operationsRouter
);
apiRouter.use(
  "/knowledge",
  knowledgeRouter
);
apiRouter.use(
  "/analytics",
  analyticsRouter
);
apiRouter.use(
  "/usage",
  usageRouter
);
apiRouter.use(
  "/billing",
  billingRouter
);
apiRouter.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "control-plane",
  });
});

apiRouter.get(
  "/auth-test",
  requireAuthentication,
  (req: AuthenticatedRequest, res) => {
    res.json({
      authenticated: true,
      user: {
        id: req.user!.id,
        email: req.user!.email,
        name: req.user!.full_name,
      },
    });
  }
);

apiRouter.get(
  "/me",
  requireAuthentication,
  async (req: AuthenticatedRequest, res) => {
    const organizations = await findOrganizationContext(req.user!.id);

    res.json({
      user: {
        id: req.user!.id,
        email: req.user!.email,
        name: req.user!.full_name,
      },
      organizations,
    });
  }
);
apiRouter.get(
  "/organizations/:organizationId",
  requireAuthentication,
  requireOrganizationAccess,
  async (req: AuthenticatedRequest, res) => {

    if (req.params.organizationId !== req.organization!.id) {
      res.status(403).json({
        error: "forbidden",
        message: "Organization context does not match requested organization",
      });
      return;
    }

    const organization = await findOrganizationById(
      req.organization!.id
    );

    if (!organization) {
      res.status(404).json({
        error: "not_found",
        message: "Organization not found",
      });
      return;
    }

    res.json({
      organization,
      role: req.organization!.role,
    });
  }
);
apiRouter.get(
  "/agent-types",
  requireAuthentication,
  (_req: AuthenticatedRequest, res) => {
    res.json({
      agentTypes: listAgentTypes(),
    });
  }
);
