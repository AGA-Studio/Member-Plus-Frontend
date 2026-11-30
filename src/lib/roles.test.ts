import { describe, expect, it } from "vitest";
import { roleHomePaths, userRoleOf } from "./roles";

describe("userRoleOf", () => {
  it.each([
    ["platform", "platform"],
    ["admin", "admin"],
    ["manager", "manager"],
    ["employee", "cashier"],
  ] as const)("reads the %s role of the API as %s", (backendRole, role) => {
    expect(userRoleOf[backendRole]).toBe(role);
  });
});

describe("roleHomePaths", () => {
  it("starts each role on its own screen", () => {
    expect(roleHomePaths).toEqual({ cashier: "/caja", manager: "/clientes", admin: "/panel", platform: "/plataforma" });
  });
});
