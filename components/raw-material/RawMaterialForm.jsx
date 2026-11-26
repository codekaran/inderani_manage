import { useEffect, useState } from "react";

const API = "http://localhost:3000/api/purchases";

const CATEGORIES = [
  "Dairy Products",
  "Dry Fruits & Nuts",
  "Sugar & Sweeteners",
  "Flour & Grains",
  "Ghee & Edible Oils",
  "Spices & Flavouring",
  "Packaging Materials",
  "Cleaning & Chemicals",
  "Bakery & Additives",
  "Pulses & Legumes",
  "Beverages & Ingredients",
  "Other Materials",
];

const TRACKING_METHODS = [
  {
    value: "QUANTITY_CONTROLLED",
    label: "Quantity Controlled",
    description: "Stock is maintained and reduced when issued to workshop.",
  },
  {
    value: "PURCHASE_HISTORY",
    label: "Purchase History Only",
    description: "Record purchases and rates without maintaining stock.",
  },
  {
    value: "SALES_LINKED",
    label: "Sales Linked",
    description: "Stock is maintained for future sales-based deductions.",
  },
];

const emptyForm = {
  name: "",
  category: "",
  base_unit: "kg",
  tracking_method: "QUANTITY_CONTROLLED",
  opening_stock: "0",
  opening_rate: "0",
  reorder_level: "0",
};

export default function RawMaterialForm({ material, onClose, onSaved }) {
  const isEditing = Boolean(material);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (material) {
      setForm({
        name: material.name || "",
        category: material.category || "",
        base_unit: material.base_unit || "kg",
        tracking_method: material.tracking_method || "QUANTITY_CONTROLLED",
        opening_stock: "0",
        opening_rate: "0",
        reorder_level: material.reorder_level ?? "0",
      });
    } else {
      setForm(emptyForm);
    }
  }, [material]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.name.trim()) {
      setError("Please enter a material name.");
      return;
    }

    if (!form.category) {
      setError("Please select a category.");
      return;
    }

    if (!form.base_unit.trim()) {
      setError("Please enter a base unit.");
      return;
    }

    const openingStock = Number(form.opening_stock);
    const openingRate = Number(form.opening_rate);
    const reorderLevel = Number(form.reorder_level);

    if (
      !Number.isFinite(reorderLevel) ||
      reorderLevel < 0 ||
      (!isEditing &&
        (!Number.isFinite(openingStock) ||
          openingStock < 0 ||
          !Number.isFinite(openingRate) ||
          openingRate < 0))
    ) {
      setError("Please enter valid non-negative numbers.");
      return;
    }

    if (
      !isEditing &&
      form.tracking_method === "PURCHASE_HISTORY" &&
      openingStock > 0
    ) {
      setError("Purchase History Only materials cannot have opening stock.");
      return;
    }

    if (!isEditing && openingStock > 0 && openingRate <= 0) {
      setError("Opening rate must be greater than zero when stock is entered.");
      return;
    }

    const payload = {
      name: form.name.trim(),
      category: form.category,
      base_unit: form.base_unit.trim(),
      tracking_method: form.tracking_method,
      reorder_level: reorderLevel,
    };

    if (!isEditing) {
      payload.opening_stock = openingStock;
      payload.opening_rate = openingRate;
    }

    try {
      setSaving(true);

      const response = await fetch(
        isEditing ? `${API}/materials/${material.id}` : `${API}/materials`,
        {
          method: isEditing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to save material.");
      }

      onSaved?.();
    } catch (err) {
      setError(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  const isPurchaseHistory = form.tracking_method === "PURCHASE_HISTORY";

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-3">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="p-5 border-b flex justify-between items-center">
          <div>
            <h2 className="text-xl font-bold text-gray-800">
              {isEditing ? "Edit Raw Material" : "Add Raw Material"}
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Enter material details and stock settings.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="text-gray-500 hover:text-gray-800 text-2xl"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                Material Name *
              </label>
              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="e.g. Kaju"
                className="w-full border rounded-lg px-3 py-2"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Category *
              </label>
              <select
                name="category"
                value={form.category}
                onChange={handleChange}
                className="w-full border rounded-lg px-3 py-2 bg-white"
                required
              >
                <option value="">Select category</option>
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Base Unit *
              </label>
              <input
                name="base_unit"
                value={form.base_unit}
                onChange={handleChange}
                placeholder="kg, litre, pcs, packet..."
                className="w-full border rounded-lg px-3 py-2"
                required
              />
              <p className="text-xs text-gray-500 mt-1">
                Use the same unit consistently for purchases and stock issues.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-1">
                Tracking Method *
              </label>
              <select
                name="tracking_method"
                value={form.tracking_method}
                onChange={handleChange}
                disabled={isEditing}
                className="w-full border rounded-lg px-3 py-2 bg-white disabled:bg-gray-100"
              >
                {TRACKING_METHODS.map((method) => (
                  <option key={method.value} value={method.value}>
                    {method.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-gray-500 mt-1">
                {
                  TRACKING_METHODS.find(
                    (method) => method.value === form.tracking_method
                  )?.description
                }
              </p>
              {isEditing && (
                <p className="text-xs text-amber-700 mt-1">
                  Tracking method cannot be changed while editing.
                </p>
              )}
            </div>
          </div>

          {!isEditing && (
            <div className="border rounded-xl p-4 space-y-4">
              <h3 className="font-semibold text-gray-800">Opening Stock</h3>
              <p className="text-xs text-gray-500">
                Enter existing stock only if you already have this material in
                your shop.
              </p>

              {isPurchaseHistory && (
                <p className="text-sm text-amber-700 bg-amber-50 rounded-lg p-3">
                  Opening stock is not applicable to Purchase History Only
                  materials.
                </p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Opening Quantity
                  </label>
                  <input
                    type="number"
                    name="opening_stock"
                    min="0"
                    step="0.001"
                    value={form.opening_stock}
                    onChange={handleChange}
                    disabled={isPurchaseHistory}
                    className="w-full border rounded-lg px-3 py-2 disabled:bg-gray-100"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Opening Rate (₹ per {form.base_unit || "unit"})
                  </label>
                  <input
                    type="number"
                    name="opening_rate"
                    min="0"
                    step="0.01"
                    value={form.opening_rate}
                    onChange={handleChange}
                    disabled={
                      isPurchaseHistory || Number(form.opening_stock) <= 0
                    }
                    className="w-full border rounded-lg px-3 py-2 disabled:bg-gray-100"
                  />
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium mb-1">
              Reorder Level ({form.base_unit || "unit"})
            </label>
            <input
              type="number"
              name="reorder_level"
              min="0"
              step="0.001"
              value={form.reorder_level}
              onChange={handleChange}
              disabled={isPurchaseHistory}
              className="w-full border rounded-lg px-3 py-2 disabled:bg-gray-100"
            />
            <p className="text-xs text-gray-500 mt-1">
              Low-stock warning appears when available stock reaches this level.
            </p>
          </div>

          {error && (
            <div className="bg-red-50 text-red-700 rounded-lg p-3 text-sm">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-3 border-t">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 border rounded-lg"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-60"
            >
              {saving
                ? "Saving..."
                : isEditing
                ? "Update Material"
                : "Save Material"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
