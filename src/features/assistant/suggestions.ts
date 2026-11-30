import { CalendarClock, Layers, Receipt, Users } from "lucide-react";

export const suggestions = [
  { key: "customers", icon: Users },
  { key: "expiring", icon: CalendarClock },
  { key: "movements", icon: Receipt },
  { key: "tiers", icon: Layers },
] as const;
