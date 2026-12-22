import { Card } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, Legend } from 'recharts';
import { format, startOfMonth, endOfMonth, startOfQuarter, endOfQuarter, startOfYear, endOfYear } from 'date-fns';
import { SalesChartFilters, ChartFilters } from "./SalesChartFilters";
import { formatCurrency } from "@/utils/formatters";
import { TrendingUp, TrendingDown, DollarSign, Calendar } from "lucide-react";
import { useIsMobile } from "@/hooks/use-mobile";
import { safeParseDate } from "@/utils/dateParsing";

interface Sale {
  id: string;
  quantity: number;
  sale_price: number;
  total_amount: number;
  sale_date: string;
  item_name: string;
  location: string;
}

interface SalesGraphicalViewProps {
  sales: Sale[];
  filters: ChartFilters;
  onFiltersChange: (filters: ChartFilters) => void;
}

export function SalesGraphicalView({ sales, filters, onFiltersChange }: SalesGraphicalViewProps) {
  const isMobile = useIsMobile();
  // Get unique locations
  const availableLocations = Array.from(new Set(sales.map(sale => sale.location))).filter(Boolean);
  const displayedLocations = filters.location === 'all'
    ? availableLocations
    : availableLocations.filter(loc => loc === filters.location);

  // Filter sales based on time period and location
  const filteredSales = sales.filter(sale => {
    const saleDate = safeParseDate(sale.sale_date);
    if (!saleDate) return false;
    const now = new Date();
    
    // Time period filter
    let inTimePeriod = false;
    switch (filters.timePeriod) {
      case 'month':
        inTimePeriod = saleDate >= startOfMonth(now) && saleDate <= endOfMonth(now);
        break;
      case 'quarter':
        inTimePeriod = saleDate >= startOfQuarter(now) && saleDate <= endOfQuarter(now);
        break;
      case 'year':
        inTimePeriod = saleDate >= startOfYear(now) && saleDate <= endOfYear(now);
        break;
      case 'all':
      default:
        inTimePeriod = true;
        break;
    }

    // Location filter
    const inLocation = filters.location === 'all' || sale.location === filters.location;

    return inTimePeriod && inLocation;
  });

  // Process data for charts
  const processChartData = () => {
    if (filters.chartType === 'pie') {
      // For pie chart, group by location
      const locationSales = filteredSales.reduce((acc: { [key: string]: number }, sale) => {
        const location = sale.location || 'Unknown';
        acc[location] = (acc[location] || 0) + sale.total_amount;
        return acc;
      }, {});

      return Object.entries(locationSales).map(([location, amount]) => ({
        name: location,
        value: amount,
        formattedValue: formatCurrency(amount)
      }));
    } else {
      // For bar/line charts, group by month
      const monthlySales = filteredSales.reduce((acc: { [key: string]: { [location: string]: number } }, sale) => {
        const parsedDate = safeParseDate(sale.sale_date);
        if (!parsedDate) return acc;
        const monthKey = format(parsedDate, 'yyyy-MM');
        const location = sale.location || 'Unknown';
        
        if (!acc[monthKey]) acc[monthKey] = {};
        acc[monthKey][location] = (acc[monthKey][location] || 0) + Number(sale.total_amount || 0);
        return acc;
      }, {});

      return Object.entries(monthlySales)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([monthKey, locationData]) => {
          const monthDate = safeParseDate(`${monthKey}-01`);
          return {
            month: monthDate ? format(monthDate, 'MMM yyyy') : monthKey,
            monthKey,
            ...locationData,
            total: Object.values(locationData).reduce((sum, val) => sum + val, 0)
          };
        });
    }
  };

  const chartData = processChartData();

  // Calculate summary statistics
  const totalSales = filteredSales.reduce((sum, sale) => sum + sale.total_amount, 0);
  const averageSale = filteredSales.length > 0 ? totalSales / filteredSales.length : 0;
  const totalQuantity = filteredSales.reduce((sum, sale) => sum + sale.quantity, 0);

  // High-contrast, distinct chart series colors (light & dark mode aware)
  const chartColors = [
    'hsl(var(--chart-1))',
    'hsl(var(--chart-2))',
    'hsl(var(--chart-3))',
    'hsl(var(--chart-4))',
    'hsl(var(--chart-5))',
    'hsl(var(--chart-6))',
  ];

  const getLocationColor = (location: string, fallbackIndex: number) => {
    const idx = availableLocations.indexOf(location);
    return chartColors[(idx >= 0 ? idx : fallbackIndex) % chartColors.length];
  };

  const tooltipContentStyle = {
    backgroundColor: 'hsl(var(--card))',
    border: '1px solid hsl(var(--border))',
    borderRadius: '8px',
    color: 'hsl(var(--foreground))',
    fontSize: '12px',
    boxShadow: '0 4px 14px rgb(0 0 0 / 0.14)',
  };

  const renderChart = () => {
    if (filters.chartType === 'pie') {
      return (
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartData}
              cx="50%"
              cy="47%"
              labelLine={!isMobile}
              label={isMobile ? undefined : ({ name, value }) => `${name}: ${formatCurrency(value as number)}`}
              outerRadius={isMobile ? 82 : 118}
              fill="hsl(var(--chart-1))"
              dataKey="value"
              stroke="hsl(var(--card))"
              strokeWidth={2}
            >
              {chartData.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={getLocationColor(entry.name, index)}
                  stroke="hsl(var(--card))"
                  strokeWidth={2}
                />
              ))}
            </Pie>
            <Tooltip
              formatter={(value) => [formatCurrency(value as number), 'Sales']}
              contentStyle={tooltipContentStyle}
              itemStyle={{ color: 'hsl(var(--foreground))', fontWeight: 600 }}
              labelStyle={{ color: 'hsl(var(--muted-foreground))', marginBottom: 2 }}
            />
            <Legend
              wrapperStyle={{ fontSize: isMobile ? '11px' : '12px', paddingTop: '8px' }}
              iconType="circle"
            />
          </PieChart>
        </ResponsiveContainer>
      );
    } else if (filters.chartType === 'line') {
      return (
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 10, right: 16, left: isMobile ? 0 : 8, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
            <XAxis
              dataKey="month"
              stroke="hsl(var(--muted-foreground))"
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(value) => formatCurrency(value)}
              stroke="hsl(var(--muted-foreground))"
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={isMobile ? 68 : 88}
            />
            <Tooltip
              formatter={(value, name) => [formatCurrency(value as number), name]}
              labelFormatter={(label) => `Month: ${label}`}
              contentStyle={tooltipContentStyle}
              itemStyle={{ fontWeight: 600 }}
              labelStyle={{ color: 'hsl(var(--foreground))', fontWeight: 600, marginBottom: 4 }}
            />
            <Legend
              wrapperStyle={{ fontSize: isMobile ? '11px' : '12px', paddingTop: '8px' }}
              iconType="circle"
            />
            {displayedLocations.map((location, index) => {
              const color = getLocationColor(location, index);
              return (
                <Line
                  key={location}
                  type="monotone"
                  dataKey={location}
                  stroke={color}
                  strokeWidth={3}
                  dot={{ fill: color, stroke: 'hsl(var(--card))', strokeWidth: 2, r: 4.5 }}
                  activeDot={{ r: 6.5, fill: color, stroke: 'hsl(var(--card))', strokeWidth: 2 }}
                />
              );
            })}
          </LineChart>
        </ResponsiveContainer>
      );
    } else {
      return (
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 10, right: 16, left: isMobile ? 0 : 8, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
            <XAxis
              dataKey="month"
              stroke="hsl(var(--muted-foreground))"
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
              tickLine={false}
            />
            <YAxis
              tickFormatter={(value) => formatCurrency(value)}
              stroke="hsl(var(--muted-foreground))"
              tick={{ fill: 'hsl(var(--muted-foreground))', fontSize: 11 }}
              tickLine={false}
              axisLine={false}
              width={isMobile ? 68 : 88}
            />
            <Tooltip
              formatter={(value, name) => [formatCurrency(value as number), name]}
              labelFormatter={(label) => `Month: ${label}`}
              contentStyle={tooltipContentStyle}
              itemStyle={{ fontWeight: 600 }}
              labelStyle={{ color: 'hsl(var(--foreground))', fontWeight: 600, marginBottom: 4 }}
              cursor={{ fill: 'hsl(var(--muted) / 0.45)' }}
            />
            <Legend
              wrapperStyle={{ fontSize: isMobile ? '11px' : '12px', paddingTop: '8px' }}
              iconType="circle"
            />
            {displayedLocations.map((location, index) => (
              <Bar
                key={location}
                dataKey={location}
                fill={getLocationColor(location, index)}
                radius={[6, 6, 0, 0]}
                maxBarSize={48}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      );
    }
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Filters */}
      <SalesChartFilters
        filters={filters}
        onFiltersChange={onFiltersChange}
        availableLocations={availableLocations}
      />

      {/* Summary Statistics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <Card className="p-3 sm:p-4">
          <div className="flex items-center justify-between pb-2">
            <span className="text-xs sm:text-sm font-medium text-muted-foreground">Total Sales</span>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </div>
          <div>
            <div className="text-base sm:text-lg lg:text-xl font-bold font-mono tracking-tight text-foreground tabular-nums">
              {formatCurrency(totalSales)}
            </div>
            <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">
              {filteredSales.length} transactions
            </p>
          </div>
        </Card>

        <Card className="p-3 sm:p-4">
          <div className="flex items-center justify-between pb-2">
            <span className="text-xs sm:text-sm font-medium text-muted-foreground">Average Sale</span>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </div>
          <div>
            <div className="text-base sm:text-lg lg:text-xl font-bold font-mono tracking-tight text-foreground tabular-nums">
              {formatCurrency(averageSale)}
            </div>
            <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">
              per transaction
            </p>
          </div>
        </Card>

        <Card className="p-3 sm:p-4">
          <div className="flex items-center justify-between pb-2">
            <span className="text-xs sm:text-sm font-medium text-muted-foreground">Total Quantity</span>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </div>
          <div>
            <div className="text-base sm:text-lg lg:text-xl font-bold font-mono tracking-tight text-foreground tabular-nums">
              {totalQuantity.toLocaleString()}
            </div>
            <p className="text-[11px] sm:text-xs text-muted-foreground mt-0.5">
              items sold
            </p>
          </div>
        </Card>
      </div>

      {/* Chart */}
      <Card className="p-3 sm:p-5">
        <div className="pb-3 sm:pb-4">
          <h3 className="text-sm sm:text-base font-semibold text-foreground flex items-center gap-2">
            {filters.chartType === 'pie' ? 'Sales by Location' : 'Sales Over Time'}
            <span className="text-xs sm:text-sm font-normal text-muted-foreground">
              ({filters.timePeriod === 'all' ? 'All Time' : `${filters.timePeriod.charAt(0).toUpperCase() + filters.timePeriod.slice(1)}`})
            </span>
          </h3>
        </div>
        {chartData.length > 0 ? (
          <div className="w-full h-[290px] sm:h-[390px] [&_.recharts-pie-label-text]:fill-foreground">
            {renderChart()}
          </div>
        ) : (
          <div className="flex items-center justify-center h-48 sm:h-64 text-xs sm:text-sm text-muted-foreground">
            No data available for the selected filters
          </div>
        )}
      </Card>
    </div>
  );
}