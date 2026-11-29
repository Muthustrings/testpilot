import { useLocation, useNavigate } from "react-router-dom";
import { useAuthStore } from "@/stores/auth";
import { LogOut, User } from "lucide-react";

interface NavTab {
  id: string;
  label: string;
  path: string;
}

const TABS: NavTab[] = [
  { id: "home", label: "Home", path: "/" },
  { id: "author", label: "Plain-English authoring", path: "/author" },
  { id: "recorder", label: "Recorder & locator studio", path: "/recorder" },
  { id: "run", label: "Run setup", path: "/run-setup" },
  { id: "results", label: "Results & AI repair", path: "/results" },
  { id: "projects", label: "Projects", path: "/projects" },
];

export function MockNavBar() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, organization, logout } = useAuthStore();

  const getActiveTab = () => {
    const p = location.pathname;
    if (p === "/author") return "author";
    if (p === "/recorder") return "recorder";
    if (p === "/run-setup") return "run";
    if (p.startsWith("/results") || p.startsWith("/test-runs")) return "results";
    if (p.startsWith("/projects")) return "projects";
    return "home";
  };

  const activeTab = getActiveTab();

  return (
    <nav
      className="sticky top-0 z-50 flex items-center justify-between gap-3 bg-[#111827] px-4 py-2.5 text-white border-b border-gray-800"
      aria-label="Navigation"
    >
      <div className="flex items-center gap-4 flex-wrap">
        <button
          onClick={() => navigate("/")}
          className="font-bold text-base tracking-tight flex items-center gap-2 text-white cursor-pointer bg-transparent border-0 p-0"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#2F5BEA] text-xs font-black text-white shadow-sm">
            TP
          </span>
          <span className="text-white font-semibold">TestPilot</span>
        </button>

        <div className="flex items-center gap-1.5 flex-wrap">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => navigate(tab.path)}
                aria-selected={isActive}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer border ${
                  isActive
                    ? "bg-[#2F5BEA] border-[#2F5BEA] text-white shadow-sm font-semibold"
                    : "bg-transparent text-[#D1D5DB] border-[#374151] hover:bg-gray-800 hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex items-center gap-3">
        {organization && (
          <span className="text-xs text-gray-400 hidden sm:inline-block border border-gray-700 rounded-md px-2 py-1 bg-gray-900">
            {organization.name}
          </span>
        )}
        {user && (
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-gray-200 hidden md:inline-block">
              {user.firstName} {user.lastName}
            </span>
            <div className="h-7 w-7 rounded-full bg-[#2F5BEA] text-white text-xs font-bold flex items-center justify-center">
              {user.firstName?.[0] || "U"}
            </div>
            <button
              onClick={() => logout()}
              title="Sign out"
              className="text-gray-400 hover:text-white p-1 rounded-md hover:bg-gray-800 transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </nav>
  );
}
