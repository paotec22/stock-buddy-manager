import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Menu,
  LayoutDashboard,
  Package,
  TrendingUp,
  PieChart,
  FileText,
  Settings,
  FileSpreadsheet,
  LogOut,
  Moon,
  Sun,
  ClipboardList,
  Users,
  ImageIcon,
  Wrench,
  Search,
  ChevronDown,
  User,
  ScanBarcode,
  Zap,
  Sparkles,
  ShoppingBag,
  Scale,
  Wallet,
  Download,
} from "lucide-react";
import { useState, useEffect, lazy, Suspense } from "react";
import { NavLink, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthProvider";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { useTheme } from "./ThemeProvider";
import { SIManagerLogo, SIManagerMark } from "./BrandMark";
import { getRoleLabel } from "@/utils/roles";
import { useUserProfile } from "@/hooks/useUserProfile";
import { useUserRole } from "@/hooks/useUserRole";
import { NotificationCenter } from "./notifications/NotificationCenter";
import { PWAInstallButton } from "./PWAInstallButton";

const BarcodeScannerModal = lazy(() =>
  import("./inventory/BarcodeScannerModal").then((m) => ({
    default: m.BarcodeScannerModal,
  }))
);

interface GroupDropdownItemProps {
  to: string;
  icon: React.ElementType;
  title: string;
  description: string;
  end?: boolean;
  tourId?: string;
  onClick?: () => void;
}

function GroupDropdownItem({
  to,
  icon: Icon,
  title,
  description,
  end,
  tourId,
  onClick,
}: GroupDropdownItemProps) {
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onClick}
      data-tour={tourId}
      className={({ isActive }) =>
        cn(
          "flex items-start gap-3 rounded-lg p-2.5 transition-colors duration-150 select-none group",
          isActive
            ? "bg-brand-tint/30 text-brand-deep dark:bg-primary/15 dark:text-primary font-semibold"
            : "hover:bg-accent/70 text-foreground"
        )
      }
    >
      <div
        className={cn(
          "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground transition-colors",
          "group-hover:border-primary/40 group-hover:text-brand-deep dark:group-hover:text-primary"
        )}
      >
        <Icon className="h-4 w-4" />
      </div>
      <div className="flex flex-col gap-0.5 leading-none min-w-0">
        <span className="text-xs font-semibold tracking-tight">{title}</span>
        <span className="text-xs text-muted-foreground line-clamp-1">
          {description}
        </span>
      </div>
    </NavLink>
  );
}

function MobileNavItem({
  to,
  icon: Icon,
  children,
  onClick,
  tourId,
  end,
}: {
  to: string;
  icon: React.ElementType;
  children: React.ReactNode;
  onClick?: () => void;
  tourId?: string;
  end?: boolean;
}) {
  const location = useLocation();
  const isDashboardActive =
    to === "/" &&
    (location.pathname === "/" || location.pathname === "/dashboard");
  return (
    <NavLink
      to={to}
      end={end}
      onClick={onClick}
      data-tour={tourId}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-colors duration-150 min-h-[44px]",
          isActive || isDashboardActive
            ? "bg-primary text-primary-foreground font-semibold"
            : "text-foreground/80 hover:text-foreground hover:bg-accent/70"
        )
      }
    >
      <Icon className="h-4 w-4 shrink-0" />
      <span className="truncate">{children}</span>
    </NavLink>
  );
}

export function TopNavbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { session } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, setTheme } = useTheme();
  const { displayName, initials } = useUserProfile();
  const [barcodeScannerOpen, setBarcodeScannerOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA" ||
        (document.activeElement as HTMLElement)?.isContentEditable
      ) {
        return;
      }
      if (
        (e.key === "b" || e.key === "B") &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        e.preventDefault();
        setBarcodeScannerOpen(true);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const { userRole, isSuperAdmin, isAdmin, isInventoryManager } =
    useUserRole();

  if (!session) return null;

  const isDashboardActive =
    location.pathname === "/" || location.pathname === "/dashboard";

  const isStockActive =
    location.pathname === "/inventory" ||
    location.pathname.startsWith("/inventory/") ||
    location.pathname === "/catalogue";

  const isSalesActive =
    location.pathname === "/create-invoice" ||
    location.pathname === "/sales" ||
    location.pathname === "/customers" ||
    location.pathname === "/purchases" ||
    location.pathname === "/request";

  const isMoneyActive =
    location.pathname === "/profit-analysis" ||
    location.pathname === "/expenses" ||
    location.pathname === "/reconciliation" ||
    location.pathname === "/reports";

  const isToolsActive =
    location.pathname === "/marketing" || location.pathname === "/settings";

  const handleSignOut = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) {
        toast.error("Failed to sign out");
        return;
      }
      toast.success("Successfully signed out");
      navigate("/");
    } catch {
      toast.error("An unexpected error occurred");
    }
  };

  const toggleTheme = () => setTheme(theme === "dark" ? "light" : "dark");
  const closeMobile = () => setMobileOpen(false);
  const openSearch = () =>
    window.dispatchEvent(new CustomEvent("open-command-palette"));
  const openSpeedHealth = () =>
    window.dispatchEvent(new CustomEvent("open-speed-health-modal"));

  const roleLabel = getRoleLabel(session?.user?.email, userRole);

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-card print:hidden">
      <div className="flex h-14 items-center justify-between gap-4 px-4 md:px-6 w-full max-w-7xl mx-auto">
        {/* Left: Brand Lockup */}
        <NavLink
          to="/"
          className="flex items-center shrink-0 select-none rounded-md"
        >
          <SIManagerLogo variant="auto" size="sm" />
        </NavLink>

        {/* Center: 5 Labelled Section Controls */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-1 lg:gap-1.5"
        >
          {/* 1. Overview */}
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              cn(
                "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0",
                isActive || isDashboardActive
                  ? "bg-brand-tint/35 text-brand-deep dark:bg-primary/20 dark:text-primary font-semibold"
                  : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
              )
            }
          >
            <LayoutDashboard className="h-4 w-4 shrink-0" />
            <span>Overview</span>
          </NavLink>

          {/* 2. Stock */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0",
                  isStockActive
                    ? "bg-brand-tint/35 text-brand-deep dark:bg-primary/20 dark:text-primary font-semibold"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
                )}
              >
                <Package className="h-4 w-4 shrink-0" />
                <span>Stock</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-70" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64 p-1.5">
              <DropdownMenuLabel className="text-xs font-medium text-muted-foreground px-2.5 py-1">
                Stock &amp; Showroom
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <GroupDropdownItem
                to="/inventory"
                end
                icon={Package}
                title="Inventory"
                description="Stock counts, pricing & valuation"
                tourId="sidebar-inventory"
              />
              <GroupDropdownItem
                to="/inventory/accessories"
                icon={Wrench}
                title="Accessories"
                description="Spare parts & auxiliary hardware"
              />
              <GroupDropdownItem
                to="/catalogue"
                icon={ImageIcon}
                title="Product Catalogue"
                description="Showroom & customer share link"
                tourId="sidebar-catalogue"
              />
            </DropdownMenuContent>
          </DropdownMenu>

          {/* 3. Sales & Customers */}
          {!isInventoryManager && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0",
                    isSalesActive
                      ? "bg-brand-tint/35 text-brand-deep dark:bg-primary/20 dark:text-primary font-semibold"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
                  )}
                >
                  <TrendingUp className="h-4 w-4 shrink-0" />
                  <span>Sales</span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64 p-1.5">
                <DropdownMenuLabel className="text-xs font-medium text-muted-foreground px-2.5 py-1">
                  Sales &amp; Customers
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <GroupDropdownItem
                  to="/create-invoice"
                  icon={FileSpreadsheet}
                  title="Create Invoice"
                  description="Invoices, receipts & balances"
                />
                <GroupDropdownItem
                  to="/sales"
                  icon={TrendingUp}
                  title="Sales History"
                  description="Logged transactions & branch totals"
                  tourId="sidebar-sales"
                />
                <GroupDropdownItem
                  to="/customers"
                  icon={Users}
                  title="Customers"
                  description="Client directory & order history"
                />
                <GroupDropdownItem
                  to="/purchases"
                  icon={ShoppingBag}
                  title="Purchases"
                  description="Supplier restock & procurement"
                />
                <GroupDropdownItem
                  to="/request"
                  icon={ClipboardList}
                  title="Stock Requests"
                  description="Branch transfers & requisitions"
                />
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {/* 4. Money */}
          {!isInventoryManager && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={cn(
                    "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0",
                    isMoneyActive
                      ? "bg-brand-tint/35 text-brand-deep dark:bg-primary/20 dark:text-primary font-semibold"
                      : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
                  )}
                >
                  <PieChart className="h-4 w-4 shrink-0" />
                  <span>Money</span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64 p-1.5">
                <DropdownMenuLabel className="text-xs font-medium text-muted-foreground px-2.5 py-1">
                  Money &amp; Reports
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <GroupDropdownItem
                  to="/profit-analysis"
                  icon={PieChart}
                  title="Profit Analysis"
                  description="Margins & cost breakdown"
                />
                <GroupDropdownItem
                  to="/expenses"
                  icon={Wallet}
                  title="Expenses & Installations"
                  description="Operating costs & field fees"
                />
                <GroupDropdownItem
                  to="/reconciliation"
                  icon={Scale}
                  title="Reconciliation"
                  description="Cash ledger & statement matching"
                />
                <GroupDropdownItem
                  to="/reports"
                  icon={FileText}
                  title="Reports"
                  description="Monthly summaries & KPIs"
                  tourId="sidebar-reports"
                />
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {/* 5. Tools */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0",
                  isToolsActive
                    ? "bg-brand-tint/35 text-brand-deep dark:bg-primary/20 dark:text-primary font-semibold"
                    : "text-muted-foreground hover:text-foreground hover:bg-accent/60"
                )}
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>Tools</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-70" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-64 p-1.5">
              <DropdownMenuLabel className="text-xs font-medium text-muted-foreground px-2.5 py-1">
                Tools &amp; Workspace
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <GroupDropdownItem
                to="/marketing"
                icon={Sparkles}
                title="AI Marketing Agent"
                description="Generate social posts from inventory"
              />
              <DropdownMenuItem
                onClick={() => setBarcodeScannerOpen(true)}
                className="flex items-start gap-3 rounded-lg p-2.5 cursor-pointer"
              >
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground">
                  <ScanBarcode className="h-4 w-4" />
                </div>
                <div className="flex flex-col gap-0.5 leading-none">
                  <span className="text-xs font-semibold">
                    Barcode Scanner
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Scan SKU or barcode (B)
                  </span>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => navigate("/?export=true")}
                className="flex items-start gap-3 rounded-lg p-2.5 cursor-pointer"
              >
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground">
                  <Download className="h-4 w-4" />
                </div>
                <div className="flex flex-col gap-0.5 leading-none">
                  <span className="text-xs font-semibold">Quick Export Hub</span>
                  <span className="text-xs text-muted-foreground">
                    Download CSV &amp; JSON backups
                  </span>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={openSpeedHealth}
                className="flex items-start gap-3 rounded-lg p-2.5 cursor-pointer"
              >
                <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-background text-muted-foreground">
                  <Zap className="h-4 w-4" />
                </div>
                <div className="flex flex-col gap-0.5 leading-none">
                  <span className="text-xs font-semibold">
                    Speed &amp; Health Pulse
                  </span>
                  <span className="text-xs text-muted-foreground">
                    Latency &amp; cache diagnostics
                  </span>
                </div>
              </DropdownMenuItem>
              <PWAInstallButton variant="menu-item" />
              <DropdownMenuSeparator />
              <GroupDropdownItem
                to="/settings"
                icon={Settings}
                title="Settings"
                description="Profile, users, roles & system"
              />
            </DropdownMenuContent>
          </DropdownMenu>
        </nav>

        {/* Right: Quick Search + Alerts + Theme + User Account */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={openSearch}
            className="hidden sm:flex items-center gap-2 h-9 px-2.5 rounded-lg border border-border bg-background hover:bg-accent/60 text-muted-foreground hover:text-foreground text-xs transition-colors whitespace-nowrap shrink-0"
            title="Search or press Cmd+K"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Search...</span>
            <kbd className="pointer-events-none inline-flex h-5 select-none items-center rounded border border-border bg-card px-1.5 font-mono text-[11px] font-medium text-muted-foreground">
              ⌘K
            </kbd>
          </button>

          <Button
            variant="ghost"
            size="icon"
            onClick={openSearch}
            className="sm:hidden text-muted-foreground"
            aria-label="Open quick search"
          >
            <Search className="h-4 w-4" />
          </Button>

          <NotificationCenter />

          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="hidden sm:inline-flex text-muted-foreground hover:text-foreground"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-warning" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </Button>

          {/* Desktop User Account Menu */}
          <div className="hidden md:block">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2 pl-2 pr-2 py-1.5 rounded-lg border border-border hover:bg-accent/60 transition-colors text-left select-none"
                >
                  <div className="h-6 w-6 rounded-full bg-brand-tint/50 text-brand-deep dark:bg-primary/20 dark:text-primary font-semibold text-xs flex items-center justify-center shrink-0">
                    {initials}
                  </div>
                  <span className="text-xs font-medium text-foreground max-w-[100px] truncate capitalize hidden lg:inline">
                    {displayName}
                  </span>
                  <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56 p-1.5">
                <div className="px-2.5 py-2">
                  <p className="text-xs font-semibold text-foreground truncate capitalize">
                    {displayName}
                  </p>
                  <p className="text-xs text-muted-foreground truncate font-mono mt-0.5">
                    {session.user.email}
                  </p>
                  <p className="text-xs font-medium text-brand-deep dark:text-primary mt-1">
                    {roleLabel}
                  </p>
                </div>

                <DropdownMenuSeparator />

                <DropdownMenuItem onClick={() => navigate("/settings")}>
                  <User className="mr-2 h-4 w-4" />
                  <span>Profile Settings</span>
                </DropdownMenuItem>

                {isAdmin && (
                  <DropdownMenuItem
                    onClick={() => navigate("/settings?tab=users")}
                  >
                    <Settings className="mr-2 h-4 w-4" />
                    <span>
                      {isSuperAdmin ? "System Administration" : "User Management"}
                    </span>
                  </DropdownMenuItem>
                )}

                <DropdownMenuItem onClick={openSpeedHealth}>
                  <Zap className="mr-2 h-4 w-4" />
                  <span>Speed &amp; Health Pulse</span>
                </DropdownMenuItem>

                <DropdownMenuItem onClick={toggleTheme}>
                  {theme === "dark" ? (
                    <>
                      <Sun className="mr-2 h-4 w-4 text-warning" />
                      <span>Light Mode</span>
                    </>
                  ) : (
                    <>
                      <Moon className="mr-2 h-4 w-4" />
                      <span>Dark Mode</span>
                    </>
                  )}
                </DropdownMenuItem>

                <DropdownMenuSeparator />

                <DropdownMenuItem
                  onClick={handleSignOut}
                  className="text-destructive focus:bg-destructive/10 focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Sign Out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Mobile Drawer Trigger */}
          <div className="flex md:hidden items-center">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Open navigation menu"
                >
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent
                side="right"
                className="w-[300px] p-0 flex flex-col"
              >
                <div className="flex items-center justify-between px-4 py-4 border-b border-border">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <SIManagerMark size={28} variant="auto" />
                    <div className="min-w-0">
                      <span className="font-bold text-sm block leading-none">
                        SI Manager
                      </span>
                      <span className="text-xs text-muted-foreground block mt-1 truncate">
                        {roleLabel}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-3 space-y-5">
                  {/* 1. Overview */}
                  <div className="space-y-1">
                    <p className="px-3 text-xs font-semibold text-muted-foreground">
                      Overview
                    </p>
                    <MobileNavItem
                      to="/"
                      icon={LayoutDashboard}
                      onClick={closeMobile}
                      end
                    >
                      Dashboard
                    </MobileNavItem>
                  </div>

                  {/* 2. Stock */}
                  <div className="space-y-1">
                    <p className="px-3 text-xs font-semibold text-muted-foreground">
                      Stock
                    </p>
                    <MobileNavItem
                      to="/inventory"
                      icon={Package}
                      onClick={closeMobile}
                      tourId="sidebar-inventory"
                      end
                    >
                      Inventory
                    </MobileNavItem>
                    <MobileNavItem
                      to="/inventory/accessories"
                      icon={Wrench}
                      onClick={closeMobile}
                    >
                      Accessories
                    </MobileNavItem>
                    <MobileNavItem
                      to="/catalogue"
                      icon={ImageIcon}
                      onClick={closeMobile}
                      tourId="sidebar-catalogue"
                    >
                      Product Catalogue
                    </MobileNavItem>
                  </div>

                  {/* 3. Sales & Customers */}
                  {!isInventoryManager && (
                    <div className="space-y-1">
                      <p className="px-3 text-xs font-semibold text-muted-foreground">
                        Sales &amp; Customers
                      </p>
                      <MobileNavItem
                        to="/create-invoice"
                        icon={FileSpreadsheet}
                        onClick={closeMobile}
                      >
                        Create Invoice
                      </MobileNavItem>
                      <MobileNavItem
                        to="/sales"
                        icon={TrendingUp}
                        onClick={closeMobile}
                        tourId="sidebar-sales"
                      >
                        Sales History
                      </MobileNavItem>
                      <MobileNavItem
                        to="/customers"
                        icon={Users}
                        onClick={closeMobile}
                      >
                        Customers
                      </MobileNavItem>
                      <MobileNavItem
                        to="/purchases"
                        icon={ShoppingBag}
                        onClick={closeMobile}
                      >
                        Purchases
                      </MobileNavItem>
                      <MobileNavItem
                        to="/request"
                        icon={ClipboardList}
                        onClick={closeMobile}
                      >
                        Stock Requests
                      </MobileNavItem>
                    </div>
                  )}

                  {/* 4. Money */}
                  {!isInventoryManager && (
                    <div className="space-y-1">
                      <p className="px-3 text-xs font-semibold text-muted-foreground">
                        Money
                      </p>
                      <MobileNavItem
                        to="/profit-analysis"
                        icon={PieChart}
                        onClick={closeMobile}
                      >
                        Profit Analysis
                      </MobileNavItem>
                      <MobileNavItem
                        to="/expenses"
                        icon={Wallet}
                        onClick={closeMobile}
                      >
                        Expenses &amp; Installations
                      </MobileNavItem>
                      <MobileNavItem
                        to="/reconciliation"
                        icon={Scale}
                        onClick={closeMobile}
                      >
                        Reconciliation
                      </MobileNavItem>
                      <MobileNavItem
                        to="/reports"
                        icon={FileText}
                        onClick={closeMobile}
                        tourId="sidebar-reports"
                      >
                        Business Reports
                      </MobileNavItem>
                    </div>
                  )}

                  {/* 5. Tools & Account */}
                  <div className="space-y-1">
                    <p className="px-3 text-xs font-semibold text-muted-foreground">
                      Tools &amp; Settings
                    </p>
                    <MobileNavItem
                      to="/marketing"
                      icon={Sparkles}
                      onClick={closeMobile}
                    >
                      AI Marketing Agent
                    </MobileNavItem>
                    <button
                      type="button"
                      onClick={() => {
                        closeMobile();
                        setBarcodeScannerOpen(true);
                      }}
                      className="w-full flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-foreground/80 hover:text-foreground hover:bg-accent/70 min-h-[44px] text-left"
                    >
                      <ScanBarcode className="h-4 w-4 shrink-0" />
                      <span>Barcode Scanner</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        closeMobile();
                        openSpeedHealth();
                      }}
                      className="w-full flex items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium text-foreground/80 hover:text-foreground hover:bg-accent/70 min-h-[44px] text-left"
                    >
                      <Zap className="h-4 w-4 shrink-0" />
                      <span>Speed &amp; System Pulse</span>
                    </button>
                    <PWAInstallButton variant="mobile-row" onAction={closeMobile} />
                    <MobileNavItem
                      to="/settings"
                      icon={User}
                      onClick={closeMobile}
                    >
                      Settings
                    </MobileNavItem>
                  </div>
                </div>

                <div className="border-t border-border p-3 bg-muted/30 space-y-2">
                  <div className="flex items-center justify-between px-2 py-1">
                    <div className="flex flex-col max-w-[180px] leading-tight">
                      <span className="text-xs font-semibold text-foreground truncate capitalize">
                        {displayName}
                      </span>
                      <span className="text-xs text-muted-foreground font-mono truncate">
                        {session.user.email}
                      </span>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={toggleTheme}
                      className="min-h-[44px] md:min-h-0"
                    >
                      {theme === "dark" ? (
                        <Sun className="h-4 w-4 text-warning mr-1.5" />
                      ) : (
                        <Moon className="h-4 w-4 mr-1.5" />
                      )}
                      <span>{theme === "dark" ? "Light" : "Dark"}</span>
                    </Button>
                  </div>
                  <Button
                    variant="ghost"
                    onClick={() => {
                      closeMobile();
                      handleSignOut();
                    }}
                    className="w-full justify-start text-destructive hover:text-destructive hover:bg-destructive/10 min-h-[44px] text-sm font-medium"
                  >
                    <LogOut className="h-4 w-4 mr-2" />
                    <span>Sign Out</span>
                  </Button>
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
      </div>

      {barcodeScannerOpen && (
        <Suspense fallback={null}>
          <BarcodeScannerModal
            open={barcodeScannerOpen}
            onOpenChange={setBarcodeScannerOpen}
          />
        </Suspense>
      )}
    </header>
  );
}
