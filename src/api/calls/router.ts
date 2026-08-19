import { Router } from "express";
import {
  requireAuthentication,
  requireOrganizationAccess,
  requireOrganizationRole,
  type AuthenticatedRequest,
} from "../auth/middleware";
import {
  getCall,
} from "../../control-plane/calls/service";
import {
  CallHistoryQueryError,
} from "../../control-plane/calls/history-service";
import {
  listCallHistory,
} from "../../control-plane/calls/history-service";
import { getCallLogs } from "../../db/ordersStore";
import {
  getRecordingByCall,
} from "../../control-plane/recordings/service";
import {
  recordingStorage,
} from "../../control-plane/recordings/storage-instance";
import {
  createAuditEvent,
} from "../../control-plane/audit/service";
import { isValidUuid } from "../validation";
import {
  getTranscriptByCall,
  listTranscriptTurns,
} from "../../control-plane/transcripts/service";
import {
  getCallOutcome,
  findOutcomeDefinitionByKey,
  updateCallOutcome,
} from "../../control-plane/outcomes/service";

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
        message:
          "Failed to calculate usage",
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
      const pageParam =
        req.query.page;

      const limitParam =
        req.query.limit;

      const page =
        typeof pageParam === "string"
          ? Number(pageParam)
          : undefined;

      const limit =
        typeof limitParam === "string"
          ? Number(limitParam)
          : undefined;

      const history =
        await listCallHistory(
          req.organization!.id,
          {
            page,
            limit,

            status:
              typeof req.query.status ===
              "string"
                ? req.query.status as
                    | "active"
                    | "completed"
                    | "failed"
                : undefined,

            provider:
              typeof req.query.provider ===
              "string"
                ? req.query.provider
                : undefined,

            direction:
              typeof req.query.direction ===
              "string"
                ? req.query.direction as
                    | "inbound"
                    | "outbound"
                : undefined,

            agentId:
              typeof req.query.agentId ===
              "string"
                ? req.query.agentId
                : undefined,

            revisionId:
              typeof req.query.revisionId ===
              "string"
                ? req.query.revisionId
                : undefined,

            deploymentId:
              typeof req.query.deploymentId ===
              "string"
                ? req.query.deploymentId
                : undefined,
          }
        );

      res.json({
        calls:
          history.calls,
        pagination: {
          page:
            history.page,
          limit:
            history.limit,
          total:
            history.total,
          totalPages:
            history.totalPages,
        },
      });
    } catch (error) {
      if (
        error instanceof
        CallHistoryQueryError
      ) {
        res.status(400).json({
          error:
            "invalid_request",
          message:
            error.message,
        });
        return;
      }

      res.status(500).json({
        error:
          "internal_server_error",
        message:
          "Failed to list calls",
      });
    }
  }
);


callsRouter.get(
  "/:callId/recording",
  requireAuthentication,
  requireOrganizationAccess,
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    if (
      !isValidUuid(
        req.params.callId
      )
    ) {
      res.status(400).json({
        error:
          "invalid_request",
        message:
          "Invalid call ID",
      });
      return;
    }

    try {
      const recording =
        await getRecordingByCall(
          req.organization!.id,
          req.params.callId
        );

      if (!recording) {
        res.status(404).json({
          error:
            "not_found",
          message:
            "Recording not found",
        });
        return;
      }

      if (
        recording.status !==
          "available" ||
        !recording.storageKey ||
        !recording.contentType
      ) {
        res.status(409).json({
          error:
            "recording_unavailable",
          message:
            "Recording is not currently available",
        });
        return;
      }

      const exists =
        await recordingStorage.exists(
          recording.storageKey
        );

      if (!exists) {
        await createAuditEvent({
          organizationId:
            recording.organizationId,
          action:
            "recording.storage_failed",
          metadata: {
            recordingId:
              recording.id,
            callId:
              recording.callId,
            reason:
              "object_missing",
          },
        });

        res.status(410).json({
          error:
            "recording_unavailable",
          message:
            "Recording object is unavailable",
        });
        return;
      }

      const object =
        await recordingStorage.getObject(
          recording.storageKey
        );

      await createAuditEvent({
        organizationId:
          recording.organizationId,
        actorUserId:
          req.user?.id ?? null,
        action:
          "recording.accessed",
        metadata: {
          recordingId:
            recording.id,
          callId:
            recording.callId,
          sizeBytes:
            object.length,
        },
      });

      res.setHeader(
        "Content-Type",
        recording.contentType
      );

      res.setHeader(
        "Content-Disposition",
        `inline; filename="recording-${recording.id}.wav"`
      );

      res.send(object);
    } catch (error) {
      await createAuditEvent({
        organizationId:
          req.organization!.id,
        actorUserId:
          req.user?.id ?? null,
        action:
          "recording.storage_failed",
        metadata: {
          callId:
            req.params.callId,
          error:
            error instanceof Error
              ? error.message
              : "unknown_error",
        },
      }).catch(() => {});

      res.status(500).json({
        error:
          "internal_server_error",
        message:
          "Failed to retrieve recording",
      });
    }
  }
);


callsRouter.get(
  "/:callId/outcome",
  requireAuthentication,
  requireOrganizationAccess,
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    if (
      !isValidUuid(
        req.params.callId
      )
    ) {
      res.status(400).json({
        error: "invalid_request",
        message: "Invalid call ID",
      });
      return;
    }

    try {
      const outcome =
        await getCallOutcome(
          req.organization!.id,
          req.params.callId
        );

      if (!outcome) {
        res.status(404).json({
          error: "not_found",
          message: "Outcome not found",
        });
        return;
      }

      res.json({ outcome });
    } catch {
      res.status(500).json({
        error: "internal_server_error",
        message: "Failed to get outcome",
      });
    }
  }
);

callsRouter.patch(
  "/:callId/outcome",
  requireAuthentication,
  requireOrganizationAccess,
  requireOrganizationRole([
    "owner",
    "admin",
  ]),
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    if (
      !isValidUuid(
        req.params.callId
      )
    ) {
      res.status(400).json({
        error: "invalid_request",
        message: "Invalid call ID",
      });
      return;
    }

    const {
      outcomeKey,
      confidence,
      metadata,
    } = req.body ?? {};

    if (
      typeof outcomeKey !== "string" ||
      !outcomeKey.trim()
    ) {
      res.status(400).json({
        error: "invalid_request",
        message: "outcomeKey is required",
      });
      return;
    }

    try {
      const definition =
        await findOutcomeDefinitionByKey(
          req.organization!.id,
          outcomeKey
        );

      if (!definition) {
        res.status(404).json({
          error: "not_found",
          message: "Outcome definition not found",
        });
        return;
      }

      const outcome =
        await updateCallOutcome({
          organizationId:
            req.organization!.id,
          callId:
            req.params.callId,
          outcomeDefinitionId:
            definition.id,
          source:
            "manual",
          confidence:
            confidence ?? null,
          metadata:
            metadata &&
            typeof metadata === "object" &&
            !Array.isArray(metadata)
              ? metadata
              : {},
        });

      res.json({
        outcome,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to update outcome";

      res.status(400).json({
        error: "invalid_request",
        message,
      });
    }
  }
);

callsRouter.get(
  "/:callId/transcript",
  requireAuthentication,
  requireOrganizationAccess,
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    if (!isValidUuid(req.params.callId)) {
      res.status(400).json({
        error: "invalid_request",
        message: "Invalid call ID",
      });
      return;
    }

    try {
      const transcript =
        await getTranscriptByCall(
          req.organization!.id,
          req.params.callId
        );

      if (!transcript) {
        res.status(404).json({
          error: "not_found",
          message:
            "Transcript not found",
        });
        return;
      }

      res.json({
        transcript,
      });
    } catch {
      res.status(500).json({
        error:
          "internal_server_error",
        message:
          "Failed to get transcript",
      });
    }
  }
);

callsRouter.get(
  "/:callId/transcript/turns",
  requireAuthentication,
  requireOrganizationAccess,
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    if (!isValidUuid(req.params.callId)) {
      res.status(400).json({
        error: "invalid_request",
        message: "Invalid call ID",
      });
      return;
    }

    try {
      const transcript =
        await getTranscriptByCall(
          req.organization!.id,
          req.params.callId
        );

      if (!transcript) {
        res.status(404).json({
          error: "not_found",
          message:
            "Transcript not found",
        });
        return;
      }

      const turns =
        await listTranscriptTurns(
          req.organization!.id,
          transcript.id
        );

      res.json({
        transcriptId:
          transcript.id,
        turns,
      });
    } catch {
      res.status(500).json({
        error:
          "internal_server_error",
        message:
          "Failed to get transcript turns",
      });
    }
  }
);

callsRouter.get(
  "/:callId",
  requireAuthentication,
  requireOrganizationAccess,
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    try {
      const call =
        await getCall(
          req.organization!.id,
          req.params.callId
        );

      if (!call) {
        res.status(404).json({
          error: "not_found",
          message:
            "Call not found",
        });
        return;
      }

      res.json({
        call,
      });
    } catch {
      res.status(500).json({
        error: "internal_server_error",
        message:
          "Failed to get call",
      });
    }
  }
);