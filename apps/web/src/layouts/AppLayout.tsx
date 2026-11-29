import { Outlet } from "react-router-dom";
import { MockNavBar } from "@/components/MockNavBar";

export function AppLayout() {
  return (
    <div className="min-h-screen bg-[#F5F6F8] font-sans flex flex-col text-[#111827]">
      <MockNavBar />
      <div className="flex-1 flex flex-col min-h-0">
        <Outlet />
      </div>
    </div>
  );
}
