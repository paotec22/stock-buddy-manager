import { Calendar as CalendarIcon, MapPin, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { DateRange } from "react-day-picker";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format, startOfDay, endOfDay, subDays, startOfMonth, endOfMonth, startOfYear, endOfYear } from "date-fns";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";
import { PageToolbar } from "@/components/shared";

interface SalesFilterToolbarProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  selectedLocation: string;
  onLocationChange: (loc: string) => void;
  locations: string[];
  paymentStatus: string;
  onPaymentStatusChange: (status: string) => void;
  dateRange: DateRange | undefined;
  onDateRangeChange: (range: DateRange | undefined) => void;
  onResetFilters: () => void;
  hasActiveFilters: boolean;
  isVisible?: boolean;
  onToggleVisibility?: () => void;
}

export function SalesFilterToolbar({
  searchTerm,
  onSearchChange,
  selectedLocation,
  onLocationChange,
  locations,
  paymentStatus,
  onPaymentStatusChange,
  dateRange,
  onDateRangeChange,
  onResetFilters,
}: SalesFilterToolbarProps) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const isMobile = useIsMobile();

  const applyPreset = (preset: "today" | "week" | "month" | "year") => {
    const now = new Date();
    if (preset === "today") {
      onDateRangeChange({ from: startOfDay(now), to: endOfDay(now) });
    } else if (preset === "week") {
      onDateRangeChange({ from: subDays(now, 7), to: endOfDay(now) });
    } else if (preset === "month") {
      onDateRangeChange({ from: startOfMonth(now), to: endOfMonth(now) });
    } else if (preset === "year") {
      onDateRangeChange({ from: startOfYear(now), to: endOfYear(now) });
    }
    setCalendarOpen(false);
  };

  const formatDateLabel = () => {
    if (!dateRange?.from) return "All Dates";
    if (!dateRange.to) {
      return format(dateRange.from, "MMM d, yyyy");
    }
    if (isMobile) {
      return `${format(dateRange.from, "MMM d")} – ${format(dateRange.to, "MMM d")}`;
    }
    return `${format(dateRange.from, "LLL dd, y")} – ${format(dateRange.to, "LLL dd, y")}`;
  };

  const activeFilterCount =
    (selectedLocation !== "all" ? 1 : 0) +
    (paymentStatus !== "all" ? 1 : 0) +
    (dateRange?.from ? 1 : 0);

  return (
    <PageToolbar
      searchValue={searchTerm}
      onSearchChange={onSearchChange}
      searchPlaceholder="Search sold items or notes..."
      filters={
        <div className="hidden md:flex items-center gap-2">
          <Select value={selectedLocation} onValueChange={onLocationChange}>
            <SelectTrigger className="h-9 min-h-0 w-[150px] text-sm bg-background">
              <MapPin className="h-3.5 w-3.5 mr-1.5 text-muted-foreground shrink-0" />
              <SelectValue placeholder="All Branches" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Branches</SelectItem>
              {locations.map((loc) => (
                <SelectItem key={loc} value={loc}>
                  {loc}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={paymentStatus} onValueChange={onPaymentStatusChange}>
            <SelectTrigger className="h-9 min-h-0 w-[150px] text-sm bg-background">
              <CreditCard className="h-3.5 w-3.5 mr-1.5 text-muted-foreground shrink-0" />
              <SelectValue placeholder="All Statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="paid">Paid in Full</SelectItem>
              <SelectItem value="part_paid">Part Paid</SelectItem>
              <SelectItem value="unpaid">Unpaid / Debt</SelectItem>
            </SelectContent>
          </Select>
        </div>
      }
      activeFilterCount={activeFilterCount}
      onClearFilters={onResetFilters}
      filterTitle="Filter Sales"
      advancedFilters={
        <div className="space-y-4">
          <div className="space-y-1.5 md:hidden">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Branch Location
            </Label>
            <Select value={selectedLocation} onValueChange={onLocationChange}>
              <SelectTrigger className="h-11 text-sm bg-background">
                <SelectValue placeholder="All Branches" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Branches</SelectItem>
                {locations.map((loc) => (
                  <SelectItem key={loc} value={loc}>
                    {loc}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5 md:hidden">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Payment Status
            </Label>
            <Select value={paymentStatus} onValueChange={onPaymentStatusChange}>
              <SelectTrigger className="h-11 text-sm bg-background">
                <SelectValue placeholder="All Statuses" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="paid">Paid in Full</SelectItem>
                <SelectItem value="part_paid">Part Paid</SelectItem>
                <SelectItem value="unpaid">Unpaid / Debt</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Date Range
            </Label>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => applyPreset("today")}
                className="justify-start text-xs"
              >
                Today
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => applyPreset("week")}
                className="justify-start text-xs"
              >
                Last 7 Days
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => applyPreset("month")}
                className="justify-start text-xs"
              >
                This Month
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => applyPreset("year")}
                className="justify-start text-xs"
              >
                This Year
              </Button>
            </div>

            <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  className={cn(
                    "w-full justify-start text-left font-normal text-sm bg-background",
                    !dateRange && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4 shrink-0 text-muted-foreground" />
                  <span className="truncate">{formatDateLabel()}</span>
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="w-auto p-0 max-w-[calc(100vw-2rem)] overflow-hidden"
                align="start"
              >
                <Calendar
                  initialFocus
                  mode="range"
                  defaultMonth={dateRange?.from || new Date()}
                  selected={dateRange}
                  onSelect={(range) => {
                    onDateRangeChange(range);
                    if (range?.from && range?.to) {
                      setCalendarOpen(false);
                    }
                  }}
                  numberOfMonths={1}
                />
              </PopoverContent>
            </Popover>

            {dateRange?.from && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => onDateRangeChange(undefined)}
                className="text-xs text-muted-foreground hover:text-destructive px-0"
              >
                Clear selected dates
              </Button>
            )}
          </div>
        </div>
      }
      rightSlot={
        dateRange?.from ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onDateRangeChange(undefined)}
            className="hidden sm:inline-flex h-9 min-h-0 px-2.5 text-xs text-brand-deep dark:text-primary border-brand-tint bg-brand-tint/20"
            title="Click to clear active date range"
          >
            <CalendarIcon className="h-3.5 w-3.5 mr-1.5 shrink-0" />
            <span className="truncate max-w-[160px]">{formatDateLabel()}</span>
          </Button>
        ) : undefined
      }
    />
  );
}
