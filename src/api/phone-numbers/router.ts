import { Router } from "express";
import {
  requireAuthentication,
  requireOrganizationAccess,
  requireOrganizationRole,
  type AuthenticatedRequest,
} from "../auth/middleware";

import {
  assignTelephonyPhoneNumber,
  createTelephonyPhoneNumber,
  getTelephonyPhoneNumber,
  listTelephonyPhoneNumbers,
  unassignTelephonyPhoneNumber,
} from "../../control-plane/telephony/phone-number-service";

import type {
  TelephonyProvider,
} from "../../control-plane/telephony/types";

export const phoneNumbersRouter =
  Router();

phoneNumbersRouter.get(
  "/",
  requireAuthentication,
  requireOrganizationAccess,
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    try {
      const phoneNumbers =
        await listTelephonyPhoneNumbers(
          req.organization!.id
        );

      res.json({
        phoneNumbers,
      });
    } catch {
      res.status(500).json({
        error:
          "internal_server_error",
        message:
          "Failed to list phone numbers",
      });
    }
  }
);

phoneNumbersRouter.get(
  "/:phoneNumberId",
  requireAuthentication,
  requireOrganizationAccess,
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    try {
      const phoneNumber =
        await getTelephonyPhoneNumber(
          req.organization!.id,
          req.params.phoneNumberId
        );

      if (!phoneNumber) {
        res.status(404).json({
          error: "not_found",
          message:
            "Phone number not found",
        });
        return;
      }

      res.json({
        phoneNumber,
      });
    } catch {
      res.status(500).json({
        error:
          "internal_server_error",
        message:
          "Failed to get phone number",
      });
    }
  }
);

phoneNumbersRouter.post(
  "/",
  requireAuthentication,
  requireOrganizationAccess,
  requireOrganizationRole([
    "owner",
    "admin",
    "manager",
  ]),
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    try {
      const {
        provider,
        providerResourceId,
        phoneNumber,
        displayName,
        countryCode,
        status,
        direction,
        assignedDeploymentId,
      } = req.body || {};

      if (
        provider !== "sip" &&
        provider !== "twilio" &&
        provider !== "telnyx" &&
        provider !== "plivo"
      ) {
        res.status(400).json({
          error:
            "invalid_request",
          message:
            "provider must be one of: sip, twilio, telnyx, plivo",
        });
        return;
      }

      if (
        typeof providerResourceId !==
          "string" ||
        !providerResourceId.trim()
      ) {
        res.status(400).json({
          error:
            "invalid_request",
          message:
            "providerResourceId is required",
        });
        return;
      }

      if (
        typeof phoneNumber !==
          "string" ||
        !phoneNumber.trim()
      ) {
        res.status(400).json({
          error:
            "invalid_request",
          message:
            "phoneNumber is required",
        });
        return;
      }

      const created =
        await createTelephonyPhoneNumber({
          organizationId:
            req.organization!.id,
          provider:
            provider as TelephonyProvider,
          providerResourceId,
          phoneNumber,
          displayName,
          countryCode,
          status,
          direction,
          assignedDeploymentId,
        });

      res.status(201).json({
        phoneNumber:
          created,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to create phone number";

      if (
        message.includes(
          "duplicate key"
        )
      ) {
        res.status(409).json({
          error:
            "phone_number_conflict",
          message:
            "Phone number or provider resource already exists",
        });
        return;
      }

      res.status(400).json({
        error:
          "invalid_phone_number_request",
        message,
      });
    }
  }
);

phoneNumbersRouter.post(
  "/:phoneNumberId/assign",
  requireAuthentication,
  requireOrganizationAccess,
  requireOrganizationRole([
    "owner",
    "admin",
    "manager",
  ]),
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    try {
      const {
        deploymentId,
      } = req.body || {};

      if (
        typeof deploymentId !==
          "string" ||
        !deploymentId.trim()
      ) {
        res.status(400).json({
          error:
            "invalid_request",
          message:
            "deploymentId is required",
        });
        return;
      }

      const phoneNumber =
        await assignTelephonyPhoneNumber(
          req.organization!.id,
          req.params.phoneNumberId,
          deploymentId
        );

      if (!phoneNumber) {
        res.status(404).json({
          error: "not_found",
          message:
            "Phone number not found",
        });
        return;
      }

      res.json({
        phoneNumber,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to assign phone number";

      if (
        message ===
        "Deployment not found"
      ) {
        res.status(404).json({
          error: "not_found",
          message,
        });
        return;
      }

      if (
        message.startsWith(
          "Only an active deployment"
        ) ||
        message.startsWith(
          "An outbound-only phone number"
        )
      ) {
        res.status(409).json({
          error:
            "invalid_phone_number_assignment",
          message,
        });
        return;
      }

      res.status(400).json({
        error:
          "invalid_phone_number_assignment",
        message,
      });
    }
  }
);

phoneNumbersRouter.post(
  "/:phoneNumberId/unassign",
  requireAuthentication,
  requireOrganizationAccess,
  requireOrganizationRole([
    "owner",
    "admin",
    "manager",
  ]),
  async (
    req: AuthenticatedRequest,
    res
  ) => {
    try {
      const phoneNumber =
        await unassignTelephonyPhoneNumber(
          req.organization!.id,
          req.params.phoneNumberId
        );

      if (!phoneNumber) {
        res.status(404).json({
          error: "not_found",
          message:
            "Phone number not found",
        });
        return;
      }

      res.json({
        phoneNumber,
      });
    } catch {
      res.status(500).json({
        error:
          "internal_server_error",
        message:
          "Failed to unassign phone number",
      });
    }
  }
);
