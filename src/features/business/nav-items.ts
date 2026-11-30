import {
  ArrowLeftRight,
  Gauge,
  Layers,
  LayoutDashboard,
  ScanLine,
  Settings,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import { can, canUseCounter, type Permission, type PermissionHolder } from "../../lib/permissions";

export type NavSection = "general" | "operation" | "management";

export type BusinessNavItem = {
  href: string;
  key: "dashboard" | "customers" | "levels" | "movements" | "checkout" | "users" | "plan" | "settings";
  icon: LucideIcon;
  section: NavSection;
  onBottomBar: boolean;
  allows: (holder: PermissionHolder) => boolean;
};

function requires(permission: Permission) {
  return (holder: PermissionHolder) => can(holder, permission);
}

export const navSections: readonly NavSection[] = ["general", "operation", "management"];

export const businessNavItems: BusinessNavItem[] = [
  { href: "/panel", key: "dashboard", icon: LayoutDashboard, section: "general", onBottomBar: true, allows: requires("business.manage") },
  { href: "/clientes", key: "customers", icon: Users, section: "operation", onBottomBar: true, allows: requires("customers.manage") },
  {
    href: "/movimientos",
    key: "movements",
    icon: ArrowLeftRight,
    section: "operation",
    onBottomBar: true,
    allows: requires("movements.read"),
  },
  { href: "/caja", key: "checkout", icon: ScanLine, section: "operation", onBottomBar: true, allows: canUseCounter },
  { href: "/niveles", key: "levels", icon: Layers, section: "management", onBottomBar: true, allows: requires("tiers.manage") },
  { href: "/usuarios", key: "users", icon: UserCog, section: "management", onBottomBar: false, allows: requires("users.manage") },
  { href: "/plan", key: "plan", icon: Gauge, section: "management", onBottomBar: false, allows: requires("business.manage") },
  { href: "/configuracion", key: "settings", icon: Settings, section: "management", onBottomBar: false, allows: requires("business.manage") },
];

export function navItemsFor(granted: readonly Permission[]): BusinessNavItem[] {
  return businessNavItems.filter((item) => item.allows({ permissions: granted }));
}
