"use client";

import { useSidebar } from "./sidebar/sidebar-context";
import Sidebar from "./sidebar/sidebar";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const { isOpen } = useSidebar();

  return (
    <div className="flex min-h-screen w-screen bg-gray-100">
      {/* Sidebar */}
      <Sidebar />

      {/* Main content */}
      <main
        className={`flex-1 p-6 transition-all duration-300 w-[calc(100%-704px)] ${
          isOpen ? "ml-64" : "ml-20"
        }`}
      >
        {children}
      </main>
    </div>
  );
}
