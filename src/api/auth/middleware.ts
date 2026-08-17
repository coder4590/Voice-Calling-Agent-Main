import type { NextFunction, Request, Response } from "express";
import { verifyKeycloakToken } from "../../auth/keycloak/verifier";
import {
  findOrganizationMembership,
  roleCanPerform,
  type OrganizationRole,
} from "../../control-plane/authorization/service";
import {
  createAuditEvent,
} from "../../control-plane/audit/service";
import {
  findUserByKeycloakSubject,
  provisionUserFromKeycloak,
  type AuthenticatedUser,
} from "../../auth/user-identity";

export type AuthenticatedRequest = Request & {
  user?: AuthenticatedUser;
  organization?: AuthenticatedOrganization;
};

export type AuthenticatedOrganization = {
  id: string;
  role: OrganizationRole;
};

export async function requireAuthentication(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const authorization = req.header("authorization");

  if (!authorization?.startsWith("Bearer ")) {
    res.status(401).json({
      error: "unauthorized",
      message: "Bearer token is required",
    });
    return;
  }

  const token = authorization.slice("Bearer ".length).trim();

  if (!token) {
    res.status(401).json({
      error: "unauthorized",
      message: "Bearer token is required",
    });
    return;
  }

  try {
    const claims = await verifyKeycloakToken(token);

    let user = await findUserByKeycloakSubject(claims.sub);

if (!user) {
  const email = claims.email;

  if (!email) {
    res.status(400).json({
      error: "invalid_token",
      message: "Keycloak token does not contain an email",
    });
    return;
  }

  const fullName =
    claims.name ||
    claims.preferred_username ||
    email;

  user = await provisionUserFromKeycloak({
    keycloakSubject: claims.sub,
    email,
    fullName,
  });
}

    if (user.status !== "active") {
      res.status(403).json({
        error: "forbidden",
        message: "User account is not active",
      });
      return;
    }

    req.user = user;
    next();
  } catch {
    res.status(401).json({
      error: "unauthorized",
      message: "Invalid or expired access token",
    });
  }
}

export async function requireOrganizationAccess(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const organizationId = req.header("x-organization-id");

  if (!organizationId) {
    res.status(400).json({
      error: "organization_required",
      message: "X-Organization-Id header is required",
    });
    return;
  }

  if (!req.user) {
    res.status(401).json({
      error: "unauthorized",
      message: "Authentication is required",
    });
    return;
  }

  const membership = await findOrganizationMembership(
    req.user.id,
    organizationId
  );

  if (!membership) {
      try {
        await createAuditEvent({
          organizationId,
          actorUserId: req.user.id,
          action: "security.authorization.denied",
          metadata: {
            reason: "organization_membership_missing",
            requestPath: req.originalUrl,
          },
        });
      } catch (error) {
        console.warn(
          "[SECURITY AUDIT] Failed to persist authorization denial:",
          error
        );
      }

  res.status(403).json({
    error: "forbidden",
    message: "User does not belong to this organization",
  });
  return;
}

req.organization = {
  id: organizationId,
  role: membership.role,
};

next();
}

export function requireOrganizationRole(
  allowedRoles: OrganizationRole[]
) {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    if (!req.organization) {
      res.status(401).json({
        error: "unauthorized",
        message: "Authenticated organization context is required",
      });
      return;
    }

    if (!roleCanPerform(req.organization.role, allowedRoles)) {
      res.status(403).json({
        error: "forbidden",
        message: "Insufficient organization role",
      });
      return;
    }

    next();
  };
}
