import { useEffect, useState } from "react";

const API = "http://localhost:3000/api/purchases";

const today = () => {
  const date = new Date();
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
};

export default function SupplierReturns() {
  const [purchases, setPurchases] = useState([]);
  const [selectedPurchaseId, setSelectedPurchaseId] = useState("");
  const [purchase, setPurchase] = useState(null);
  const [items, setItems] = useState([]);

  const [returnDate, setReturnDate] = useState(today());
  const [settlementType, setSettlementType] = useState("PENDING");
  const [referenceNo, setReferenceNo] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");

  const [loadingPurchases, setLoadingPurchases] = useState(true);
  const [loadingItems, setLoadingItems] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);

  const fetchPurchases = async () => {
    try {
      setLoadingPurchases(true);
      setError("");

      const response = await fetch(`${API}/returns/purchases`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load purchases");
      }

      setPurchases(data.purchases || []);
    } catch (err) {
      setError(err.message || "Unable to load purchases");
    } finally {
      setLoadingPurchases(false);
    }
  };

  useEffect(() => {
    fetchPurchases();
  }, []);

  const handlePurchaseChange = async (purchaseId) => {
    setSelectedPurchaseId(purchaseId);
    setPurchase(null);
    setItems([]);
    setSuccess(null);
    setError("");

    if (!purchaseId) return;

    try {
      setLoadingItems(true);

      const response = await fetch(
        `${API}/returns/purchases/${purchaseId}/items`
      );
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load purchase items");
      }

      setPurchase(data.purchase);
      setItems(
        (data.items || []).map((item) => ({
          ...item,
          returnQuantity: "",
          notes: "",
        }))
      );
    } catch (err) {
      setError(err.message || "Unable to load purchase items");
    } finally {
      setLoadingItems(false);
    }
  };

  const updateItem = (purchaseItemId, field, value) => {
    setItems((current) =>
      current.map((item) =>
        item.purchase_item_id === purchaseItemId
          ? { ...item, [field]: value }
          : item
      )
    );
  };

  const selectedItems = items.filter((item) => Number(item.returnQuantity) > 0);

  const totalAmount = selectedItems.reduce((total, item) => {
    return total + Number(item.returnQuantity) * Number(item.rate);
  }, 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess(null);

    if (!selectedPurchaseId) {
      setError("Please select a purchase.");
      return;
    }

    if (!returnDate || !reason.trim()) {
      setError("Please enter the return date and reason.");
      return;
    }

    if (selectedItems.length === 0) {
      setError("Enter a return quantity for at least one item.");
      return;
    }

    for (const item of selectedItems) {
      const quantity = Number(item.returnQuantity);

      if (
        !Number.isFinite(quantity) ||
        quantity <= 0 ||
        quantity > Number(item.remaining_returnable)
      ) {
        setError(
          `Invalid return quantity for ${item.item_name}. Maximum allowed: ${item.remaining_returnable} ${item.unit}.`
        );
        return;
      }
    }

    const payload = {
      purchase_id: Number(selectedPurchaseId),
      return_date: returnDate,
      settlement_type: settlementType,
      reference_no: referenceNo.trim() || null,
      reason: reason.trim(),
      notes: notes.trim() || null,
      items: selectedItems.map((item) => ({
        purchase_item_id: Number(item.purchase_item_id),
        quantity: Number(item.returnQuantity),
        notes: item.notes.trim() || null,
      })),
    };

    try {
      setSubmitting(true);

      const response = await fetch(`${API}/returns`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to record supplier return");
      }

      setSuccess(data.return);
      setReason("");
      setNotes("");
      setReferenceNo("");
      setSettlementType("PENDING");
      setReturnDate(today());

      await handlePurchaseChange(selectedPurchaseId);
      await fetchPurchases();
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setSubmitting(false);
    }
  };

  const formatCurrency = (value) =>
    `₹${Number(value || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Supplier Returns</h1>
          <p className="text-sm text-gray-500 mt-1">
            Record materials returned against original purchases
          </p>
        </div>

        <button
          type="button"
          onClick={fetchPurchases}
          disabled={loadingPurchases}
          className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          Refresh Purchases
        </button>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
          {error}
        </div>
      )}

      {success && (
        <div className="p-4 rounded-lg bg-green-50 border border-green-200 text-green-800">
          <p className="font-semibold">Return recorded successfully</p>
          <p className="text-sm mt-1">
            Return No: {success.return_no} | Amount:{" "}
            {formatCurrency(success.total_amount)}
          </p>
          <p className="text-sm">Settlement: {success.settlement_type}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="bg-white border rounded-xl p-4 md:p-5 space-y-4">
          <h2 className="font-semibold text-gray-800">1. Original Purchase</h2>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Select Purchase
            </label>

            <select
              value={selectedPurchaseId}
              onChange={(e) => handlePurchaseChange(e.target.value)}
              disabled={loadingPurchases}
              className="w-full border rounded-lg px-3 py-2 bg-white"
            >
              <option value="">
                {loadingPurchases
                  ? "Loading purchases..."
                  : "Select a purchase"}
              </option>

              {purchases.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.purchase_no} — {item.supplier_name} —{" "}
                  {formatCurrency(item.total_amount)}
                </option>
              ))}
            </select>

            {!loadingPurchases && purchases.length === 0 && (
              <p className="text-xs text-gray-500 mt-2">
                No purchases are currently available for returns.
              </p>
            )}
          </div>

          {purchase && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm bg-gray-50 rounded-lg p-3">
              <div>
                <p className="text-gray-500">Purchase No.</p>
                <p className="font-medium">{purchase.purchase_no}</p>
              </div>
              <div>
                <p className="text-gray-500">Supplier</p>
                <p className="font-medium">{purchase.supplier_name}</p>
              </div>
              <div>
                <p className="text-gray-500">Invoice No.</p>
                <p className="font-medium">{purchase.invoice_no || "—"}</p>
              </div>
            </div>
          )}
        </div>

        <div className="bg-white border rounded-xl p-4 md:p-5 space-y-4">
          <h2 className="font-semibold text-gray-800">2. Items to Return</h2>

          {loadingItems ? (
            <p className="text-center py-6 text-gray-500">
              Loading purchase items...
            </p>
          ) : !selectedPurchaseId ? (
            <p className="text-sm text-gray-500">
              Select a purchase to view its returnable items.
            </p>
          ) : items.length === 0 ? (
            <p className="text-sm text-gray-500">
              No returnable inventory items found.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="px-3 py-3">Item</th>
                    <th className="px-3 py-3">Purchased</th>
                    <th className="px-3 py-3">Already Returned</th>
                    <th className="px-3 py-3">Remaining</th>
                    <th className="px-3 py-3">Rate</th>
                    <th className="px-3 py-3">Return Qty</th>
                    <th className="px-3 py-3">Amount</th>
                  </tr>
                </thead>

                <tbody className="divide-y">
                  {items.map((item) => {
                    const quantity = Number(item.returnQuantity || 0);
                    const lineAmount = quantity * Number(item.rate);
                    const unavailable = Number(item.remaining_returnable) <= 0;

                    return (
                      <tr key={item.purchase_item_id}>
                        <td className="px-3 py-3">
                          <p className="font-medium">{item.item_name}</p>
                          <p className="text-xs text-gray-500">
                            {item.tracking_method?.replaceAll("_", " ")}
                          </p>
                        </td>
                        <td className="px-3 py-3">
                          {item.purchased_quantity} {item.unit}
                        </td>
                        <td className="px-3 py-3">
                          {item.previously_returned} {item.unit}
                        </td>
                        <td className="px-3 py-3 font-medium">
                          {item.remaining_returnable} {item.unit}
                        </td>
                        <td className="px-3 py-3">
                          {formatCurrency(item.rate)}
                        </td>
                        <td className="px-3 py-3 min-w-32">
                          <input
                            type="number"
                            min="0"
                            max={item.remaining_returnable}
                            step="0.001"
                            value={item.returnQuantity}
                            disabled={unavailable}
                            onChange={(e) =>
                              updateItem(
                                item.purchase_item_id,
                                "returnQuantity",
                                e.target.value
                              )
                            }
                            placeholder="0"
                            className="w-24 border rounded-lg px-2 py-2 disabled:bg-gray-100"
                          />
                        </td>
                        <td className="px-3 py-3 font-medium">
                          {formatCurrency(lineAmount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="bg-white border rounded-xl p-4 md:p-5 space-y-4">
          <h2 className="font-semibold text-gray-800">3. Return Details</h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Return Date
              </label>
              <input
                type="date"
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
                className="w-full border rounded-lg px-3 py-2"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Settlement Type
              </label>
              <select
                value={settlementType}
                onChange={(e) => setSettlementType(e.target.value)}
                className="w-full border rounded-lg px-3 py-2 bg-white"
              >
                <option value="PENDING">Pending</option>
                <option value="REFUND">Refund</option>
                <option value="CREDIT_NOTE">Credit Note</option>
                <option value="REPLACEMENT">Replacement</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Reference No. (Optional)
              </label>
              <input
                value={referenceNo}
                onChange={(e) => setReferenceNo(e.target.value)}
                placeholder="Credit note / refund reference"
                className="w-full border rounded-lg px-3 py-2"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Reason
              </label>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                required
                placeholder="Damaged, expired, wrong material..."
                className="w-full border rounded-lg px-3 py-2"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows="2"
              className="w-full border rounded-lg px-3 py-2"
              placeholder="Additional details..."
            />
          </div>
        </div>

        <div className="bg-white border rounded-xl p-4 md:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-sm text-gray-500">Estimated Return Value</p>
            <p className="text-2xl font-bold text-gray-800">
              {formatCurrency(totalAmount)}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Based on the original purchase rates
            </p>
          </div>

          <button
            type="submit"
            disabled={submitting || loadingItems || !selectedPurchaseId}
            className="px-6 py-3 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 disabled:opacity-50"
          >
            {submitting ? "Recording Return..." : "Record Supplier Return"}
          </button>
        </div>
      </form>
    </div>
  );
}
