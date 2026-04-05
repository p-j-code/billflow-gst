import { useState, useEffect, useRef } from 'react';
import { hsnApi } from '@/api';
import { calcInvoiceTotals, UNITS, GST_RATES } from '@/hooks/useGstCalc';
import {
  Plus, Trash2, Search, Layers, GripVertical,
  Package, Hash, Tag, Percent, Receipt,
} from 'lucide-react';
import clsx from 'clsx';

const fmt = (n) =>
  Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 });

const BLANK_ITEM = {
  description: '', hsnCode: '', lot: '', qty: 1, unit: 'PCS',
  rate: 0, discountPct: 0, taxablePct: 5,
};

// ─── HSN Search Picker ─────────────────────────────────────────────────────────
function HsnPicker({ value, onChange }) {
  const [q, setQ]         = useState(value || '');
  const [results, setRes] = useState([]);
  const [open, setOpen]   = useState(false);
  const ref               = useRef();

  useEffect(() => {
    if (!q || q.length < 2) { setRes([]); return; }
    const t = setTimeout(async () => {
      try {
        const { data } = await hsnApi.search({ q, limit: 8 });
        setRes(data.data.codes);
      } catch {}
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const handle = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, []);

  return (
    <div ref={ref} className="relative flex-1">
      <div className="relative">
        <input
          value={q}
          onChange={e => { setQ(e.target.value); setOpen(true); onChange(e.target.value, null); }}
          onFocus={() => setOpen(true)}
          placeholder="HSN/SAC"
          className="w-full bg-transparent border border-border rounded-md px-2 py-1 text-xs font-mono text-primary
                     placeholder:text-muted focus:outline-none focus:border-amber-500/50 transition-colors"
        />
        <Search size={10} className="absolute right-1.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
      </div>
      {open && results.length > 0 && (
        <div className="absolute top-full left-0 z-50 w-72 bg-card border border-border rounded-xl shadow-modal mt-1 py-1 max-h-48 overflow-y-auto">
          {results.map(r => (
            <div key={r._id} className="px-3 py-2 hover:bg-surface cursor-pointer transition-colors"
              onClick={() => { setQ(r.code); onChange(r.code, r); setOpen(false); }}>
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold text-amber-400 text-xs">{r.code}</span>
                <span className="text-xs text-success font-semibold">{r.gstRate}%</span>
              </div>
              <p className="text-xs text-muted truncate">{r.description}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Single Line Item Row ──────────────────────────────────────────────────────
function LineItemRow({ item, calc, idx, onUpdate, onRemove, showLot, showHsn }) {
  return (
    <div className={clsx(
      'group relative transition-all duration-150',
      'border-b border-border last:border-b-0',
      'hover:bg-surface/30',
    )}>
      {/* ── Row 1: Primary fields ── */}
      <div className="flex items-center gap-2 px-3 pt-2.5 pb-1">
        {/* Index */}
        <div className="w-5 shrink-0 flex items-center justify-center">
          <span className="text-[10px] font-bold text-muted tabular-nums">{idx + 1}</span>
        </div>

        {/* Description — takes most space */}
        <div className="flex-1 min-w-0">
          <input
            value={item.description}
            onChange={e => onUpdate('description', e.target.value)}
            placeholder="Item description *"
            className="w-full bg-transparent border-0 border-b border-transparent hover:border-border focus:border-amber-500/50
                       text-sm text-primary placeholder:text-muted/60 py-1 px-0
                       focus:outline-none transition-colors font-medium"
          />
        </div>

        {/* Qty */}
        <div className="w-16 shrink-0">
          <label className="text-[9px] text-muted font-semibold uppercase tracking-wider block mb-0.5">Qty</label>
          <input
            type="number" value={item.qty} min={0}
            onChange={e => onUpdate('qty', e.target.value)}
            className="w-full bg-surface border border-border rounded-md px-2 py-1 text-xs text-center text-primary
                       focus:outline-none focus:border-amber-500/50 transition-colors tabular-nums font-semibold"
          />
        </div>

        {/* Rate */}
        <div className="w-24 shrink-0">
          <label className="text-[9px] text-muted font-semibold uppercase tracking-wider block mb-0.5">Rate ₹</label>
          <input
            type="number" value={item.rate} min={0}
            onChange={e => onUpdate('rate', e.target.value)}
            className="w-full bg-surface border border-border rounded-md px-2 py-1 text-xs text-right text-primary
                       focus:outline-none focus:border-amber-500/50 transition-colors tabular-nums font-semibold"
          />
        </div>

        {/* Amount */}
        <div className="w-24 shrink-0 text-right pl-1">
          <p className="text-xs font-bold text-primary font-mono tabular-nums">₹{fmt(calc.taxableAmt)}</p>
          {(calc.cgstAmt > 0 || calc.igstAmt > 0) && (
            <p className="text-[9px] text-success/80 font-medium">
              +₹{fmt((calc.cgstAmt || 0) + (calc.sgstAmt || 0) + (calc.igstAmt || 0))} tax
            </p>
          )}
        </div>

        {/* Delete */}
        <button
          onClick={onRemove}
          className="w-6 shrink-0 flex items-center justify-center text-muted hover:text-danger
                     opacity-0 group-hover:opacity-100 transition-all p-0.5 rounded hover:bg-danger/10"
          title="Remove item"
        >
          <Trash2 size={12} />
        </button>
      </div>

      {/* ── Row 2: Secondary / metadata fields ── */}
      <div className="flex items-center gap-3 px-3 pb-2.5 pl-8">
        {/* HSN */}
        {showHsn && (
          <div className="flex items-center gap-1.5 min-w-0" style={{ flex: '0 1 140px' }}>
            <Hash size={10} className="text-muted shrink-0" />
            <HsnPicker
              value={item.hsnCode}
              onChange={(code, hsnData) => {
                onUpdate('hsnCode', code);
                if (hsnData) onUpdate('taxablePct', hsnData.gstRate);
              }}
            />
          </div>
        )}

        {/* LOT */}
        {showLot && (
          <div className="flex items-center gap-1.5" style={{ flex: '0 1 100px' }}>
            <Tag size={10} className="text-muted shrink-0" />
            <input
              value={item.lot}
              onChange={e => onUpdate('lot', e.target.value)}
              placeholder="LOT/Batch"
              className="w-full bg-transparent border border-border rounded-md px-2 py-1 text-xs font-mono text-primary
                         placeholder:text-muted focus:outline-none focus:border-amber-500/50 transition-colors"
            />
          </div>
        )}

        {/* Unit */}
        <div className="flex items-center gap-1.5" style={{ flex: '0 0 80px' }}>
          <Package size={10} className="text-muted shrink-0" />
          <select
            value={item.unit}
            onChange={e => onUpdate('unit', e.target.value)}
            className="w-full bg-transparent border border-border rounded-md px-1.5 py-1 text-xs text-primary
                       focus:outline-none focus:border-amber-500/50 transition-colors cursor-pointer"
          >
            {UNITS.map(u => <option key={u} value={u}>{u}</option>)}
          </select>
        </div>

        {/* Discount % */}
        <div className="flex items-center gap-1" style={{ flex: '0 0 68px' }}>
          <span className="text-[9px] text-muted font-semibold">DISC</span>
          <input
            type="number" value={item.discountPct} min={0} max={100}
            onChange={e => onUpdate('discountPct', e.target.value)}
            className="w-10 bg-transparent border border-border rounded-md px-1.5 py-1 text-xs text-center text-primary
                       focus:outline-none focus:border-amber-500/50 transition-colors tabular-nums"
          />
          <span className="text-[10px] text-muted">%</span>
        </div>

        {/* Tax % */}
        <div className="flex items-center gap-1" style={{ flex: '0 0 72px' }}>
          <span className="text-[9px] text-muted font-semibold">GST</span>
          <select
            value={item.taxablePct}
            onChange={e => onUpdate('taxablePct', Number(e.target.value))}
            className="w-14 bg-transparent border border-border rounded-md px-1 py-1 text-xs text-primary
                       focus:outline-none focus:border-amber-500/50 transition-colors cursor-pointer tabular-nums font-semibold"
          >
            {GST_RATES.map(r => <option key={r} value={r}>{r}%</option>)}
          </select>
        </div>
      </div>
    </div>
  );
}

// ─── Main Export: LineItemsEditor ───────────────────────────────────────────────
export default function LineItemsEditor({ items, onUpdate, taxType, showLot = true, showHsn = true }) {
  const update = (idx, field, val) => {
    const next = items.map((item, i) => i === idx ? { ...item, [field]: val } : item);
    onUpdate(next);
  };
  const addRow = () => onUpdate([...items, { ...BLANK_ITEM }]);
  const removeRow = (idx) => {
    if (items.length <= 1) return;
    onUpdate(items.filter((_, i) => i !== idx));
  };

  const { items: calcedItems } = calcInvoiceTotals(items, taxType);

  return (
    <div>
      {/* Section header */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-surface/50 border-b border-border">
        <div className="flex items-center gap-2">
          <Layers size={14} className="text-amber-500" />
          <span className="font-semibold text-sm text-primary">Line Items</span>
          <span className="inline-flex items-center justify-center w-5 h-5 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[10px] font-bold">
            {items.length}
          </span>
        </div>
        <button
          onClick={addRow}
          className="flex items-center gap-1.5 text-xs font-semibold text-amber-500 hover:text-amber-400
                     bg-amber-500/5 hover:bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1.5 transition-all"
        >
          <Plus size={12} /> Add Item
        </button>
      </div>

      {/* Column hints */}
      <div className="flex items-center gap-2 px-3 py-1.5 border-b border-border/50 bg-surface/30">
        <div className="w-5 shrink-0" />
        <div className="flex-1 min-w-0 text-[9px] font-semibold text-muted uppercase tracking-wider">Description</div>
        <div className="w-16 shrink-0 text-[9px] font-semibold text-muted uppercase tracking-wider text-center">Qty</div>
        <div className="w-24 shrink-0 text-[9px] font-semibold text-muted uppercase tracking-wider text-right">Rate</div>
        <div className="w-24 shrink-0 text-[9px] font-semibold text-muted uppercase tracking-wider text-right">Amount</div>
        <div className="w-6 shrink-0" />
      </div>

      {/* Items */}
      {items.map((item, idx) => (
        <LineItemRow
          key={idx}
          item={item}
          calc={calcedItems[idx] || item}
          idx={idx}
          onUpdate={(field, val) => update(idx, field, val)}
          onRemove={() => removeRow(idx)}
          showLot={showLot}
          showHsn={showHsn}
        />
      ))}

      {/* Add row (bottom) */}
      {items.length > 0 && (
        <button
          onClick={addRow}
          className="w-full flex items-center justify-center gap-2 py-3 text-xs font-medium text-muted
                     hover:text-amber-500 hover:bg-amber-500/5 border-t border-dashed border-border transition-all"
        >
          <Plus size={13} /> Add another item
        </button>
      )}
    </div>
  );
}

export { BLANK_ITEM };
