import React, { useEffect, useRef, useState } from "react";
let show;
/**
 * A pop-up over the page. Resolves to false when dismissed, otherwise to true,
 * the text for `input`, or `{ from, to }` for `dates`. With `check`, a switch
 * under the text, it is `{ text, check }`.
 */
export const ask = (question) =>
  new Promise((done) => show({ ...question, done }));
export function Sheet() {
  const [q, Q] = useState(null),
    ref = useRef(),
    answer = useRef(false);
  useEffect(() => {
    show = Q;
  }, []);
  useEffect(() => {
    if (!q) return;
    answer.current = false;
    ref.current.showModal();
  }, [q]);
  if (!q) return null;
  function submit(e) {
    e.preventDefault();
    const data = new FormData(e.target),
      from = data.get("from"),
      to = data.get("to");
    answer.current = q.dates
      ? // Either order works.
        { from: from < to ? from : to, to: from < to ? to : from }
      : q.check
        ? { text: data.get("text").trim(), check: data.has("check") }
        : q.input != null
          ? data.get("text").trim()
          : true;
    ref.current.close();
  }
  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby="sheet-title"
      onClick={(e) => e.target === ref.current && ref.current.close()}
      onClose={() => {
        Q(null);
        q.done(answer.current);
      }}
    >
      <form onSubmit={submit}>
        <h3 id="sheet-title">{q.title}</h3>
        {q.text && <p>{q.text}</p>}
        {q.input != null && (
          <input
            name="text"
            aria-labelledby="sheet-title"
            required={!q.optional}
            pattern={q.optional ? undefined : ".*\\S.*"}
            maxLength={60}
            autoComplete="off"
            defaultValue={q.input}
          />
        )}
        {q.check && !q.check.hidden && (
          <label className="entry">
            {q.check.label}
            <input type="checkbox" name="check" defaultChecked={q.check.on} />
          </label>
        )}
        {q.dates && (
          <div className="answers">
            {["from", "to"].map((k) => (
              <label key={k}>
                {k === "from" ? "From" : "To"}
                <input
                  type="date"
                  name={k}
                  required
                  max={q.dates.max}
                  defaultValue={q.dates[k]}
                />
              </label>
            ))}
          </div>
        )}
        <div className="answers">
          <button type="button" onClick={() => ref.current.close()}>
            Cancel
          </button>
          <button className={q.danger ? "danger" : "go"}>{q.action}</button>
        </div>
      </form>
    </dialog>
  );
}
