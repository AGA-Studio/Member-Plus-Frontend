import { describe, expect, it } from "vitest";
import { navItemsFor } from "../features/business/nav-items";
import { can, canUseCounter, toPermissions, type Permission } from "./permissions";

const counter: Permission[] = ["checkout", "customers.lookup", "tiers.read"];
const manager: Permission[] = [...counter, "receipts.all", "customers.manage", "movements.read"];
const admin: Permission[] = [...manager, "tiers.manage", "users.manage", "business.manage", "ai.chat"];
const hrefs = (granted: Permission[]) => navItemsFor(granted).map((item) => item.href);

describe("toPermissions", () => {
  it("keeps only the permissions the app knows", () => {
    expect(toPermissions(["checkout", "unknown", 3, "ai.chat"])).toEqual(["checkout", "ai.chat"]);
  });

  it("grants nothing when the API sends no list", () => {
    expect(toPermissions(undefined)).toEqual([]);
    expect(toPermissions("checkout")).toEqual([]);
  });
});

describe("can", () => {
  it("answers from the granted list", () => {
    expect(can({ permissions: manager }, "movements.read")).toBe(true);
    expect(can({ permissions: manager }, "ai.chat")).toBe(false);
  });
});

describe("canUseCounter", () => {
  it("opens the counter to cashiers and managers, not to the administrator", () => {
    expect(canUseCounter({ permissions: counter })).toBe(true);
    expect(canUseCounter({ permissions: manager })).toBe(true);
    expect(canUseCounter({ permissions: admin })).toBe(false);
    expect(canUseCounter({ permissions: ["platform"] })).toBe(false);
  });
});

describe("navigation", () => {
  it("shows a manager customers, movements and checkout, and no settings screens", () => {
    expect(hrefs(manager)).toEqual(["/clientes", "/movimientos", "/caja"]);
  });

  it("shows the administrator every business screen except the counter", () => {
    expect(hrefs(admin)).toEqual([
      "/panel",
      "/clientes",
      "/movimientos",
      "/niveles",
      "/usuarios",
      "/plan",
      "/configuracion",
    ]);
  });

  it("follows a single permission, whatever the role is called", () => {
    expect(hrefs(["users.manage"])).toEqual(["/usuarios"]);
  });
});
