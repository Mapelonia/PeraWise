import {
  LayoutDashboard,
  ArrowLeftRight,
  TrendingUp,
  TrendingDown,
  PieChart,
  Target,
  BarChart3,
  CalendarDays,
  Repeat,
  Settings,
} from "lucide-react";

// Single source of truth for routes, sidebar items and page headers.
export const NAV_ITEMS = [
  { path: "/", label: "Dashboard", icon: LayoutDashboard },
  { path: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { path: "/income", label: "Income", icon: TrendingUp },
  { path: "/expenses", label: "Expenses", icon: TrendingDown },
  { path: "/budget", label: "Budget", icon: PieChart },
  { path: "/savings-goals", label: "Savings Goals", icon: Target },
  { path: "/analytics", label: "Analytics", icon: BarChart3 },
  { path: "/calendar", label: "Calendar", icon: CalendarDays },
  { path: "/recurring", label: "Recurring", icon: Repeat },
];

export const SETTINGS_ITEM = { path: "/settings", label: "Settings", icon: Settings };

