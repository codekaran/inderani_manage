import { useEffect, useState } from "react";

const API_URL = "http://localhost:3000";

function WorkshopIssue() {
  const [materials, setMaterials] = useState([]);
  const [movements, setMovements] = useState([]);
  const [selectedMaterialId, setSelectedMaterialId] = useState("");

  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("Workshop production");
  const [notes, setNotes] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const selectedMaterial = materials.find(
    (material) => String(material.id) === String(selectedMaterialId)
  );

  const availableStock = Number(selectedMaterial?.quantity_on_hand || 0);

  const issueQuantity = Number(quantity) || 0;

  const remainingStock = availableStock - issueQuantity;

  // FETCH MATERIALS
  const fetchMaterials = async () => {
    const response = await fetch(`${API_URL}/api/purchases/materials`);
    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data.message || "Could not load materials.");
    }

    const controlledMaterials = data.materials.filter(
      (material) => material.tracking_method === "QUANTITY_CONTROLLED"
    );

    setMaterials(controlledMaterials);

    return controlledMaterials;
  };

  // FETCH STOCK MOVEMENTS
  const fetchMovements = async (materialId) => {
    if (!materialId) {
      setMovements([]);
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/api/purchases/materials/${materialId}/movements`
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not load stock history.");
      }

      setMovements(
        data.movements.filter(
          (movement) => movement.movement_type === "CONSUMPTION"
        )
      );
    } catch (err) {
      console.error("Movement history error:", err);
      setError(err.message);
    }
  };

  // INITIAL LOAD
  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        setError("");

        const loadedMaterials = await fetchMaterials();

        if (loadedMaterials.length > 0) {
          setSelectedMaterialId(String(loadedMaterials[0].id));
        }
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, []);

  // LOAD HISTORY WHEN MATERIAL CHANGES
  useEffect(() => {
    if (selectedMaterialId) {
      fetchMovements(selectedMaterialId);
    } else {
      setMovements([]);
    }
  }, [selectedMaterialId]);

  // ISSUE STOCK
  const handleIssueStock = async (e) => {
    e.preventDefault();

    setError("");
    setSuccess("");

    if (!selectedMaterialId) {
      setError("Please select a raw material.");
      return;
    }

    if (!Number.isFinite(issueQuantity) || issueQuantity <= 0) {
      setError("Enter a valid issue quantity.");
      return;
    }

    if (issueQuantity > availableStock) {
      setError("Issue quantity cannot exceed available stock.");
      return;
    }

    if (!reason.trim()) {
      setError("Please enter a reason for issuing stock.");
      return;
    }

    const confirmed = window.confirm(
      `Issue ${issueQuantity} ${selectedMaterial.base_unit} of ${selectedMaterial.name}?`
    );

    if (!confirmed) return;

    try {
      setSubmitting(true);

      const response = await fetch(
        `${API_URL}/api/purchases/materials/${selectedMaterialId}/issue`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            quantity: issueQuantity,
            reason: reason.trim(),
            notes: notes.trim(),
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Stock issue failed.");
      }

      setSuccess(
        `${data.issue.quantity_issued} ${data.issue.unit} of ${data.issue.material_name} issued successfully. Remaining stock: ${data.issue.remaining_stock} ${data.issue.unit}.`
      );

      setQuantity("");
      setNotes("");

      await fetchMaterials();
      await fetchMovements(selectedMaterialId);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (date) => {
    if (!date) return "-";

    const value = new Date(date);

    return Number.isNaN(value.getTime())
      ? "-"
      : value.toLocaleDateString("en-IN");
  };

  if (loading) {
    return (
      <div className="flex h-full items-center justify-center text-gray-500">
        Loading workshop inventory...
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-[#F7F5F0] p-3 sm:p-5 lg:p-6">
      <div className="mx-auto max-w-6xl space-y-5">
        {/* HEADER */}
        <div>
          <h1 className="text-2xl font-extrabold text-[#8B1E1E]">
            Workshop Stock Issue
          </h1>
          <p className="mt-1 text-sm text-gray-500">
            Record raw materials issued for workshop production.
          </p>
        </div>

        {/* MESSAGES */}
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700">
            {success}
          </div>
        )}

        {materials.length === 0 ? (
          <div className="rounded-2xl border border-amber-200 bg-white p-6 text-center">
            <h2 className="font-bold text-gray-800">
              No quantity-controlled materials found
            </h2>
            <p className="mt-2 text-sm text-gray-500">
              Add a quantity-controlled raw material and purchase stock before
              issuing it to the workshop.
            </p>
          </div>
        ) : (
          <>
            {/* ISSUE FORM */}
            <form
              onSubmit={handleIssueStock}
              className="rounded-2xl border border-amber-100 bg-white p-4 shadow-sm sm:p-6"
            >
              <h2 className="mb-5 text-lg font-bold text-gray-800">
                Issue Material
              </h2>

              <div className="grid gap-5 md:grid-cols-2">
                {/* MATERIAL */}
                <div className="md:col-span-2">
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Select Raw Material
                  </label>

                  <select
                    value={selectedMaterialId}
                    onChange={(e) => {
                      setSelectedMaterialId(e.target.value);
                      setQuantity("");
                      setError("");
                      setSuccess("");
                    }}
                    className="h-12 w-full rounded-xl border border-gray-200 bg-white px-3 outline-none focus:border-[#8B1E1E]"
                  >
                    {materials.map((material) => (
                      <option key={material.id} value={material.id}>
                        {material.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* AVAILABLE STOCK */}
                <div className="rounded-xl bg-[#FFF8EE] p-4">
                  <p className="text-sm text-gray-500">Available Stock</p>

                  <p className="mt-1 text-2xl font-extrabold text-[#8B1E1E]">
                    {availableStock.toFixed(3)} {selectedMaterial?.base_unit}
                  </p>

                  <p className="mt-1 text-xs text-gray-500">
                    Average rate: ₹
                    {Number(selectedMaterial?.average_rate || 0).toFixed(2)}
                    {" / "}
                    {selectedMaterial?.base_unit}
                  </p>
                </div>

                {/* ISSUE QUANTITY */}
                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Quantity to Issue
                  </label>

                  <div className="flex h-12 overflow-hidden rounded-xl border border-gray-200 focus-within:border-[#8B1E1E]">
                    <input
                      type="number"
                      min="0.001"
                      step="0.001"
                      max={availableStock}
                      value={quantity}
                      onChange={(e) => setQuantity(e.target.value)}
                      placeholder="Enter quantity"
                      className="min-w-0 flex-1 px-3 outline-none"
                    />

                    <div className="flex items-center bg-gray-50 px-4 text-sm font-semibold text-gray-600">
                      {selectedMaterial?.base_unit}
                    </div>
                  </div>
                </div>

                {/* REMAINING STOCK PREVIEW */}
                <div className="rounded-xl border border-gray-100 bg-gray-50 p-4 md:col-span-2">
                  <p className="text-sm text-gray-500">
                    Estimated Remaining Stock
                  </p>

                  <p
                    className={`mt-1 text-xl font-bold ${
                      issueQuantity > availableStock
                        ? "text-red-600"
                        : "text-gray-800"
                    }`}
                  >
                    {Math.max(0, remainingStock).toFixed(3)}{" "}
                    {selectedMaterial?.base_unit}
                  </p>
                </div>

                {/* REASON */}
                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Reason
                  </label>

                  <input
                    type="text"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Workshop production"
                    className="h-12 w-full rounded-xl border border-gray-200 px-3 outline-none focus:border-[#8B1E1E]"
                    required
                  />
                </div>

                {/* NOTES */}
                <div>
                  <label className="mb-2 block text-sm font-semibold text-gray-700">
                    Notes (Optional)
                  </label>

                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Additional details"
                    className="h-12 w-full rounded-xl border border-gray-200 px-3 outline-none focus:border-[#8B1E1E]"
                  />
                </div>
              </div>

              {/* SUBMIT */}
              <div className="mt-6 flex justify-end">
                <button
                  type="submit"
                  disabled={
                    submitting ||
                    !quantity ||
                    issueQuantity <= 0 ||
                    issueQuantity > availableStock
                  }
                  className="min-h-12 w-full rounded-xl bg-[#8B1E1E] px-8 font-bold text-white transition hover:bg-[#701717] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  {submitting ? "Issuing Stock..." : "Issue Stock"}
                </button>
              </div>
            </form>

            {/* STOCK ISSUE HISTORY */}
            <div className="overflow-hidden rounded-2xl border border-amber-100 bg-white shadow-sm">
              <div className="border-b border-gray-100 p-4 sm:p-5">
                <h2 className="text-lg font-bold text-gray-800">
                  Recent Workshop Issues
                </h2>
                <p className="mt-1 text-xs text-gray-500">
                  Consumption history for {selectedMaterial?.name}
                </p>
              </div>

              {movements.length === 0 ? (
                <div className="p-6 text-center text-sm text-gray-500">
                  No workshop issues recorded for this material.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[650px] text-left text-sm">
                    <thead className="bg-gray-50 text-gray-600">
                      <tr>
                        <th className="p-3 font-semibold">Date</th>
                        <th className="p-3 font-semibold">Reason / Notes</th>
                        <th className="p-3 text-right font-semibold">Issued</th>
                        <th className="p-3 text-right font-semibold">Rate</th>
                        <th className="p-3 text-right font-semibold">
                          Balance
                        </th>
                      </tr>
                    </thead>

                    <tbody>
                      {movements.map((movement) => (
                        <tr
                          key={movement.id}
                          className="border-t border-gray-100"
                        >
                          <td className="whitespace-nowrap p-3">
                            {formatDate(movement.movement_date)}
                          </td>

                          <td className="max-w-[240px] p-3">
                            {movement.notes || "-"}
                          </td>

                          <td className="whitespace-nowrap p-3 text-right font-semibold text-red-600">
                            {Math.abs(Number(movement.quantity_change)).toFixed(
                              3
                            )}{" "}
                            {movement.unit}
                          </td>

                          <td className="whitespace-nowrap p-3 text-right">
                            ₹{Number(movement.rate || 0).toFixed(2)}
                          </td>

                          <td className="whitespace-nowrap p-3 text-right font-semibold">
                            {Number(movement.balance_after).toFixed(3)}{" "}
                            {movement.unit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default WorkshopIssue;
