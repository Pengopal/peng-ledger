import React, { useState } from "react";
import {
  ChevronRight,
  FileText,
  PenLine,
  Plus,
  RefreshCw,
  Share2,
  Trash2,
} from "lucide-react";
import {
  AccountPicks,
  Breakdown,
  Change,
  Period,
  accountText,
  everyText,
  leftText,
} from "./expenses";
import { categoryOf } from "./categories";
import {
  dayText,
  eligible,
  figures,
  inside,
  isLeft,
  money,
  monthOf,
  previous,
  spanName,
} from "./spending";
import { sharePdf } from "./services";
import { ask } from "./sheet";

const saveReports = (d, reports) => ({ ...d, money: { ...d.money, reports } });
const madeOn = (r) => dayText(new Date(r.made).toLocaleDateString("sv"));
/** Keeps names and colours too, so an old report still reads the same. */
function freeze(ctx, view) {
  const { d, spent, today, rate } = ctx,
    f = figures(d, spent, view, today, rate);
  return JSON.parse(
    JSON.stringify({
      made: Date.now(),
      base: d.base,
      type: view.type,
      from: view.from,
      to: view.to,
      ids: view.ids,
      once: view.once,
      off: view.off || null,
      accounts: view.ids ? [accountText(d, view.ids)] : [],
      figures: {
        ...f,
        cats: f.cats.map((c) => {
          const { name, color, icon } = categoryOf(d, c.id);
          return { ...c, name, color, icon };
        }),
        off: f.off.map((c) => {
          const { name, color, icon } = categoryOf(d, c.id);
          return { ...c, name, color, icon };
        }),
      },
    }),
  );
}
const options = async (r, ctx, done) => {
  if (
    await ask({
      title: "Delete " + r.name + "?",
      text: "Your payments and categories stay as they are.",
      action: "Delete",
      danger: true,
    })
  ) {
    done?.();
    ctx.change((d) =>
      saveReports(
        d,
        money(d).reports.filter((v) => v.id !== r.id),
      ),
    );
    ctx.toast("Report deleted");
  }
};
function List({ ctx }) {
  const { d, open, show, fmt } = ctx,
    list = [...(money(d).reports || [])].sort((a, b) => b.made - a.made);
  return (
    <>
      <h2>Reports</h2>
      <button className="add" onClick={() => open({ kind: "x-new" })}>
        <Plus /> New report
      </button>
      {!list.length && (
        <p>
          Save a month, a year or any dates as a report, and open it again here.
        </p>
      )}
      {list.length > 0 && (
        <section>
          {list.map((r) => (
            <div className="entry" key={r.id}>
              <button
                className="grow row"
                onClick={() => open({ kind: "x-report", rid: r.id })}
              >
                <FileText />
                <div className="grow">
                  {r.name}
                  <small>
                    {spanName(r)} · {r.accounts[0] || "All accounts & cash"}
                  </small>
                </div>
                <span className="right">
                  {r.base === d.base
                    ? show(r.figures.total)
                    : fmt(Math.round(r.figures.total), r.base)}
                </span>
              </button>
              <button
                aria-label={"Delete " + r.name}
                className="bin"
                onClick={() => options(r, ctx)}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
function New({ ctx }) {
  const { d, spent, today, change, go, back } = ctx,
    [view, setView] = useState({ ...ctx.view, once: true, off: null }),
    [name, setName] = useState(null),
    label = name ?? spanName(view);
  function save(e) {
    e.preventDefault();
    const report = {
      id: "report-" + crypto.randomUUID(),
      name: label.trim() || spanName(view),
      ...freeze(ctx, view),
    };
    change((d) => saveReports(d, [...(money(d).reports || []), report]));
    // Going back from the new report leads to the list.
    go({
      kind: "x-report",
      rid: report.id,
      previous: ctx.modal.previous,
    });
  }
  return (
    <form onSubmit={save}>
      <h2>New report</h2>
      <Period {...{ view, setView, today }} />
      <label>
        Name
        <input
          maxLength={60}
          value={label}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <h4>Accounts & cash</h4>
      <AccountPicks
        {...{ d, spent }}
        ids={view.ids}
        set={(ids) => setView({ ...view, ids })}
      />
      <section>
        <label className="entry">
          <div className="grow">
            Include one-time costs in the total
            <small>They are always listed separately too</small>
          </div>
          <input
            type="checkbox"
            checked={view.once}
            onChange={() => setView({ ...view, once: !view.once })}
          />
        </label>
      </section>
      <button className="primary">Make report</button>
      <button type="button" onClick={back}>
        Cancel
      </button>
    </form>
  );
}
function Report({ modal, ctx }) {
  const { d, back, change, toast, fmt, today, money: plain } = ctx,
    r = money(d).reports?.find((v) => v.id === modal.rid),
    [busy, setBusy] = useState(false);
  if (!r) return <p>This report was deleted.</p>;
  const f = r.figures,
    high = Math.max(...f.months.map((m) => m.total), 1),
    show = (v) => fmt(Math.abs(v) >= 100 ? Math.round(v) : v, r.base),
    set = (part) =>
      change((d) =>
        saveReports(
          d,
          money(d).reports.map((v) => (v.id === r.id ? { ...v, ...part } : v)),
        ),
      ),
    // Compared as it was on the day the report was made.
    asOf = new Date(r.made).toLocaleDateString("sv"),
    off = { cats: r.off?.cats || [], pays: r.off?.pays || [] },
    flip = (list, id) =>
      list.includes(id) ? list.filter((v) => v !== id) : [...list, id];
  /** Changes what counts. The totals are worked out again from the payments. */
  async function recount(part) {
    const now = freeze(ctx, r).figures,
      moved = Math.abs(now.total - f.total) > 0.02 * Math.abs(f.total) + 1;
    if (
      (r.base !== d.base || moved || now.n !== f.n) &&
      !(await ask({
        title: "Update this report?",
        text: "Payments changed since it was made. Changing what counts also updates its figures.",
        action: "Update",
      }))
    )
      return;
    set(freeze(ctx, { ...r, ...part }));
  }
  const without = leftText(f, d, show);
  /** A category's payments, each with a tick. */
  const payments = (id, on) => (
    <Ticks
      key={id}
      {...{ on, show, off }}
      list={ctx.spent.filter(
        (e) => e.cat === id && inside(r)(e) && eligible(r)(e),
      )}
      usd={(v) => show(v * ctx.rate)}
      flip={(pay) => recount({ off: { ...off, pays: flip(off.pays, pay) } })}
    />
  );
  async function share() {
    setBusy(true);
    try {
      await sharePdf(
        r.name,
        reportHtml(r, (v) =>
          plain(Math.abs(v) >= 100 ? Math.round(v) : v, r.base),
        ),
      );
    } catch (e) {
      if (!/cancel/i.test(e.message)) toast("Could not make the PDF");
    }
    setBusy(false);
  }
  return (
    <>
      <div className="center">
        <h2 className="title">
          {r.name}
          <button
            aria-label="Rename"
            onClick={async () => {
              const name = await ask({
                title: "Rename report",
                input: r.name,
                action: "Save",
              });
              if (name) set({ name });
            }}
          >
            <PenLine />
          </button>
        </h2>
        <small>
          {r.name !== spanName(r) && spanName(r) + " · "}
          {r.accounts[0] || "All accounts & cash"}
        </small>
      </div>
      <div className="report-total">
        <h1>{show(f.total)}</h1>
        {!!(off.cats.length + off.pays.length) && (
          <small>{off.cats.length + off.pays.length} exclusions</small>
        )}
      </div>
      <div className="center">
        <Change {...{ f, view: r, today: asOf, show }} />
        <small>Made on {madeOn(r)}</small>
        {without && (
          <small>
            {without}
            {off.cats.length + off.pays.length > 0 && (
              <>
                {" · "}
                <button
                  className="inline"
                  onClick={() => recount({ off: null })}
                >
                  Count everything
                </button>
              </>
            )}
          </small>
        )}
      </div>
      <div className="pair">
        <button className="add" disabled={busy} onClick={share}>
          <Share2 /> {busy ? "Making PDF…" : "Share PDF"}
        </button>
        <button
          className="add"
          onClick={async () => {
            if (
              !(await ask({
                title: "Update this report?",
                text: "Replace the saved figures with current payments and categories.",
                action: "Update",
              }))
            )
              return;
            set({ ...freeze(ctx, r) });
            toast("Figures updated");
          }}
        >
          <RefreshCw /> Update figures
        </button>
      </div>
      {f.months.length > 1 && r.type !== "month" && (
        <section>
          <h3>By month</h3>
          {f.months.map((m) => (
            <div className="entry slim" key={m.from}>
              <div className="grow">
                <div className="row">
                  {spanName(monthOf(m.from))}
                  <b>{show(m.total)}</b>
                </div>
                <div className="track">
                  <div
                    style={{
                      width: Math.max(0, (100 * m.total) / high) + "%",
                      background: "var(--blue)",
                    }}
                  />
                </div>
              </div>
            </div>
          ))}
        </section>
      )}
      <section>
        <label className="entry">
          Include one-time costs
          <input
            type="checkbox"
            checked={r.once}
            onChange={() => recount({ once: !r.once })}
          />
        </label>
      </section>
      <Breakdown
        {...{ f, d, show }}
        extra={<b>{show(f.total)}</b>}
        tick={(id) => recount({ off: { ...off, cats: flip(off.cats, id) } })}
        more={payments}
      />
      <small>
        Untick a category to leave it out. Tap its name to leave out single
        payments.
      </small>
      {f.subs && (
        <>
          <h2>Subscriptions</h2>
          <section>
            <div className="entry">
              About, per month<b>{show(f.subs.month)}</b>
            </div>
            {f.subs.list.map((s, i) => (
              <div className="entry" key={i}>
                <div className="grow">
                  {s.name}
                  <small>{everyText(s.every)}</small>
                </div>
                <b>{show(s.amount)}</b>
              </div>
            ))}
          </section>
        </>
      )}
      {f.largest.length > 0 && (
        <>
          <h2>Largest payments</h2>
          <section>
            {f.largest.map((e) => (
              <div className="entry" key={e.id}>
                <div className="grow">
                  {e.name}
                  <small>{dayText(e.day)}</small>
                </div>
                <b>{show(e.amount)}</b>
              </div>
            ))}
          </section>
        </>
      )}
      {f.ask.n > 0 && (
        <p>
          {f.ask.n} payments had no category when this report was made. After
          sorting them, tap Update figures.
        </p>
      )}
      <button className="neg" onClick={() => options(r, ctx, back)}>
        <Trash2 /> Delete report
      </button>
    </>
  );
}
function Ticks({ list, on, off, show, usd, flip }) {
  const [shown, setShown] = useState(20);
  if (!list.length)
    return <p>These payments are no longer in your accounts.</p>;
  return (
    <div className="nested">
      {list.slice(0, shown).map((e) => {
        const out = isLeft({ off })(e);
        return (
          <label key={e.id} className={"entry" + (out || !on ? " off" : "")}>
            <input
              type="checkbox"
              disabled={!on || e.left}
              checked={on && !out}
              onChange={() => flip(e.id)}
            />
            <div className="grow">
              {e.name || "No name"}
              <small>
                {dayText(e.day)}
                {e.refund ? " · Refund" : ""}
                {e.once ? " · One-time" : ""}
                {e.left ? " · Left out on its own page" : ""}
              </small>
            </div>
            <div className="right">{usd(e.usd)}</div>
          </label>
        );
      })}
      {list.length > shown && (
        <button onClick={() => setShown(shown + 40)}>Show more</button>
      )}
    </div>
  );
}
const times = (n) => n + (n === 1 ? " payment" : " payments");
const safe = (s) =>
  String(s).replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
/** The report as A4 pages for Pdf.java, which calls paginate() and show(n). */
export function reportHtml(r, show) {
  const f = r.figures,
    asOf = new Date(r.made).toLocaleDateString("sv"),
    max = Math.max(...f.cats.map((c) => c.total), 1),
    high = Math.max(...f.months.map((m) => m.total), 1),
    head = (t) => `<h2>${safe(t)}</h2>`,
    row = (a, b, note = "") =>
      `<div class="r"><span>${safe(a)}${note ? `<small>${safe(note)}</small>` : ""}</span><b>${safe(b)}</b></div>`,
    bar = (name, v, top, color, note) =>
      `<div class="r"><span>${safe(name)}<small>${safe(note)}</small></span><i><u style="width:${Math.max(0, (100 * v) / top)}%;background:${/^#[a-f0-9]{6}$/i.test(color) ? color : "#789"}"></u></i><b>${safe(show(v))}</b></div>`,
    moved = [
      ["Moved to own accounts", f.moved.own],
      ["Sent to family", f.moved.family],
      ["Other, not spending", f.moved.skip],
      ["Cash withdrawn", f.moved.cash],
    ].filter(([, v]) => v > 0),
    positive = f.cats.reduce((s, c) => s + Math.max(0, c.total), 0) || 1,
    before = f.before == null ? null : previous(r, asOf),
    left = [
      ...(f.off || []).map((c) => [c.name, c.total, times(c.n)]),
      ...(f.left || []).map((e) => [e.name, e.amount, dayText(e.day)]),
    ];
  const blocks = [
    `<header><small>Peng Ledger · Expense report</small><h1>${safe(r.name)}</h1><p>${safe(spanName(r))} · ${safe(r.accounts[0] || "All accounts & cash")}<br>Made on ${safe(madeOn(r))} · ${safe(r.base)}${r.once ? "" : " · Without one-time costs"}</p></header>`,
    `<div class="total"><small>Total spent</small><strong>${safe(show(f.total))}</strong>${before ? `<small>${safe(show(f.before))} in ${safe(dayText(before.from))} – ${safe(dayText(before.to))}</small>` : ""}</div>`,
    ...(f.months.length > 1 && r.type !== "month"
      ? [
          head("By month"),
          ...f.months.map((m) =>
            bar(spanName(monthOf(m.from)), m.total, high, "#3a86d8", ""),
          ),
        ]
      : []),
    ...(f.cats.length
      ? [
          head("Where it went"),
          ...f.cats.map((c) =>
            bar(
              c.name,
              c.total,
              max,
              c.color,
              Math.round((100 * Math.max(0, c.total)) / positive) +
                "%" +
                (c.id === "cash" ? "" : " · " + times(c.n)),
            ),
          ),
        ]
      : [head("No spending in these dates")]),
    ...(f.shops.length
      ? [
          head("Top shops"),
          ...f.shops.map((s) => row(s.name, show(s.total), times(s.n))),
        ]
      : []),
    ...(f.once.length
      ? [
          head("One-time costs"),
          ...f.once.map((e) => row(e.name, show(e.amount), dayText(e.day))),
        ]
      : []),
    ...(left.length
      ? [
          head("Left out of the total"),
          ...left.map(([n, v, note]) => row(n, show(v), note)),
        ]
      : []),
    ...(moved.length
      ? [
          head("Money moved, not spent"),
          ...moved.map(([n, v]) => row(n, show(v))),
        ]
      : []),
    ...(f.subs
      ? [
          head("Subscriptions · about " + show(f.subs.month) + " a month"),
          ...f.subs.list.map((s) =>
            row(s.name, show(s.amount), everyText(s.every)),
          ),
        ]
      : []),
    ...(f.largest.length
      ? [
          head("Largest payments"),
          ...f.largest.map((e) => row(e.name, show(e.amount), dayText(e.day))),
        ]
      : []),
  ];
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=794"><style>
*{box-sizing:border-box;margin:0}body{width:794px;font:15px/1.4 sans-serif;color:#1b1d24;background:#fff}
.page{width:794px;height:1123px;padding:56px 60px 60px;position:relative;overflow:hidden;background:#fff}
footer{position:absolute;bottom:26px;left:60px;right:60px;font-size:11px;color:#7a7f8c;display:flex;justify-content:space-between}
h1{font-size:32px;margin:6px 0}h2{font-size:19px;padding:26px 0 8px}p,small{color:#666b78}small{font-size:12.5px;display:block}
.total{background:#eef5fd;border-radius:14px;padding:18px 22px;margin-top:20px}.total strong{font-size:34px;display:block;margin:2px 0}
.r{display:flex;align-items:center;gap:16px;padding:8px 0;border-top:1px solid #e6e8ee}.r span{flex:1;min-width:0;overflow-wrap:anywhere}.r b{min-width:120px;text-align:right}
.r i{width:270px;height:9px;background:#edf0f4;border-radius:9px;overflow:hidden}.r u{display:block;height:100%;border-radius:9px}
</style></head><body><div id="all">${blocks.join("")}</div><script>
function paginate(){
  var blocks=[].slice.call(document.getElementById("all").children),pages=[],page,room=0;
  function add(){page=document.createElement("div");page.className="page";document.body.appendChild(page);pages.push(page);room=1123-56-66}
  var sizes=blocks.map(function(b){var s=getComputedStyle(b);return b.offsetHeight+parseFloat(s.marginTop)});
  add();
  blocks.forEach(function(b,i){
    // A heading never stays alone at the bottom of a page.
    var need=sizes[i]+(b.tagName==="H2"?(sizes[i+1]||0):0);
    if(need>room&&page.children.length)add();
    page.appendChild(b);room-=sizes[i];
  });
  document.getElementById("all").remove();
  pages.forEach(function(p,i){var f=document.createElement("footer");f.innerHTML="<span>Made with Peng Ledger</span><span>"+(i+1)+" / "+pages.length+"</span>";p.appendChild(f)});
  window.pages=pages;show(1);return pages.length}
function show(n){window.pages.forEach(function(p,i){p.style.display=i===n-1?"block":"none"});window.scrollTo(0,0)}
</script></body></html>`;
}
export function ReportPage({ modal, ctx }) {
  const Page = { "x-reports": List, "x-new": New, "x-report": Report }[
    modal.kind
  ];
  return Page ? (
    <Page key={modal.kind} modal={modal} ctx={{ ...ctx, modal }} />
  ) : null;
}
