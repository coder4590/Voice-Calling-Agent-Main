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

export const voiceProfilesRouter =
  Router();

voiceProfilesRouter.get(
  "/",
  requireAuthentication,
  requireOrganizationAccess,
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    try {
      const organizationId =
        req.organization!.id;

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

voiceProfilesRouter.post(
  "/",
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
    try {
      const organizationId =
        req.organization!.id;

      const voiceProfile =
        await createVoiceProfile({
          ...req.body,
          organizationId,
          createdBy:
            req.user?.id ?? null,
        });

      res.status(201).json({
        voiceProfile,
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

voiceProfilesRouter.get(
  "/:voiceProfileId",
  requireAuthentication,
  requireOrganizationAccess,
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    try {
      const organizationId =
        req.organization!.id;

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

voiceProfilesRouter.patch(
  "/:voiceProfileId",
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
    try {
      const organizationId =
        req.organization!.id;

      const voiceProfile =
        await updateVoiceProfile(
          organizationId,
          req.params.voiceProfileId,
          req.body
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
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to update voice profile";

      res.status(400).json({
        error: "invalid_request",
        message,
      });
    }
  }
);