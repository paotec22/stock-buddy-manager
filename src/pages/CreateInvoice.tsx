import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { format, addDays } from "date-fns";

import { InvoiceHeader } from "@/components/invoice/InvoiceHeader";
import { CustomerInfo } from "@/components/invoice/CustomerInfo";
import { InvoiceItemsTable } from "@/components/invoice/InvoiceItemsTable";
import { SavedInvoicesModal } from "@/components/invoice/SavedInvoicesModal";
import { ImportPdfInvoiceModal } from "@/components/invoice/ImportPdfInvoiceModal";
import { InvoiceFooter } from "@/components/invoice/InvoiceFooter";
import { CurrencyChanger, currencies, type Currency } from "@/components/invoice/CurrencyChanger";
import { useAuth } from "@/components/AuthProvider";
import { RoleProtectedRoute } from "@/components/RoleProtectedRoute";
import { useInvoiceOperations, type NewInvoiceItem } from "@/hooks/useInvoiceOperations";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Save, Printer, Download, History, FileUp } from "lucide-react";
import { formatCurrency } from "@/utils/formatters";
import { getInvoiceDocumentBaseName } from "@/utils/invoicePrint";

const CreateInvoice = () => {
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);

  const [invoiceNumber, setInvoiceNumber] = useState(`INV-${format(new Date(), "yyyyMMddHHmmss")}`);
  const [invoiceDate, setInvoiceDate] = useState<Date>(new Date());
  const [dueDate, setDueDate] = useState<Date>(addDays(new Date(), 14));
  const [notes, setNotes] = useState("");

  const [items, setItems] = useState<NewInvoiceItem[]>([]);
  const [selectedCurrency, setSelectedCurrency] = useState<Currency>(currencies[0]); // Default to NGN
  const [amountPaid, setAmountPaid] = useState(0);
  const [includeVat, setIncludeVat] = useState(false);
  const [discountType, setDiscountType] = useState<"amount" | "percent">("amount");
  const [discountAmount, setDiscountAmount] = useState(0);
  const [discountPercent, setDiscountPercent] = useState(0);

  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);

  const navigate = useNavigate();
  const location = useLocation();
  const { session, loading } = useAuth();

  useEffect(() => {
    const prefilled = (location.state as any)?.prefilledItems;
    if (prefilled && Array.isArray(prefilled) && prefilled.length > 0) {
      setItems(prefilled);
      toast.success(`Loaded ${prefilled.length} item(s) from Catalogue into Invoice!`);
    }
  }, [location.state]);

  const handleLoadInvoiceData = (data: {
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    customerEmail: string;
    invoiceNumber: string;
    invoiceDate: Date;
    dueDate: Date;
    notes: string;
    items: NewInvoiceItem[];
    includeVat: boolean;
    discountPercent: number;
    discountAmount?: number;
    discountType?: "amount" | "percent";
    selectedCustomerId: string | null;
  }) => {
    setCustomerName(data.customerName);
    setCustomerPhone(data.customerPhone);
    setCustomerAddress(data.customerAddress);
    setCustomerEmail(data.customerEmail);
    setInvoiceNumber(data.invoiceNumber);
    setInvoiceDate(data.invoiceDate);
    setDueDate(data.dueDate);
    setNotes(data.notes);
    setItems(data.items);
    setIncludeVat(data.includeVat);
    setDiscountPercent(data.discountPercent || 0);
    setDiscountAmount(data.discountAmount !== undefined ? data.discountAmount : 0);
    setDiscountType(data.discountType || "amount");
    setSelectedCustomerId(data.selectedCustomerId);
  };

  const handlePopulateFromPdf = (data: {
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    customerEmail: string;
    invoiceNumber: string;
    invoiceDate: Date;
    dueDate: Date;
    notes: string;
    items: NewInvoiceItem[];
    includeVat: boolean;
    discountPercent: number;
    discountAmount?: number;
    discountType?: "amount" | "percent";
    selectedCustomerId: string | null;
    amountPaid: number;
    currency: Currency;
  }) => {
    setCustomerName(data.customerName);
    setCustomerPhone(data.customerPhone);
    setCustomerAddress(data.customerAddress);
    setCustomerEmail(data.customerEmail);
    setInvoiceNumber(data.invoiceNumber);
    setInvoiceDate(data.invoiceDate);
    setDueDate(data.dueDate);
    setNotes(data.notes);
    setItems(data.items);
    setIncludeVat(data.includeVat);
    setDiscountPercent(data.discountPercent || 0);
    setDiscountAmount(data.discountAmount !== undefined ? data.discountAmount : 0);
    setDiscountType(data.discountType || (data.discountAmount && data.discountAmount > 0 ? "amount" : "amount"));
    setSelectedCustomerId(data.selectedCustomerId);
    setAmountPaid(data.amountPaid);
    setSelectedCurrency(data.currency);
  };

  const handleResetForm = () => {
    setCustomerName("");
    setCustomerPhone("");
    setCustomerAddress("");
    setCustomerEmail("");
    setSelectedCustomerId(null);
    setInvoiceNumber(`INV-${format(new Date(), "yyyyMMddHHmmss")}`);
    setInvoiceDate(new Date());
    setDueDate(addDays(new Date(), 14));
    setNotes("");
    setItems([]);
    setAmountPaid(0);
    setIncludeVat(false);
    setDiscountType("amount");
    setDiscountAmount(0);
    setDiscountPercent(0);
    toast.info("Invoice form reset");
  };

  const {
    isSubmitting,
    savedInvoices,
    isModalOpen,
    setIsModalOpen,
    validItems,
    calculateTotals,
    handleSubmit,
    handlePrint,
    handleDownload,
    handleShowSavedInvoices,
    handlePrintSavedInvoice,
    handleLoadInvoice,
    handleDeleteSavedInvoice,
    loadingInvoiceId
  } = useInvoiceOperations(
    customerName,
    customerPhone,
    customerAddress,
    customerEmail,
    invoiceNumber,
    invoiceDate,
    dueDate,
    notes,
    items,
    session?.user.id,
    includeVat,
    discountPercent,
    selectedCustomerId,
    handleLoadInvoiceData,
    amountPaid,
    selectedCurrency,
    discountAmount,
    discountType
  );

  const totals = calculateTotals();
  const isPaidInFull = totals.isPaidInFull;

  // Auto-synchronize document title for browser print dialog ("Save as PDF")
  useEffect(() => {
    const originalTitle = document.title || "SI Manager";
    const updateTitle = () => {
      const docTitle = getInvoiceDocumentBaseName(
        customerName,
        invoiceDate,
        isPaidInFull ? "Receipt" : "Invoice"
      );
      document.title = docTitle;
    };

    updateTitle();

    const handleBeforePrint = () => {
      updateTitle();
    };

    window.addEventListener("beforeprint", handleBeforePrint);

    return () => {
      window.removeEventListener("beforeprint", handleBeforePrint);
      document.title = originalTitle;
    };
  }, [customerName, invoiceDate, isPaidInFull]);

  useEffect(() => {
    if (!loading && !session) {
      console.log("No session found, redirecting to login");
      toast.error("Please log in to create invoices");
      navigate("/");
    }
  }, [session, loading, navigate]);

  if (loading) {
    return null;
  }

  if (!session) {
    return null;
  }

  return (
    <RoleProtectedRoute allowedRoles={["admin", "uploader", "user"]}>
    <div className="max-w-6xl mx-auto px-2.5 sm:px-4 md:px-6 print:px-0 space-y-3 sm:space-y-3.5 pb-16 sm:pb-10 print:space-y-2 print:pb-0 invoice-print-container">
      {/* Top Invoice Main Content */}
      <div className="space-y-3 sm:space-y-3.5 print:space-y-2 print:flex-1">
        {/* Top Invoice Config Header */}
        <InvoiceHeader 
          onPrint={handlePrint} 
          onDownload={handleDownload} 
          isSubmitting={isSubmitting}
          onSave={handleSubmit}
          onShowSavedInvoices={handleShowSavedInvoices}
          onImportPdf={() => setIsPdfModalOpen(true)}
          invoiceNumber={invoiceNumber}
          onInvoiceNumberChange={setInvoiceNumber}
          invoiceDate={invoiceDate}
          onInvoiceDateChange={setInvoiceDate}
          onReset={handleResetForm}
          isPaidInFull={isPaidInFull}
        />

        {/* Customer Information Card */}
        <CustomerInfo
          customerName={customerName}
          onNameChange={setCustomerName}
          customerPhone={customerPhone}
          onPhoneChange={setCustomerPhone}
          customerAddress={customerAddress}
          onAddressChange={setCustomerAddress}
          customerEmail={customerEmail}
          onEmailChange={setCustomerEmail}
          selectedCustomerId={selectedCustomerId}
          onCustomerSelect={(c) => setSelectedCustomerId(c?.id ?? null)}
        />

        {/* Currency Selector Toolbar */}
        <div className="flex flex-row items-center justify-between gap-2 bg-card px-3 py-2 sm:py-2.5 rounded-xl border border-border/80 shadow-xs print:hidden">
          <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            Pricing Currency
          </span>
          <CurrencyChanger
            selectedCurrency={selectedCurrency}
            onCurrencyChange={setSelectedCurrency}
          />
        </div>

        {/* Line Items Table & Summary */}
        <InvoiceItemsTable
          items={validItems}
          setItems={setItems}
          totals={calculateTotals()}
          currency={selectedCurrency}
          amountPaid={amountPaid}
          onAmountPaidChange={setAmountPaid}
          includeVat={includeVat}
          onVatChange={setIncludeVat}
          discountType={discountType}
          onDiscountTypeChange={setDiscountType}
          discountAmount={discountAmount}
          onDiscountAmountChange={setDiscountAmount}
          discountPercent={discountPercent}
          onDiscountPercentChange={setDiscountPercent}
          onDiscountChange={setDiscountPercent}
        />
      </div>

      {/* Bottom Section: Printable Footer */}
      <div className="invoice-print-bottom print:mt-auto print:pt-4 space-y-3 print:space-y-2">
        {/* Printable Footer */}
        <InvoiceFooter />
      </div>

      {/* Saved Invoices History Modal */}
      <SavedInvoicesModal
        isOpen={isModalOpen}
        onOpenChange={setIsModalOpen}
        invoices={savedInvoices}
        onPrintInvoice={handlePrintSavedInvoice}
        onLoadInvoice={handleLoadInvoice}
        onDeleteInvoice={handleDeleteSavedInvoice}
        loadingInvoiceId={loadingInvoiceId}
      />

      {/* PDF Invoice Importer Modal */}
      <ImportPdfInvoiceModal
        isOpen={isPdfModalOpen}
        onOpenChange={setIsPdfModalOpen}
        onApplyInvoice={handlePopulateFromPdf}
      />

      {/* Mobile Quick-Action Floating Dock */}
      <div className="sm:hidden fixed bottom-0 left-0 right-0 z-40 bg-background/95 backdrop-blur-md border-t border-border/80 px-3 py-2.5 shadow-lg print:hidden">
        <div className="flex items-center justify-between gap-2 max-w-md mx-auto">
          <div className="flex flex-col">
            <span className="text-[10px] font-semibold text-muted-foreground uppercase">
              {isPaidInFull ? "Paid Total" : "Grand Total"}
            </span>
            <span className="font-mono font-bold text-sm text-foreground">
              {formatCurrency(calculateTotals().total_amount, selectedCurrency)}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsPdfModalOpen(true)}
              className="!min-h-0 h-9 w-9 p-0 text-xs active:scale-95 bg-primary/10 border-primary/30 text-primary shrink-0"
              title="Import PDF"
            >
              <FileUp className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleShowSavedInvoices}
              className="!min-h-0 h-9 w-9 p-0 text-xs active:scale-95 bg-background shrink-0"
              title="Saved Invoices & Receipts"
            >
              <History className="h-3.5 w-3.5 text-primary" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleDownload}
              className="!min-h-0 h-9 w-9 p-0 text-xs active:scale-95 bg-background shrink-0"
              title="Download PDF"
            >
              <Download className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handlePrint}
              className="!min-h-0 h-9 w-9 p-0 text-xs active:scale-95 bg-background shrink-0"
              title={isPaidInFull ? "Print Receipt" : "Print Invoice"}
            >
              <Printer className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              onClick={handleSubmit}
              disabled={isSubmitting}
              size="sm"
              className={`!min-h-0 h-9 px-3 text-xs font-semibold text-primary-foreground shadow-xs active:scale-95 transition-transform shrink-0 ${
                isPaidInFull
                  ? "bg-emerald-600 hover:bg-emerald-700 dark:bg-emerald-600"
                  : "bg-primary hover:bg-primary/90"
              }`}
            >
              <Save className="h-3.5 w-3.5 mr-1" />
              <span>{isSubmitting ? "Saving..." : isPaidInFull ? "Receipt" : "Save"}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
    </RoleProtectedRoute>
  );
};

export default CreateInvoice;
