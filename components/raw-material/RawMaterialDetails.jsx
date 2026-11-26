import { useEffect, useState } from "react";

const API = "http://localhost:3000/api/purchases";

const formatNumber = (value) =>
  Number(value || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 3,
  });

const formatRate = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleDateString("en-IN");
};

export default function RawMaterialDetails({ material, onClose }) {
  const [movements, setMovements] = useState([]);
  const [purchases, setPurchases] = useState([]);

  const [loading, setLoading] = useState(true);
  const [purchaseLoading, setPurchaseLoading] = useState(true);

  const [error, setError] = useState("");
  const [purchaseError, setPurchaseError] = useState("");
  const [showAdjustment, setShowAdjustment] = useState(false);
  const [adjustmentType, setAdjustmentType] = useState("INCREASE");
  const [adjustmentQuantity, setAdjustmentQuantity] = useState("");
  const [adjustmentReason, setAdjustmentReason] = useState("");
  const [adjustmentNotes, setAdjustmentNotes] = useState("");
  const [adjustmentDate, setAdjustmentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [adjustmentSaving, setAdjustmentSaving] = useState(false);
  const [adjustmentError, setAdjustmentError] = useState("");
  const [stockBalance, setStockBalance] = useState(
    Number(material?.quantity_on_hand || 0)
  );

  useEffect(() => {
    if (!material?.id) return;

    const controller = new AbortController();

    const loadData = async () => {
      setLoading(true);
      setPurchaseLoading(true);
      setError("");
      setPurchaseError("");

      const options = { signal: controller.signal };

      const movementRequest = fetch(
        `${API}/materials/${material.id}/movements`,
        options
      )
        .then(async (response) => {
          const data = await response.json();
          if (!response.ok) {
            throw new Error(data.message || "Unable to load movements.");
          }
          setMovements(data.movements || []);
          setStockBalance(Number(data.material?.quantity_on_hand || 0));
        })
        .catch((err) => {
          if (err.name !== "AbortError") {
            setError(err.message || "Unable to load stock movements.");
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });

      const purchaseRequest = fetch(
        `${API}/materials/${material.id}/purchases`,
        options
      )
        .then(async (response) => {
          const data = await response.json();
          if (!response.ok) {
            throw new Error(data.message || "Unable to load purchases.");
          }
          setPurchases(data.purchases || []);
        })
        .catch((err) => {
          if (err.name !== "AbortError") {
            setPurchaseError(err.message || "Unable to load purchase history.");
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setPurchaseLoading(false);
        });

      await Promise.all([movementRequest, purchaseRequest]);
    };

    loadData();

    return () => controller.abort();
  }, [material?.id]);
  const handleAdjustment = async (e) => {
    e.preventDefault();
    setAdjustmentError("");

    if (!adjustmentQuantity || Number(adjustmentQuantity) <= 0) {
      setAdjustmentError("Enter a valid quantity.");
      return;
    }

    if (!adjustmentReason.trim()) {
      setAdjustmentError("Please select a reason.");
      return;
    }

    setAdjustmentSaving(true);

    try {
      const response = await fetch(`${API}/materials/${material.id}/adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          adjustment_type: adjustmentType,
          quantity: Number(adjustmentQuantity),
          reason: adjustmentReason,
          notes: adjustmentNotes,
          movement_date: adjustmentDate,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to adjust stock.");
      }

      setStockBalance(Number(data.adjustment.new_stock));
      setShowAdjustment(false);
      setAdjustmentQuantity("");
      setAdjustmentReason("");
      setAdjustmentNotes("");

      const movementResponse = await fetch(
        `${API}/materials/${material.id}/movements`
      );
      const movementData = await movementResponse.json();

      if (movementResponse.ok) {
        setMovements(movementData.movements || []);
      }
    } catch (error) {
      setAdjustmentError(error.message);
    } finally {
      setAdjustmentSaving(false);
    }
  };

  if (!material) return null;

  const isHistoryOnly = material.tracking_method === "PURCHASE_HISTORY";

  const isLowStock =
    !isHistoryOnly &&
    Number(material.reorder_level) > 0 &&
    stockBalance <= Number(material.reorder_level);

  const latestPurchase = purchases[0];
  const previousPurchase = purchases[1];

  const latestRate = latestPurchase ? Number(latestPurchase.rate) : null;
  const previousRate = previousPurchase ? Number(previousPurchase.rate) : null;

  const priceDifference =
    latestRate !== null && previousRate !== null
      ? latestRate - previousRate
      : null;

  const priceChangePercent =
    priceDifference !== null && previousRate > 0
      ? (priceDifference / previousRate) * 100
      : null;

  const priceTrend =
    priceDifference === null
      ? "NO COMPARISON"
      : priceDifference > 0
      ? "INCREASED"
      : priceDifference < 0
      ? "DECREASED"
      : "UNCHANGED";

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-3">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-6xl max-h-[92vh] overflow-y-auto">
        <div className="p-5 border-b flex justify-between items-start gap-3">
          <div>
            <h2 className="text-xl font-bold text-gray-800">{material.name}</h2>
            <p className="text-sm text-gray-500 mt-1">
              {material.category || "Uncategorized"} ·{" "}
              {material.tracking_method?.replaceAll("_", " ")}
            </p>
          </div>

          <button
            onClick={onClose}
            className="text-2xl text-gray-500 hover:text-gray-800"
            aria-label="Close material details"
          >
            ×
          </button>
        </div>

        <div className="p-5 space-y-6">
          {!isHistoryOnly && (
            <div className="flex justify-end">
              <button
                onClick={() => {
                  setAdjustmentError("");
                  setShowAdjustment(!showAdjustment);
                }}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                {showAdjustment ? "Cancel Adjustment" : "Adjust Stock"}
              </button>
            </div>
          )}

          {showAdjustment && (
            <form
              onSubmit={handleAdjustment}
              className="border rounded-xl p-5 space-y-4 bg-gray-50"
            >
              <h3 className="font-semibold text-gray-800">Adjust Stock</h3>

              <p className="text-sm text-gray-600">
                Current balance:{" "}
                <strong>
                  {formatNumber(stockBalance)} {material.base_unit}
                </strong>
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-1">
                    Adjustment Type
                  </label>
                  <select
                    value={adjustmentType}
                    onChange={(e) => setAdjustmentType(e.target.value)}
                    className="w-full border rounded-lg p-2"
                  >
                    <option value="INCREASE">Increase Stock (+)</option>
                    <option value="DECREASE">Decrease Stock (-)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Quantity ({material.base_unit})
                  </label>
                  <input
                    type="number"
                    min="0.001"
                    step="0.001"
                    value={adjustmentQuantity}
                    onChange={(e) => setAdjustmentQuantity(e.target.value)}
                    className="w-full border rounded-lg p-2"
                    placeholder="Enter quantity"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Reason
                  </label>
                  <select
                    value={adjustmentReason}
                    onChange={(e) => setAdjustmentReason(e.target.value)}
                    className="w-full border rounded-lg p-2"
                    required
                  >
                    <option value="">Select reason</option>
                    <option value="Physical stock correction">
                      Physical stock correction
                    </option>
                    <option value="Damaged material">Damaged material</option>
                    <option value="Wastage">Wastage</option>
                    <option value="Entry correction">Entry correction</option>
                    <option value="Opening balance correction">
                      Opening balance correction
                    </option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-1">
                    Adjustment Date
                  </label>
                  <input
                    type="date"
                    value={adjustmentDate}
                    onChange={(e) => setAdjustmentDate(e.target.value)}
                    className="w-full border rounded-lg p-2"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-1">
                  Notes (Optional)
                </label>
                <textarea
                  value={adjustmentNotes}
                  onChange={(e) => setAdjustmentNotes(e.target.value)}
                  className="w-full border rounded-lg p-2"
                  rows="2"
                  placeholder="Additional details..."
                />
              </div>

              {adjustmentError && (
                <p className="text-sm text-red-600">{adjustmentError}</p>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={adjustmentSaving}
                  className="px-5 py-2 bg-green-700 text-white rounded-lg disabled:opacity-50"
                >
                  {adjustmentSaving ? "Saving..." : "Save Adjustment"}
                </button>
              </div>
            </form>
          )}
          {/* STOCK SUMMARY */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="border rounded-xl p-4">
              <p className="text-sm text-gray-500">Current Stock</p>
              <p className="text-xl font-bold mt-2">
                {isHistoryOnly
                  ? "Not tracked"
                  : `${formatNumber(stockBalance)} ${material.base_unit}`}
              </p>
              {isLowStock && (
                <p className="text-xs text-red-600 mt-2">⚠ Low stock</p>
              )}
            </div>

            <div className="border rounded-xl p-4">
              <p className="text-sm text-gray-500">Average Stock Rate</p>
              <p className="text-xl font-bold mt-2">
                {Number(material.average_rate) > 0
                  ? formatRate(material.average_rate)
                  : "—"}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Per {material.base_unit}
              </p>
            </div>

            <div className="border rounded-xl p-4">
              <p className="text-sm text-gray-500">Latest Purchase Rate</p>
              <p className="text-xl font-bold mt-2">
                {latestPurchase ? formatRate(latestRate) : "—"}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {latestPurchase
                  ? formatDate(latestPurchase.purchase_date)
                  : "No purchase recorded"}
              </p>
            </div>

            <div className="border rounded-xl p-4">
              <p className="text-sm text-gray-500">Reorder Level</p>
              <p className="text-xl font-bold mt-2">
                {isHistoryOnly
                  ? "Not applicable"
                  : `${formatNumber(material.reorder_level)} ${
                      material.base_unit
                    }`}
              </p>
            </div>
          </div>

          {/* PURCHASE HISTORY */}
          <div className="border rounded-xl overflow-hidden">
            <div className="p-4 border-b">
              <h3 className="font-semibold text-gray-800">
                Purchase History & Price Tracking
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Purchase rates, suppliers, quantities and price changes
              </p>
            </div>

            {purchaseError && (
              <p className="p-4 text-sm text-red-600">{purchaseError}</p>
            )}

            {purchaseLoading ? (
              <p className="p-6 text-center text-gray-500">
                Loading purchase history...
              </p>
            ) : purchases.length === 0 ? (
              <p className="p-6 text-center text-gray-500">
                No purchases recorded for this material yet.
              </p>
            ) : (
              <>
                {/* PRICE COMPARISON */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 bg-gray-50 border-b">
                  <div>
                    <p className="text-xs text-gray-500">Latest Purchase</p>
                    <p className="font-bold text-lg mt-1">
                      {formatRate(latestRate)}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Previous Purchase</p>
                    <p className="font-bold text-lg mt-1">
                      {previousPurchase
                        ? formatRate(previousRate)
                        : "Not available"}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-gray-500">Price Movement</p>

                    {priceDifference === null ? (
                      <p className="font-semibold mt-1 text-gray-500">
                        Need another purchase
                      </p>
                    ) : (
                      <p
                        className={`font-bold mt-1 ${
                          priceDifference > 0
                            ? "text-red-600"
                            : priceDifference < 0
                            ? "text-green-700"
                            : "text-gray-700"
                        }`}
                      >
                        {priceTrend === "INCREASED"
                          ? "↑ Increased"
                          : priceTrend === "DECREASED"
                          ? "↓ Decreased"
                          : "→ Unchanged"}

                        <span className="text-sm ml-2">
                          {priceDifference > 0 ? "+" : ""}
                          {formatRate(priceDifference)}
                        </span>

                        {priceChangePercent !== null && (
                          <span className="text-xs ml-1">
                            ({priceChangePercent > 0 ? "+" : ""}
                            {priceChangePercent.toFixed(2)}%)
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                </div>

                {/* PURCHASE TABLE */}
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-gray-50 text-gray-600">
                      <tr>
                        <th className="px-4 py-3">Date</th>
                        <th className="px-4 py-3">Purchase No.</th>
                        <th className="px-4 py-3">Supplier</th>
                        <th className="px-4 py-3">Quantity</th>
                        <th className="px-4 py-3">Rate</th>
                        <th className="px-4 py-3">Total</th>
                        <th className="px-4 py-3">Invoice</th>
                      </tr>
                    </thead>

                    <tbody className="divide-y">
                      {purchases.map((purchase, index) => (
                        <tr key={purchase.purchase_item_id}>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {formatDate(purchase.purchase_date)}
                          </td>

                          <td className="px-4 py-3 whitespace-nowrap font-medium">
                            {purchase.purchase_no || "—"}
                          </td>

                          <td className="px-4 py-3">
                            <p>{purchase.supplier_name || "—"}</p>
                            {purchase.supplier_phone && (
                              <p className="text-xs text-gray-500">
                                {purchase.supplier_phone}
                              </p>
                            )}
                          </td>

                          <td className="px-4 py-3 whitespace-nowrap">
                            {formatNumber(purchase.quantity)} {purchase.unit}
                          </td>

                          <td className="px-4 py-3 whitespace-nowrap font-medium">
                            {formatRate(purchase.rate)}
                          </td>

                          <td className="px-4 py-3 whitespace-nowrap">
                            {formatRate(purchase.line_total)}
                          </td>

                          <td className="px-4 py-3 whitespace-nowrap">
                            {purchase.invoice_no || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* STOCK MOVEMENTS */}
          <div className="border rounded-xl overflow-hidden">
            <div className="p-4 border-b">
              <h3 className="font-semibold text-gray-800">
                Stock Movement History
              </h3>
              <p className="text-xs text-gray-500 mt-1">
                Purchases, workshop issues and stock adjustments
              </p>
            </div>

            {error && <p className="p-4 text-sm text-red-600">{error}</p>}

            {loading ? (
              <p className="p-6 text-center text-gray-500">
                Loading movements...
              </p>
            ) : movements.length === 0 ? (
              <p className="p-6 text-center text-gray-500">
                No stock movements recorded.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-gray-50 text-gray-600">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Movement</th>
                      <th className="px-4 py-3">Quantity</th>
                      <th className="px-4 py-3">Balance</th>
                      <th className="px-4 py-3">Rate</th>
                      <th className="px-4 py-3">Notes</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y">
                    {movements.map((movement) => {
                      const quantity = Number(movement.quantity_change);

                      return (
                        <tr key={movement.id}>
                          <td className="px-4 py-3 whitespace-nowrap">
                            {formatDate(movement.movement_date)}
                          </td>

                          <td className="px-4 py-3">
                            {movement.movement_type?.replaceAll("_", " ")}
                          </td>

                          <td
                            className={`px-4 py-3 font-medium whitespace-nowrap ${
                              quantity < 0 ? "text-red-600" : "text-green-700"
                            }`}
                          >
                            {quantity > 0 ? "+" : ""}
                            {formatNumber(quantity)} {movement.unit}
                          </td>

                          <td className="px-4 py-3 whitespace-nowrap">
                            {formatNumber(movement.balance_after)}{" "}
                            {movement.unit}
                          </td>

                          <td className="px-4 py-3 whitespace-nowrap">
                            {movement.rate == null
                              ? "—"
                              : formatRate(movement.rate)}
                          </td>

                          <td className="px-4 py-3 text-gray-600">
                            {movement.notes || "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        <div className="p-4 border-t flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 border rounded-lg hover:bg-gray-50"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
