import { useEffect, useMemo, useState } from "react";

const API = "http://localhost:3000/api/purchases";

const emptyForm = {
  name: "",
  phone: "",
  address: "",
  notes: "",
};

export default function SupplierManager() {
  const [suppliers, setSuppliers] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [appliedFrom, setAppliedFrom] = useState("");
  const [appliedTo, setAppliedTo] = useState("");
  const [selectedSupplier, setSelectedSupplier] = useState(null);
  const [recentPurchases, setRecentPurchases] = useState([]);
  const [loadingPurchases, setLoadingPurchases] = useState(false);
  const [purchaseError, setPurchaseError] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(
    new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })
  );
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [savingSupplierPayment, setSavingSupplierPayment] = useState(false);
  const [supplierPaymentError, setSupplierPaymentError] = useState("");
  const [supplierPaymentMessage, setSupplierPaymentMessage] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const loadSuppliers = async (dateFrom = appliedFrom, dateTo = appliedTo) => {
    try {
      setLoading(true);
      setError("");

      const ledgerQuery = new URLSearchParams({
        ...(dateFrom && { from: dateFrom }),
        ...(dateTo && { to: dateTo }),
      });

      const [supplierResponse, ledgerResponse] = await Promise.all([
        fetch(`${API}/suppliers`),
        fetch(`${API}/suppliers/ledger?${ledgerQuery}`),
      ]);

      const supplierData = await supplierResponse.json();
      const ledgerData = await ledgerResponse.json();

      if (!supplierResponse.ok || !supplierData.success) {
        throw new Error(supplierData.message || "Unable to load suppliers.");
      }

      if (!ledgerResponse.ok || !ledgerData.success) {
        throw new Error(
          ledgerData.message || "Unable to load supplier balances."
        );
      }

      setSuppliers(supplierData.suppliers || []);
      setLedger(ledgerData.suppliers || []);
    } catch (err) {
      setError(err.message || "Unable to load suppliers.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSuppliers();
  }, []);

  const activeCount = suppliers.filter(
    (supplier) => Number(supplier.active) === 1
  ).length;

  const inactiveCount = suppliers.length - activeCount;
  const getSupplierLedger = (supplierId) =>
    ledger.find((item) => Number(item.supplier_id) === Number(supplierId));
  const formatAmount = (amount) =>
    `₹${Number(amount || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const formatPurchaseDate = (date) => {
    if (!date) return "—";

    return new Intl.DateTimeFormat("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(new Date(date));
  };

  const filteredSuppliers = useMemo(() => {
    const term = search.trim().toLowerCase();
    // const formatAmount = (amount) =>
    //   `₹${Number(amount || 0).toLocaleString("en-IN", {
    //     minimumFractionDigits: 2,
    //     maximumFractionDigits: 2,
    //   })}`;

    // const formatPurchaseDate = (date) =>
    //   new Intl.DateTimeFormat("en-IN", {
    //     day: "2-digit",
    //     month: "short",
    //     year: "numeric",
    //     timeZone: "Asia/Kolkata",
    //   }).format(new Date(date));
    return suppliers.filter((supplier) => {
      const matchesSearch =
        !term ||
        [supplier.name, supplier.phone, supplier.address].some((value) =>
          String(value || "")
            .toLowerCase()
            .includes(term)
        );

      const isActive = Number(supplier.active) === 1;

      const matchesFilter =
        filter === "ALL" ||
        (filter === "ACTIVE" && isActive) ||
        (filter === "INACTIVE" && !isActive);

      return matchesSearch && matchesFilter;
    });
  }, [suppliers, search, filter]);
  const viewSupplierPurchases = async (
    supplier,
    dateFrom = appliedFrom,
    dateTo = appliedTo
  ) => {
    try {
      setSelectedSupplier(supplier);
      setLoadingPurchases(true);
      setPurchaseError("");
      setRecentPurchases([]);

      const query = new URLSearchParams({
        ...(dateFrom && { from: dateFrom }),
        ...(dateTo && { to: dateTo }),
      });

      const response = await fetch(
        `${API}/suppliers/${supplier.id}/purchases?${query}`
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to load purchases.");
      }

      setRecentPurchases(data.purchases || []);
    } catch (err) {
      setPurchaseError(err.message || "Unable to load purchases.");
    } finally {
      setLoadingPurchases(false);
    }
  };

  const openAddForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setMessage("");
    setError("");
    setShowForm(true);
  };

  const openEditForm = (supplier) => {
    setForm({
      name: supplier.name || "",
      phone: supplier.phone || "",
      address: supplier.address || "",
      notes: supplier.notes || "",
    });
    setEditingId(supplier.id);
    setMessage("");
    setError("");
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setMessage("");

    if (!form.name.trim()) {
      setError("Supplier name is required.");
      return;
    }

    try {
      setSaving(true);

      const isEditing = editingId !== null;
      const url = isEditing
        ? `${API}/suppliers/${editingId}`
        : `${API}/suppliers`;

      const response = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
          notes: form.notes.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to save supplier.");
      }

      setMessage(
        isEditing
          ? "Supplier updated successfully."
          : "Supplier added successfully."
      );

      closeForm();
      await loadSuppliers();
    } catch (err) {
      setError(err.message || "Unable to save supplier.");
    } finally {
      setSaving(false);
    }
  };

  const handleSupplierPayment = async (e) => {
    e.preventDefault();
    if (!selectedSupplier) return;

    const amount = Number(paymentAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      setSupplierPaymentError(
        "Enter a valid payment amount greater than zero."
      );
      return;
    }
    if (!paymentDate) {
      setSupplierPaymentError("Select the payment date.");
      return;
    }

    const confirmed = window.confirm(
      `Record a supplier payment of ${formatAmount(amount)} for ${
        selectedSupplier.name
      }? The backend will allocate it to the oldest pending bills first. Any excess will be kept as supplier advance.`
    );
    if (!confirmed) return;

    try {
      setSavingSupplierPayment(true);
      setSupplierPaymentError("");
      setSupplierPaymentMessage("");

      const response = await fetch(
        `${API}/suppliers/${selectedSupplier.id}/payments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            amount,
            payment_date: paymentDate,
            payment_method: paymentMethod,
            reference_no: paymentReference.trim() || null,
            notes: paymentNotes.trim() || null,
          }),
        }
      );

      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to record supplier payment.");
      }

      setSupplierPaymentMessage(
        data.message || "Supplier payment recorded successfully."
      );
      setPaymentAmount("");
      setPaymentReference("");
      setPaymentNotes("");

      await loadSuppliers();
      await viewSupplierPurchases(selectedSupplier, "", "");
    } catch (err) {
      setSupplierPaymentError(
        err.message || "Unable to record supplier payment."
      );
    } finally {
      setSavingSupplierPayment(false);
    }
  };

  const toggleStatus = async (supplier) => {
    const currentlyActive = Number(supplier.active) === 1;
    const nextStatus = currentlyActive ? 0 : 1;

    const confirmed = window.confirm(
      currentlyActive
        ? `Deactivate ${supplier.name}?`
        : `Activate ${supplier.name}?`
    );

    if (!confirmed) return;

    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API}/suppliers/${supplier.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: nextStatus }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to update supplier status.");
      }

      setMessage(data.message || "Supplier status updated.");
      await loadSuppliers();
    } catch (err) {
      setError(err.message || "Unable to update supplier status.");
    }
  };

  return (
    <div className="h-full overflow-y-auto bg-[#FFF8EE] p-4 md:p-6 space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">
            Supplier Management
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Manage supplier details and account contacts.
          </p>
        </div>

        <button
          onClick={openAddForm}
          className="rounded-lg bg-[#8B1E1E] px-5 py-3 text-sm font-semibold text-white hover:bg-[#701717]"
        >
          + Add Supplier
        </button>
      </div>

      {message && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">
          {message}
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-sm text-gray-500">Total Suppliers</p>
          <p className="mt-2 text-3xl font-bold text-gray-800">
            {suppliers.length}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-sm text-gray-500">Active Suppliers</p>
          <p className="mt-2 text-3xl font-bold text-green-700">
            {activeCount}
          </p>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <p className="text-sm text-gray-500">Inactive Suppliers</p>
          <p className="mt-2 text-3xl font-bold text-gray-500">
            {inactiveCount}
          </p>
        </div>
      </div>

      {showForm && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="text-lg font-bold text-gray-800">
              {editingId !== null ? "Edit Supplier" : "Add New Supplier"}
            </h2>

            <button
              onClick={closeForm}
              type="button"
              className="text-gray-500 hover:text-gray-800"
            >
              ✕
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Supplier Name *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Enter supplier name"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-[#8B1E1E]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Phone Number
                </label>
                <input
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="Enter phone number"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-[#8B1E1E]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Address
                </label>
                <input
                  value={form.address}
                  onChange={(e) =>
                    setForm({ ...form, address: e.target.value })
                  }
                  placeholder="Enter supplier address"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-[#8B1E1E]"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Notes
                </label>
                <input
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Additional information"
                  className="w-full rounded-lg border border-gray-300 px-3 py-2.5 outline-none focus:border-[#8B1E1E]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#8B1E1E] px-6 py-2.5 font-semibold text-white hover:bg-[#701717] disabled:opacity-60"
              >
                {saving
                  ? "Saving..."
                  : editingId !== null
                  ? "Update Supplier"
                  : "Save Supplier"}
              </button>

              <button
                type="button"
                onClick={closeForm}
                className="rounded-lg border border-gray-300 px-6 py-2.5 text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
      {selectedSupplier && (
        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-gray-800">
                Recent Purchases
              </h2>
              <p className="text-sm text-gray-500">{selectedSupplier.name}</p>
            </div>

            <button
              onClick={() => {
                setSelectedSupplier(null);
                setRecentPurchases([]);
                setPurchaseError("");
              }}
              className="rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50"
            >
              Close ✕
            </button>
          </div>

          <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-[#FFF8EE] p-4">
              <p className="text-sm text-gray-500">Supplier Outstanding</p>
              <p className="mt-1 text-xl font-bold text-red-700">
                {formatAmount(
                  getSupplierLedger(selectedSupplier.id)?.balance_due || 0
                )}
              </p>
            </div>
            <div className="rounded-lg bg-[#FFF8EE] p-4">
              <p className="text-sm text-gray-500">Available Advance</p>
              <p className="mt-1 text-xl font-bold text-blue-700">
                {formatAmount(
                  getSupplierLedger(selectedSupplier.id)?.available_advance || 0
                )}
              </p>
            </div>
            <div className="rounded-lg bg-[#FFF8EE] p-4">
              <p className="text-sm text-gray-500">Bills Loaded</p>
              <p className="mt-1 text-xl font-bold text-gray-800">
                {recentPurchases.length}
              </p>
            </div>
          </div>

          <div className="mb-5 rounded-lg border border-gray-200 p-4">
            <h3 className="mb-3 text-base font-bold text-gray-800">
              Record Supplier Payment
            </h3>
            <p className="mb-3 text-sm text-gray-500">
              Enter one consolidated payment. It will be allocated to the oldest
              pending purchase bills first. Any excess will remain as supplier
              advance.
            </p>

            {(appliedFrom || appliedTo) && (
              <div className="mb-3 rounded-lg bg-yellow-50 p-3 text-sm text-yellow-800">
                Clear the date filter before recording a payment so all
                outstanding bills are available for reconciliation and FIFO
                allocation.
              </div>
            )}

            {supplierPaymentMessage && (
              <div className="mb-3 rounded-lg bg-green-50 p-3 text-sm text-green-700">
                {supplierPaymentMessage}
              </div>
            )}
            {supplierPaymentError && (
              <div className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {supplierPaymentError}
              </div>
            )}

            <form onSubmit={handleSupplierPayment} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Amount *
                  </label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    placeholder="Enter amount"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Payment Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={paymentDate}
                    onChange={(e) => setPaymentDate(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Payment Method *
                  </label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value)}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5"
                  >
                    {["CASH", "UPI", "CARD", "BANK", "CHEQUE", "OTHER"].map(
                      (method) => (
                        <option key={method} value={method}>
                          {method}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Reference No.
                  </label>
                  <input
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Notes
                  </label>
                  <input
                    value={paymentNotes}
                    onChange={(e) => setPaymentNotes(e.target.value)}
                    placeholder="Optional"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2.5"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={
                  savingSupplierPayment ||
                  loadingPurchases ||
                  Boolean(appliedFrom || appliedTo)
                }
                className="rounded-lg bg-[#8B1E1E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#701717] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingSupplierPayment
                  ? "Recording Payment..."
                  : "Record Supplier Payment"}
              </button>
            </form>
          </div>

          {loadingPurchases ? (
            <p className="py-8 text-center text-gray-500">
              Loading purchases...
            </p>
          ) : purchaseError ? (
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
              {purchaseError}
            </p>
          ) : recentPurchases.length === 0 ? (
            <p className="py-8 text-center text-gray-500">
              No purchases found for this supplier in the selected period.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[850px] text-left">
                <thead>
                  <tr className="border-b bg-gray-50 text-xs uppercase text-gray-500">
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Purchase No.</th>
                    <th className="px-4 py-3">Invoice No.</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Paid</th>
                    <th className="px-4 py-3 text-right">Pending</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>

                <tbody>
                  {recentPurchases.map((purchase) => (
                    <tr
                      key={purchase.id}
                      className="border-b last:border-0 hover:bg-gray-50"
                    >
                      <td className="px-4 py-4 text-sm text-gray-700">
                        {formatPurchaseDate(purchase.purchase_date)}
                      </td>

                      <td className="px-4 py-4 text-sm font-semibold text-gray-800">
                        {purchase.purchase_no}
                      </td>

                      <td className="px-4 py-4 text-sm text-gray-600">
                        {purchase.invoice_no || "—"}
                      </td>

                      <td className="px-4 py-4 text-right text-sm text-gray-700">
                        {formatAmount(purchase.total_amount)}
                      </td>

                      <td className="px-4 py-4 text-right text-sm text-gray-700">
                        {formatAmount(purchase.amount_paid)}
                      </td>

                      <td className="px-4 py-4 text-right text-sm font-semibold text-red-700">
                        {formatAmount(
                          Math.max(
                            0,
                            Number(purchase.total_amount || 0) -
                              Number(purchase.amount_paid || 0)
                          )
                        )}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            purchase.payment_status === "PAID"
                              ? "bg-green-100 text-green-700"
                              : purchase.payment_status === "PARTIAL"
                              ? "bg-yellow-100 text-yellow-700"
                              : "bg-red-100 text-red-700"
                          }`}
                        >
                          {purchase.payment_status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="mb-5 flex flex-col gap-3 rounded-lg bg-[#FFF8EE] p-4 md:flex-row md:items-end">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              From Date
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              To Date
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="rounded-lg border border-gray-300 px-3 py-2"
            />
          </div>

          <button
            onClick={async () => {
              if (fromDate && toDate && fromDate > toDate) {
                setError("From date cannot be after To date.");
                return;
              }

              setError("");
              setAppliedFrom(fromDate);
              setAppliedTo(toDate);

              try {
                setLoading(true);

                const query = new URLSearchParams({
                  ...(fromDate && { from: fromDate }),
                  ...(toDate && { to: toDate }),
                });

                const response = await fetch(
                  `${API}/suppliers/ledger?${query}`
                );

                const data = await response.json();

                if (!response.ok || !data.success) {
                  throw new Error(
                    data.message || "Unable to filter purchases."
                  );
                }

                setLedger(data.suppliers || []);
                if (selectedSupplier) {
                  await viewSupplierPurchases(
                    selectedSupplier,
                    fromDate,
                    toDate
                  );
                }
              } catch (err) {
                setError(err.message || "Unable to filter purchases.");
              } finally {
                setLoading(false);
              }
            }}
            className="rounded-lg bg-[#8B1E1E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#701717]"
          >
            Apply Filter
          </button>

          <button
            onClick={() => {
              setFromDate("");
              setToDate("");
              setAppliedFrom("");
              setAppliedTo("");
              loadSuppliers("", "");
              if (selectedSupplier) {
                viewSupplierPurchases(selectedSupplier, "", "");
              }
            }}
            className="rounded-lg border border-gray-300 px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-100"
          >
            Clear
          </button>
        </div>
        <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by supplier name, phone or address..."
            className="w-full rounded-lg border border-gray-300 px-4 py-2.5 outline-none focus:border-[#8B1E1E] md:max-w-md"
          />

          <div className="flex flex-wrap gap-2">
            {["ALL", "ACTIVE", "INACTIVE"].map((value) => (
              <button
                key={value}
                onClick={() => setFilter(value)}
                className={`rounded-lg px-4 py-2 text-sm font-medium ${
                  filter === value
                    ? "bg-[#8B1E1E] text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {value === "ALL"
                  ? "All"
                  : value === "ACTIVE"
                  ? "Active"
                  : "Inactive"}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p className="py-10 text-center text-gray-500">
            Loading suppliers...
          </p>
        ) : filteredSuppliers.length === 0 ? (
          <p className="py-10 text-center text-gray-500">No suppliers found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1050px] text-left">
              <thead>
                <tr className="border-b bg-gray-50 text-xs uppercase text-gray-500">
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Address</th>
                  <th className="px-4 py-3 text-right">Purchases</th>
                  <th className="px-4 py-3 text-right">Paid</th>
                  <th className="px-4 py-3 text-right">Returns</th>
                  <th className="px-4 py-3 text-right">Outstanding</th>
                  <th className="px-4 py-3 text-right">Advance</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredSuppliers.map((supplier) => {
                  const isActive = Number(supplier.active) === 1;
                  const supplierLedger = getSupplierLedger(supplier.id);

                  const totalPurchases = Number(
                    supplierLedger?.total_purchases || 0
                  );
                  const totalPaid = Number(supplierLedger?.total_paid || 0);
                  const totalReturns = Number(
                    supplierLedger?.total_returns || 0
                  );
                  const balanceDue = Number(supplierLedger?.balance_due || 0);
                  const availableAdvance = Number(
                    supplierLedger?.available_advance || 0
                  );

                  return (
                    <tr
                      key={supplier.id}
                      className="border-b last:border-0 hover:bg-gray-50"
                    >
                      <td className="px-4 py-4">
                        <button
                          type="button"
                          onClick={() => viewSupplierPurchases(supplier)}
                          className="font-semibold text-[#8B1E1E] hover:underline"
                        >
                          {supplier.name}
                        </button>
                        {supplier.notes && (
                          <p className="mt-1 text-xs text-gray-500">
                            {supplier.notes}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-4 text-sm text-gray-600">
                        {supplier.phone || "—"}
                      </td>

                      <td className="px-4 py-4 text-sm text-gray-600">
                        {supplier.address || "—"}
                      </td>
                      <td className="px-4 py-4 text-right text-sm text-gray-700">
                        {formatAmount(totalPurchases)}
                      </td>

                      <td className="px-4 py-4 text-right text-sm text-gray-700">
                        {formatAmount(totalPaid)}
                      </td>

                      <td className="px-4 py-4 text-right text-sm text-gray-700">
                        {formatAmount(totalReturns)}
                      </td>

                      <td className="px-4 py-4 text-right text-sm font-bold text-red-700">
                        {formatAmount(balanceDue)}
                      </td>

                      <td className="px-4 py-4 text-right text-sm font-semibold text-blue-700">
                        {formatAmount(availableAdvance)}
                      </td>

                      <td className="px-4 py-4">
                        <span
                          className={`rounded-full px-3 py-1 text-xs font-semibold ${
                            isActive
                              ? "bg-green-100 text-green-700"
                              : "bg-gray-100 text-gray-600"
                          }`}
                        >
                          {isActive ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex justify-end gap-3">
                          <button
                            onClick={() => openEditForm(supplier)}
                            className="text-sm font-semibold text-[#8B1E1E] hover:underline"
                          >
                            Edit
                          </button>

                          <button
                            onClick={() => toggleStatus(supplier)}
                            className={`text-sm font-semibold hover:underline ${
                              isActive ? "text-red-600" : "text-green-700"
                            }`}
                          >
                            {isActive ? "Deactivate" : "Activate"}
                          </button>
                        </div>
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
  );
}
