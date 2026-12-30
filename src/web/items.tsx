import { useMemo, useRef, useState } from "react";
import { formatDecimal, parseDecimal, type Item } from "karobar-core/shared";
import { api, ApiError, Dialog, Field, Form, Loaded, Money, newId, readMoney, useLang, useLoad } from "karobar-core/ui";

type Open = { kind: "edit" | "count"; item: Item } | { kind: "receive"; item: Item; id: string } | { kind: "new" };

function readNumber(data: FormData, name: string): number {
  const n = parseDecimal(String(data.get(name)) || "0", 3);
  if (n === null) throw new Error("Enter a number like 12 or 1.250");
  return n;
}

export function ItemsScreen() {
  const { t } = useLang();
  const items = useLoad<Item[]>("/items?all=1");
  const [search, setSearch] = useState("");
  const [low, setLow] = useState(false);
  const [open, setOpen] = useState<Open>();
  const rows = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    return (items.data ?? []).filter((i) => (!low || isLow(i)) && words.every((w) => `${i.name} ${i.barcode ?? ""}`.toLowerCase().includes(w)));
  }, [items.data, search, low]);
  // Reload on every close: a save may have worked although its answer got lost.
  const close = () => { setOpen(undefined); void items.reload(); };

  return (
    <section>
      <div className="title"><h1>{t("Items")}</h1><button type="button" className="primary" onClick={() => setOpen({ kind: "new" })}>{t("Add item")}</button></div>
      <div className="filters">
        <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} aria-label={t("Find an item")} placeholder={t("Find an item")} />
        <label className="check"><input type="checkbox" checked={low} onChange={(e) => setLow(e.target.checked)} />{t("Running low only")}</label>
      </div>
      <Loaded from={items}>{(all) => rows.length === 0 ? <p className="quiet">{t(all.length === 0 ? "Add your first item to start selling." : "No items match.")}</p> : (
        <div className="scroll"><table className="ledger rows">
          <thead><tr><th>{t("Item")}</th><th className="end">{t("Price")}</th><th className="end">{t("Cost")}</th><th className="end">{t("In stock")}</th><th>{t("Update stock")}</th></tr></thead>
          <tbody>{rows.map((i) => (
            <tr key={i.id}>
              <td><button type="button" className="link" onClick={() => setOpen({ kind: "edit", item: i })}><bdi>{i.name}</bdi></button> {!i.active && <span className="tag">{t("Not sold")}</span>}</td>
              <td className="end"><Money value={i.price} /></td>
              <td className="end"><Money value={i.cost ?? 0} /></td>
              <td className="end"><bdi dir="ltr" className="num">{formatDecimal(i.stock, 3)} {i.unit}</bdi> {isLow(i) && <span className="tag">{t("Low")}</span>}</td>
              <td><div className="pair">
                <button type="button" onClick={() => setOpen({ kind: "receive", item: i, id: newId() })} aria-label={t("Receive {name}", { name: i.name })}>{t("Receive")}</button>
                <button type="button" onClick={() => setOpen({ kind: "count", item: i })} aria-label={t("Count {name}", { name: i.name })}>{t("Count")}</button>
              </div></td>
            </tr>
          ))}</tbody>
        </table></div>
      )}</Loaded>

      {(open?.kind === "new" || open?.kind === "edit") && <ItemForm item={open.kind === "edit" ? open.item : undefined} onClose={close} />}
      {open?.kind === "receive" && (
        <Dialog title={t("Receive {name}", { name: open.item.name })} onClose={close}>
          <Form submit={t("Add to stock")} onSubmit={async (data) => {
            const cost = String(data.get("cost")).trim() ? { cost: readMoney(data, "cost") } : {};
            try {
              await api("POST", `/items/${open.item.id}/stock`, { kind: "receive", id: open.id, qty: readNumber(data, "qty"), reason: data.get("reason"), ...cost });
            } catch (e) {
              if (e instanceof ApiError && e.code === "already_saved") { setOpen({ ...open, id: newId() }); await items.reload(); }
              throw e;
            }
            close();
          }}>
            <Field label={t("Quantity received")} name="qty" inputMode="decimal" required autoFocus dir="ltr" />
            <Field label={t("Cost for one")} name="cost" inputMode="decimal" dir="ltr" placeholder={formatDecimal(open.item.cost ?? 0, 2)} hint={t("Leave empty if the cost has not changed.")} />
            <Field label={t("Supplier or bill number (optional)")} name="reason" maxLength={200} />
          </Form>
        </Dialog>
      )}
      {open?.kind === "count" && (
        <Dialog title={t("Count {name}", { name: open.item.name })} onClose={close}>
          <Form submit={t("Save count")} onSubmit={async (data) => {
            await api("POST", `/items/${open.item.id}/stock`, { kind: "count", stock: readNumber(data, "stock"), reason: data.get("reason") });
            close();
          }}>
            <Field label={t("How many are on the shelf now")} name="stock" inputMode="decimal" required autoFocus dir="ltr" />
            <Field label={t("Reason")} name="reason" required maxLength={200} />
          </Form>
        </Dialog>
      )}
    </section>
  );
}

const isLow = (i: Item) => i.active && i.stock <= i.reorderLevel;

function ItemForm({ item, onClose }: { item: Item | undefined; onClose: () => void }) {
  const { t } = useLang();
  const id = useRef(newId());
  return (
    <Dialog title={t(item ? "Edit item" : "Add item")} onClose={onClose}>
      <Form submit={t("Save")} onSubmit={async (data) => {
        const fields = {
          name: data.get("name"), barcode: data.get("barcode"), unit: data.get("unit"),
          price: readMoney(data, "price"), cost: String(data.get("cost")).trim() ? readMoney(data, "cost") : 0,
          taxRate: readNumber(data, "taxRate"), reorderLevel: readNumber(data, "reorderLevel"),
        };
        if (item) await api("PATCH", `/items/${item.id}`, { ...fields, active: data.has("active") });
        else await api("POST", "/items", { id: id.current, ...fields, stock: readNumber(data, "stock") });
        onClose();
      }}>
        <Field label={t("Name")} name="name" defaultValue={item?.name} required maxLength={120} autoFocus />
        <Field label={t("Barcode (optional)")} name="barcode" defaultValue={item?.barcode ?? ""} maxLength={64} dir="ltr"
          onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }} />
        <div className="pair">
          <Field label={t("Price")} name="price" defaultValue={item && formatDecimal(item.price, 2)} inputMode="decimal" required dir="ltr" />
          <Field label={t("Cost")} name="cost" defaultValue={item && formatDecimal(item.cost ?? 0, 2)} inputMode="decimal" dir="ltr" />
        </div>
        <div className="pair">
          <Field label={t("Sold by")} name="unit" defaultValue={item?.unit ?? "pc"} required maxLength={12} hint={t("pc, kg, litre")} />
          <Field label={t("Tax %")} name="taxRate" defaultValue={item ? formatDecimal(item.taxRate, 3) : "0"} inputMode="decimal" dir="ltr" />
        </div>
        <div className="pair">
          {!item && <Field label={t("In stock now")} name="stock" defaultValue="0" inputMode="decimal" dir="ltr" />}
          <Field label={t("Warn when down to")} name="reorderLevel" defaultValue={item ? formatDecimal(item.reorderLevel, 3) : "0"} inputMode="decimal" dir="ltr" />
        </div>
        {item && <label className="check"><input type="checkbox" name="active" defaultChecked={item.active} />{t("Still sold")}</label>}
      </Form>
    </Dialog>
  );
}
