import { NavLink } from "react-router-dom";
import { NAV_ITEMS, SETTINGS_ITEM } from "../../config/navigation";
import Logo from "./Logo";
import ThemeToggle from "./ThemeToggle";

function SidebarLink({ item, onNavigate }) {
  const Icon = item.icon;
  return (
    <NavLink
      to={item.path}
      end={item.path === "/"}
      onClick={onNavigate}
      className={({ isActive }) =>
        `group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
          isActive
            ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400"
            : "text-navy-600 hover:bg-slate-100 dark:text-navy-200 dark:hover:bg-navy-800"
        }`
      }
    >
      <Icon className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover:scale-110" aria-hidden="true" />
      <span>{item.label}</span>
    </NavLink>
  );
}

export default function Sidebar({ onNavigate }) {
  return (
    <div className="flex h-full flex-col bg-white dark:bg-navy-900">
      <div className="px-5 py-6">
        <Logo />
      </div>

      <nav aria-label="Main" className="flex-1 space-y-1 overflow-y-auto px-3">
        {NAV_ITEMS.map((item) => (
          <SidebarLink key={item.path} item={item} onNavigate={onNavigate} />
        ))}
      </nav>

      <div className="space-y-1 border-t border-slate-200/70 p-3 dark:border-navy-800">
        <ThemeToggle showLabel />
        <SidebarLink item={SETTINGS_ITEM} onNavigate={onNavigate} />
      </div>
    </div>
  );
}
