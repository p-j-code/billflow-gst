import { useState, useEffect, useCallback, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { createInvoice } from "@/store/slices/invoiceSlice";
import { selectActiveBusiness } from "@/store/slices/businessSlice";
import { partyApi } from "@/api";
import InvoicePreview from "@/components/invoice/InvoicePreview";
import LineItemsEditor, {
  BLANK_ITEM,
} from "@/components/invoice/LineItemsEditor";
import { FormField, Input, Select, Spinner } from "@/components/ui";
import { calcInvoiceTotals, UNITS, GST_RATES } from "@/hooks/useGstCalc";
import {
  Plus,
  Trash2,
  Search,
  ChevronDown,
  ChevronUp,
  Layers,
  Eye,
  Save,
  ArrowLeft,
  Zap,
} from "lucide-react";
import clsx from "clsx";
import toast from "react-hot-toast";

function today() {
  return new Date().toISOString().slice(0, 10);
}
function daysFrom(d, n) {
  const dt = new Date(d);
  dt.setDate(dt.getDate() + n);
  return dt.toISOString().slice(0, 10);
}
function fmt(n) {
  return Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 });
}

// ─── Party Selector ───────────────────────────────────────────────────────────
function PartySelector({ value, onChange, type }) {
  const [q, setQ] = useState("");
  const [results, setRes] = useState([]);
  const [open, setOpen] = useState(false);
  const [selected, setSel] = useState(value);
  const ref = useRef();

  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const params = { limit: 8, search: q };
        if (type !== "all")
          params.type = type === "purchase" ? "supplier" : "customer";
        const { data } = await partyApi.list(params);
        setRes(data.data.parties);
      } catch {}
    }, 200);
    return () => clearTimeout(t);
  }, [q, type]);

  useEffect(() => {
    const h = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  const select = (party) => {
    setSel(party);
    onChange(party);
    setOpen(false);
    setQ("");
  };

  return (
    <div ref={ref} className="relative">
      <div
        className="input-field flex items-center gap-2 cursor-pointer min-h-[40px]"
        onClick={() => setOpen((o) => !o)}
      >
        {selected ? (
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-primary text-sm truncate">
              {selected.name}
            </p>
            <p className="text-xs text-muted truncate">
              {selected.gstin || "Unregistered"} ·{" "}
              {selected.address?.state || ""}
            </p>
          </div>
        ) : (
          <span className="text-muted text-sm flex-1">Select party...</span>
        )}
        <ChevronDown size={14} className="text-muted shrink-0" />
      </div>

      {open && (
        <div className="absolute top-full left-0 right-0 z-50 bg-card border border-border rounded-xl shadow-modal mt-1">
          <div className="p-2 border-b border-border">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              autoFocus
              placeholder="Search party name, GSTIN..."
              className="input-field text-sm"
            />
          </div>
          <div className="max-h-52 overflow-y-auto py-1">
            {results.length === 0 ? (
              <p className="text-center text-xs text-muted py-4">
                No parties found
              </p>
            ) : (
              results.map((p) => (
                <div
                  key={p._id}
                  onClick={() => select(p)}
                  className="px-3 py-2.5 hover:bg-surface cursor-pointer flex items-center gap-3"
                >
                  <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 font-bold text-xs shrink-0">
                    {p.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-sm text-primary truncate">
                      {p.name}
                    </p>
                    <p className="text-xs text-muted">
                      {p.gstin || "Unregistered"} · {p.address?.state || ""}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Totals Summary Bar ───────────────────────────────────────────────────────
function TotalsBar({ totals, taxType }) {
  const t = totals || {};
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 bg-surface border-t border-border">
      <div>
        <p className="text-xs text-muted mb-0.5">Taxable</p>
        <p className="font-mono font-bold text-sm text-primary">
          ₹{fmt(t.taxableValue)}
        </p>
      </div>
      {taxType === "intra" ? (
        <>
          <div>
            <p className="text-xs text-muted mb-0.5">CGST</p>
            <p className="font-mono font-bold text-sm text-info">
              ₹{fmt(t.totalCgst)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted mb-0.5">SGST</p>
            <p className="font-mono font-bold text-sm text-info">
              ₹{fmt(t.totalSgst)}
            </p>
          </div>
        </>
      ) : (
        <div>
          <p className="text-xs text-muted mb-0.5">IGST</p>
          <p className="font-mono font-bold text-sm text-amber-400">
            ₹{fmt(t.totalIgst)}
          </p>
        </div>
      )}
      <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-1.5">
        <p className="text-xs text-amber-500 mb-0.5 font-semibold">
          Grand Total
        </p>
        <p className="font-mono font-bold text-lg text-amber-400">
          ₹{(t.grandTotal || 0).toLocaleString("en-IN")}
        </p>
      </div>
    </div>
  );
}

// ─── Main Invoice Create Page ─────────────────────────────────────────────────
export default function InvoiceCreatePage() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const activeBiz = useSelector(selectActiveBusiness);
  const saving = useSelector((s) => s.invoice?.saving);

  const [invoiceType, setInvoiceType] = useState("sale");
  const [party, setParty] = useState(null);
  const [invoiceDate, setInvoiceDate] = useState(today());
  const [dueDate, setDueDate] = useState(daysFrom(today(), 30));
  const [transport, setTransport] = useState("");
  const [vehicleNo, setVehicleNo] = useState("");
  const [poNumber, setPoNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [items, setItems] = useState([{ ...BLANK_ITEM }]);
  const [taxType, setTaxType] = useState("intra");
  const [theme, setTheme] = useState(() => {
    // Auto-select the business's default custom theme, else fall back to 'traditional'
    const saved = activeBiz?.invoiceThemes || [];
    const def = saved.find((t) => t.isDefault);
    return def ? def.id : "traditional";
  });
  const [invDiscPct, setInvDiscPct] = useState(0);
  const [previewFull, setPreviewFull] = useState(false);

  // Resolved theme config (for preview)
  const customThemes = activeBiz?.invoiceThemes || [];
  const resolvedTheme = customThemes.find((t) => t.id === theme) || null;

  // Live calculated totals
  const { items: calcedItems, totals } = calcInvoiceTotals(
    items,
    taxType,
    Number(invDiscPct),
  );

  // Auto-determine tax type when party changes
  useEffect(() => {
    if (!party || !activeBiz) return;
    const bizCode =
      activeBiz.address?.stateCode ||
      (activeBiz.gstin ? activeBiz.gstin.slice(0, 2) : "");
    const partyCode =
      party.address?.stateCode || (party.gstin ? party.gstin.slice(0, 2) : "");
    if (bizCode && partyCode) {
      const auto = bizCode === partyCode ? "intra" : "inter";
      setTaxType(auto);
      if (bizCode !== partyCode)
        toast(`GST set to IGST — inter-state transaction`, { icon: "⚡" });
    }
  }, [party, activeBiz]);

  const partySnapshot = party
    ? {
        name: party.name,
        gstin: party.gstin || "",
        address: [
          party.address?.line1,
          party.address?.line2,
          party.address?.city,
          party.address?.pincode,
        ]
          .filter(Boolean)
          .join(", "),
        state: party.address?.state || (party.gstin ? "" : ""),
        stateCode:
          party.address?.stateCode ||
          (party.gstin ? party.gstin.slice(0, 2) : ""),
        mobile: party.mobile || "",
        email: party.email || "",
      }
    : null;

  const handleSave = async (status = "draft") => {
    if (!party) {
      toast.error("Please select a party");
      return;
    }
    if (items.some((i) => !i.description)) {
      toast.error("All items need a description");
      return;
    }

    const payload = {
      partyId: party._id,
      invoiceType,
      invoiceDate,
      dueDate,
      transport,
      vehicleNo,
      poNumber,
      notes,
      taxType,
      // If a custom theme is selected, store its base template for PDF rendering
      // and the theme ID so we can re-resolve colours later
      pdfTheme: resolvedTheme ? resolvedTheme.baseTemplate : theme,
      pdfThemeId: resolvedTheme ? resolvedTheme.id : null,
      pdfThemeConfig: resolvedTheme || null,
      invoiceDiscountPct: Number(invDiscPct),
      items: items.map((i) => ({
        description: i.description,
        hsnCode: i.hsnCode,
        lot: i.lot,
        qty: Number(i.qty),
        unit: i.unit,
        rate: Number(i.rate),
        discountPct: Number(i.discountPct),
        taxablePct: Number(i.taxablePct),
      })),
    };

    const result = await dispatch(createInvoice(payload));
    if (!result.error) navigate("/invoices");
  };

  return (
    <div className="flex h-screen overflow-hidden">
      {/* ── LEFT PANEL: Form ── */}
      <div
        className={clsx(
          "flex flex-col border-r border-border transition-all duration-300 overflow-hidden",
          previewFull ? "w-0" : "w-[55%]",
        )}
      >
        {/* Form header */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-border bg-surface shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/invoices")}
              className="btn-ghost p-1.5 text-muted"
            >
              <ArrowLeft size={16} />
            </button>
            <h1 className="font-display font-bold text-base text-primary">
              New Invoice
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPreviewFull((f) => !f)}
              className="btn-secondary text-xs flex items-center gap-1.5 py-2"
            >
              <Eye size={13} /> {previewFull ? "Show Form" : "Full Preview"}
            </button>
            <button
              onClick={() => handleSave("draft")}
              disabled={saving}
              className="btn-secondary text-xs flex items-center gap-1.5 py-2"
            >
              {saving ? <Spinner size={12} /> : <Save size={12} />} Draft
            </button>
            <button
              onClick={() => handleSave("sent")}
              disabled={saving}
              className="btn-primary text-xs flex items-center gap-1.5 py-2"
            >
              {saving ? <Spinner size={12} /> : <Zap size={12} />} Save & Send
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Invoice type + meta */}
          <div className="p-4 border-b border-border space-y-3">
            {/* Type selector */}
            <div className="flex gap-1 bg-surface border border-border rounded-lg p-1">
              {[
                ["sale", "Tax Invoice"],
                ["purchase", "Purchase"],
                ["credit_note", "Credit Note"],
                ["proforma", "Proforma"],
              ].map(([v, l]) => (
                <button
                  key={v}
                  onClick={() => setInvoiceType(v)}
                  className={clsx(
                    "flex-1 py-1.5 text-xs font-semibold rounded-md transition-all",
                    invoiceType === v
                      ? "bg-amber-500 text-canvas"
                      : "text-secondary hover:text-primary",
                  )}
                >
                  {l}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <FormField label="Invoice Date">
                <Input
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => {
                    setInvoiceDate(e.target.value);
                    setDueDate(daysFrom(e.target.value, 30));
                  }}
                />
              </FormField>
              <FormField label="Due Date">
                <Input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <FormField label="Transport / Narration">
                <Input
                  value={transport}
                  onChange={(e) => setTransport(e.target.value)}
                  placeholder="Job Work on Fabric"
                />
              </FormField>
              <FormField label="Vehicle No.">
                <Input
                  value={vehicleNo}
                  onChange={(e) => setVehicleNo(e.target.value)}
                  placeholder="MH04AB1234"
                />
              </FormField>
              <FormField label="PO / Ref. No.">
                <Input
                  value={poNumber}
                  onChange={(e) => setPoNumber(e.target.value)}
                  placeholder="PO-001"
                />
              </FormField>
            </div>
          </div>

          {/* Party */}
          <div className="p-4 border-b border-border">
            <div className="flex items-center justify-between mb-2">
              <label className="label mb-0">
                {invoiceType === "purchase" ? "Supplier" : "Customer"} *
              </label>
              <div className="flex items-center gap-2">
                <label className="label mb-0 mr-1">Tax Type</label>
                <div className="flex gap-1 bg-surface border border-border rounded-lg p-0.5">
                  {[
                    ["intra", "SGST+CGST"],
                    ["inter", "IGST"],
                  ].map(([v, l]) => (
                    <button
                      key={v}
                      onClick={() => setTaxType(v)}
                      className={clsx(
                        "px-2.5 py-1 text-xs font-semibold rounded-md transition-all",
                        taxType === v
                          ? "bg-amber-500 text-canvas"
                          : "text-secondary",
                      )}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <PartySelector
              value={party}
              onChange={setParty}
              type={invoiceType}
            />
          </div>

          {/* Theme selector */}
          <div className="flex items-center gap-2 px-4 py-2 border-b border-border bg-surface/30">
            <label className="text-xs text-muted font-semibold">Theme:</label>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              className="input-field py-1.5 text-xs w-44"
            >
              <optgroup label="Built-in">
                <option value="traditional">📄 Traditional</option>
                <option value="modern">✨ Modern</option>
              </optgroup>
              {customThemes.length > 0 && (
                <optgroup label="Custom Themes">
                  {customThemes.map((t) => (
                    <option key={t.id} value={t.id}>
                      🎨 {t.name}
                      {t.isDefault ? " ★" : ""}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          {/* Line Items */}
          <div className="border-b border-border">
            <LineItemsEditor
              items={items}
              onUpdate={setItems}
              taxType={taxType}
              showLot={activeBiz?.invoiceSettings?.showLotBatch !== false}
              showHsn={activeBiz?.invoiceSettings?.showHsnOnInvoice !== false}
            />
          </div>

          {/* Invoice-level discount + notes */}
          <div className="p-4 grid grid-cols-2 gap-4">
            <FormField
              label="Invoice Discount %"
              hint="Applied on taxable value after item discounts"
            >
              <Input
                type="number"
                value={invDiscPct}
                min={0}
                max={100}
                onChange={(e) => setInvDiscPct(e.target.value)}
                placeholder="0"
              />
            </FormField>
            <FormField label="Notes">
              <Input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Thank you for your business!"
              />
            </FormField>
          </div>

          {/* Totals bar */}
          <TotalsBar totals={totals} taxType={taxType} />
        </div>
      </div>

      {/* ── RIGHT PANEL: Live Preview ── */}
      <div
        className={clsx(
          "flex flex-col transition-all duration-300 relative",
          previewFull ? "flex-1" : "w-[45%]",
        )}
      >
        {/* Floating escape hatch — visible only in full-preview mode */}
        {previewFull && (
          <button
            onClick={() => setPreviewFull(false)}
            className="absolute top-3 left-3 z-20 btn-secondary text-xs flex items-center gap-1.5 py-2 shadow-lg"
          >
            <ArrowLeft size={13} /> Back to Form
          </button>
        )}
        <InvoicePreview
          invoice={{
            invoiceType,
            invoiceDate,
            dueDate,
            transport,
            vehicleNo,
            poNumber,
            notes,
            status: "draft",
          }}
          invoiceNo="Preview"
          business={activeBiz}
          items={calcedItems}
          totals={totals}
          party={partySnapshot}
          taxType={taxType}
          theme={resolvedTheme?.baseTemplate || theme}
          themeConfig={resolvedTheme}
        />
      </div>
    </div>
  );
}
