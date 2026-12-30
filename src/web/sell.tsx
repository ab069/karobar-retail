import { useEffect, useMemo, useRef, useState } from "react";
import {
  can, discountNeedsManager, formatDecimal, MAX_QTY, parseDecimal, paymentMethods, priceCart,
  type Item, type Me, type PaymentMethod, type Sale, type Shift,
} from "karobar-core/shared";
import {
  api, ApiError, Dialog, Field, Form, Loaded, Money, newId, Receipt, useLang, useLoad, useSettings, useToast,
} from "karobar-core/ui";

interface Line { item: Item; qty: number; typed: string }
const SHOWN = 60;

export function SellScreen({ me }: { me: Me }) {
  const shift = useLoad<{ shift: Shift | null }>("/shift");
  return <Loaded from={shift}>{({ shift: open }) => open ? <Till me={me} /> : <OpenFirst onOpen={shift.reload} />}</Loaded>;
}

/** Selling needs an open drawer, so offer to open it right here. */
function OpenFirst({ onOpen }: { onOpen: () => Promise<void> }) {
  const { t } = useLang();
  return (
    <section className="narrow">
      <h1>{t("Your drawer is closed")}</h1>
      <p>{t("Count the cash you are starting with, then open the drawer to begin selling.")}</p>
      <Form submit={t("Open drawer")} onSubmit={async (data) => {
        const openingFloat = parseDecimal(String(data.get("float")), 2);
        if (openingFloat === null) throw new Error("Enter an amount like 1250 or 1250.50");
        // Reload even after an error: the drawer may have opened although the answer got lost.
        await api("POST", "/shift/open", { openingFloat }).finally(onOpen);
      }}>
        <Field label={t("Starting cash")} name="float" inputMode="decimal" required autoFocus dir="ltr" />
      </Form>
    </section>
  );
}

function Till({ me }: { me: Me }) {
  const { t } = useLang();
  const toast = useToast();
  const { settings, reload: reloadSettings } = useSettings();
  const items = useLoad<Item[]>("/items");
  const [lines, setLines] = useState<Line[]>([]);
  const [search, setSearch] = useState("");
  const [discountText, setDiscountText] = useState("");
  const [paying, setPaying] = useState(false);
  const [done, setDone] = useState<{ sale: Sale; earlier: boolean }>();
  const saleId = useRef(newId());
  /** True once a payment was sent and no clear answer came back, so this bill may already be saved. */
  const unsure = useRef(false);
  const searchBox = useRef<HTMLInputElement>(null);

  // Prices can change while a bill is open; always show the latest the server sent.
  const current = useMemo(() => {
    const byId = new Map(items.data?.map((i) => [i.id, i]));
    return lines.map((l) => ({ ...l, item: byId.get(l.item.id) ?? l.item }));
  }, [lines, items.data]);

  const found = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    return (items.data ?? []).filter((i) => {
      const text = `${i.name} ${i.barcode ?? ""}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
  }, [items.data, search]);

  const discount = discountText.trim() === "" ? 0 : parseDecimal(discountText, 2);
  const cart = current.map((l) => ({ price: l.item.price, qty: l.qty, taxRate: l.item.taxRate }));
  const price = (off: number) => {
    try { return priceCart(cart, off, settings.pricesIncludeTax); } catch { return undefined; }
  };
  const subtotal = price(0)?.subtotal ?? 0;
  const discountProblem = discount === null || discount > subtotal ? "Enter a discount no larger than the bill"
    : discountNeedsManager(discount, subtotal) && !can(me.role, "sales.discount") ? "A discount this large needs a manager" : null;
  const fits = price(discountProblem ? 0 : discount!);
  const priced = fits ?? { ...priceCart([], 0, true), lines: cart.map(() => ({ subtotal: 0 })) };
  const problem = fits ? discountProblem : "This bill is too large. Check the quantities.";
  const ready = current.length > 0 && !problem && current.every((l) => l.qty > 0);

  const add = (item: Item) => {
    setLines((now) => now.some((l) => l.item.id === item.id)
      ? now.map((l) => (l.item.id === item.id ? { ...l, qty: l.qty + 1000, typed: formatDecimal(l.qty + 1000, 3) } : l))
      : [...now, { item, qty: 1000, typed: "1" }]);
    setSearch("");
  };
  // A barcode scanned into this box reads as a huge number: show it as a mistake, don't try to price it.
  const setQty = (id: string, typed: string) => {
    const typedQty = parseDecimal(typed, 3) ?? 0;
    const qty = typedQty > MAX_QTY ? 0 : typedQty;
    setLines((now) => now.map((l) => (l.item.id === id ? { ...l, typed, qty } : l)));
  };

  // A scanner types the barcode and presses Enter.
  const enter = () => {
    const text = search.trim();
    if (!text) return;
    const exact = items.data?.find((i) => i.barcode === text);
    if (exact) add(exact);
    else if (found.length === 1) add(found[0]!);
    else if (found.length === 0) { toast(t("Nothing matches {text}", { text })); searchBox.current?.select(); }
  };

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (paying || done) return;
      if (e.key === "F2") { e.preventDefault(); searchBox.current?.focus(); searchBox.current?.select(); }
      if (e.key === "F9" && ready) { e.preventDefault(); setPaying(true); }
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, [paying, done, ready]);

  const startOver = () => {
    saleId.current = newId();
    unsure.current = false;
    setLines([]);
    setDiscountText("");
    searchBox.current?.focus();
  };
  const finish = (sale: Sale, earlier: boolean) => {
    setPaying(false);
    setDone({ sale, earlier });
    startOver();
    void items.reload();
  };
  const clear = async () => {
    if (unsure.current) {
      try {
        finish(await api<Sale>("GET", `/sales/${saleId.current}`), true);
        return;
      } catch (e) {
        if (!(e instanceof ApiError && e.status === 404)) { toast(t((e as Error).message)); return; }
      }
    }
    startOver();
  };

  return (
    <div className="till">
      <section className="shelf" aria-label={t("Items")}>
        <input ref={searchBox} type="search" className="search" autoFocus autoComplete="off" value={search}
          aria-label={t("Scan a barcode or type a name")} placeholder={`${t("Scan a barcode or type a name")} (F2)`}
          onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); enter(); } }} />
        <Loaded from={items}>{(all) => all.length === 0 ? (
          <p className="quiet">{t(can(me.role, "items.write") ? "No items yet. Add what you sell on the Items page." : "No items yet. Ask a manager to add them.")}</p>
        ) : found.length === 0 ? <p className="quiet">{t("Nothing matches {text}", { text: search })}</p> : (
          <>
            <ul className="goods">{found.slice(0, SHOWN).map((i) => (
              <li key={i.id}><button type="button" onClick={() => add(i)}>
                <bdi>{i.name}</bdi>
                <span><bdi dir="ltr"><Money value={i.price} /> <small>/ {i.unit}</small></bdi></span>
              </button></li>
            ))}</ul>
            {found.length > SHOWN && <p className="quiet">{t("Showing {n} of {all}. Type to find the rest.", { n: SHOWN, all: found.length })}</p>}
          </>
        )}</Loaded>
      </section>

      <section className="bill ledger" aria-label={t("Bill")}>
        {current.length === 0 ? <p className="quiet empty">{t("The bill is empty. Scan or pick an item to start.")}</p> : (
          <ul className="lines">{current.map((l, i) => (
            <li key={l.item.id}>
              <input dir="ltr" inputMode="decimal" className="num" value={l.typed} aria-label={t("Quantity of {name}", { name: l.item.name })}
                aria-invalid={l.qty === 0} onChange={(e) => setQty(l.item.id, e.target.value)} onFocus={(e) => e.target.select()} />
              <span className="what"><bdi>{l.item.name}</bdi><small><bdi dir="ltr" className="num">{formatDecimal(l.item.price, 2)} / {l.item.unit}</bdi></small></span>
              <Money value={priced.lines[i]!.subtotal} />
              <button type="button" className="plain" aria-label={t("Remove {name}", { name: l.item.name })}
                onClick={() => setLines((now) => now.filter((x) => x.item.id !== l.item.id))}>×</button>
            </li>
          ))}</ul>
        )}
        <div className="sum">
          <dl>
            {(priced.discount > 0 || priced.tax > 0) && <div><dt>{t("Subtotal")}</dt><dd><Money value={priced.subtotal} /></dd></div>}
            <div>
              <dt><label htmlFor="discount">{t("Discount")}</label></dt>
              <dd><input id="discount" dir="ltr" inputMode="decimal" className="num" placeholder="0" value={discountText} disabled={current.length === 0}
                aria-invalid={!!discountProblem} aria-describedby="discount-problem" onChange={(e) => setDiscountText(e.target.value)} /></dd>
            </div>
            {priced.tax > 0 && <div><dt>{t(settings.pricesIncludeTax ? "Tax included" : "Tax")}</dt><dd><Money value={priced.tax} /></dd></div>}
            <div className="total"><dt>{t("Total")}</dt><dd aria-live="polite"><Money value={priced.total} /></dd></div>
          </dl>
          <p id="discount-problem" className="short" role="alert">{current.length > 0 && problem && t(problem)}</p>
          <button type="button" className="pay" disabled={!ready} onClick={() => setPaying(true)}>{t("Take payment")} (F9)</button>
          {current.length > 0 && <button type="button" className="plain" onClick={() => void clear()}>{t("Clear bill")}</button>}
        </div>
      </section>

      {paying && (
        <Pay total={priced.total} onClose={() => { setPaying(false); searchBox.current?.focus(); }} onPay={async (payments) => {
          try {
            finish(await api<Sale>("POST", "/sales", {
              id: saleId.current, lines: current.map((l) => ({ itemId: l.item.id, qty: l.qty })),
              discount: priced.discount, expectedTotal: priced.total, payments,
            }), false);
          } catch (e) {
            if (!(e instanceof ApiError)) throw e;
            if (e.code === "id_reused") {
              // The first try was saved after all, and the bill was changed since. Show what was really charged.
              finish(await api<Sale>("GET", `/sales/${saleId.current}`), true);
              return;
            }
            if (e.status === 0 || e.status >= 500) unsure.current = true;
            if (e.code === "price_changed" || e.code === "item_gone") await Promise.all([items.reload(), reloadSettings()]);
            throw e;
          }
        }} />
      )}
      {done && (
        <Dialog title={t("Payment taken")} onClose={() => { setDone(undefined); searchBox.current?.focus(); }}>
          {done.earlier && <p className="verdict short">{t("This was already saved on the first try. Changes made after that are not in it.")}</p>}
          <ChangeDue sale={done.sale} />
          <Receipt sale={done.sale} />
        </Dialog>
      )}
    </div>
  );
}

function ChangeDue({ sale }: { sale: Sale }) {
  const { t } = useLang();
  const change = sale.payments.reduce((n, p) => n + p.tendered - p.amount, 0);
  return <p className="verdict">{change > 0 ? <>{t("Give change")} <Money value={change} /></> : t("No change to give")}</p>;
}

function Pay({ total, onClose, onPay }: {
  total: number; onClose: () => void; onPay: (payments: { method: PaymentMethod; tendered: number; reference: string }[]) => Promise<void>;
}) {
  const { t } = useLang();
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const [cash, setCash] = useState("");
  const [part, setPart] = useState("");
  const [reference, setReference] = useState("");

  const electronic = method === "cash" ? 0 : part.trim() === "" ? total : parseDecimal(part, 2);
  const cashDue = electronic === null ? total : total - electronic;
  const given = cash.trim() === "" ? cashDue : parseDecimal(cash, 2);

  return (
    <Dialog title={t("Take payment")} onClose={onClose}>
      <p className="due"><span>{t("To pay")}</span> <Money value={total} /></p>
      <Form submit={t("Finish sale")} onSubmit={async () => {
        if (electronic === null || given === null) throw new Error("Enter an amount like 1250 or 1250.50");
        if (cashDue < 0) throw new Error("Card and wallet payments are more than the total");
        if (given < cashDue) throw new Error("The payment does not cover the total");
        const payments = [];
        if (electronic > 0) payments.push({ method, tendered: electronic, reference });
        if (cashDue > 0) payments.push({ method: "cash" as const, tendered: given, reference: "" });
        await onPay(payments);
      }}>
        <fieldset className="choices">
          <legend>{t("Paying by")}</legend>
          {paymentMethods.map((m) => (
            <label key={m}><input type="radio" name="method" checked={method === m} autoFocus={m === "cash"} onChange={() => setMethod(m)} />{t(m)}</label>
          ))}
        </fieldset>
        {method !== "cash" && (
          <>
            <Field label={t("Amount paid by {method}", { method: t(method) })} inputMode="decimal" dir="ltr" value={part} placeholder={formatDecimal(total, 2)}
              hint={t("Leave empty for the full amount. Anything less is paid in cash.")} onChange={(e) => setPart(e.target.value)} />
            <Field label={t("Slip number (optional)")} dir="ltr" maxLength={80} value={reference} onChange={(e) => setReference(e.target.value)} />
          </>
        )}
        {cashDue > 0 && (
          <Field label={t("Cash received")} inputMode="decimal" dir="ltr" value={cash} placeholder={formatDecimal(cashDue, 2)}
            hint={t("Leave empty if the customer gave the exact amount.")} onChange={(e) => setCash(e.target.value)} />
        )}
        {given !== null && given > cashDue && cashDue > 0 && <p className="verdict">{t("Give change")} <Money value={given - cashDue} /></p>}
      </Form>
    </Dialog>
  );
}
