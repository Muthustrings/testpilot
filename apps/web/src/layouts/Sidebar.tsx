import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  FolderKanban,
  Globe,
  Play,
  History,
  FileBarChart,
  ScanEye,
  Plug,
  Users,
  Settings,
  CheckCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  { to: "/", icon: LayoutDashboard, label: "Overview" },
  { to: "/projects", icon: FolderKanban, label: "Projects" },
  { to: "/browser-lab", icon: Globe, label: "Browser Lab" },
  { to: "/automation", icon: Play, label: "Automation" },
  { to: "/test-history", icon: History, label: "Test History" },
  { to: "/reports", icon: FileBarChart, label: "Reports" },
  { to: "/visual-testing", icon: ScanEye, label: "Visual Testing" },
  { to: "/integrations", icon: Plug, label: "Integrations" },
  { to: "/team", icon: Users, label: "Team" },
  { to: "/settings", icon: Settings, label: "Settings" },
];

export function Sidebar() {
  return (
    <aside className="fixed left-0 top-0 z-40 flex h-screen w-64 flex-col border-r border-sidebar-border bg-sidebar-background">
      <div className="flex h-16 items-center gap-2.5 border-b border-sidebar-border px-6">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary">
          <CheckCircle className="h-4.5 w-4.5 text-primary-foreground" />
        </div>
        <div>
          <span className="text-sm font-bold text-foreground">TestPilot</span>
          <span className="ml-1 text-xs text-muted-foreground">Cloud</span>
        </div>
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === "/"}
            className={({ isActive }) =>
              cn(
                "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-sidebar-accent text-sidebar-primary"
                  : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
              )
            }
          >
            <Icon className="h-4 w-4 shrink-0" />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-sidebar-border p-4">
        <div className="rounded-md bg-sidebar-accent/50 p-3">
          <p className="text-xs font-medium text-sidebar-foreground">Free Plan</p>
          <p className="text-xs text-muted-foreground">0 / 100 executions</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
            <div className="h-full w-0 rounded-full bg-primary" />
          </div>
        </div>
      </div>
    </aside>
  );
}
