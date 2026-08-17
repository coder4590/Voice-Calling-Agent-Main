import { Router } from "express";
import {
  requireAuthentication,
  requireOrganizationAccess,
  requireOrganizationRole,
  type AuthenticatedRequest,
} from "../auth/middleware";
import {
  getAgentDeployment,
  listAgentDeployments,
  createAgentDeployment,
} from "../../control-plane/agents/deployment-service";
import {
  getAgentRevisionById,
} from "../../control-plane/agents/revision-service";
import {
  deployAgent,
  undeployAgent,
} from "../../control-plane/agents/deployment-orchestrator";
import {
  rollbackAgentDeployment,
} from "../../control-plane/agents/rollback-service";
import {
  getDeploymentStaleness,
} from "../../control-plane/agents/stale-deployment-service";

export const deploymentsRouter = Router();

deploymentsRouter.get(
  "/agents/:agentId",
  requireAuthentication,
  requireOrganizationAccess,
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    try {
      const organizationId =
        req.organization!.id;

      const deployments =
        await listAgentDeployments(
          organizationId,
          req.params.agentId
        );

      res.json({
        deployments,
      });
    } catch {
      res.status(500).json({
        error: "internal_server_error",
        message:
          "Failed to list agent deployments",
      });
    }
  }
);

deploymentsRouter.get(
  "/:deploymentId",
  requireAuthentication,
  requireOrganizationAccess,
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    try {
      const organizationId =
        req.organization!.id;

      const deployment =
        await getAgentDeployment(
          organizationId,
          req.params.deploymentId
        );

      if (!deployment) {
        res.status(404).json({
          error: "not_found",
          message: "Deployment not found",
        });
        return;
      }

      res.json({ deployment });
    } catch {
      res.status(500).json({
        error: "internal_server_error",
        message: "Failed to get deployment",
      });
    }
  }
);

deploymentsRouter.post(
  "/",
  requireAuthentication,
  requireOrganizationAccess,
  requireOrganizationRole([
    "owner",
    "admin",
    "manager",
    "agent_manager",
  ]),
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    try {
      const organizationId =
        req.organization!.id;

      const {
        agentId,
        revisionId,
        environment,
        provider,
        metadata,
      } = req.body;

      if (
        typeof agentId !== "string" ||
        !agentId.trim()
      ) {
        res.status(400).json({
          error: "invalid_request",
          message: "agentId is required",
        });
        return;
      }

      if (
        typeof revisionId !== "string" ||
        !revisionId.trim()
      ) {
        res.status(400).json({
          error: "invalid_request",
          message: "revisionId is required",
        });
        return;
      }

      if (
        environment !== "development" &&
        environment !== "staging" &&
        environment !== "production"
      ) {
        res.status(400).json({
          error: "invalid_request",
          message: "Invalid deployment environment",
        });
        return;
      }

      if (
        typeof provider !== "string" ||
        !provider.trim()
      ) {
        res.status(400).json({
          error: "invalid_request",
          message: "provider is required",
        });
        return;
      }

      const revision =
        await getAgentRevisionById(
          organizationId,
          agentId,
          revisionId
        );

      if (!revision) {
        res.status(404).json({
          error: "not_found",
          message: "Revision not found",
        });
        return;
      }

      const idempotencyKey =
        req.header("Idempotency-Key");

      const deployment =
        await createAgentDeployment(
          revision,
          {
            environment,
            provider,
            idempotencyKey,
            createdBy:
              req.user?.id ?? null,
            metadata:
              metadata &&
              typeof metadata === "object"
                ? metadata
                : undefined,
          }
        );

      res.status(201).json({
        deployment,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to create deployment";

      if (
        message.startsWith(
          "Idempotency key already belongs"
        )
      ) {
        res.status(409).json({
          error: "idempotency_conflict",
          message,
        });
        return;
      }

      res.status(400).json({
        error: "invalid_deployment_request",
        message,
      });
    }
  }
);

deploymentsRouter.get(
  "/:deploymentId/staleness",
  requireAuthentication,
  requireOrganizationAccess,
  async (req: AuthenticatedRequest, res) => {
    try {
      const staleness =
        await getDeploymentStaleness(
          req.organization!.id,
          req.params.deploymentId
        );

      if (!staleness) {
        res.status(404).json({
          error: "not_found",
          message: "Deployment not found",
        });
        return;
      }

      res.json({
        staleness,
      });
    } catch {
      res.status(500).json({
        error: "internal_server_error",
        message:
          "Failed to get deployment staleness",
      });
    }
  }
);

deploymentsRouter.post(
  "/:deploymentId/deploy",
  requireAuthentication,
  requireOrganizationAccess,
  requireOrganizationRole([
    "owner",
    "admin",
    "manager",
    "agent_manager",
  ]),
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    try {
      const deployment =
        await deployAgent(
          req.organization!.id,
          req.params.deploymentId,
          req.user?.id ?? null
        );

      res.json({ deployment });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to deploy";

      if (
        message.startsWith(
          "Deployment validation failed:"
        )
      ) {
        res.status(422).json({
          error: "deployment_validation_failed",
          message,
        });
        return;
      }

      if (
        message.startsWith(
          "Deployment cannot be started"
        )
      ) {
        res.status(409).json({
          error: "invalid_deployment_state",
          message,
        });
        return;
      }

      res.status(404).json({
        error: "not_found",
        message,
      });
    }
  }
);

deploymentsRouter.post(
  "/:deploymentId/undeploy",
  requireAuthentication,
  requireOrganizationAccess,
  requireOrganizationRole([
    "owner",
    "admin",
    "manager",
    "agent_manager",
  ]),
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    try {
      const deployment =
        await undeployAgent(
          req.organization!.id,
          req.params.deploymentId,
          req.user?.id ?? null
        );

      res.json({ deployment });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to undeploy";

      if (
        message.startsWith(
          "Deployment cannot be undeployed"
        )
      ) {
        res.status(409).json({
          error: "invalid_deployment_state",
          message,
        });
        return;
      }

      res.status(404).json({
        error: "not_found",
        message,
      });
    }
  }
);

deploymentsRouter.post(
  "/:deploymentId/rollback",
  requireAuthentication,
  requireOrganizationAccess,
  requireOrganizationRole([
    "owner",
    "admin",
    "manager",
    "agent_manager",
  ]),
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    try {
      const {
        targetRevisionId,
      } = req.body;

      if (
        typeof targetRevisionId !== "string" ||
        !targetRevisionId.trim()
      ) {
        res.status(400).json({
          error: "invalid_request",
          message:
            "targetRevisionId is required",
        });
        return;
      }

      const deployment =
        await rollbackAgentDeployment(
          req.organization!.id,
          req.params.deploymentId,
          targetRevisionId,
          req.user?.id ?? null
        );

      res.json({ deployment });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to rollback deployment";

      if (
        message.startsWith(
          "Deployment cannot be rolled back"
        ) ||
        message.startsWith(
          "Rollback target is already"
        )
      ) {
        res.status(409).json({
          error: "invalid_rollback",
          message,
        });
        return;
      }

      if (
        message.startsWith(
          "Deployment not found:"
        )
      ) {
        res.status(404).json({
          error: "not_found",
          message,
        });
        return;
      }

      if (
        message.startsWith(
          "Rollback revision not found"
        )
      ) {
        res.status(404).json({
          error: "not_found",
          message,
        });
        return;
      }

      res.status(500).json({
        error: "internal_server_error",
        message,
      });
    }
  }
);

deploymentsRouter.get(
  "/agent/:agentId",
  requireAuthentication,
  requireOrganizationAccess,
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    try {
      const deployments =
        await listAgentDeployments(
          req.organization!.id,
          req.params.agentId
        );

      res.json({ deployments });
    } catch {
      res.status(500).json({
        error: "internal_server_error",
        message:
          "Failed to list deployments",
      });
    }
  }
);