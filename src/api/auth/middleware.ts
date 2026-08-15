import type { NextFunction, Request, Response } from "express";
import { verifyKeycloakToken } from "../../auth/keycloak/verifier";
import {
  findUserByKeycloakSubject,
  provisionUserFromKeycloak,
  type AuthenticatedUser,
} from "../../auth/user-identity";

export type AuthenticatedRequest = Request & {
  user?: AuthenticatedUser;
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