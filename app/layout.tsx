import "./globals.css";
import { SidebarProvider } from "./components/sidebar/sidebar-context";
import AppShell from "./components/app-shell";
import { Toaster } from "sonner";
import { LoadingProvider } from "./components/loading/loading-context";

export const metadata = {
  title: "Dashboard",
  description: "Analytics Dashboard",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SidebarProvider>
          <LoadingProvider>
            <AppShell>{children}</AppShell>
            <Toaster richColors position="top-right" />
          </LoadingProvider>
        </SidebarProvider>
      </body>
    </html>
  );
}
