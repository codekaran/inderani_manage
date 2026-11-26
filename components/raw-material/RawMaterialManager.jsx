import { useEffect, useMemo, useState } from "react";
import RawMaterialForm from "./RawMaterialForm";
import RawMaterialDetails from "./RawMaterialDetails";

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

export default function RawMaterialManager() {
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("ALL");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [showForm, setShowForm] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState(null);
  const [selectedMaterial, setSelectedMaterial] = useState(null);

  const fetchMaterials = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch(`${API}/materials`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load raw materials");
      }

      setMaterials(Array.isArray(data) ? data : data.materials || []);
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMaterials();
  }, []);

  const stockMaterials = materials.filter(
    (item) => item.tracking_method !== "PURCHASE_HISTORY"
  );

  const lowStockMaterials = stockMaterials.filter(
    (item) =>
      Number(item.reorder_level) > 0 &&
      Number(item.quantity_on_hand) <= Number(item.reorder_level)
  );

  const categoryCounts = useMemo(() => {
    return materials.reduce((counts, item) => {
      const category = item.category || "Other Materials";
      counts[category] = (counts[category] || 0) + 1;
      return counts;
    }, {});
  }, [materials]);

  const filteredMaterials = useMemo(() => {
    return materials.filter((item) => {
      const matchesSearch = `${item.name} ${item.category || ""}`
        .toLowerCase()
        .includes(search.toLowerCase());

      const isLow =
        item.tracking_method !== "PURCHASE_HISTORY" &&
        Number(item.reorder_level) > 0 &&
        Number(item.quantity_on_hand) <= Number(item.reorder_level);

      const matchesStockFilter =
        activeFilter === "ALL" || (activeFilter === "LOW_STOCK" && isLow);

      const matchesCategory =
        selectedCategory === "ALL" ||
        (item.category || "Other Materials") === selectedCategory;

      return matchesSearch && matchesStockFilter && matchesCategory;
    });
  }, [materials, search, activeFilter, selectedCategory]);

  const formatRate = (rate) => {
    const value = Number(rate);
    return Number.isFinite(value) && value > 0 ? `₹${value.toFixed(2)}` : "—";
  };

  const openAddForm = () => {
    setEditingMaterial(null);
    setShowForm(true);
  };

  const openEditForm = (material) => {
    setEditingMaterial(material);
    setShowForm(true);
  };

  const handleSaved = async () => {
    setShowForm(false);
    setEditingMaterial(null);
    await fetchMaterials();
  };

  const resetFilters = () => {
    setSearch("");
    setActiveFilter("ALL");
    setSelectedCategory("ALL");
  };

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">
            Raw Material Manager
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage materials, stock levels and rates
          </p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={fetchMaterials}
            className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50"
          >
            Refresh
          </button>

          <button
            onClick={openAddForm}
            className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700"
          >
            + Add Material
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white border rounded-xl p-5">
          <p className="text-sm text-gray-500">Total materials</p>
          <p className="text-3xl font-bold text-gray-800 mt-2">
            {materials.length}
          </p>
        </div>

        <button
          onClick={() =>
            setActiveFilter(activeFilter === "LOW_STOCK" ? "ALL" : "LOW_STOCK")
          }
          className={`text-left border rounded-xl p-5 transition ${
            activeFilter === "LOW_STOCK"
              ? "border-red-500 bg-red-50"
              : "bg-white hover:bg-red-50 border-gray-200"
          }`}
        >
          <div className="flex justify-between items-center">
            <p className="text-sm text-red-600 font-medium">Low stock items</p>
            <span className="text-red-500">⚠</span>
          </div>

          <p className="text-3xl font-bold text-red-600 mt-2">
            {lowStockMaterials.length}
          </p>

          <p className="text-xs text-red-600 mt-1">
            {activeFilter === "LOW_STOCK"
              ? "Click to show all materials"
              : "Click to view the low-stock list"}
          </p>
        </button>
      </div>

      <div className="bg-white border rounded-xl overflow-hidden">
        <div className="p-4 border-b space-y-4">
          <div>
            <h2 className="font-semibold text-gray-800">
              {activeFilter === "LOW_STOCK"
                ? "Low Stock Materials"
                : "All Raw Materials"}
            </h2>

            <p className="text-xs text-gray-500 mt-1">
              {filteredMaterials.length} materials found
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search material..."
              className="border rounded-lg px-3 py-2 text-sm w-full outline-none focus:ring-2 focus:ring-blue-500"
            />

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="border rounded-lg px-3 py-2 text-sm w-full bg-white"
            >
              <option value="ALL">All Categories ({materials.length})</option>

              {CATEGORIES.map((category) => (
                <option key={category} value={category}>
                  {category} ({categoryCounts[category] || 0})
                </option>
              ))}
            </select>
          </div>

          {(activeFilter !== "ALL" || selectedCategory !== "ALL" || search) && (
            <button
              onClick={resetFilters}
              className="text-sm text-blue-600 hover:underline"
            >
              Clear all filters
            </button>
          )}
        </div>

        {error && (
          <div className="p-4 text-red-600 bg-red-50 text-sm">{error}</div>
        )}

        {loading ? (
          <div className="p-8 text-center text-gray-500">
            Loading materials...
          </div>
        ) : filteredMaterials.length === 0 ? (
          <div className="p-8 text-center text-gray-500">
            No materials found. Try changing your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="px-4 py-3">Material</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Tracking</th>
                  <th className="px-4 py-3">Current Stock</th>
                  <th className="px-4 py-3">Reorder Level</th>
                  <th className="px-4 py-3">Average Rate</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>

              <tbody className="divide-y">
                {filteredMaterials.map((item) => {
                  const isLow =
                    item.tracking_method !== "PURCHASE_HISTORY" &&
                    Number(item.reorder_level) > 0 &&
                    Number(item.quantity_on_hand) <= Number(item.reorder_level);

                  return (
                    <tr key={item.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium">
                        <button
                          onClick={() => setSelectedMaterial(item)}
                          className="text-blue-700 hover:text-blue-900 hover:underline text-left"
                        >
                          {item.name}
                        </button>
                      </td>

                      <td className="px-4 py-3 text-gray-600">
                        {item.category || "—"}
                      </td>

                      <td className="px-4 py-3 text-gray-600">
                        {item.tracking_method?.replaceAll("_", " ") || "—"}
                      </td>

                      <td className="px-4 py-3 font-medium">
                        {item.tracking_method === "PURCHASE_HISTORY"
                          ? "Not tracked"
                          : `${Number(item.quantity_on_hand || 0)} ${
                              item.base_unit || ""
                            }`}
                      </td>

                      <td className="px-4 py-3 text-gray-600">
                        {item.tracking_method === "PURCHASE_HISTORY"
                          ? "—"
                          : `${Number(item.reorder_level || 0)} ${
                              item.base_unit || ""
                            }`}
                      </td>

                      <td className="px-4 py-3 text-gray-700">
                        {formatRate(item.average_rate)}
                        {Number(item.average_rate) > 0 && (
                          <span className="text-xs text-gray-400">
                            {" "}
                            / {item.base_unit}
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {item.tracking_method === "PURCHASE_HISTORY" ? (
                          <span className="text-gray-500">History only</span>
                        ) : isLow ? (
                          <span className="px-2 py-1 rounded-full text-xs bg-red-100 text-red-700">
                            Low stock
                          </span>
                        ) : (
                          <span className="px-2 py-1 rounded-full text-xs bg-green-100 text-green-700">
                            In stock
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <button
                          onClick={() => openEditForm(item)}
                          className="text-blue-600 hover:text-blue-800 font-medium"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showForm && (
        <RawMaterialForm
          material={editingMaterial}
          onClose={() => {
            setShowForm(false);
            setEditingMaterial(null);
          }}
          onSaved={handleSaved}
        />
      )}
      {selectedMaterial && (
        <RawMaterialDetails
          material={selectedMaterial}
          onClose={() => setSelectedMaterial(null)}
        />
      )}
    </div>
  );
}
