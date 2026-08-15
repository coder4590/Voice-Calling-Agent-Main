import { findOrganizationContext } from "../auth/organization-context";
import { Router } from "express";
import {
  requireAuthentication,
  type AuthenticatedRequest,
} from "./auth/middleware";

export const apiRouter = Router();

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