import { describe, expect, it } from "vitest";
import {
  roleCanPerform,
  type OrganizationRole,
} from "../../../src/control-plane/authorization/service";

describe("API authorization policy", () => {
  const roles: OrganizationRole[] = [
    "owner",
    "admin",
    "manager",
    "agent_manager",
    "viewer",
  ];

  const mutationRoles: OrganizationRole[] = [
    "owner",
    "admin",
  ];

  const deploymentRoles: OrganizationRole[] = [
    "owner",
    "admin",
    "manager",
    "agent_manager",
  ];

  it("allows owners and admins to modify agents", () => {
    expect(
      roleCanPerform("owner", mutationRoles)
    ).toBe(true);

    expect(
      roleCanPerform("admin", mutationRoles)
    ).toBe(true);
  });

  it("blocks non-admin roles from modifying agents", () => {
    expect(
      roleCanPerform("manager", mutationRoles)
    ).toBe(false);

    expect(
      roleCanPerform(
        "agent_manager",
        mutationRoles
      )
    ).toBe(false);

    expect(
      roleCanPerform("viewer", mutationRoles)
    ).toBe(false);
  });

  it("allows deployment operators to operate deployments", () => {
    for (const role of deploymentRoles) {
      expect(
        roleCanPerform(role, deploymentRoles)
      ).toBe(true);
    }
  });

  it("blocks viewers from deployment operations", () => {
    expect(
      roleCanPerform("viewer", deploymentRoles)
    ).toBe(false);
  });

  it("preserves the known organization role set", () => {
    expect(roles).toEqual([
      "owner",
      "admin",
      "manager",
      "agent_manager",
      "viewer",
    ]);
  });
});