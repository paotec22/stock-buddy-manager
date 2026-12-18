import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "@/components/AuthProvider";
import { ThemeProvider } from "@/components/ThemeProvider";
import { useUserRole } from "@/hooks/useUserRole";
import { Component, ErrorInfo, ReactNode, useEffect, useState, lazy, Suspense } from "react";
import { ConnectionBanner } from "@/components/ConnectionBanner";
import { AppLayout } from "@/components/AppLayout";
import { PageLoader } from "@/components/PageLoader";
import { ErrorState } from "@/components/shared";
import { initializeDB } from "@/lib/indexedDB";

// Lazy-loaded non-critical overlays/tools to keep initial bundle lean
const CommandPalette = lazy(() =>
  import("@/components/CommandPalette").then((m) => ({ default: m.CommandPalette }))
);
const KeyboardShortcutsModal = lazy(() =>
  import("@/components/KeyboardShortcutsModal").then((m) => ({ default: m.KeyboardShortcutsModal }))
);
const OnboardingTour = lazy(() =>
  import("@/components/OnboardingTour").then((m) => ({ default: m.OnboardingTour }))
);
const SystemSpeedHealthModal = lazy(() =>
  import("@/components/dashboard/SystemSpeedHealthModal").then((m) => ({ default: m.SystemSpeedHealthModal }))
);

// Lazy-loaded routes for ultra-fast initial bundle and speed optimization
const Index = lazy(() => import("./pages/Index"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Inventory = lazy(() => import("./pages/Inventory"));
const Sales = lazy(() => import("./pages/Sales"));
const Reports = lazy(() => import("./pages/Reports"));
const Settings = lazy(() => import("./pages/Settings"));
const Expenses = lazy(() => import("./pages/Expenses"));
const CreateInvoice = lazy(() => import("./pages/CreateInvoice"));
const ProfitAnalysis = lazy(() => import("./pages/ProfitAnalysis"));
const Request = lazy(() => import("./pages/Request"));
const Customers = lazy(() => import("./pages/Customers"));
const Catalogue = lazy(() => import("./pages/Catalogue"));
const PublicCatalogue = lazy(() => import("./pages/PublicCatalogue"));
const Accessories = lazy(() => import("./pages/Accessories"));
const Reconciliation = lazy(() => import("./pages/Reconciliation"));
const Purchases = lazy(() => import("./pages/Purchases"));
const PrivacyPolicy = lazy(() => import("./pages/PrivacyPolicy"));
const MarketingAgent = lazy(() => import("./pages/MarketingAgent"));

function DeferredGlobalUtilities() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const { isInventoryManager } = useUserRole();
  const [commandLoaded, setCommandLoaded] = useState(false);
  const [shortcutsLoaded, setShortcutsLoaded] = useState(false);
  const [speedHealthLoaded, setSpeedHealthLoaded] = useState(false);
  const [shouldLoadTour] = useState(() => {
    try {
      return localStorage.getItem("si-manager-tour-completed") !== "true";
    } catch {
      return false;
    }
  });

  useEffect(() => {
    let gPressedAt = 0;

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandLoaded(true);
        requestAnimationFrame(() => {
          window.dispatchEvent(new CustomEvent("open-command-palette"));
        });
        return;
      }

      const activeTag = document.activeElement?.tagName;
      if (
        activeTag === "INPUT" ||
        activeTag === "TEXTAREA" ||
        activeTag === "SELECT" ||
        (document.activeElement as HTMLElement)?.isContentEditable
      ) {
        return;
      }

      if (e.key === "?" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        setShortcutsLoaded(true);
        requestAnimationFrame(() => {
          window.dispatchEvent(new CustomEvent("open-shortcuts-modal"));
        });
        return;
      }

      if (!session?.user || e.ctrlKey || e.metaKey || e.altKey) return;

      const key = e.key.toLowerCase();
      const now = Date.now();
      if (key === "g") {
        gPressedAt = now;
        return;
      }

      if (gPressedAt && now - gPressedAt <= 900) {
        gPressedAt = 0;
        const routeMap: Record<string, string> = {
          d: "/",
          i: "/inventory",
          a: "/inventory/accessories",
          c: "/catalogue",
          m: "/marketing",
          ",": "/settings",
          ...(!isInventoryManager
            ? {
                s: "/sales",
                n: "/create-invoice",
                r: "/reports",
                p: "/profit-analysis",
                e: "/expenses",
                u: "/customers",
                q: "/request",
              }
            : {}),
        };

        const target = routeMap[key];
        if (target) {
          e.preventDefault();
          navigate(target);
        }
      }
    };

    const handleOpenCmd = () => setCommandLoaded(true);
    const handleOpenShortcuts = () => {
      if (!shortcutsLoaded) {
        setShortcutsLoaded(true);
        requestAnimationFrame(() => {
          window.dispatchEvent(new CustomEvent("open-shortcuts-modal"));
        });
      }
    };
    const handleOpenSpeed = () => {
      if (!speedHealthLoaded) {
        setSpeedHealthLoaded(true);
        requestAnimationFrame(() => {
          window.dispatchEvent(new CustomEvent("open-speed-health-modal"));
        });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("open-command-palette", handleOpenCmd);
    window.addEventListener("open-shortcuts-modal", handleOpenShortcuts);
    window.addEventListener("open-speed-health-modal", handleOpenSpeed);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("open-command-palette", handleOpenCmd);
      window.removeEventListener("open-shortcuts-modal", handleOpenShortcuts);
      window.removeEventListener("open-speed-health-modal", handleOpenSpeed);
    };
  }, [session?.user, navigate, isInventoryManager, shortcutsLoaded, speedHealthLoaded]);

  return (
    <Suspense fallback={null}>
      {commandLoaded && <CommandPalette />}
      {shortcutsLoaded && <KeyboardShortcutsModal />}
      {shouldLoadTour && <OnboardingTour />}
      {speedHealthLoaded && <SystemSpeedHealthModal />}
    </Suspense>
  );
}

function RootLandingRoute() {
  const { session, loading } = useAuth();
  if (loading) {
    return <PageLoader />;
  }
  return session?.user ? (
    <AppLayout>
      <Dashboard />
    </AppLayout>
  ) : (
    <Index />
  );
}

interface RouteErrorBoundaryProps {
  resetKey: string;
  children: ReactNode;
}

interface RouteErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class RouteErrorBoundary extends Component<RouteErrorBoundaryProps, RouteErrorBoundaryState> {
  state: RouteErrorBoundaryState = { hasError: false, errorMessage: "" };

  static getDerivedStateFromError(error: Error): RouteErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "An unexpected error occurred while rendering this page.",
    };
  }

  componentDidUpdate(prevProps: RouteErrorBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, errorMessage: "" });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Route render error:", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[60vh] flex items-center justify-center p-6">
          <div className="max-w-md w-full">
            <ErrorState
              title="Page failed to load"
              description={this.state.errorMessage}
              onRetry={() => window.location.reload()}
            />
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppRoutes() {
  const location = useLocation();

  // Background prefetch high-frequency pages only after browser is idle and authenticated UI settled
  useEffect(() => {
    const prefetchKeyPages = () => {
      import("./pages/Dashboard");
      import("./pages/Inventory");
      import("./pages/Sales");
    };

    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      const idleId = (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback(
        prefetchKeyPages,
        { timeout: 4000 }
      );
      return () => {
        if ("cancelIdleCallback" in window) {
          (window as Window & { cancelIdleCallback: (id: number) => void }).cancelIdleCallback(idleId);
        }
      };
    } else {
      const timer = setTimeout(prefetchKeyPages, 2500);
      return () => clearTimeout(timer);
    }
  }, []);

  return (
    <RouteErrorBoundary resetKey={location.pathname}>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<RootLandingRoute />} />
          <Route path="/login" element={<Index />} />
          <Route path="/dashboard" element={<AppLayout><Dashboard /></AppLayout>} />
          <Route path="/inventory" element={<AppLayout><Inventory /></AppLayout>} />
          <Route path="/inventory/accessories" element={<AppLayout><Accessories /></AppLayout>} />
          <Route path="/accessories" element={<Navigate to="/inventory/accessories" replace />} />
          <Route path="/sales" element={<AppLayout><Sales /></AppLayout>} />
          <Route path="/reports" element={<AppLayout><Reports /></AppLayout>} />
          <Route path="/settings" element={<AppLayout><Settings /></AppLayout>} />
          <Route path="/expenses" element={<AppLayout><Expenses /></AppLayout>} />
          <Route path="/create-invoice" element={<AppLayout><CreateInvoice /></AppLayout>} />
          <Route path="/profit-analysis" element={<AppLayout><ProfitAnalysis /></AppLayout>} />
          <Route path="/request" element={<AppLayout><Request /></AppLayout>} />
          <Route path="/customers" element={<AppLayout><Customers /></AppLayout>} />
          <Route path="/reconciliation" element={<AppLayout><Reconciliation /></AppLayout>} />
          <Route path="/purchases" element={<AppLayout><Purchases /></AppLayout>} />
          <Route path="/privacy" element={<AppLayout><PrivacyPolicy /></AppLayout>} />
          <Route path="/catalogue" element={<AppLayout><Catalogue /></AppLayout>} />
          <Route path="/marketing" element={<AppLayout><MarketingAgent /></AppLayout>} />
          <Route path="/share/catalogue" element={<PublicCatalogue />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </RouteErrorBoundary>
  );
}

// Configure React Query with responsive caching, focus refresh & real-time autosync
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 30, // Mark data stale after 30s so navigation stays fresh
      gcTime: 1000 * 60 * 30, // Cache persists in memory for 30 minutes
      refetchOnWindowFocus: true, // Refresh active view when returning to tab
      refetchOnReconnect: true, // Auto-sync when internet reconnects
      retry: 1, // Fast failure recovery
    },
  },
});

const App = () => {
  // Initialize IndexedDB on app startup for offline persistence
  useEffect(() => {
    initializeDB().catch(console.error);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider defaultTheme="light" storageKey="app-theme">
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <BrowserRouter>
            <ConnectionBanner />
            <AuthProvider>
              <DeferredGlobalUtilities />
              <AppRoutes />
            </AuthProvider>
          </BrowserRouter>
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
};

export default App;
