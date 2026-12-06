import { InventoryContentContainer } from "@/components/inventory/InventoryContentContainer";
import { useInventoryData } from "@/hooks/useInventoryData";
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { InventoryErrorState } from "@/components/inventory/InventoryErrorState";
import { InventoryLoadingState } from "@/components/inventory/InventoryLoadingState";
import { RoleProtectedRoute } from "@/components/RoleProtectedRoute";
import { useInventoryRealtime } from "@/hooks/useInventoryRealtime";
import { MobileFAB } from "@/components/MobileFAB";
import { AddInventoryForm } from "@/components/inventory/AddInventoryForm";
import { BulkUploadModal } from "@/components/inventory/BulkUploadModal";
import { InventoryExportModal } from "@/components/inventory/InventoryExportModal";
import { exportInventoryReport } from "@/utils/inventoryExport";
import { toast } from "sonner";
import { Upload, Download, Plus } from "lucide-react";

const Inventory = () => {
  const [selectedLocation, setSelectedLocation] = useState("Ikeja");
  const { inventoryItems, isLoading, error, refetch, isOffline } = useInventoryData(selectedLocation);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  useInventoryRealtime(refetch);

  useEffect(() => {
    const action = searchParams.get("action");
    if (action === "add") {
      setShowAddForm(true);
      setSearchParams({}, { replace: true });
    } else if (action === "upload") {
      setShowBulkUpload(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  if (isLoading) return <InventoryLoadingState />;
  if (error) return <InventoryErrorState />;

  return (
    <RoleProtectedRoute allowedRoles={["admin", "uploader", "inventory_manager", "user"]}>
      <InventoryContentContainer
        inventoryItems={inventoryItems}
        selectedLocation={selectedLocation}
        setSelectedLocation={setSelectedLocation}
        refetch={refetch}
        isOffline={isOffline}
      />
      <MobileFAB
        primaryAction={{
          label: "Add Item",
          icon: Plus,
          onClick: () => setShowAddForm(true),
          shortcut: "⌘⇧N",
        }}
        secondaryActions={[
          { label: "Bulk Upload", icon: Upload, onClick: () => setShowBulkUpload(true) },
          { label: "Export", icon: Download, onClick: () => setShowExportModal(true) },
        ]}
        tourId="fab"
      />
      <AddInventoryForm
        open={showAddForm}
        onOpenChange={setShowAddForm}
      />
      <BulkUploadModal
        open={showBulkUpload}
        onOpenChange={setShowBulkUpload}
        defaultLocation={selectedLocation}
        onDataUpload={() => refetch()}
      />
      <InventoryExportModal
        open={showExportModal}
        onOpenChange={setShowExportModal}
        onExport={async (range) => {
          try {
            const count = await exportInventoryReport(inventoryItems, selectedLocation, range);
            toast.success(`Exported ${count} item${count === 1 ? "" : "s"}`);
          } catch (e) {
            console.error(e);
            toast.error("Failed to export inventory");
          }
        }}
      />
    </RoleProtectedRoute>
  );
};

export default Inventory;
