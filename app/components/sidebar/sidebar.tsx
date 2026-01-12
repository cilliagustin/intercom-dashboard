"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  MessagesSquare,
  Users,
  Building2,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
} from "lucide-react";
import { useSidebar } from "./sidebar-context";
import { HelpTourModal } from "../help-tour";

const navItems = [
  { name: "Home", href: "/", icon: LayoutDashboard },
  { name: "Conversations", href: "/conversations", icon: MessagesSquare },
  { name: "Customers", href: "/customers", icon: Users },
  { name: "Organizations", href: "/organizations", icon: Building2 },
  { name: "Trends", href: "/trends", icon: BarChart3 },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { isOpen, toggle } = useSidebar();
  const [helpOpen, setHelpOpen] = React.useState(false);

  return (
    <>
      <aside
        className={`bg-gray-900 text-white h-screen fixed left-0 top-0 border-r border-gray-800
          transition-all duration-300 flex flex-col
          ${isOpen ? "w-64" : "w-20"}
        `}
      >
        {/* HEADER + TOGGLE */}
        <div className="flex items-center justify-between p-4">
          {isOpen && (
            <div className="text-xl font-bold tracking-tight">
              Conversation Dashboard
            </div>
          )}

          <button
            onClick={toggle}
            className="p-2 hover:bg-gray-700 rounded-md transition"
            aria-label={isOpen ? "Collapse sidebar" : "Expand sidebar"}
          >
            {isOpen ? (
              <ChevronLeft className="w-5 h-5" />
            ) : (
              <ChevronRight className="w-5 h-5" />
            )}
          </button>
        </div>

        {/* NAVIGATION */}
        <nav className="flex flex-col gap-1 px-3 flex-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center ${
                  !isOpen ? "justify-center" : ""
                } gap-3 px-3 py-2 rounded-md transition-colors
                  ${
                    active
                      ? "bg-gray-700 text-white"
                      : "text-gray-300 hover:bg-gray-800 hover:text-white"
                  }
                `}
              >
                <Icon className="w-5 h-5" />
                {isOpen && <span>{item.name}</span>}
              </Link>
            );
          })}
        </nav>

        {/* HELP BUTTON AT BOTTOM */}
        <div className="px-3 pb-4 mt-auto">
          <button
            onClick={() => setHelpOpen(true)}
            className={`w-full flex items-center ${
              !isOpen ? "justify-center" : ""
            } gap-3 px-3 py-2 rounded-md transition-colors
              text-gray-300 hover:bg-gray-800 hover:text-white
            `}
            aria-label="Help"
          >
            <HelpCircle className="w-5 h-5" />
            {isOpen && <span>Help</span>}
          </button>
        </div>
      </aside>

      <HelpTourModal open={helpOpen} onOpenChange={setHelpOpen} />
    </>
  );
}
