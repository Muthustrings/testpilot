import { useState } from "react";
import { Link } from "react-router-dom";

export function DataFlowDiagramPage() {
  const [activeTab, setActiveTab] = useState<"l0" | "l1" | "layers">("l0");

  return (
    <div className="flex flex-col min-h-[calc(100vh-45px)] w-full font-sans bg-[#0a0f1e] text-[#e6ecff] p-6 sm:p-10 box-border overflow-auto">
      {/* Header */}
      <header className="max-w-[1240px] w-full mx-auto mb-7">
        <div className="flex items-center justify-between mb-2">
          <div className="text-xs tracking-[0.18em] uppercase text-[#22d3ee] font-semibold">
            Stepwise &middot; AI no-code testing platform
          </div>
          <Link
            to="/"
            className="text-xs text-[#8b98b8] hover:text-[#e6ecff] flex items-center gap-1.5 transition-colors border border-[#23324f] px-3 py-1.5 rounded-full bg-[#111a2e]"
          >
            &larr; Back to Platform Home
          </Link>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-white mt-1">
          Data Flow and Full Application Workflow
        </h1>
        <p className="text-[#8b98b8] mt-2.5 max-w-[780px] leading-relaxed text-sm sm:text-[15px]">
          Level 0 shows the system as one process with its external actors. Level 1 breaks the platform into its seven
          core processes, the data stores they use, and the flows between them. The layers below cover the front end,
          back end, and UI screens.
        </p>

        {/* Tab Switcher */}
        <div className="flex gap-2 mt-5 flex-wrap" role="tablist">
          <button
            onClick={() => setActiveTab("l0")}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-all cursor-pointer border ${
              activeTab === "l0"
                ? "text-[#06121f] bg-gradient-to-r from-[#22d3ee] to-[#a78bfa] border-transparent font-semibold shadow-md"
                : "bg-[#111a2e] border-[#23324f] text-[#8b98b8] hover:text-[#e6ecff] hover:border-[#3a4d78]"
            }`}
          >
            Level 0 &middot; Context
          </button>
          <button
            onClick={() => setActiveTab("l1")}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-all cursor-pointer border ${
              activeTab === "l1"
                ? "text-[#06121f] bg-gradient-to-r from-[#22d3ee] to-[#a78bfa] border-transparent font-semibold shadow-md"
                : "bg-[#111a2e] border-[#23324f] text-[#8b98b8] hover:text-[#e6ecff] hover:border-[#3a4d78]"
            }`}
          >
            Level 1 &middot; Processes
          </button>
          <button
            onClick={() => setActiveTab("layers")}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-all cursor-pointer border ${
              activeTab === "layers"
                ? "text-[#06121f] bg-gradient-to-r from-[#22d3ee] to-[#a78bfa] border-transparent font-semibold shadow-md"
                : "bg-[#111a2e] border-[#23324f] text-[#8b98b8] hover:text-[#e6ecff] hover:border-[#3a4d78]"
            }`}
          >
            Layers and UI
          </button>
        </div>
      </header>

      {/* Main Diagram Card */}
      {activeTab === "l0" && (
        <section className="max-w-[1240px] w-full mx-auto bg-gradient-to-b from-[#111a2e]/95 to-[#0c1324]/95 border border-[#23324f] rounded-2xl p-6 shadow-2xl">
          <svg viewBox="0 0 1200 500" role="img" aria-label="Level 0 context diagram" className="w-full h-auto">
            <defs>
              <marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0 L10 5 L0 10 z" fill="#7dd3fc" />
              </marker>
              <marker id="arrV" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0 L10 5 L0 10 z" fill="#c4b5fd" />
              </marker>
              <linearGradient id="gProc" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#22d3ee" stopOpacity="0.25" />
                <stop offset="1" stopColor="#a78bfa" stopOpacity="0.35" />
              </linearGradient>
              <linearGradient id="gEnt" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#1a2740" />
                <stop offset="1" stopColor="#121c33" />
              </linearGradient>
            </defs>

            {/* Central Process */}
            <rect x="430" y="170" width="340" height="160" rx="24" fill="url(#gProc)" stroke="#22d3ee" strokeWidth="1.6" />
            <text x="600" y="215" textAnchor="middle" fill="#e6ecff" fontSize="13" fontWeight="600" letterSpacing="2">0</text>
            <text x="600" y="246" textAnchor="middle" fill="#e6ecff" fontSize="22" fontWeight="700">Stepwise Platform</text>
            <text x="600" y="272" textAnchor="middle" fill="#8b98b8" fontSize="13">Author, record, run, and repair</text>
            <text x="600" y="292" textAnchor="middle" fill="#8b98b8" fontSize="13">no-code tests with AI</text>

            {/* Entities */}
            <rect x="30" y="195" width="180" height="90" rx="16" fill="url(#gEnt)" stroke="#fbbf24" strokeWidth="1.4" />
            <text x="120" y="232" textAnchor="middle" fill="#fbbf24" fontSize="12" letterSpacing="1.5">ACTOR</text>
            <text x="120" y="258" textAnchor="middle" fill="#e6ecff" fontSize="17" fontWeight="600">QA User</text>
            <text x="120" y="276" textAnchor="middle" fill="#8b98b8" fontSize="12">Writes and reviews tests</text>

            <rect x="990" y="195" width="180" height="90" rx="16" fill="url(#gEnt)" stroke="#fbbf24" strokeWidth="1.4" />
            <text x="1080" y="232" textAnchor="middle" fill="#fbbf24" fontSize="12" letterSpacing="1.5">SYSTEM UNDER TEST</text>
            <text x="1080" y="258" textAnchor="middle" fill="#e6ecff" fontSize="17" fontWeight="600">Target Web App</text>
            <text x="1080" y="276" textAnchor="middle" fill="#8b98b8" fontSize="12">Browser runs against it</text>

            <rect x="430" y="18" width="340" height="88" rx="16" fill="url(#gEnt)" stroke="#fbbf24" strokeWidth="1.4" />
            <text x="600" y="48" textAnchor="middle" fill="#fbbf24" fontSize="12" letterSpacing="1.5">EXTERNAL SERVICE</text>
            <text x="600" y="74" textAnchor="middle" fill="#e6ecff" fontSize="17" fontWeight="600">LLM API</text>
            <text x="600" y="92" textAnchor="middle" fill="#8b98b8" fontSize="12">Generates steps, proposes repairs</text>

            <rect x="430" y="400" width="340" height="88" rx="16" fill="url(#gEnt)" stroke="#fbbf24" strokeWidth="1.4" />
            <text x="600" y="430" textAnchor="middle" fill="#fbbf24" fontSize="12" letterSpacing="1.5">EXTERNAL SERVICE</text>
            <text x="600" y="456" textAnchor="middle" fill="#e6ecff" fontSize="17" fontWeight="600">CI and Notifications</text>
            <text x="600" y="474" textAnchor="middle" fill="#8b98b8" fontSize="12">Triggers runs, receives alerts</text>

            {/* Flows: user */}
            <path d="M210 225 C 300 225, 330 230, 430 230" fill="none" stroke="#7dd3fc" strokeWidth="2" strokeDasharray="6 6" markerEnd="url(#arr)" className="animate-pulse" />
            <text x="318" y="216" textAnchor="middle" fill="#7dd3fc" fontSize="12">describe, record, run</text>
            <path d="M430 262 C 330 262, 300 268, 210 268" fill="none" stroke="#c4b5fd" strokeWidth="2" markerEnd="url(#arrV)" />
            <text x="318" y="290" textAnchor="middle" fill="#c4b5fd" fontSize="12">results, repair proposals</text>

            {/* Flows: target app */}
            <path d="M770 230 C 860 230, 900 230, 990 230" fill="none" stroke="#7dd3fc" strokeWidth="2" markerEnd="url(#arr)" />
            <text x="880" y="222" textAnchor="middle" fill="#7dd3fc" fontSize="12">drives browser</text>
            <path d="M990 262 C 900 262, 860 262, 770 262" fill="none" stroke="#c4b5fd" strokeWidth="2" markerEnd="url(#arrV)" />
            <text x="880" y="290" textAnchor="middle" fill="#c4b5fd" fontSize="12">page state, screenshots</text>

            {/* Flows: LLM */}
            <path d="M600 106 L600 170" fill="none" stroke="#7dd3fc" strokeWidth="2" markerEnd="url(#arr)" />
            <text x="612" y="142" fill="#7dd3fc" fontSize="12">prompts</text>
            <path d="M622 170 L622 106" fill="none" stroke="#c4b5fd" strokeWidth="2" markerEnd="url(#arrV)" />
            <text x="634" y="142" fill="#c4b5fd" fontSize="12">steps, fixes</text>

            {/* Flows: CI */}
            <path d="M600 400 L600 330" fill="none" stroke="#7dd3fc" strokeWidth="2" markerEnd="url(#arr)" />
            <text x="612" y="372" fill="#7dd3fc" fontSize="12">scheduled trigger</text>
            <path d="M622 330 L622 400" fill="none" stroke="#c4b5fd" strokeWidth="2" markerEnd="url(#arrV)" />
            <text x="634" y="372" fill="#c4b5fd" fontSize="12">alerts, reports</text>
          </svg>

          <div className="flex gap-4.5 flex-wrap mt-3 text-xs text-[#8b98b8] pt-3 border-t border-[#23324f]">
            <span className="inline-flex items-center gap-2">
              <i className="w-3.5 h-3.5 rounded bg-[#7dd3fc] inline-block" /> Data sent to the system
            </span>
            <span className="inline-flex items-center gap-2">
              <i className="w-3.5 h-3.5 rounded bg-[#c4b5fd] inline-block" /> Data returned to actors and services
            </span>
          </div>
        </section>
      )}

      {/* Level 1 Process Diagram */}
      {activeTab === "l1" && (
        <section className="max-w-[1240px] w-full mx-auto bg-gradient-to-b from-[#111a2e]/95 to-[#0c1324]/95 border border-[#23324f] rounded-2xl p-6 shadow-2xl">
          <svg viewBox="0 0 1200 740" role="img" aria-label="Level 1 process diagram" className="w-full h-auto">
            <defs>
              <marker id="a1" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0 L10 5 L0 10 z" fill="#7dd3fc" />
              </marker>
              <marker id="a2" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0 L10 5 L0 10 z" fill="#c4b5fd" />
              </marker>
              <marker id="a3" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0 L10 5 L0 10 z" fill="#34d399" />
              </marker>
              <linearGradient id="gP" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#1e2d52" />
                <stop offset="1" stopColor="#16213f" />
              </linearGradient>
              <linearGradient id="gE" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#2a2140" />
                <stop offset="1" stopColor="#1b1630" />
              </linearGradient>
              <linearGradient id="gS" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#10291f" />
                <stop offset="1" stopColor="#0c1f18" />
              </linearGradient>
            </defs>

            {/* External entities */}
            <rect x="30" y="200" width="150" height="60" rx="12" fill="url(#gE)" stroke="#fbbf24" />
            <text x="105" y="226" textAnchor="middle" fill="#fbbf24" fontSize="10" letterSpacing="1.2">ACTOR</text>
            <text x="105" y="246" textAnchor="middle" fill="#e6ecff" fontSize="14" fontWeight="600">QA User</text>

            <rect x="1000" y="70" width="160" height="60" rx="12" fill="url(#gE)" stroke="#fbbf24" />
            <text x="1080" y="96" textAnchor="middle" fill="#fbbf24" fontSize="10" letterSpacing="1.2">EXTERNAL</text>
            <text x="1080" y="116" textAnchor="middle" fill="#e6ecff" fontSize="14" fontWeight="600">CI and Alerts</text>

            <rect x="1000" y="190" width="160" height="60" rx="12" fill="url(#gE)" stroke="#fbbf24" />
            <text x="1080" y="216" textAnchor="middle" fill="#fbbf24" fontSize="10" letterSpacing="1.2">EXTERNAL</text>
            <text x="1080" y="236" textAnchor="middle" fill="#e6ecff" fontSize="14" fontWeight="600">LLM API</text>

            <rect x="1000" y="430" width="160" height="60" rx="12" fill="url(#gE)" stroke="#fbbf24" />
            <text x="1080" y="456" textAnchor="middle" fill="#fbbf24" fontSize="10" letterSpacing="1.2">SYSTEM UNDER TEST</text>
            <text x="1080" y="476" textAnchor="middle" fill="#e6ecff" fontSize="14" fontWeight="600">Target Web App</text>

            {/* Processes 1.0 to 7.0 */}
            <g>
              <rect x="380" y="70" width="170" height="64" rx="14" fill="url(#gP)" stroke="#22d3ee" />
              <text x="395" y="92" fill="#22d3ee" fontSize="11" fontWeight="700">1.0</text>
              <text x="465" y="112" textAnchor="middle" fill="#e6ecff" fontSize="14" fontWeight="600">Auth and Workspace</text>
              <text x="465" y="128" textAnchor="middle" fill="#8b98b8" fontSize="11">Sign-in, roles</text>
            </g>
            <g>
              <rect x="380" y="190" width="170" height="64" rx="14" fill="url(#gP)" stroke="#22d3ee" />
              <text x="395" y="212" fill="#22d3ee" fontSize="11" fontWeight="700">2.0</text>
              <text x="465" y="232" textAnchor="middle" fill="#e6ecff" fontSize="14" fontWeight="600">Author Tests</text>
              <text x="465" y="248" textAnchor="middle" fill="#8b98b8" fontSize="11">Plain English to steps</text>
            </g>
            <g>
              <rect x="380" y="310" width="170" height="64" rx="14" fill="url(#gP)" stroke="#22d3ee" />
              <text x="395" y="332" fill="#22d3ee" fontSize="11" fontWeight="700">3.0</text>
              <text x="465" y="352" textAnchor="middle" fill="#e6ecff" fontSize="14" fontWeight="600">Record and Locate</text>
              <text x="465" y="368" textAnchor="middle" fill="#8b98b8" fontSize="11">Recorder, locator picker</text>
            </g>
            <g>
              <rect x="380" y="430" width="170" height="64" rx="14" fill="url(#gP)" stroke="#22d3ee" />
              <text x="395" y="452" fill="#22d3ee" fontSize="11" fontWeight="700">4.0</text>
              <text x="465" y="472" textAnchor="middle" fill="#e6ecff" fontSize="14" fontWeight="600">Test Library</text>
              <text x="465" y="488" textAnchor="middle" fill="#8b98b8" fontSize="11">Versions, suites, tags</text>
            </g>
            <g>
              <rect x="680" y="70" width="170" height="64" rx="14" fill="url(#gP)" stroke="#a78bfa" />
              <text x="695" y="92" fill="#a78bfa" fontSize="11" fontWeight="700">7.0</text>
              <text x="765" y="112" textAnchor="middle" fill="#e6ecff" fontSize="14" fontWeight="600">Schedules &amp; Integrations</text>
              <text x="765" y="128" textAnchor="middle" fill="#8b98b8" fontSize="11">Cron, webhooks, alerts</text>
            </g>
            <g>
              <rect x="680" y="310" width="170" height="64" rx="14" fill="url(#gP)" stroke="#a78bfa" />
              <text x="695" y="332" fill="#a78bfa" fontSize="11" fontWeight="700">6.0</text>
              <text x="765" y="352" textAnchor="middle" fill="#e6ecff" fontSize="14" fontWeight="600">Results and AI Repair</text>
              <text x="765" y="368" textAnchor="middle" fill="#8b98b8" fontSize="11">Evidence, proposals</text>
            </g>
            <g>
              <rect x="680" y="430" width="170" height="64" rx="14" fill="url(#gP)" stroke="#a78bfa" />
              <text x="695" y="452" fill="#a78bfa" fontSize="11" fontWeight="700">5.0</text>
              <text x="765" y="472" textAnchor="middle" fill="#e6ecff" fontSize="14" fontWeight="600">Run Orchestrator</text>
              <text x="765" y="488" textAnchor="middle" fill="#8b98b8" fontSize="11">Queue, browser workers</text>
            </g>

            {/* Data stores D1 to D4 */}
            <g>
              <rect x="30" y="600" width="180" height="56" rx="8" fill="url(#gS)" stroke="#34d399" />
              <text x="120" y="624" textAnchor="middle" fill="#34d399" fontSize="11" letterSpacing="1">D1 &middot; PostgreSQL</text>
              <text x="120" y="642" textAnchor="middle" fill="#e6ecff" fontSize="13" fontWeight="600">Users and Workspaces</text>
            </g>
            <g>
              <rect x="300" y="600" width="180" height="56" rx="8" fill="url(#gS)" stroke="#34d399" />
              <text x="390" y="624" textAnchor="middle" fill="#34d399" fontSize="11" letterSpacing="1">D2 &middot; PostgreSQL</text>
              <text x="390" y="642" textAnchor="middle" fill="#e6ecff" fontSize="13" fontWeight="600">Tests and Results</text>
            </g>
            <g>
              <rect x="570" y="600" width="180" height="56" rx="8" fill="url(#gS)" stroke="#34d399" />
              <text x="660" y="624" textAnchor="middle" fill="#34d399" fontSize="11" letterSpacing="1">D3 &middot; Object store</text>
              <text x="660" y="642" textAnchor="middle" fill="#e6ecff" fontSize="13" fontWeight="600">Screenshots and Video</text>
            </g>
            <g>
              <rect x="840" y="600" width="180" height="56" rx="8" fill="url(#gS)" stroke="#34d399" />
              <text x="930" y="624" textAnchor="middle" fill="#34d399" fontSize="11" letterSpacing="1">D4 &middot; Redis</text>
              <text x="930" y="642" textAnchor="middle" fill="#e6ecff" fontSize="13" fontWeight="600">Run Job Queue</text>
            </g>

            {/* Connecting flows */}
            <path d="M180 222 L380 102" fill="none" stroke="#7dd3fc" strokeWidth="1.6" strokeDasharray="5 5" markerEnd="url(#a1)" />
            <text x="250" y="150" fill="#7dd3fc" fontSize="11">sign in</text>

            <path d="M180 240 L380 222" fill="none" stroke="#7dd3fc" strokeWidth="1.6" markerEnd="url(#a1)" />
            <text x="270" y="220" fill="#7dd3fc" fontSize="11">plain-English test</text>

            <path d="M180 250 L345 342 L380 342" fill="none" stroke="#7dd3fc" strokeWidth="1.6" markerEnd="url(#a1)" />
            <text x="245" y="306" fill="#7dd3fc" fontSize="11">record session</text>

            <path d="M550 222 L1000 220" fill="none" stroke="#c4b5fd" strokeWidth="1.6" markerEnd="url(#a2)" />
            <path d="M1000 236 L550 236" fill="none" stroke="#7dd3fc" strokeWidth="1.6" markerEnd="url(#a1)" />
            <text x="775" y="212" textAnchor="middle" fill="#c4b5fd" fontSize="11">prompt to LLM</text>
            <text x="775" y="256" textAnchor="middle" fill="#7dd3fc" fontSize="11">generated steps</text>

            <path d="M380 218 L330 218 L330 462 L380 462" fill="none" stroke="#c4b5fd" strokeWidth="1.6" markerEnd="url(#a2)" />
            <text x="318" y="340" textAnchor="end" fill="#c4b5fd" fontSize="11" transform="rotate(-90 318 340)">save draft steps</text>

            <path d="M550 342 L650 342 L650 360 L1000 440" fill="none" stroke="#7dd3fc" strokeWidth="1.6" markerEnd="url(#a1)" />
            <text x="620" y="390" fill="#7dd3fc" fontSize="11">recorded actions</text>

            <path d="M550 462 L680 462" fill="none" stroke="#7dd3fc" strokeWidth="1.6" markerEnd="url(#a1)" />
            <text x="615" y="452" textAnchor="middle" fill="#7dd3fc" fontSize="11">run selected</text>

            <path d="M680 470 L850 470 L850 462 L1000 462" fill="none" stroke="#c4b5fd" strokeWidth="1.6" markerEnd="url(#a2)" />
            <path d="M1000 478 L850 478" fill="none" stroke="#7dd3fc" strokeWidth="1.6" markerEnd="url(#a1)" />
            <text x="925" y="420" textAnchor="middle" fill="#7dd3fc" fontSize="11">actions, screenshots</text>

            <path d="M765 430 L765 374" fill="none" stroke="#c4b5fd" strokeWidth="1.6" markerEnd="url(#a2)" />
            <text x="777" y="404" fill="#c4b5fd" fontSize="11">run results</text>

            <path d="M850 330 L1000 250" fill="none" stroke="#7dd3fc" strokeWidth="1.6" markerEnd="url(#a1)" />
            <text x="915" y="282" fill="#7dd3fc" fontSize="11" transform="rotate(-30 915 282)">failure analysis</text>

            <path d="M850 110 L1000 100" fill="none" stroke="#c4b5fd" strokeWidth="1.6" markerEnd="url(#a2)" />
            <text x="925" y="92" textAnchor="middle" fill="#c4b5fd" fontSize="11">alerts, reports</text>
            <path d="M1000 118 L850 118" fill="none" stroke="#7dd3fc" strokeWidth="1.6" markerEnd="url(#a1)" />
            <text x="925" y="140" textAnchor="middle" fill="#7dd3fc" fontSize="11">scheduled trigger</text>

            <path d="M740 430 L690 600" fill="none" stroke="#34d399" strokeWidth="1.6" markerEnd="url(#a3)" />
            <text x="735" y="520" fill="#34d399" fontSize="11">screenshots, video</text>
            <path d="M820 462 L905 600" fill="none" stroke="#34d399" strokeWidth="1.6" markerEnd="url(#a3)" />
            <text x="875" y="530" fill="#34d399" fontSize="11">enqueue jobs</text>

            <path d="M465 494 L400 600" fill="none" stroke="#34d399" strokeWidth="1.6" markerEnd="url(#a3)" />
            <text x="418" y="548" fill="#34d399" fontSize="11">save tests</text>
            <path d="M200 600 L380 102" fill="none" stroke="#34d399" strokeWidth="1.2" strokeDasharray="4 4" opacity="0.7" />
            <text x="190" y="520" fill="#34d399" fontSize="11" opacity="0.9">users, roles</text>
          </svg>

          <div className="flex gap-4 flex-wrap mt-3 text-xs text-[#8b98b8] pt-3 border-t border-[#23324f]">
            <span className="inline-flex items-center gap-2">
              <i className="w-3.5 h-3.5 rounded bg-[#22d3ee] inline-block" /> Process, front end and API
            </span>
            <span className="inline-flex items-center gap-2">
              <i className="w-3.5 h-3.5 rounded bg-[#a78bfa] inline-block" /> Process, back end services
            </span>
            <span className="inline-flex items-center gap-2">
              <i className="w-3.5 h-3.5 rounded bg-[#fbbf24] inline-block" /> External actor or system
            </span>
            <span className="inline-flex items-center gap-2">
              <i className="w-3.5 h-3.5 rounded bg-[#34d399] inline-block" /> Data store
            </span>
          </div>
        </section>
      )}

      {/* Layers & UI Grid */}
      {activeTab === "layers" && (
        <section className="max-w-[1240px] w-full mx-auto flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-[#111a2e] border border-[#23324f] rounded-2xl p-5 shadow-lg">
              <h3 className="text-base font-semibold flex items-center gap-2.5 mb-2.5 text-white">
                <i className="w-2.5 h-2.5 rounded-full bg-[#22d3ee] inline-block" />
                Front end (React &amp; TS)
              </h3>
              <ul className="list-none text-[#8b98b8] text-[13.5px] leading-relaxed flex flex-col gap-1.5">
                <li>
                  <b className="text-white">Home:</b> test library, quality overview, AI insights
                </li>
                <li>
                  <b className="text-white">Author:</b> plain-English editor with live step preview
                </li>
                <li>
                  <b className="text-white">Recorder:</b> live browser stream, locator picker
                </li>
                <li>
                  <b className="text-white">Run:</b> suite selection, environments, parallelism
                </li>
                <li>
                  <b className="text-white">Results:</b> timeline, evidence, AI repair review
                </li>
                <li>State: TanStack Query, Zustand; live updates via WebSocket</li>
              </ul>
            </div>

            <div className="bg-[#111a2e] border border-[#23324f] rounded-2xl p-5 shadow-lg">
              <h3 className="text-base font-semibold flex items-center gap-2.5 mb-2.5 text-white">
                <i className="w-2.5 h-2.5 rounded-full bg-[#a78bfa] inline-block" />
                Back end (Node.js &amp; TS)
              </h3>
              <ul className="list-none text-[#8b98b8] text-[13.5px] leading-relaxed flex flex-col gap-1.5">
                <li>
                  <b className="text-white">API gateway:</b> REST and WebSocket, JWT auth
                </li>
                <li>
                  <b className="text-white">Test service:</b> CRUD for suites, steps, versions
                </li>
                <li>
                  <b className="text-white">AI service:</b> prompt builder, step parser, repair engine
                </li>
                <li>
                  <b className="text-white">Recorder service:</b> CDP session, screencast to client
                </li>
                <li>
                  <b className="text-white">Run workers:</b> Playwright containers, headed Chrome
                </li>
                <li>
                  <b className="text-white">Scheduler:</b> cron triggers and webhook receivers
                </li>
              </ul>
            </div>

            <div className="bg-[#111a2e] border border-[#23324f] rounded-2xl p-5 shadow-lg">
              <h3 className="text-base font-semibold flex items-center gap-2.5 mb-2.5 text-white">
                <i className="w-2.5 h-2.5 rounded-full bg-[#34d399] inline-block" />
                Data &amp; infrastructure
              </h3>
              <ul className="list-none text-[#8b98b8] text-[13.5px] leading-relaxed flex flex-col gap-1.5">
                <li>
                  <b className="text-white">PostgreSQL:</b> users, workspaces, tests, results
                </li>
                <li>
                  <b className="text-white">Redis:</b> run queue, locks, live run state
                </li>
                <li>
                  <b className="text-white">Object storage:</b> screenshots, traces, videos
                </li>
                <li>
                  <b className="text-white">Message bus:</b> run events to results and alerts
                </li>
                <li>
                  <b className="text-white">Hosting:</b> containers, autoscaled run workers
                </li>
              </ul>
            </div>

            <div className="bg-[#111a2e] border border-[#23324f] rounded-2xl p-5 shadow-lg">
              <h3 className="text-base font-semibold flex items-center gap-2.5 mb-2.5 text-white">
                <i className="w-2.5 h-2.5 rounded-full bg-[#fbbf24] inline-block" />
                Key workflow across screens
              </h3>
              <ul className="list-none text-[#8b98b8] text-[13.5px] leading-relaxed flex flex-col gap-1.5">
                <li>
                  <b className="text-white">1 &middot; Start:</b> sign in, open library or create test
                </li>
                <li>
                  <b className="text-white">2a &middot; Describe:</b> write a goal, AI drafts steps
                </li>
                <li>
                  <b className="text-white">2b &middot; Record:</b> drive the app, pick locators
                </li>
                <li>
                  <b className="text-white">3 &middot; Configure &amp; run:</b> choose matrix &amp; environment
                </li>
                <li>
                  <b className="text-white">4 &middot; Review:</b> passed tests save; failures get AI repair
                </li>
                <li>
                  <b className="text-white">Loop:</b> Apply and rerun loops back to Run
                </li>
              </ul>
            </div>
          </div>

          <p className="text-xs text-[#8b98b8] leading-relaxed">
            Architecture and workflow based on Stepwise / TestPilot AI testing specifications. Real execution runs
            Playwright with headed Chrome, WebSocket screencasting, and automated AI self-healing repairs.
          </p>
        </section>
      )}
    </div>
  );
}
