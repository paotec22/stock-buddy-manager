import { describe, it, expect, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import { render, act, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";

vi.mock("pdfjs-dist", () => ({
  GlobalWorkerOptions: { workerSrc: "" },
  getDocument: vi.fn(),
  version: "4.2.67",
}));

vi.mock("pdfjs-dist/build/pdf.worker.min.mjs?url", () => ({ default: "" }));

const mockAuthValue = {
  session: {
    user: { id: "test-user-id", email: "paotec22@gmail.com" },
  },
  loading: false,
  signOut: vi.fn(),
};

vi.mock("@/components/AuthProvider", () => ({
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  useAuth: () => mockAuthValue,
}));

vi.mock("@/hooks/useUserRole", () => ({
  useUserRole: () => ({
    userRole: "super_admin",
    isLoading: false,
    isSuperAdmin: true,
    isAdmin: true,
    isInventoryManager: false,
    isUploader: false,
  }),
}));

vi.mock("@/lib/supabase", () => {
  const emptyResult = { data: [], count: 0, error: null };
  const singleResult = { data: null, error: null };

  const makeBuilder = () => {
    const builder: Record<string, any> = {
      select: () => builder,
      insert: () => builder,
      update: () => builder,
      upsert: () => builder,
      delete: () => builder,
      eq: () => builder,
      neq: () => builder,
      not: () => builder,
      gt: () => builder,
      gte: () => builder,
      lt: () => builder,
      lte: () => builder,
      in: () => builder,
      is: () => builder,
      ilike: () => builder,
      or: () => builder,
      order: () => builder,
      limit: () => builder,
      range: () => builder,
      maybeSingle: () => Promise.resolve(singleResult),
      single: () => Promise.resolve(singleResult),
      then: (resolve: (val: typeof emptyResult) => any, reject?: (err: any) => any) =>
        Promise.resolve(emptyResult).then(resolve, reject),
    };
    return builder;
  };

  const makeChannel = () => {
    const channel: Record<string, any> = {
      on: () => channel,
      subscribe: (cb?: (status: string) => void) => {
        cb?.("SUBSCRIBED");
        return channel;
      },
      send: () => Promise.resolve("ok"),
      unsubscribe: () => Promise.resolve("ok"),
    };
    return channel;
  };

  return {
    SUPABASE_URL: "https://placeholder.supabase.co",
    SUPABASE_ANON_KEY: "placeholder-anon-key",
    supabase: {
      from: () => makeBuilder(),
      rpc: () => Promise.resolve(emptyResult),
      channel: () => makeChannel(),
      removeChannel: () => Promise.resolve("ok"),
      auth: {
        getSession: () => Promise.resolve({ data: { session: null }, error: null }),
        onAuthStateChange: () => ({
          data: { subscription: { unsubscribe: vi.fn() } },
        }),
        signInWithPassword: vi.fn(),
        signOut: vi.fn(),
      },
      storage: {
        from: () => ({
          list: () => Promise.resolve({ data: [], error: null }),
          createSignedUrls: () => Promise.resolve({ data: [], error: null }),
          createSignedUrl: () => Promise.resolve({ data: null, error: null }),
          getPublicUrl: () => ({ data: { publicUrl: "" } }),
        }),
      },
      functions: {
        invoke: () => Promise.resolve({ data: null, error: null }),
      },
    },
  };
});

import Index from "@/pages/Index";
import Dashboard from "@/pages/Dashboard";
import Inventory from "@/pages/Inventory";
import Accessories from "@/pages/Accessories";
import Sales from "@/pages/Sales";
import Reports from "@/pages/Reports";
import Settings from "@/pages/Settings";
import Expenses from "@/pages/Expenses";
import CreateInvoice from "@/pages/CreateInvoice";
import ProfitAnalysis from "@/pages/ProfitAnalysis";
import Request from "@/pages/Request";
import Customers from "@/pages/Customers";
import Reconciliation from "@/pages/Reconciliation";
import Purchases from "@/pages/Purchases";
import PrivacyPolicy from "@/pages/PrivacyPolicy";
import Catalogue from "@/pages/Catalogue";
import PublicCatalogue from "@/pages/PublicCatalogue";
import MarketingAgent from "@/pages/MarketingAgent";

const PAGES = [
  { name: "Index", Component: Index, route: "/login" },
  { name: "Dashboard", Component: Dashboard, route: "/dashboard" },
  { name: "Inventory", Component: Inventory, route: "/inventory" },
  { name: "Accessories", Component: Accessories, route: "/inventory/accessories" },
  { name: "Sales", Component: Sales, route: "/sales" },
  { name: "Reports", Component: Reports, route: "/reports" },
  { name: "Settings", Component: Settings, route: "/settings" },
  { name: "Expenses", Component: Expenses, route: "/expenses" },
  { name: "CreateInvoice", Component: CreateInvoice, route: "/create-invoice" },
  { name: "ProfitAnalysis", Component: ProfitAnalysis, route: "/profit-analysis" },
  { name: "Request", Component: Request, route: "/request" },
  { name: "Customers", Component: Customers, route: "/customers" },
  { name: "Reconciliation", Component: Reconciliation, route: "/reconciliation" },
  { name: "Purchases", Component: Purchases, route: "/purchases" },
  { name: "PrivacyPolicy", Component: PrivacyPolicy, route: "/privacy" },
  { name: "Catalogue", Component: Catalogue, route: "/catalogue" },
  { name: "PublicCatalogue", Component: PublicCatalogue, route: "/share/catalogue" },
  { name: "MarketingAgent", Component: MarketingAgent, route: "/marketing" },
];

describe("All route pages mount cleanly without runtime render errors", () => {
  for (const { name, Component, route } of PAGES) {
    it(`renders ${name} (${route}) without crashing`, async () => {
      const qc = new QueryClient({
        defaultOptions: {
          queries: { retry: false, staleTime: Infinity },
        },
      });

      let container!: HTMLElement;
      await act(async () => {
        const res = render(
          <QueryClientProvider client={qc}>
            <TooltipProvider>
              <MemoryRouter initialEntries={[route]}>
                <Component />
              </MemoryRouter>
            </TooltipProvider>
          </QueryClientProvider>
        );
        container = res.container;
        await Promise.resolve();
      });

      expect(container).toBeTruthy();
      cleanup();
      qc.clear();
    });
  }
});
