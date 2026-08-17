import { Router } from "express";
import {
  requireAuthentication,
  requireOrganizationAccess,
  requireOrganizationRole,
  type AuthenticatedRequest,
} from "../auth/middleware";
import {
  createAgent,
  findAgent,
  listAgents,
  updateAgent,
} from "../../control-plane/agents/service";
import {
  listAgentRevisions,
} from "../../control-plane/agents/revision-service";
import {
  listAuditEvents,
} from "../../control-plane/audit/service";

export const agentsRouter = Router();

agentsRouter.get(
  "/",
  requireAuthentication,
  requireOrganizationAccess,
  async (req: AuthenticatedRequest, res) => {
    try {
      const organizationId = req.header("x-organization-id")!;

      const agents = await listAgents(organizationId);

      res.json({
        agents,
      });
    } catch {
      res.status(500).json({
        error: "internal_server_error",
        message: "Failed to list agents",
      });
    }
  }
);

agentsRouter.get(
  "/:agentId",
  requireAuthentication,
  requireOrganizationAccess,
  async (req: AuthenticatedRequest, res) => {
    try {
      const organizationId = req.header("x-organization-id")!;
      const agentId = req.params.agentId;

      const agent = await findAgent(
        organizationId,
        agentId
      );

      if (!agent) {
        res.status(404).json({
          error: "not_found",
          message: "Agent not found",
        });
        return;
      }

      res.json({
        agent,
      });
    } catch {
      res.status(500).json({
        error: "internal_server_error",
        message: "Failed to get agent",
      });
    }
  }
);

agentsRouter.post(
  "/",
  requireAuthentication,
  requireOrganizationAccess,
  requireOrganizationRole(["owner", "admin"]),
  async (req: AuthenticatedRequest, res) => {
    try {
      const organizationId = req.header("x-organization-id")!;

      const {
        agentTypeKey,
        agentTypeVersion,
        name,
        description,
        configuration,
      } = req.body;

      if (
        typeof agentTypeKey !== "string" ||
        typeof agentTypeVersion !== "number" ||
        typeof name !== "string" ||
        !name.trim()
      ) {
        res.status(400).json({
          error: "invalid_request",
          message: "Agent type, version, and name are required",
        });
        return;
      }

      const agent = await createAgent({
        organizationId,
        agentTypeKey,
        agentTypeVersion,
        name: name.trim(),
        description,
        configuration,
      });

      res.status(201).json({
        agent,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to create agent";

      if (
        message.startsWith("Unknown agent type:") ||
        message.startsWith("Required configuration field") ||
        message.startsWith("Unknown configuration field:") ||
        message.startsWith("Invalid configuration type")
      ) {
        res.status(400).json({
          error: "invalid_agent_configuration",
          message,
        });
        return;
      }

      res.status(500).json({
        error: "internal_server_error",
        message: "Failed to create agent",
      });
    }
  }
);
agentsRouter.get(
  "/:agentId/revisions",
  requireAuthentication,
  requireOrganizationAccess,
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    try {
      const revisions =
        await listAgentRevisions(
          req.organization!.id,
          req.params.agentId
        );

      res.json({ revisions });
    } catch {
      res.status(500).json({
        error: "internal_server_error",
        message: "Failed to list revisions",
      });
    }
  }
);

agentsRouter.get(
  "/:agentId/audit",
  requireAuthentication,
  requireOrganizationAccess,
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    try {
      const auditEvents =
        await listAuditEvents(
          req.organization!.id,
          {
            agentId:
              req.params.agentId,
          }
        );

      res.json({
        auditEvents,
      });
    } catch {
      res.status(500).json({
        error: "internal_server_error",
        message:
          "Failed to list audit events",
      });
    }
  }
);
agentsRouter.patch(
  "/:agentId",
  requireAuthentication,
  requireOrganizationAccess,
  requireOrganizationRole(["owner", "admin"]),
  async (req: AuthenticatedRequest, res) => {
    try {
      const organizationId = req.header("x-organization-id")!;
      const agentId = req.params.agentId;

      const {
        name,
        description,
        configuration,
        status,
      } = req.body;

      if (
        name !== undefined &&
        (typeof name !== "string" || !name.trim())
      ) {
        res.status(400).json({
          error: "invalid_request",
          message: "Name must be a non-empty string",
        });
        return;
      }

      if (
        description !== undefined &&
        description !== null &&
        typeof description !== "string"
      ) {
        res.status(400).json({
          error: "invalid_request",
          message: "Description must be a string or null",
        });
        return;
      }

      if (
        status !== undefined &&
        status !== "draft" &&
        status !== "active" &&
        status !== "paused" &&
        status !== "archived"
      ) {
        res.status(400).json({
          error: "invalid_request",
          message: "Invalid agent status",
        });
        return;
      }

      const agent = await updateAgent(
        organizationId,
        agentId,
        {
          name: name !== undefined ? name.trim() : undefined,
          description,
          configuration,
          status,
        }
      );

      if (!agent) {
        res.status(404).json({
          error: "not_found",
          message: "Agent not found",
        });
        return;
      }

      res.json({
        agent,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to update agent";
    if (message.startsWith("Invalid agent status transition:")) {
        res.status(409).json({
          error: "invalid_agent_status_transition",
          message,
        });
        return;
      }
      if (
        message.startsWith("Unknown agent type:") ||
        message.startsWith("Required configuration field") ||
        message.startsWith("Unknown configuration field:") ||
        message.startsWith("Invalid configuration type")
      ) {
        res.status(400).json({
          error: "invalid_agent_configuration",
          message,
        });
        return;
      }

      res.status(500).json({
        error: "internal_server_error",
        message: "Failed to update agent",
      });
    }
  }
);