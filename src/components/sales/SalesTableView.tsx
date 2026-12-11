import { SalesTable } from "./SalesTable";
import { Sale } from "./types";

interface SalesTableViewProps {
  sales: Sale[];
  hasFilters?: boolean;
  onClearFilters?: () => void;
  onSwitchView?: (view: 'transactions' | 'monthly' | 'chart') => void;
}

export function SalesTableView({
  sales,
  hasFilters = false,
  onClearFilters,
}: SalesTableViewProps) {
  return (
    <section aria-label="Transactions ledger" className="space-y-3">
      <SalesTable
        sales={sales}
        hasFilters={hasFilters}
        onClearFilters={onClearFilters}
      />
    </section>
  );
}
