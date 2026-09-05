import { Router } from "express";
import {
  requireAuthentication,
  requireOrganizationAccess,
  requireOrganizationRole,
  type AuthenticatedRequest,
} from "../auth/middleware";
import {
  createVoiceProfile,
  getVoiceProfile,
  listVoiceProfiles,
  updateVoiceProfile,
} from "../../control-plane/agents/voice-profile-service";
import {
  createAgent,
  findAgent,
  listAgents,
} from "../../control-plane/agents/service";
import {
  updateAgentAndCreateRevision,
} from "../../control-plane/agents/update-service";
import {
  listAgentRevisions,
  createAgentRevision,
} from "../../control-plane/agents/revision-service";
import {
  checkAgentReadiness,
} from "../../control-plane/agents/readiness";
import {
  getAgentIdeState,
} from "../../control-plane/agents/agent-ide-state";
import {
  listAuditEvents,
  createAuditEvent,
} from "../../control-plane/audit/service";
import {
  createTestExecution,
  listTestExecutions,
} from "../../control-plane/agents/test-execution-service";
import {
  createVoicePreview,
} from "../../control-plane/agents/voice-preview-service";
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
agentsRouter.post(
  "/:agentId/voice-preview",
  requireAuthentication,
  requireOrganizationAccess,
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    try {
      const organizationId =
        req.organization!.id;

      const agentId =
        req.params.agentId;

      const {
        revisionId,
        provider,
      } = req.body;

      if (
        typeof revisionId !== "string" ||
        !revisionId.trim()
      ) {
        res.status(400).json({
          error: "invalid_request",
          message:
            "revisionId is required",
        });
        return;
      }

      if (
        typeof provider !== "string" ||
        !provider.trim()
      ) {
        res.status(400).json({
          error: "invalid_request",
          message:
            "provider is required",
        });
        return;
      }

      const execution =
        await createVoicePreview(
          organizationId,
          agentId,
          revisionId,
          provider as any,
          req.user?.id ?? null
        );

      res.status(201).json({
        execution,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to create voice preview";

      if (
        message.startsWith(
          "Revision not found:"
        ) ||
        message.startsWith(
          "Runtime provider is not registered:"
        ) ||
        message.startsWith(
          "Runtime provider is not active:"
        )
      ) {
        res.status(422).json({
          error:
            "voice_preview_validation_failed",
          message,
        });
        return;
      }

      res.status(500).json({
        error:
          "internal_server_error",
        message:
          "Failed to create voice preview",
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

agentsRouter.post(
  "/:agentId/test-executions",
  requireAuthentication,
  requireOrganizationAccess,
  async (req: AuthenticatedRequest, res) => {
    try {
      const organizationId =
        req.organization!.id;

      const agentId =
        req.params.agentId;

      const {
        revisionId,
        provider,
        metadata,
      } = req.body;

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
        typeof provider !== "string" ||
        !provider.trim()
      ) {
        res.status(400).json({
          error: "invalid_request",
          message: "provider is required",
        });
        return;
      }

      const execution =
        await createTestExecution(
          organizationId,
          agentId,
          revisionId,
          provider as any,
          req.user?.id ?? null,
          metadata &&
          typeof metadata === "object"
            ? metadata
            : undefined
        );

      res.status(201).json({
        execution,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to create test execution";

      if (
        message.startsWith(
          "Revision not found:"
        ) ||
        message.startsWith(
          "Runtime provider is not registered:"
        ) ||
        message.startsWith(
          "Runtime provider is not active:"
        )
      ) {
        res.status(422).json({
          error: "test_execution_validation_failed",
          message,
        });
        return;
      }

      res.status(500).json({
        error: "internal_server_error",
        message:
          "Failed to create test execution",
      });
    }
  }
);

agentsRouter.get(
  "/:agentId/test-executions",
  requireAuthentication,
  requireOrganizationAccess,
  async (req: AuthenticatedRequest, res) => {
    try {
      const executions =
        await listTestExecutions(
          req.organization!.id,
          req.params.agentId
        );

      res.json({
        executions,
      });
    } catch {
      res.status(500).json({
        error: "internal_server_error",
        message:
          "Failed to list test executions",
      });
    }
  }
);

agentsRouter.get(
  "/:agentId/ide-state",
  requireAuthentication,
  requireOrganizationAccess,
  async (req: AuthenticatedRequest, res) => {
    try {
      const state = await getAgentIdeState(
        req.organization!.id,
        req.params.agentId,
      );

      if (!state) {
        res.status(404).json({
          error: "not_found",
          message: "Agent not found",
        });
        return;
      }

      res.json({ state });
    } catch {
      res.status(500).json({
        error: "internal_server_error",
        message: "Failed to load Agent IDE state",
      });
    }
  },
);

agentsRouter.get(
  "/:agentId/readiness",
  requireAuthentication,
  requireOrganizationAccess,
  async (req: AuthenticatedRequest, res) => {
    try {
      const agent =
        await findAgent(
          req.organization!.id,
          req.params.agentId
        );

      if (!agent) {
        res.status(404).json({
          error: "not_found",
          message: "Agent not found",
        });
        return;
      }

      const readiness =
        checkAgentReadiness(agent);

      res.json({
        readiness,
      });
    } catch {
      res.status(500).json({
        error: "internal_server_error",
        message:
          "Failed to check agent readiness",
      });
    }
  }
);
agentsRouter.get(
  "/:agentId/voice-profiles",
  requireAuthentication,
  requireOrganizationAccess,
  async (req: AuthenticatedRequest, res) => {
    try {
      const organizationId =
        req.header("x-organization-id")!;

      const agent =
        await findAgent(
          organizationId,
          req.params.agentId
        );

      if (!agent) {
        res.status(404).json({
          error: "not_found",
          message: "Agent not found",
        });
        return;
      }

      const voiceProfiles =
        await listVoiceProfiles(
          organizationId
        );

      res.json({
        voiceProfiles,
      });
    } catch {
      res.status(500).json({
        error: "internal_server_error",
        message:
          "Failed to list voice profiles",
      });
    }
  }
);

agentsRouter.post(
  "/:agentId/voice-profiles",
  requireAuthentication,
  requireOrganizationAccess,
  requireOrganizationRole([
    "owner",
    "admin",
  ]),
  async (req: AuthenticatedRequest, res) => {
    try {
      const organizationId =
        req.header("x-organization-id")!;

      const agent =
        await findAgent(
          organizationId,
          req.params.agentId
        );

      if (!agent) {
        res.status(404).json({
          error: "not_found",
          message: "Agent not found",
        });
        return;
      }

      const profile =
        await createVoiceProfile({
          ...req.body,
          organizationId,
          createdBy:
            req.user?.id ?? null,
        });

      const result =
        await updateAgentAndCreateRevision(
          organizationId,
          agent.id,
          {
            configuration: {
              ...agent.configuration,
              voiceProfileId: profile.id,
            },
          },
          req.user?.id ?? null,
        );

      res.status(201).json({
        voiceProfile: profile,
        revision: result.revision,
      });

      res.status(201).json({
        voiceProfile: profile,
        revision: result.revision,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to create voice profile";

      res.status(400).json({
        error: "invalid_request",
        message,
      });
    }
  }
);

agentsRouter.get(
  "/:agentId/voice-profiles/:voiceProfileId",
  requireAuthentication,
  requireOrganizationAccess,
  async (req: AuthenticatedRequest, res) => {
    try {
      const organizationId =
        req.header("x-organization-id")!;

      const agent =
        await findAgent(
          organizationId,
          req.params.agentId
        );

      if (!agent) {
        res.status(404).json({
          error: "not_found",
          message: "Agent not found",
        });
        return;
      }

      const voiceProfile =
        await getVoiceProfile(
          organizationId,
          req.params.voiceProfileId
        );

      if (!voiceProfile) {
        res.status(404).json({
          error: "not_found",
          message:
            "Voice profile not found",
        });
        return;
      }

      res.json({
        voiceProfile,
      });
    } catch {
      res.status(500).json({
        error: "internal_server_error",
        message:
          "Failed to get voice profile",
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

      const result =
        await updateAgentAndCreateRevision(
          organizationId,
          agentId,
          {
            name:
              name !== undefined
                ? name.trim()
                : undefined,
            description,
            configuration,
            status,
          },
          req.user?.id ?? null,
        );

      res.json({
        agent: result.agent,
        revision: result.revision,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to update agent";

      if (message.startsWith("Agent not found:")) {
        res.status(404).json({
          error: "not_found",
          message: "Agent not found",
        });
        return;
      }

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