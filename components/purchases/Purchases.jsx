import { useEffect, useMemo, useState } from "react";

const API = "http://localhost:3000/api/purchases";

const today = () => {
  const date = new Date();
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 10);
};

const emptyItem = () => ({
  item_type: "INVENTORY",
  raw_material_id: "",
  item_name: "",
  expense_category: "",
  expense_category_id: "",
  expense_subcategory_id: "",
  quantity: "",
  unit: "",
  rate: "",
  line_total: "",
  pricing_mode: "RATE",
  notes: "",
});

const formatCurrency = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatDate = (value) => {
  if (!value) return "—";
  const date = String(value).slice(0, 10);
  const [year, month, day] = date.split("-");
  return `${day}/${month}/${year}`;
};

export default function Purchases() {
  const [meta, setMeta] = useState({
    suppliers: [],
    rawMaterials: [],
    paymentMethods: [],
    expenseCategories: [],
  });

  const [purchaseDate, setPurchaseDate] = useState(today());
  const [supplierId, setSupplierId] = useState("");
  const [invoiceNo, setInvoiceNo] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState([emptyItem()]);

  const [initialPayment, setInitialPayment] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [paymentReference, setPaymentReference] = useState("");

  const [loadingMeta, setLoadingMeta] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);

  const [purchases, setPurchases] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [selectedPurchase, setSelectedPurchase] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [newPaymentAmount, setNewPaymentAmount] = useState("");
  const [newPaymentMethod, setNewPaymentMethod] = useState("CASH");
  const [newPaymentDate, setNewPaymentDate] = useState(today());
  const [newPaymentReference, setNewPaymentReference] = useState("");
  const [newPaymentNotes, setNewPaymentNotes] = useState("");
  const [savingPayment, setSavingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [paymentSuccess, setPaymentSuccess] = useState("");

  const loadMeta = async () => {
    try {
      setLoadingMeta(true);

      const [metaResponse, categoryResponse] = await Promise.all([
        fetch(`${API}/meta`),
        fetch(`${API}/expense-categories`),
      ]);

      const data = await metaResponse.json();
      const categoryData = await categoryResponse.json();

      if (!metaResponse.ok) {
        throw new Error(data.message || "Unable to load purchase data");
      }

      if (!categoryResponse.ok || !categoryData.success) {
        throw new Error(
          categoryData.message || "Unable to load expense categories"
        );
      }

      setMeta({
        suppliers: data.suppliers || [],
        rawMaterials: data.rawMaterials || [],
        paymentMethods: data.paymentMethods || [],
        expenseCategories: (categoryData.categories || []).filter(
          (category) => category.is_active
        ),
      });
    } catch (err) {
      setError(err.message || "Unable to load purchase data");
    } finally {
      setLoadingMeta(false);
    }
  };
  const loadPurchases = async () => {
    try {
      setLoadingHistory(true);
      setHistoryError("");

      const params = new URLSearchParams();
      if (fromDate) params.append("from", fromDate);
      if (toDate) params.append("to", toDate);

      const response = await fetch(`${API}?${params.toString()}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load purchase history");
      }

      setPurchases(data.purchases || []);
    } catch (err) {
      setHistoryError(err.message || "Unable to load purchase history");
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    loadMeta();
  }, []);

  useEffect(() => {
    loadPurchases();
  }, [fromDate, toDate]);

  const updateItem = (index, field, value) => {
    setItems((current) =>
      current.map((item, i) => {
        if (i !== index) return item;

        const next = { ...item, [field]: value };

        if (field === "rate") {
          next.pricing_mode = "RATE";
          next.line_total = "";
        } else if (field === "line_total") {
          next.pricing_mode = "TOTAL";
          const quantity = Number(item.quantity);
          const total = Number(value);
          next.rate =
            Number.isFinite(quantity) &&
            quantity > 0 &&
            value !== "" &&
            Number.isFinite(total)
              ? (total / quantity).toFixed(2)
              : "";
        } else if (field === "quantity" && item.pricing_mode === "TOTAL") {
          const quantity = Number(value);
          const total = Number(item.line_total);
          next.rate =
            Number.isFinite(quantity) &&
            quantity > 0 &&
            item.line_total !== "" &&
            Number.isFinite(total)
              ? (total / quantity).toFixed(2)
              : "";
        }

        return next;
      })
    );
  };

  const selectExpenseCategory = (index, categoryId) => {
    const category = meta.expenseCategories.find(
      (item) => String(item.id) === String(categoryId)
    );

    setItems((prev) =>
      prev.map((item, i) =>
        i === index
          ? {
              ...item,
              expense_category_id: categoryId,
              expense_category: category?.name || "",
              expense_subcategory_id: "",
            }
          : item
      )
    );
  };

  const changeItemType = (index, type) => {
    setItems((current) =>
      current.map((item, i) =>
        i === index ? { ...emptyItem(), item_type: type } : item
      )
    );
  };

  const selectRawMaterial = (index, materialId) => {
    const material = meta.rawMaterials.find(
      (item) => String(item.id) === String(materialId)
    );

    setItems((current) =>
      current.map((item, i) =>
        i === index
          ? {
              ...item,
              raw_material_id: materialId,
              item_name: material?.name || "",
              unit: material?.base_unit || "",
            }
          : item
      )
    );
  };

  const addItem = () => {
    setItems((current) => [...current, emptyItem()]);
  };

  const removeItem = (index) => {
    setItems((current) =>
      current.length === 1 ? current : current.filter((_, i) => i !== index)
    );
  };

  // Purchase line totals are rounded to the nearest whole rupee.
  // Calculations are kept in paise to avoid floating-point currency drift.
  const lineTotal = (item) => {
    if (item.pricing_mode === "TOTAL" && item.line_total !== "") {
      return Math.max(0, Math.round(Number(item.line_total)));
    }

    const quantity = Number(item.quantity || 0);
    const ratePaise = Math.round(Number(item.rate || 0) * 100);
    if (!Number.isFinite(quantity) || !Number.isFinite(ratePaise)) return 0;
    return Math.max(0, Math.round((quantity * ratePaise) / 100));
  };

  const inventoryTotal = useMemo(
    () =>
      items
        .filter((item) => item.item_type === "INVENTORY")
        .reduce((sum, item) => sum + lineTotal(item), 0),
    [items]
  );

  const expenseTotal = useMemo(
    () =>
      items
        .filter((item) => item.item_type === "DIRECT_EXPENSE")
        .reduce((sum, item) => sum + lineTotal(item), 0),
    [items]
  );

  const grandTotal = Math.round(inventoryTotal + expenseTotal);
  const paymentAmountPaise = Math.round(Number(initialPayment || 0) * 100);
  const grandTotalPaise = grandTotal * 100;
  const paymentAmount = paymentAmountPaise / 100;
  const balanceDue = (grandTotalPaise - paymentAmountPaise) / 100;

  const resetForm = () => {
    setPurchaseDate(today());
    setSupplierId("");
    setInvoiceNo("");
    setNotes("");
    setItems([emptyItem()]);
    setInitialPayment("");
    setPaymentMethod("CASH");
    setPaymentReference("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess(null);

    if (!supplierId) {
      setError("Please select a supplier.");
      return;
    }

    if (!purchaseDate) {
      setError("Please select a purchase date.");
      return;
    }

    for (let i = 0; i < items.length; i++) {
      const item = items[i];

      if (!item.item_name.trim()) {
        setError(`Please select or enter an item name in row ${i + 1}.`);
        return;
      }

      if (
        !Number.isFinite(Number(item.quantity)) ||
        Number(item.quantity) <= 0
      ) {
        setError(`Enter a valid quantity in row ${i + 1}.`);
        return;
      }

      if (item.pricing_mode === "RATE") {
        if (
          item.rate === "" ||
          !Number.isFinite(Number(item.rate)) ||
          Number(item.rate) < 0
        ) {
          setError(`Enter a valid rate in row ${i + 1}.`);
          return;
        }
      } else {
        if (
          item.line_total === "" ||
          !Number.isFinite(Number(item.line_total)) ||
          Number(item.line_total) <= 0
        ) {
          setError(`Enter a valid line total in row ${i + 1}.`);
          return;
        }
      }

      if (!item.unit.trim()) {
        setError(`Enter a unit in row ${i + 1}.`);
        return;
      }

      if (item.item_type === "INVENTORY" && !item.raw_material_id) {
        setError(`Select a raw material in row ${i + 1}.`);
        return;
      }

      if (item.item_type === "DIRECT_EXPENSE" && !item.expense_category_id) {
        setError(`Please select an expense category in row ${i + 1}.`);
        return;
      }
    }

    if (
      !Number.isFinite(paymentAmount) ||
      paymentAmount < 0 ||
      paymentAmount > grandTotal
    ) {
      setError("Initial payment cannot exceed the purchase total.");
      return;
    }

    if (paymentAmount > 0 && !meta.paymentMethods.includes(paymentMethod)) {
      setError("Please select a valid payment method.");
      return;
    }

    const supplier = meta.suppliers.find(
      (item) => String(item.id) === String(supplierId)
    );

    const payload = {
      purchase_date: purchaseDate,
      supplier_id: Number(supplierId),
      supplier_name: supplier?.name || "",
      invoice_no: invoiceNo.trim() || null,
      notes: notes.trim() || null,
      items: items.map((item) => ({
        item_type: item.item_type,
        raw_material_id:
          item.item_type === "INVENTORY" ? Number(item.raw_material_id) : null,
        item_name: item.item_name.trim(),
        expense_category_id:
          item.item_type === "DIRECT_EXPENSE"
            ? Number(item.expense_category_id)
            : null,

        expense_subcategory_id:
          item.item_type === "DIRECT_EXPENSE" && item.expense_subcategory_id
            ? Number(item.expense_subcategory_id)
            : null,
        quantity: Number(item.quantity),
        unit: item.unit.trim(),
        pricing_mode: item.pricing_mode,
        rate: item.pricing_mode === "RATE" ? Number(item.rate) : undefined,
        line_total: lineTotal(item),
        notes: item.notes.trim() || null,
      })),
      initial_payment:
        paymentAmount > 0
          ? {
              amount: paymentAmount,
              payment_method: paymentMethod,
              payment_date: purchaseDate,
              reference_no: paymentReference.trim() || null,
            }
          : null,
    };

    try {
      setSaving(true);

      const response = await fetch(API, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to save purchase");
      }

      setSuccess(data.purchase);
      resetForm();
      await loadMeta();
      await loadPurchases();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const viewPurchase = async (id) => {
    try {
      setLoadingDetails(true);
      setSelectedPurchase(null);

      const response = await fetch(`${API}/${id}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load purchase details");
      }

      setSelectedPurchase(data);
    } catch (err) {
      setHistoryError(err.message || "Unable to load purchase details");
    } finally {
      setLoadingDetails(false);
    }
  };

  const handleAddPayment = async (e) => {
    e.preventDefault();
    setPaymentError("");
    setPaymentSuccess("");

    if (!selectedPurchase?.purchase) return;

    const amount = Number(newPaymentAmount);
    const purchase = selectedPurchase.purchase;
    const balanceDue =
      Number(purchase.total_amount) - Number(purchase.amount_paid);

    if (!newPaymentDate) {
      setPaymentError("Please select a payment date.");
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setPaymentError("Enter a valid payment amount.");
      return;
    }

    if (amount > balanceDue) {
      setPaymentError(
        `Payment cannot exceed the pending balance of ${formatCurrency(
          balanceDue
        )}.`
      );
      return;
    }

    if (!meta.paymentMethods.includes(newPaymentMethod)) {
      setPaymentError("Please select a valid payment method.");
      return;
    }

    try {
      setSavingPayment(true);

      const response = await fetch(`${API}/${purchase.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount,
          payment_method: newPaymentMethod,
          payment_date: newPaymentDate,
          reference_no: newPaymentReference.trim() || null,
          notes: newPaymentNotes.trim() || null,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Unable to record payment.");
      }

      setPaymentSuccess("Payment recorded successfully.");
      setNewPaymentAmount("");
      setNewPaymentMethod("CASH");
      setNewPaymentDate(today());
      setNewPaymentReference("");
      setNewPaymentNotes("");

      await viewPurchase(purchase.id);
      await loadPurchases();
    } catch (err) {
      setPaymentError(err.message || "Unable to record payment.");
    } finally {
      setSavingPayment(false);
    }
  };

  const closeDetails = () => setSelectedPurchase(null);

  return (
    <div className="h-full overflow-y-auto p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Purchases</h1>
        <p className="text-sm text-gray-500 mt-1">
          Record inventory purchases and direct expenses together
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-lg border border-green-200 bg-green-50 p-4 text-green-800">
          <p className="font-semibold">Purchase saved successfully</p>
          <p className="mt-1 text-sm">
            {success.purchase_no} · {formatCurrency(success.total_amount)}
            {" · "}Balance: {formatCurrency(success.balance_due)}
          </p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Purchase information */}
        <section className="rounded-xl border bg-white p-4 md:p-5 space-y-4">
          <h2 className="font-semibold text-gray-800">
            1. Purchase Information
          </h2>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Purchase Date
              </label>
              <input
                type="date"
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                required
                className="w-full rounded-lg border px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Supplier
              </label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                required
                disabled={loadingMeta}
                className="w-full rounded-lg border bg-white px-3 py-2"
              >
                <option value="">Select supplier</option>
                {meta.suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
              </select>
              {meta.suppliers.length === 0 && !loadingMeta && (
                <p className="mt-1 text-xs text-amber-700">
                  Add a supplier before recording a purchase.
                </p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Invoice Number (Optional)
              </label>
              <input
                value={invoiceNo}
                onChange={(e) => setInvoiceNo(e.target.value)}
                placeholder="Supplier invoice number"
                className="w-full rounded-lg border px-3 py-2"
              />
            </div>
          </div>
        </section>

        {/* Purchase items */}
        <section className="rounded-xl border bg-white p-4 md:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-gray-800">2. Purchase Items</h2>
              <p className="mt-1 text-xs text-gray-500">
                One invoice can contain inventory and direct expenses.
              </p>
            </div>

            <button
              type="button"
              onClick={addItem}
              className="rounded-lg bg-[#8B1E1E] px-4 py-2 text-sm font-medium text-white hover:bg-[#6f1717]"
            >
              + Add Item
            </button>
          </div>

          {items.map((item, index) => (
            <div
              key={index}
              className="space-y-3 rounded-lg border border-gray-200 bg-gray-50 p-3 md:p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="font-medium text-gray-700">Item {index + 1}</p>
                <button
                  type="button"
                  onClick={() => removeItem(index)}
                  disabled={items.length === 1}
                  className="text-sm text-red-600 disabled:opacity-30"
                >
                  Remove
                </button>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-gray-700">
                  Purchase Treatment
                </label>
                <select
                  value={item.item_type}
                  onChange={(e) => changeItemType(index, e.target.value)}
                  className="w-full rounded-lg border bg-white px-3 py-2 md:w-72"
                >
                  <option value="INVENTORY">Inventory — adds to stock</option>
                  <option value="DIRECT_EXPENSE">
                    Direct Expense — no stock added
                  </option>
                </select>
              </div>

              {item.item_type === "INVENTORY" ? (
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Raw Material
                  </label>
                  <select
                    value={item.raw_material_id}
                    onChange={(e) => selectRawMaterial(index, e.target.value)}
                    required
                    className="w-full rounded-lg border bg-white px-3 py-2"
                  >
                    <option value="">Select raw material</option>
                    {meta.rawMaterials.map((material) => (
                      <option key={material.id} value={material.id}>
                        {material.name} ({material.base_unit})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">
                        Expense Description
                      </label>
                      <input
                        value={item.item_name}
                        onChange={(e) =>
                          updateItem(index, "item_name", e.target.value)
                        }
                        placeholder="e.g. Rice for employees"
                        className="w-full rounded-lg border px-3 py-2"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">
                        Expense Category
                      </label>
                      <select
                        value={item.expense_category_id}
                        onChange={(e) =>
                          selectExpenseCategory(index, e.target.value)
                        }
                        className="w-full rounded-lg border bg-white px-3 py-2"
                      >
                        <option value="">Select category</option>
                        {meta.expenseCategories
                          .filter(
                            (category) =>
                              category.expense_type === "DIRECT" ||
                              category.expense_type === "BOTH"
                          )
                          .map((category) => (
                            <option key={category.id} value={category.id}>
                              {category.name}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">
                        Subcategory (Optional)
                      </label>
                      <select
                        value={item.expense_subcategory_id}
                        onChange={(e) =>
                          updateItem(
                            index,
                            "expense_subcategory_id",
                            e.target.value
                          )
                        }
                        disabled={!item.expense_category_id}
                        className="w-full rounded-lg border bg-white px-3 py-2 disabled:bg-gray-100"
                      >
                        <option value="">Select subcategory</option>
                        {(
                          meta.expenseCategories.find(
                            (category) =>
                              String(category.id) ===
                              String(item.expense_category_id)
                          )?.subcategories || []
                        )
                          .filter((subcategory) => subcategory.is_active)
                          .map((subcategory) => (
                            <option key={subcategory.id} value={subcategory.id}>
                              {subcategory.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Quantity
                  </label>
                  <input
                    type="number"
                    min="0.001"
                    step="0.001"
                    value={item.quantity}
                    onChange={(e) =>
                      updateItem(index, "quantity", e.target.value)
                    }
                    placeholder="0"
                    className="w-full rounded-lg border px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Unit
                  </label>
                  <input
                    value={item.unit}
                    onChange={(e) => updateItem(index, "unit", e.target.value)}
                    readOnly={item.item_type === "INVENTORY"}
                    placeholder="kg, litre, pcs"
                    className="w-full rounded-lg border bg-white px-3 py-2 read-only:bg-gray-100"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Rate (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={item.rate}
                    onChange={(e) => updateItem(index, "rate", e.target.value)}
                    placeholder="0.00"
                    className="w-full rounded-lg border px-3 py-2"
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    Enter rate to calculate total.
                  </p>
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Line Total (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={
                      item.pricing_mode === "TOTAL"
                        ? item.line_total
                        : item.quantity && item.rate !== ""
                        ? String(lineTotal(item))
                        : ""
                    }
                    onChange={(e) =>
                      updateItem(index, "line_total", e.target.value)
                    }
                    onBlur={() => {
                      if (
                        item.pricing_mode === "TOTAL" &&
                        item.line_total !== "" &&
                        Number.isFinite(Number(item.line_total))
                      ) {
                        updateItem(
                          index,
                          "line_total",
                          String(Math.round(Number(item.line_total)))
                        );
                      }
                    }}
                    placeholder="Enter total"
                    className="w-full rounded-lg border px-3 py-2 font-semibold"
                  />
                  <p className="mt-1 text-xs text-gray-500">
                    Or enter total to calculate rate. Rounded to nearest ₹1.
                  </p>
                </div>
              </div>

              <input
                value={item.notes}
                onChange={(e) => updateItem(index, "notes", e.target.value)}
                placeholder="Item notes (optional)"
                className="w-full rounded-lg border px-3 py-2 text-sm"
              />
            </div>
          ))}
        </section>

        {/* Payment and summary */}
        <section className="rounded-xl border bg-white p-4 md:p-5 space-y-4">
          <h2 className="font-semibold text-gray-800">
            3. Payment and Summary
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg bg-blue-50 p-3">
              <p className="text-sm text-blue-700">Inventory Total</p>
              <p className="mt-1 text-xl font-bold text-blue-900">
                {formatCurrency(inventoryTotal)}
              </p>
            </div>

            <div className="rounded-lg bg-orange-50 p-3">
              <p className="text-sm text-orange-700">Direct Expense Total</p>
              <p className="mt-1 text-xl font-bold text-orange-900">
                {formatCurrency(expenseTotal)}
              </p>
            </div>

            <div className="rounded-lg bg-gray-100 p-3">
              <p className="text-sm text-gray-600">Grand Total</p>
              <p className="mt-1 text-xl font-bold text-gray-900">
                {formatCurrency(grandTotal)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Amount Paid Now (₹)
              </label>
              <input
                type="number"
                min="0"
                max={grandTotal}
                step="0.01"
                value={initialPayment}
                onChange={(e) => setInitialPayment(e.target.value)}
                placeholder="0.00"
                className="w-full rounded-lg border px-3 py-2"
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Payment Method
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                disabled={paymentAmount <= 0}
                className="w-full rounded-lg border bg-white px-3 py-2 disabled:bg-gray-100"
              >
                {meta.paymentMethods.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Payment Reference (Optional)
              </label>
              <input
                value={paymentReference}
                onChange={(e) => setPaymentReference(e.target.value)}
                disabled={paymentAmount <= 0}
                placeholder="UPI / transaction reference"
                className="w-full rounded-lg border px-3 py-2 disabled:bg-gray-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-between gap-2 border-t pt-4 text-sm">
            <p>
              Amount Paid: <strong>{formatCurrency(paymentAmount)}</strong>
            </p>
            <p>
              Balance Due:{" "}
              <strong className="text-red-700">
                {formatCurrency(balanceDue)}
              </strong>
            </p>
          </div>
          <div className="rounded-lg bg-blue-50 px-4 py-3 text-sm text-blue-800">
            {paymentAmount <= 0
              ? "Payment Status: Pending — no payment recorded yet."
              : balanceDue <= 0
              ? "Payment Status: Paid — purchase amount settled."
              : "Payment Status: Partially Paid — remaining amount is pending."}
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              Purchase Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows="2"
              placeholder="Additional purchase details..."
              className="w-full rounded-lg border px-3 py-2"
            />
          </div>

          <button
            type="submit"
            disabled={saving || loadingMeta || meta.suppliers.length === 0}
            className="w-full rounded-lg bg-[#8B1E1E] px-5 py-3 font-semibold text-white hover:bg-[#6f1717] disabled:opacity-50 sm:w-auto"
          >
            {saving ? "Saving Purchase..." : "Save Purchase"}
          </button>
        </section>
      </form>

      {/* Purchase History */}
      <section className="rounded-xl border bg-white p-4 md:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-gray-800">
              Purchase History
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              Review recorded purchases and outstanding balances
            </p>
          </div>

          <button
            type="button"
            onClick={loadPurchases}
            disabled={loadingHistory}
            className="rounded-lg border px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
          >
            Refresh
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">
              From Date
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full rounded-lg border px-3 py-2"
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
              className="w-full rounded-lg border px-3 py-2"
            />
          </div>
        </div>

        {historyError && (
          <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {historyError}
          </div>
        )}

        {loadingHistory ? (
          <p className="py-6 text-center text-gray-500">Loading purchases...</p>
        ) : purchases.length === 0 ? (
          <p className="py-6 text-center text-gray-500">
            No purchases found for the selected dates.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-gray-600">
                <tr>
                  <th className="whitespace-nowrap px-3 py-3">Purchase No.</th>
                  <th className="whitespace-nowrap px-3 py-3">Date</th>
                  <th className="px-3 py-3">Supplier</th>
                  <th className="whitespace-nowrap px-3 py-3">Items</th>
                  <th className="whitespace-nowrap px-3 py-3">Total</th>
                  <th className="whitespace-nowrap px-3 py-3">Paid</th>
                  <th className="whitespace-nowrap px-3 py-3">Balance</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {purchases.map((purchase) => (
                  <tr key={purchase.id} className="hover:bg-gray-50">
                    <td className="whitespace-nowrap px-3 py-3 font-medium">
                      {purchase.purchase_no}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      {formatDate(purchase.purchase_date)}
                    </td>
                    <td className="px-3 py-3">{purchase.supplier_name}</td>
                    <td className="px-3 py-3">{purchase.item_count}</td>
                    <td className="whitespace-nowrap px-3 py-3 font-semibold">
                      {formatCurrency(purchase.total_amount)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      {formatCurrency(purchase.amount_paid)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      {formatCurrency(
                        Number(purchase.total_amount) -
                          Number(purchase.amount_paid)
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <span className="rounded-full bg-gray-100 px-2 py-1 text-xs font-medium">
                        {purchase.payment_status}
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() => viewPurchase(purchase.id)}
                        className="font-medium text-blue-600 hover:text-blue-800"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Purchase Details */}
      {(loadingDetails || selectedPurchase) && (
        <section className="rounded-xl border bg-white p-4 md:p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-gray-800">
              Purchase Details
            </h2>
            <button
              type="button"
              onClick={closeDetails}
              className="rounded-lg border px-3 py-1.5 text-sm hover:bg-gray-50"
            >
              Close
            </button>
          </div>

          {loadingDetails ? (
            <p className="py-4 text-center text-gray-500">
              Loading purchase details...
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 rounded-lg bg-gray-50 p-3 text-sm sm:grid-cols-3">
                <p>
                  Purchase:{" "}
                  <strong>{selectedPurchase.purchase.purchase_no}</strong>
                </p>
                <p>
                  Supplier:{" "}
                  <strong>{selectedPurchase.purchase.supplier_name}</strong>
                </p>
                <p>
                  Date:{" "}
                  <strong>
                    {formatDate(selectedPurchase.purchase.purchase_date)}
                  </strong>
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-gray-600">
                    <tr>
                      <th className="px-3 py-3">Item</th>
                      <th className="px-3 py-3">Treatment</th>
                      <th className="px-3 py-3">Quantity</th>
                      <th className="px-3 py-3">Rate</th>
                      <th className="px-3 py-3">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {selectedPurchase.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-3">
                          <p className="font-medium">{item.item_name}</p>
                          {item.expense_category && (
                            <p className="text-xs text-gray-500">
                              {item.expense_category}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-3">
                          {item.item_type === "INVENTORY"
                            ? "Inventory"
                            : "Direct Expense"}
                        </td>
                        <td className="px-3 py-3">
                          {item.quantity} {item.unit}
                        </td>
                        <td className="px-3 py-3">
                          {formatCurrency(item.rate)}
                        </td>
                        <td className="px-3 py-3 font-medium">
                          {formatCurrency(item.line_total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="space-y-4">
                <div className="rounded-lg border border-gray-200 p-4 space-y-3">
                  <h3 className="font-semibold text-gray-800">
                    Record New Payment
                  </h3>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">
                        Pending Balance
                      </label>
                      <div className="rounded-lg bg-red-50 px-3 py-2 font-semibold text-red-700">
                        {formatCurrency(
                          Number(selectedPurchase.purchase.total_amount) -
                            Number(selectedPurchase.purchase.amount_paid)
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">
                        Payment Amount (₹)
                      </label>
                      <input
                        type="number"
                        min="0.01"
                        step="0.01"
                        value={newPaymentAmount}
                        onChange={(e) => setNewPaymentAmount(e.target.value)}
                        placeholder="Enter amount"
                        className="w-full rounded-lg border px-3 py-2"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">
                        Payment Date
                      </label>
                      <input
                        type="date"
                        value={newPaymentDate}
                        onChange={(e) => setNewPaymentDate(e.target.value)}
                        className="w-full rounded-lg border px-3 py-2"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">
                        Payment Method
                      </label>
                      <select
                        value={newPaymentMethod}
                        onChange={(e) => setNewPaymentMethod(e.target.value)}
                        className="w-full rounded-lg border bg-white px-3 py-2"
                      >
                        {meta.paymentMethods.map((method) => (
                          <option key={method} value={method}>
                            {method}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">
                        Reference (Optional)
                      </label>
                      <input
                        value={newPaymentReference}
                        onChange={(e) => setNewPaymentReference(e.target.value)}
                        placeholder="Cheque / UPI reference"
                        className="w-full rounded-lg border px-3 py-2"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-sm font-medium text-gray-700">
                        Notes (Optional)
                      </label>
                      <input
                        value={newPaymentNotes}
                        onChange={(e) => setNewPaymentNotes(e.target.value)}
                        placeholder="Payment details"
                        className="w-full rounded-lg border px-3 py-2"
                      />
                    </div>
                  </div>

                  {paymentError && (
                    <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                      {paymentError}
                    </p>
                  )}

                  {paymentSuccess && (
                    <p className="rounded-lg bg-green-50 p-3 text-sm text-green-700">
                      {paymentSuccess}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={handleAddPayment}
                    disabled={
                      savingPayment ||
                      Number(selectedPurchase.purchase.amount_paid) >=
                        Number(selectedPurchase.purchase.total_amount)
                    }
                    className="rounded-lg bg-[#8B1E1E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#6f1717] disabled:opacity-50"
                  >
                    {savingPayment ? "Recording Payment..." : "Record Payment"}
                  </button>
                </div>

                <div>
                  <h3 className="mb-2 font-semibold text-gray-800">
                    Payment History
                  </h3>

                  {selectedPurchase.payments.length === 0 ? (
                    <p className="text-sm text-gray-500">
                      No payments recorded yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-gray-50 text-gray-600">
                          <tr>
                            <th className="px-3 py-2">Date</th>
                            <th className="px-3 py-2">Method</th>
                            <th className="px-3 py-2">Reference</th>
                            <th className="px-3 py-2">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y">
                          {selectedPurchase.payments.map((payment) => (
                            <tr key={payment.id}>
                              <td className="px-3 py-2">
                                {formatDate(payment.payment_date)}
                              </td>
                              <td className="px-3 py-2">
                                {payment.payment_method}
                              </td>
                              <td className="px-3 py-2">
                                {payment.reference_no || "—"}
                              </td>
                              <td className="px-3 py-2 font-medium">
                                {formatCurrency(payment.amount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </section>
      )}
    </div>
  );
}
