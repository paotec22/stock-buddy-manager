import { useState } from "react";
import { Button } from "@/components/ui/button";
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
import { PageToolbar } from "@/components/shared";
import { CalendarIcon } from "lucide-react";
import { format } from "date-fns";
import type { TimeRangePreset, DateRange } from "@/utils/profitUtils";

interface ProfitFilterToolbarProps {
  preset: TimeRangePreset;
  onPresetChange: (preset: TimeRangePreset) => void;
  customRange: DateRange;
  onCustomRangeChange: (range: DateRange) => void;
  selectedLocation: string;
  onLocationChange: (location: string) => void;
  locations: string[];
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onExportCsv?: () => void;
}

const PRESET_LABELS: Record<TimeRangePreset, string> = {
  this_month: "This Month",
  last_month: "Last Month",
  last_30_days: "Last 30 Days",
  this_quarter: "This Quarter",
  this_year: "This Year",
  all_time: "All Time",
  custom: "Custom Date Range",
};

export function ProfitFilterToolbar({
  preset,
  onPresetChange,
  customRange,
  onCustomRangeChange,
  selectedLocation,
  onLocationChange,
  locations,
}: ProfitFilterToolbarProps) {
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  return (
    <PageToolbar
      filters={
        <>
          <Select
            value={preset}
            onValueChange={(val) => onPresetChange(val as TimeRangePreset)}
          >
            <SelectTrigger className="h-10 w-full sm:w-[180px] text-xs sm:text-sm bg-card border-border">
              <SelectValue placeholder="Select Period" />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(PRESET_LABELS).map(([key, label]) => (
                <SelectItem key={key} value={key} className="text-xs sm:text-sm">
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {preset === "custom" && (
            <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
              <PopoverTrigger asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="default"
                  className="gap-2 bg-card"
                >
                  <CalendarIcon className="h-4 w-4 text-muted-foreground" />
                  {customRange.from ? (
                    customRange.to ? (
                      <>
                        {format(customRange.from, "MMM d")} -{" "}
                        {format(customRange.to, "MMM d, yyyy")}
                      </>
                    ) : (
                      format(customRange.from, "MMM d, yyyy")
                    )
                  ) : (
                    <span>Pick dates</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-3" align="start">
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-muted-foreground px-1">
                    Select Date Range
                  </div>
                  <Calendar
                    mode="range"
                    selected={{
                      from: customRange.from,
                      to: customRange.to,
                    }}
                    onSelect={(range) => {
                      onCustomRangeChange({
                        from: range?.from,
                        to: range?.to,
                      });
                    }}
                    numberOfMonths={2}
                    className="rounded-lg border border-border"
                  />
                  <div className="flex justify-end pt-2">
                    <Button
                      size="sm"
                      onClick={() => setDatePickerOpen(false)}
                    >
                      Done
                    </Button>
                  </div>
                </div>
              </PopoverContent>
            </Popover>
          )}

          <Select value={selectedLocation} onValueChange={onLocationChange}>
            <SelectTrigger className="h-10 w-full sm:w-[170px] text-xs sm:text-sm bg-card border-border">
              <SelectValue placeholder="All Locations" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all" className="text-xs sm:text-sm">
                All Locations
              </SelectItem>
              {locations.map((loc) => (
                <SelectItem key={loc} value={loc} className="text-xs sm:text-sm">
                  {loc}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      }
    />
  );
}
