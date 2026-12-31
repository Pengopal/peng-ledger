import React, { useState, useMemo } from "react";
import { ScanText, ChevronRight, Undo2 } from "lucide-react";
import { Sms } from "./services";
import { targets, scanMessages, proposal, repair, addRule } from "./repair.js";
import { learnField, validParty } from "./sms-fields.js";
import { partyOf, shopOf, dayText } from "./spending.js";
import { categoriesOf, categoryOf } from "./categories.js";
import { dayOf } from "./bank.js";
import { ask } from "./sheet";

export function Repairs({ ctx, modal }) {
  const { d, spent, rates, change, fmt, usd, toast, hidden } = ctx;
  const [filter, F] = useState({ eid: modal.eid }),
    [messages, M] = useState(null),
    [busy, B] = useState(false),
    [error, E] = useState(""),
    [picked, P] = useState(modal.eid),
    [draft, D] = useState({}),
    [skipped, setSkipped] = useState([]),
    [undo, U] = useState(null),
    [limit, L] = useState(40);
  const rows = useMemo(() => targets(d, spent, filter), [d, spent, filter]);
  const codes = useMemo(() => new Set(Object.keys(rates)), [rates]);
  const entries = useMemo(
    () => new Map(spent.map((e) => [e.of || e.id, e])),
    [spent],
  );
  const options = useMemo(
    () =>
      rows.map((t) => {
        const r = messages ? proposal(d, t, messages.get(t.id), codes) : {};
        const known = validParty(partyOf(t));
        return {
          t,
          r,
          known,
          group: r.ready
            ? "Ready to fix"
            : known
              ? "Check category or name"
              : !messages
                ? "Missing name"
                : r.m
                  ? "Needs your review"
                  : "Message unavailable",
        };
      }),
    [rows, messages, d, codes],
  );
  const ready = options.filter(
    (o) => o.r.ready && !draft[o.t.id] && !skipped.includes(o.t.id),
  );
  const update = (k, v) => {
    F({ ...filter, [k]: v });
    M(null);
    setSkipped([]);
    D({});
    P(null);
    L(40);
    E("");
  };
  async function scan() {
    B(true);
    setSkipped([]);
    E("");
    D({});
    try {
      if ((await Sms.requestPermissions()).sms !== "granted") throw Error();
      M(await scanMessages(d, rows, (q) => Sms.read(q)));
    } catch {
      M(null);
      E(
        "Could not read the linked messages. Check SMS access or enter names manually.",
      );
    } finally {
      B(false);
    }
  }
  async function apply(patches) {
    const result = repair(d, patches, rates);
    if (!result) return;
    const { next, affected, sensitive } = result;
    if (patches.length > 1 && sensitive)
      return toast(
        "A transfer or refund may change. Review these individually.",
      );
    const effect = affected
      .slice(0, 5)
      .map(
        (e) =>
          dayText(e.day) +
          " · " +
          (e.name || "Payment") +
          " · " +
          (e.kind === "spend" ? categoryOf(next, e.cat).name : e.kind),
      )
      .join("\n");
    if (
      !(await ask({
        title: "Apply payment details?",
        text:
          "Spending across all dates, excluding one-time costs: " +
          usd(result.before) +
          " → " +
          usd(result.after) +
          ". Balances and saved reports stay unchanged.\n" +
          affected.length +
          (affected.length === 1
            ? " spending entry affected. "
            : " spending entries affected. ") +
          (sensitive ? "Check transfers, exclusions and refunds." : "") +
          "\n" +
          effect +
          (affected.length > 5
            ? "\nAnd " + (affected.length - 5) + " more."
            : "") +
          (patches.some((p) => p.rule)
            ? "\nRemember this name field for matching alerts from the same sender."
            : ""),
        action: "Apply",
      }))
    )
      return;
    let saved = false;
    change((current) => {
      if (current !== d) return current;
      saved = true;
      return next;
    });
    if (!saved)
      return toast("Ledger changed. Review the latest figures and try again.");
    U(() => result.undo);
    P(null);
    D({});
    toast("Details saved. Undo is available here.");
  }
  function row({ t, r, known }) {
    const name = partyOf(t),
      v = draft[t.id] || {},
      set = (a) => D({ ...draft, [t.id]: { ...v, ...a } }),
      proposed = v.name ?? (known ? name : r.name || ""),
      shop = shopOf(d, proposed.trim()),
      cat = d.money?.shops?.[shop.key]?.cat || shop.cat,
      chosen = d.money?.tx?.[t.id],
      e = entries.get(t.id);
    const candidate = r.choices?.find((c) => c.name === proposed),
      rule = candidate?.index != null && learnField(r.m, candidate.index);
    const category = v.category || "",
      all = !!(category && v.all && shop.key && validParty(proposed.trim())),
      relevant = all
        ? spent.filter((a) => a.shop === shop.key && !a.alone && !a.part)
        : [];
    const valid = validParty(proposed.trim()),
      changed = proposed.trim() !== name;
    return (
      <section className="tx" key={t.id}>
        <button
          className="entry"
          aria-expanded={picked === t.id}
          onClick={() => P(picked === t.id ? null : t.id)}
        >
          <div className="grow">
            {known ? name : "Unknown name"}
            {r.name && r.name !== name && <> → {r.name}</>}
            <small>
              {dayText(dayOf(t.at))} ·{" "}
              {d.items.find((x) => x.id === t.item)?.name}
            </small>
            <small>
              {r.reason || (r.ready ? "Matched by " + r.choices[0].label : "")}
              {cat && !chosen?.cat ? " · " + categoryOf(d, cat).name : ""}
            </small>
          </div>
          <b className="right">{fmt(t.amount, t.cur)}</b>
          <ChevronRight />
        </button>
        {r.ready && !draft[t.id] && (
          <label className="entry">
            Include in batch
            <input
              type="checkbox"
              checked={!skipped.includes(t.id)}
              onChange={() =>
                setSkipped((s) =>
                  s.includes(t.id)
                    ? s.filter((id) => id !== t.id)
                    : [...s, t.id],
                )
              }
            />
          </label>
        )}{" "}
        {picked === t.id && (
          <div className="repair-edit">
            {r.reason === "Payment details differ" && (
              <p className="warn">
                The new reading disagrees with this transaction. Check the
                original text. Only the name and category can change.
              </p>
            )}
            {t.who && <small>Original name · {t.who}</small>}
            {r.m && !hidden && (
              <details>
                <summary>Original message</summary>
                <p className="message">{r.m.body}</p>
              </details>
            )}
            {r.choices?.map((c) => (
              <button
                key={c.name}
                className="entry"
                onClick={() =>
                  set({ name: c.name, remember: false, all: false })
                }
              >
                {c.label} · {c.name}
              </button>
            ))}
            <label>
              Shop or person
              <input
                maxLength={100}
                value={proposed}
                placeholder="Enter a name"
                onChange={(e) =>
                  set({ name: e.target.value, remember: false, all: false })
                }
              />
            </label>
            {rule && (
              <label className="entry">
                Remember “{candidate.label}” for {rule.from}
                <input
                  type="checkbox"
                  checked={!!v.remember}
                  onChange={(a) => set({ remember: a.target.checked })}
                />
              </label>
            )}
            {rule && v.remember && (
              <small>
                {
                  options.filter(
                    (o) =>
                      o.t.id !== t.id &&
                      o.r.m &&
                      proposal(
                        { ...d, partyRules: addRule(d.partyRules || [], rule) },
                        o.t,
                        o.r.m,
                        codes,
                      ).name !== o.r.name,
                  ).length
                }{" "}
                other suggestions may change on this screen. Existing names
                require approval.
              </small>
            )}
            {chosen?.name && (
              <small>Your display name stays “{chosen.name}”.</small>
            )}
            {e?.part || d.money?.splits?.[t.id]?.length ? (
              <p>Existing split kept.</p>
            ) : (
              <>
                <label>
                  Category
                  <select
                    value={category}
                    onChange={(a) =>
                      set({ category: a.target.value, all: false })
                    }
                  >
                    <option value="">
                      Keep current choice
                      {chosen?.cat || cat
                        ? " · " + categoryOf(d, chosen?.cat || cat).name
                        : ""}
                    </option>
                    {t.dir < 0 &&
                      categoriesOf(d).map((c) => (
                        <option value={c.id} key={c.id}>
                          {c.name}
                        </option>
                      ))}
                    <option value="family">Family transfer</option>
                    {t.dir < 0 && (
                      <>
                        <option value="own">My own account</option>
                        <option value="skip">Not spending</option>
                      </>
                    )}
                  </select>
                </label>
                {category && valid && shop.key && (
                  <label className="entry">
                    Use for all from {shop.name} except individual choices
                    <input
                      type="checkbox"
                      checked={all}
                      onChange={(a) => set({ all: a.target.checked })}
                    />
                  </label>
                )}
                {all && (
                  <small>
                    {relevant.length} existing entries follow this shop. Split
                    payments and individual choices stay separate.
                  </small>
                )}
              </>
            )}
            <button
              className="add"
              disabled={
                (changed && !valid) || (!changed && !category && !v.remember)
              }
              onClick={() =>
                apply([
                  {
                    id: t.id,
                    name: proposed,
                    category,
                    all,
                    rule: v.remember && rule,
                    source: candidate ? "sms" : "manual",
                  },
                ])
              }
            >
              Preview change
            </button>
          </div>
        )}
      </section>
    );
  }
  return (
    <>
      <h2>Fix payment details</h2>
      <p>
        Check names before assigning categories. Scan only linked bank chats on
        this phone, or edit a payment by hand.
      </p>
      {undo && (
        <button
          className="entry"
          onClick={() => {
            change(undo);
            U(null);
            toast("Last repair undone");
          }}
        >
          <Undo2 /> Undo last repair
        </button>
      )}
      {!modal.eid && (
        <fieldset disabled={busy}>
          <select
            aria-label="Account"
            value={filter.item || ""}
            onChange={(a) => update("item", a.target.value)}
          >
            <option value="">All accounts</option>
            {d.items
              .filter((i) => i.sms)
              .map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name}
                </option>
              ))}
          </select>
          <div className="pair">
            {["from", "to"].map((k) => (
              <label key={k}>
                {k === "from" ? "From" : "Through"}
                <input
                  type="date"
                  value={filter[k] || ""}
                  onChange={(a) => update(k, a.target.value)}
                />
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {!!rows.length ? (
        <button className="add" disabled={busy} onClick={scan}>
          <ScanText />
          {busy
            ? "Reading linked texts…"
            : "Scan original messages (" + rows.length + ")"}
        </button>
      ) : (
        <p>No imported payments need attention here.</p>
      )}
      {error && (
        <p>
          {error}{" "}
          <button
            onClick={() =>
              Sms.settings().catch(() =>
                toast("Open Android settings for SMS access"),
              )
            }
          >
            Open settings
          </button>
        </p>
      )}
      {ready.length > 0 && (
        <button
          className="entry"
          onClick={() =>
            apply(
              ready.map(({ t, r }) => ({
                id: t.id,
                name: r.name,
                source: "sms",
              })),
            )
          }
        >
          Preview {ready.length} {ready.length === 1 ? "name" : "names"}
          <ChevronRight />
        </button>
      )}
      {[
        "Ready to fix",
        "Needs your review",
        "Missing name",
        "Check category or name",
        "Message unavailable",
      ].map((group) => {
        const list = options.filter((o) => o.group === group);
        return list.length ? (
          <React.Fragment key={group}>
            <h3>
              {group} · {list.length}
            </h3>
            {list.slice(0, limit).map(row)}
            {list.length > limit && (
              <button onClick={() => L(limit + 40)}>Show more</button>
            )}
          </React.Fragment>
        ) : null;
      })}
      {!!d.partyRules?.length && (
        <>
          <h3>Remembered fields</h3>
          {d.partyRules.map((rule, i) => (
            <button
              key={i}
              className="entry"
              onClick={async () => {
                if (
                  await ask({
                    title: "Forget this field?",
                    text: "Existing payments stay unchanged.",
                    action: "Forget",
                  })
                )
                  change((d) => ({
                    ...d,
                    partyRules: d.partyRules.filter((v) => v !== rule),
                  }));
              }}
            >
              {rule.from} · {rule.shape.split("|")[rule.index]}
              <b>Forget</b>
            </button>
          ))}
        </>
      )}
    </>
  );
}
