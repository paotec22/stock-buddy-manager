import { useState, useMemo } from "react";
import { useAccessoriesData } from "@/hooks/useAccessoriesData";
import { InventorySubNav } from "@/components/inventory/InventorySubNav";
import { AccessoriesSummaryCards } from "@/components/accessories/AccessoriesSummaryCards";
import { AccessoriesTable } from "@/components/accessories/AccessoriesTable";
import { AddEditAccessoryModal } from "@/components/accessories/AddEditAccessoryModal";
import { exportAccessoriesToCSV } from "@/utils/accessoriesExport";
import {
  AccessoryItem,
  NewAccessoryItem,
  ACCESSORY_CATEGORIES,
} from "@/types/accessories";
import { RoleProtectedRoute } from "@/components/RoleProtectedRoute";
import { MobileFAB } from "@/components/MobileFAB";
import { PageHeader, PageToolbar, LoadingState } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, RefreshCw, Download, MapPin } from "lucide-react";
import { toast } from "sonner";

const LOCATIONS = ["Ikeja", "Cement", "Uyo", "All Locations"];

export default function Accessories() {
  const [selectedLocation, setSelectedLocation] = useState<string>("Ikeja");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [selectedCategory, setSelectedCategory] =
    useState<string>("All Categories");
  const [priceFilter, setPriceFilter] = useState<
    "all" | "unpriced" | "priced"
  >("all");
  const [activeStatFilter, setActiveStatFilter] = useState<string | null>(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AccessoryItem | null>(null);

  const {
    items,
    allAccessories,
    isLoading,
    refetch,
    handleAdd,
    handleUpdate,
    handleDelete,
    handleAdjustQuantity,
  } = useAccessoriesData(selectedLocation);

  const filteredItems = useMemo(() => {
    let result =
      selectedLocation === "All Locations" ? allAccessories : items;

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase().trim();
      result = result.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          (item.part_number && item.part_number.toLowerCase().includes(q)) ||
          (item.compatible_with &&
            item.compatible_with.toLowerCase().includes(q)) ||
          (item.notes && item.notes.toLowerCase().includes(q)) ||
          item.category.toLowerCase().includes(q)
      );
    }

    if (selectedCategory && selectedCategory !== "All Categories") {
      result = result.filter((item) => item.category === selectedCategory);
    }

    if (priceFilter === "unpriced" || activeStatFilter === "unpriced") {
      result = result.filter(
        (item) =>
          item.price === null ||
          item.price === undefined ||
          Number(item.price) <= 0
      );
    } else if (priceFilter === "priced") {
      result = result.filter(
        (item) =>
          item.price !== null &&
          item.price !== undefined &&
          Number(item.price) > 0
      );
    }

    if (activeStatFilter === "low_stock") {
      result = result.filter((item) => Number(item.quantity) < 5);
    }

    return result;
  }, [
    items,
    allAccessories,
    selectedLocation,
    searchTerm,
    selectedCategory,
    priceFilter,
    activeStatFilter,
  ]);

  const handleOpenAdd = () => {
    setEditingItem(null);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (item: AccessoryItem) => {
    setEditingItem(item);
    setIsModalOpen(true);
  };

  const handleSaveModal = async (itemData: NewAccessoryItem) => {
    if (editingItem) {
      await handleUpdate(editingItem.id, itemData);
    } else {
      await handleAdd(itemData);
    }
  };

  const handleExport = () => {
    if (filteredItems.length === 0) {
      toast.error("No spare parts available to export");
      return;
    }
    exportAccessoriesToCSV(filteredItems, selectedLocation);
    toast.success("Accessories inventory exported to CSV");
  };

  const activeFilterCount =
    (selectedCategory !== "All Categories" ? 1 : 0) +
    (priceFilter !== "all" ? 1 : 0) +
    (activeStatFilter ? 1 : 0);

  return (
    <RoleProtectedRoute
      allowedRoles={["admin", "uploader", "inventory_manager", "user"]}
    >
      <div className="space-y-6 pb-6">
        <PageHeader
          title="Accessories & Spare Parts"
          meta={`${filteredItems.length} parts · ${selectedLocation}`}
          description="Track replacement components, brackets, and service hardware with optional pricing."
          primaryAction={{
            label: "Add Spare Part",
            icon: <Plus className="h-4 w-4" />,
            onClick: handleOpenAdd,
          }}
          secondaryActions={[
            {
              label: "Export CSV",
              icon: <Download className="h-4 w-4" />,
              onClick: handleExport,
            },
            {
              label: "Refresh",
              icon: <RefreshCw className="h-4 w-4" />,
              onClick: () => refetch(),
            },
          ]}
        >
          <InventorySubNav activeTab="accessories" />
        </PageHeader>

        <AccessoriesSummaryCards
          items={selectedLocation === "All Locations" ? allAccessories : items}
          selectedLocation={selectedLocation}
          activeFilter={activeStatFilter}
          onFilterUnpriced={() => {
            if (activeStatFilter === "unpriced") {
              setActiveStatFilter(null);
              setPriceFilter("all");
            } else {
              setActiveStatFilter("unpriced");
              setPriceFilter("unpriced");
            }
          }}
          onFilterLowStock={() => {
            setActiveStatFilter(
              activeStatFilter === "low_stock" ? null : "low_stock"
            );
          }}
        />

        <PageToolbar
          searchValue={searchTerm}
          onSearchChange={setSearchTerm}
          searchPlaceholder="Search part name, SKU, or compatibility..."
          filters={
            <Select
              value={selectedLocation}
              onValueChange={(loc) => {
                setSelectedLocation(loc);
                setActiveStatFilter(null);
              }}
            >
              <SelectTrigger
                className="w-full sm:w-44 h-10 bg-card border-border"
                aria-label="Branch location"
              >
                <MapPin className="h-3.5 w-3.5 text-muted-foreground mr-1.5 shrink-0" />
                <SelectValue placeholder="Location" />
              </SelectTrigger>
              <SelectContent>
                {LOCATIONS.map((loc) => (
                  <SelectItem key={loc} value={loc}>
                    {loc}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          }
          activeFilterCount={activeFilterCount}
          onClearFilters={() => {
            setSelectedCategory("All Categories");
            setPriceFilter("all");
            setActiveStatFilter(null);
          }}
          advancedFilters={
            <div className="space-y-5">
              <div className="space-y-2">
                <Label className="text-xs font-semibold">Category</Label>
                <Select
                  value={selectedCategory}
                  onValueChange={setSelectedCategory}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="All Categories" />
                  </SelectTrigger>
                  <SelectContent>
                    {ACCESSORY_CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold">Price mode</Label>
                <div className="grid grid-cols-1 gap-2">
                  {(
                    [
                      { id: "all", label: "All Spares" },
                      { id: "unpriced", label: "Unpriced Spares Only" },
                      { id: "priced", label: "Priced Spares Only" },
                    ] as const
                  ).map((opt) => (
                    <Button
                      key={opt.id}
                      type="button"
                      variant={priceFilter === opt.id ? "default" : "outline"}
                      size="sm"
                      onClick={() => {
                        setPriceFilter(opt.id);
                        setActiveStatFilter(null);
                      }}
                      className="justify-start"
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
              </div>
            </div>
          }
        />

        {isLoading ? (
          <LoadingState label="Loading spare parts inventory..." />
        ) : (
          <AccessoriesTable
            items={filteredItems}
            onEdit={handleOpenEdit}
            onDelete={handleDelete}
            onAdjustQuantity={handleAdjustQuantity}
          />
        )}

        <AddEditAccessoryModal
          open={isModalOpen}
          onOpenChange={setIsModalOpen}
          onSave={handleSaveModal}
          editingItem={editingItem}
          defaultLocation={selectedLocation}
        />

        <MobileFAB
          primaryAction={{
            label: "Add Spare Part",
            icon: Plus,
            onClick: handleOpenAdd,
          }}
        />
      </div>
    </RoleProtectedRoute>
  );
}
