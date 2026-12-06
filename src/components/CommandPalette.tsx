"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./AuthProvider";
import { useTheme } from "./ThemeProvider";
import { useUserRole } from "@/hooks/useUserRole";
import {
  Package,
  ShoppingCart,
  BarChart3,
  Settings,
  Users,
  DollarSign,
  ClipboardList,
  PieChart,
  ImageIcon,
  Plus,
  Upload,
  Download,
  Sparkles,
  LogOut,
  LayoutDashboard,
  User,
  Palette,
  Keyboard,
  Wrench,
  Zap,
} from "lucide-react";

interface CommandAction {
  label: string;
  description?: string;
  shortcut?: string;
  icon?: React.ElementType;
  action: () => void;
  section?: string;
  keywords?: string[];
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { session, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const { isInventoryManager } = useUserRole();
  const inputRef = useRef<HTMLInputElement>(null);

  const buildCommands = useCallback((): CommandAction[] => {
    if (!session) return [];

    const commands: CommandAction[] = [
      // Navigation
      { label: "Dashboard", description: "Go to dashboard overview", shortcut: "G D", icon: LayoutDashboard, action: () => { navigate("/"); setOpen(false); }, section: "Navigation", keywords: ["home", "overview", "stats"] },
      { label: "Inventory", description: "Manage stock items", shortcut: "G I", icon: Package, action: () => { navigate("/inventory"); setOpen(false); }, section: "Navigation", keywords: ["stock", "items", "products"] },
      { label: "Accessories (Spare Parts)", description: "Spare parts & unpriced accessories", shortcut: "G A", icon: Wrench, action: () => { navigate("/inventory/accessories"); setOpen(false); }, section: "Navigation", keywords: ["spares", "parts", "accessories", "hardware", "unpriced"] },
      { label: "Catalogue", description: "Visual product catalogue", shortcut: "G C", icon: ImageIcon, action: () => { navigate("/catalogue"); setOpen(false); }, section: "Navigation", keywords: ["products", "gallery", "visual"] },
      { label: "AI Marketing Agent", description: "Generate social media campaigns from inventory", shortcut: "G M", icon: Sparkles, action: () => { navigate("/marketing"); setOpen(false); }, section: "Navigation", keywords: ["ai", "marketing", "social", "whatsapp", "instagram", "posts"] },
      ...(!isInventoryManager
        ? [
            { label: "Sales", description: "Record and view sales", shortcut: "G S", icon: ShoppingCart, action: () => { navigate("/sales"); setOpen(false); }, section: "Navigation", keywords: ["sell", "transactions", "revenue"] },
            { label: "Create Invoice", description: "Create a new invoice or receipt", shortcut: "G N", icon: DollarSign, action: () => { navigate("/create-invoice"); setOpen(false); }, section: "Navigation", keywords: ["invoice", "receipt", "billing"] },
            { label: "Customers", description: "Customer management", shortcut: "G U", icon: Users, action: () => { navigate("/customers"); setOpen(false); }, section: "Navigation", keywords: ["clients", "contacts", "people"] },
            { label: "Reports", description: "Business reports", shortcut: "G R", icon: BarChart3, action: () => { navigate("/reports"); setOpen(false); }, section: "Navigation", keywords: ["analytics", "insights", "data"] },
            { label: "Profit Analysis", description: "Profit & loss breakdown", shortcut: "G P", icon: PieChart, action: () => { navigate("/profit-analysis"); setOpen(false); }, section: "Navigation", keywords: ["profit", "loss", "margin"] },
            { label: "Expenses", description: "Track expenses", shortcut: "G E", icon: DollarSign, action: () => { navigate("/expenses"); setOpen(false); }, section: "Navigation", keywords: ["costs", "spending", "bills"] },
            { label: "Requests", description: "Stock requests", shortcut: "G Q", icon: ClipboardList, action: () => { navigate("/request"); setOpen(false); }, section: "Navigation", keywords: ["requisition", "orders", "pending"] },
          ]
        : []),
      { label: "Profile Settings", description: "Edit your profile details and greeting name", icon: User, action: () => { navigate("/settings?tab=profile"); setOpen(false); }, section: "Navigation", keywords: ["profile", "name", "account", "user"] },
      { label: "Settings", description: "App settings and administration", shortcut: "G ,", icon: Settings, action: () => { navigate("/settings"); setOpen(false); }, section: "Navigation", keywords: ["preferences", "config", "options"] },

      // Actions
      { label: "Add Inventory Item", description: "Create new stock item", icon: Plus, action: () => { navigate("/inventory?action=add"); setOpen(false); }, section: "Actions", keywords: ["new", "create", "item", "product"] },
      ...(!isInventoryManager
        ? [
            { label: "Record Sale", description: "Log a new sale", icon: ShoppingCart, action: () => { navigate("/sales"); setOpen(false); }, section: "Actions", keywords: ["sell", "transaction", "revenue"] },
          ]
        : []),
      { label: "Bulk Upload", description: "Import items via CSV", icon: Upload, action: () => { navigate("/inventory?action=upload"); setOpen(false); }, section: "Actions", keywords: ["import", "csv", "batch"] },
      { label: "Executive Export Hub", description: "Download CSV/JSON reports & backups", icon: Download, action: () => { navigate("/?export=true"); setOpen(false); }, section: "Actions", keywords: ["export", "download", "csv", "json", "backup", "data"] },
      { label: "System Speed & Health Pulse", description: "Real-time latency, cache diagnostics & optimizer", icon: Zap, action: () => { window.dispatchEvent(new CustomEvent("open-speed-health-modal")); setOpen(false); }, section: "Actions", keywords: ["speed", "latency", "cache", "ping", "optimize", "health", "fast"] },

      // Interface
      {
        label: "Toggle Theme",
        description: `Switch to ${theme === "dark" ? "light" : "dark"} mode`,
        icon: Palette,
        action: () => {
          setTheme(theme === "dark" ? "light" : "dark");
          setOpen(false);
        },
        section: "Interface",
        keywords: ["dark", "light", "appearance", "mode"],
      },
      {
        label: "Show Shortcuts",
        description: "View all keyboard shortcuts",
        shortcut: "?",
        icon: Keyboard,
        action: () => {
          setOpen(false);
          requestAnimationFrame(() => {
            window.dispatchEvent(new CustomEvent("open-shortcuts-modal"));
          });
        },
        section: "Interface",
        keywords: ["help", "keys", "hotkeys", "commands"],
      },

      // Account
      { label: "Sign Out", description: "Log out of your account", icon: LogOut, action: () => { signOut(); setOpen(false); }, section: "Account", keywords: ["logout", "exit", "leave"] },
    ];

    return commands;
  }, [navigate, session, signOut, theme, setTheme, isInventoryManager]);

  const commands = buildCommands();

  const sections = commands.reduce((acc, cmd) => {
    const section = cmd.section || "Other";
    if (!acc[section]) acc[section] = [];
    acc[section].push(cmd);
    return acc;
  }, {} as Record<string, CommandAction[]>);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(true);
      }
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    const handleCustomOpen = () => setOpen(true);

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("open-command-palette", handleCustomOpen);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("open-command-palette", handleCustomOpen);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <Command>
        <CommandInput
          ref={inputRef}
          placeholder="Type a command or search..."
          className="text-base"
        />
        <CommandList className="max-h-[60vh] overflow-auto">
          <CommandEmpty>No commands found.</CommandEmpty>
          {Object.entries(sections).map(([sectionName, items]) => (
            <CommandGroup key={sectionName} className="space-y-1">
              <CommandSeparator>{sectionName}</CommandSeparator>
              {items.map((cmd) => (
                <CommandItem
                  key={cmd.label}
                  onSelect={cmd.action}
                  className="relative"
                >
                  {cmd.icon && <cmd.icon className="mr-2 h-4 w-4 shrink-0" />}
                  <span className="flex-1 min-w-0">
                    {cmd.label}
                    {cmd.description && (
                      <span className="ml-2 text-xs text-muted-foreground">
                        {cmd.description}
                      </span>
                    )}
                  </span>
                  {cmd.shortcut && (
                    <CommandShortcut className="text-xs text-muted-foreground">
                      {cmd.shortcut}
                    </CommandShortcut>
                  )}
                </CommandItem>
              ))}
            </CommandGroup>
          ))}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}