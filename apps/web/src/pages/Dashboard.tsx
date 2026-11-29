import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuthStore } from "@/stores/auth";

interface RunItem {
  id: string;
  name: string;
  coverage: string;
  result: "Passed" | "Failed 2 of 3" | "Flaky" | "Skipped";
  when: string;
  isLink?: boolean;
}

export function DashboardPage() {
  const navigate = useNavigate();
  const { user, organization } = useAuthStore();
  const [envFilter, setEnvFilter] = useState("Staging");
  const [dateFilter, setDateFilter] = useState("Last 7 days");
  const [statusFilter, setStatusFilter] = useState("All statuses");

  const recentRuns: RunItem[] = [
    {
      id: "run-1",
      name: "Add to cart updates the total",
      coverage: "Chrome, Safari, Pixel 7",
      result: "Passed",
      when: "4 min ago",
    },
    {
      id: "run-1284",
      name: "Guest checkout with saved address",
      coverage: "Chrome, Firefox",
      result: "Failed 2 of 3",
      when: "22 min ago",
      isLink: true,
    },
    {
      id: "run-3",
      name: "Promo code rejects expired coupon",
      coverage: "Chrome",
      result: "Flaky",
      when: "41 min ago",
    },
    {
      id: "run-4",
      name: "Sign in with valid account",
      coverage: "Chrome, Edge, iPhone 15",
      result: "Passed",
      when: "1 h ago",
    },
    {
      id: "run-5",
      name: "Contact form shows required fields",
      coverage: "Firefox 128, Safari 17",
      result: "Skipped",
      when: "2 h ago",
    },
  ];

  const getResultBadge = (result: RunItem["result"]) => {
    switch (result) {
      case "Passed":
        return <span className="bg-[#E7F6EE] text-[#1A7F4B] px-2 py-0.5 rounded-full text-xs font-medium">Passed</span>;
      case "Failed 2 of 3":
        return <span className="bg-[#FDECEC] text-[#B42318] px-2 py-0.5 rounded-full text-xs font-medium">Failed 2 of 3</span>;
      case "Flaky":
        return <span className="bg-[#FDF3E1] text-[#9A5B00] px-2 py-0.5 rounded-full text-xs font-medium">Flaky</span>;
      case "Skipped":
        return <span className="bg-[#EEF1F4] text-[#5B6472] px-2 py-0.5 rounded-full text-xs font-medium">Skipped</span>;
    }
  };

  const userInitials =
    user?.firstName && user?.lastName
      ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase()
      : "MK";

  return (
    <div className="flex h-[calc(100vh-45px)] w-full font-sans bg-[#F5F6F8] text-[#111827] overflow-hidden">
      {/* Primary Sidebar */}
      <nav
        aria-label="Primary"
        className="w-[232px] shrink-0 bg-[#FFFFFF] border-r border-[#E3E6EB] flex flex-col p-[18px_14px] gap-[18px] box-border"
      >
        <div className="flex items-center gap-2.5 px-1.5">
          <div className="w-7 h-7 rounded-lg bg-[#2F5BEA] text-white flex items-center justify-center font-bold text-sm">
            S
          </div>
          <div className="font-bold text-[17px] tracking-tight">TestPilot</div>
        </div>

        <button className="border border-[#D5DAE1] rounded-lg p-[9px_10px] bg-[#FAFBFC] text-[13px] text-left cursor-pointer hover:border-gray-400 transition-colors">
          <div className="text-[11px] text-[#5B6472]">Project</div>
          <div className="font-semibold text-[#111827]">
            {organization?.name || "Checkout Web"} &middot; Staging &#9662;
          </div>
        </button>

        <ul className="list-none m-0 p-0 flex flex-col gap-0.5 text-sm">
          <li>
            <Link
              to="/"
              className="flex justify-between items-center px-2.5 py-2 rounded-lg bg-[#EAF0FF] text-[#1D3FBF] font-semibold"
            >
              <span>Home</span>
            </Link>
          </li>
          <li>
            <Link
              to="/projects"
              className="flex justify-between items-center px-2.5 py-2 rounded-lg text-[#374151] hover:bg-gray-100 transition-colors"
            >
              <span>Tests</span>
              <span className="text-[#5B6472] text-xs">148</span>
            </Link>
          </li>
          <li>
            <Link
              to="/recorder"
              className="flex justify-between items-center px-2.5 py-2 rounded-lg text-[#374151] hover:bg-gray-100 transition-colors"
            >
              <span>Recorder</span>
            </Link>
          </li>
          <li>
            <Link
              to="/results"
              className="flex justify-between items-center px-2.5 py-2 rounded-lg text-[#374151] hover:bg-gray-100 transition-colors"
            >
              <span>Test runs</span>
              <span className="bg-[#FDECEC] text-[#B42318] text-[11px] px-2 py-0.5 rounded-full font-medium">
                6 failed
              </span>
            </Link>
          </li>
          <li>
            <Link
              to="/automation"
              className="flex justify-between items-center px-2.5 py-2 rounded-lg text-[#374151] hover:bg-gray-100 transition-colors"
            >
              <span>Schedules</span>
            </Link>
          </li>
          <li>
            <Link
              to="/projects"
              className="flex justify-between items-center px-2.5 py-2 rounded-lg text-[#374151] hover:bg-gray-100 transition-colors"
            >
              <span>Environments</span>
            </Link>
          </li>
          <li>
            <Link
              to="/integrations"
              className="flex justify-between items-center px-2.5 py-2 rounded-lg text-[#374151] hover:bg-gray-100 transition-colors"
            >
              <span>Integrations</span>
            </Link>
          </li>
          <li>
            <Link
              to="/reports"
              className="flex justify-between items-center px-2.5 py-2 rounded-lg text-[#374151] hover:bg-gray-100 transition-colors"
            >
              <span>Reports and insights</span>
            </Link>
          </li>
          <li>
            <Link
              to="/team"
              className="flex justify-between items-center px-2.5 py-2 rounded-lg text-[#374151] hover:bg-gray-100 transition-colors"
            >
              <span>Team settings</span>
            </Link>
          </li>
        </ul>

        <div className="mt-auto text-xs text-[#5B6472] border-t border-[#E3E6EB] pt-3 leading-relaxed">
          Workspace: {organization?.name || "Northwind QA"}
          <br />
          Plan usage: 62% of run minutes
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Top Header */}
        <header className="h-[60px] shrink-0 bg-[#FFFFFF] border-b border-[#E3E6EB] flex items-center gap-3 px-6 box-border">
          <input
            id="gs"
            placeholder="Search tests, runs, steps (Ctrl K)"
            className="flex-none w-[380px] h-[34px] border border-[#D5DAE1] rounded-lg px-3 text-[13px] bg-white outline-none focus:border-[#2F5BEA]"
          />
          <div className="flex-1" />
          <button
            aria-label="Notifications, 3 unread"
            className="h-[34px] w-[34px] border border-[#D5DAE1] rounded-lg bg-white flex items-center justify-center cursor-pointer hover:bg-gray-50 text-sm"
          >
            &#128276;
          </button>
          <button
            aria-label="Help"
            className="h-[34px] w-[34px] border border-[#D5DAE1] rounded-lg bg-white flex items-center justify-center cursor-pointer hover:bg-gray-50 font-medium text-sm text-[#5B6472]"
          >
            ?
          </button>
          <div className="w-[34px] h-[34px] rounded-full bg-[#E4E9F5] flex items-center justify-center font-semibold text-[#1D3FBF] text-[13px]">
            {userInitials}
          </div>
        </header>

        {/* Scrollable Dashboard View */}
        <div className="flex-1 overflow-auto p-[22px_24px] box-border flex flex-col gap-[18px]">
          {/* Header & Controls */}
          <div className="flex items-end gap-4 flex-wrap">
            <div className="flex-1 min-w-[240px]">
              <h1 className="m-0 text-2xl font-bold tracking-tight">Quality overview</h1>
              <p className="mt-1 text-[#5B6472] text-sm">
                Checkout Web &middot; Staging &middot; last 7 days &middot; updated 4 min ago
              </p>
            </div>
            <div role="group" aria-label="Filters" className="flex gap-2 text-[13px]">
              <select
                value={envFilter}
                onChange={(e) => setEnvFilter(e.target.value)}
                aria-label="Environment"
                className="h-[32px] border border-[#D5DAE1] rounded-lg px-2 bg-white outline-none cursor-pointer"
              >
                <option>Staging</option>
                <option>Production (read-only)</option>
              </select>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Date range"
                className="h-[32px] border border-[#D5DAE1] rounded-lg px-2 bg-white outline-none cursor-pointer"
              >
                <option>Last 7 days</option>
                <option>Last 30 days</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Status"
                className="h-[32px] border border-[#D5DAE1] rounded-lg px-2 bg-white outline-none cursor-pointer"
              >
                <option>All statuses</option>
                <option>Failed</option>
                <option>Flaky</option>
              </select>
            </div>
            <Link
              to="/author"
              className="inline-flex items-center h-[36px] px-3.5 rounded-lg bg-[#2F5BEA] hover:bg-[#1D3FBF] text-white font-semibold text-sm transition-colors shadow-xs"
            >
              + Create a test
            </Link>
          </div>

          {/* Key Metrics 4-Card Grid */}
          <section
            aria-label="Key metrics"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
          >
            <Link
              to="/projects"
              className="bg-white border border-[#E3E6EB] rounded-xl p-[14px_16px] text-[#111827] block hover:border-gray-400 transition-colors shadow-xs"
            >
              <div className="text-xs text-[#5B6472]">Total tests</div>
              <div className="text-[28px] font-bold mt-1">148</div>
              <div className="text-xs text-[#1A7F4B] mt-0.5 font-medium">+9 created this week</div>
            </Link>
            <div className="bg-white border border-[#E3E6EB] rounded-xl p-[14px_16px] text-[#111827] block shadow-xs">
              <div className="text-xs text-[#5B6472]">Pass rate</div>
              <div className="text-[28px] font-bold mt-1">92.4%</div>
              <div className="text-xs text-[#5B6472] mt-0.5">412 of 446 runs passed</div>
            </div>
            <Link
              to="/results"
              className="bg-white border border-[#E3E6EB] rounded-xl p-[14px_16px] text-[#111827] block hover:border-red-300 transition-colors shadow-xs"
            >
              <div className="text-xs text-[#5B6472]">Failed tests</div>
              <div className="text-[28px] font-bold mt-1 text-[#B42318]">6</div>
              <div className="text-xs text-[#5B6472] mt-0.5">2 with suggested repairs</div>
            </Link>
            <div className="bg-white border border-[#E3E6EB] rounded-xl p-[14px_16px] text-[#111827] block shadow-xs">
              <div className="text-xs text-[#5B6472]">Flaky tests</div>
              <div className="text-[28px] font-bold mt-1 text-[#9A5B00]">4</div>
              <div className="text-xs text-[#5B6472] mt-0.5">Passed on retry in last 7 days</div>
            </div>
          </section>

          {/* Split Sections */}
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)] gap-3.5">
            {/* Recent test runs */}
            <section
              aria-labelledby="runs-h"
              className="bg-white border border-[#E3E6EB] rounded-xl overflow-hidden shadow-xs"
            >
              <div className="flex items-center px-4 py-3 border-b border-[#E3E6EB]">
                <h2 id="runs-h" className="m-0 text-[15px] font-semibold flex-1">
                  Recent test runs
                </h2>
                <Link to="/results" className="text-[13px] text-[#2F5BEA] hover:underline font-medium">
                  View all runs
                </Link>
              </div>
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className="text-left text-[#5B6472] bg-[#FAFBFC]">
                    <th scope="col" className="p-[8px_16px] font-medium">
                      Test
                    </th>
                    <th scope="col" className="font-medium">
                      Coverage
                    </th>
                    <th scope="col" className="font-medium">
                      Result
                    </th>
                    <th scope="col" className="font-medium">
                      When
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {recentRuns.map((r) => (
                    <tr key={r.id} className="border-t border-[#EEF1F4] hover:bg-gray-50/60">
                      <td className="p-[9px_16px] font-medium">
                        {r.isLink ? (
                          <Link to="/results" className="text-[#2F5BEA] hover:underline font-semibold">
                            {r.name}
                          </Link>
                        ) : (
                          r.name
                        )}
                      </td>
                      <td className="text-[#5B6472]">{r.coverage}</td>
                      <td>{getResultBadge(r.result)}</td>
                      <td className="text-[#5B6472]">{r.when}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>

            {/* Upcoming Schedules & Setup Status */}
            <div className="flex flex-col gap-3.5">
              <section
                aria-labelledby="sched-h"
                className="bg-white border border-[#E3E6EB] rounded-xl p-[14px_16px] shadow-xs"
              >
                <h2 id="sched-h" className="m-0 mb-2.5 text-[15px] font-semibold">
                  Upcoming scheduled runs
                </h2>
                <ul className="list-none m-0 p-0 text-[13px] flex flex-col gap-2.5">
                  <li className="flex justify-between items-center">
                    <span>Checkout regression (14 tests)</span>
                    <span className="text-[#5B6472]">Today 18:00 IST</span>
                  </li>
                  <li className="flex justify-between items-center">
                    <span>Smoke: login and search</span>
                    <span className="text-[#5B6472]">Mon 07:30 IST</span>
                  </li>
                  <li className="flex justify-between items-center">
                    <span>Visual baseline check</span>
                    <span className="text-[#5B6472]">Mon 09:00 IST</span>
                  </li>
                </ul>
              </section>

              <section className="bg-white border border-[#E3E6EB] rounded-xl p-[14px_16px] shadow-xs">
                <h2 className="m-0 mb-2.5 text-[15px] font-semibold">Setup status</h2>
                <div className="text-[13px] flex flex-col gap-2">
                  <div className="flex justify-between items-center">
                    <span>Recorder extension</span>
                    <span className="text-[#1A7F4B] font-medium flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#1A7F4B]" />
                      Connected
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>GitHub pull requests</span>
                    <span className="text-[#1A7F4B] font-medium flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#1A7F4B]" />
                      Connected
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Slack alerts</span>
                    <span className="text-[#9A5B00] font-medium">Needs reauthorization</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span>Staging base URL</span>
                    <span className="text-[#1A7F4B] font-medium flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-[#1A7F4B]" />
                      Reachable
                    </span>
                  </div>
                </div>
              </section>
            </div>
          </div>

          {/* Activity by Teammates */}
          <section
            aria-labelledby="act-h"
            className="bg-white border border-[#E3E6EB] rounded-xl p-[14px_16px] shadow-xs"
          >
            <h2 id="act-h" className="m-0 mb-2 text-[15px] font-semibold">
              Recent activity by teammates
            </h2>
            <div className="text-[13px] text-[#374151] flex flex-col gap-1.5">
              <div>
                <strong>Priya R.</strong> edited the locator for &ldquo;Apply coupon button&rdquo; &middot; 12 min ago
              </div>
              <div>
                <strong>Daniel O.</strong> added 3 rows to the data set &ldquo;Shipping addresses&rdquo; &middot; 1 h ago
              </div>
              <div>
                <strong>Ananya S.</strong> accepted an AI repair on &ldquo;Guest checkout&rdquo; &middot; yesterday
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
