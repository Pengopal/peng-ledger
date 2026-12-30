import React, { useRef, useState } from "react";
import { ChevronDown, ChevronUp, GripVertical } from "lucide-react";
import { move } from "./home";

/** A list to reorder by dragging a handle, or with the arrow buttons. */
function Sortable({ keys, name, row, save }) {
  const [order, setOrder] = useState(null),
    box = useRef(),
    drag = useRef(null),
    now = order || keys;
  function start(e, key) {
    e.preventDefault();
    drag.current = { key, order: keys, y: e.clientY };
    setOrder(keys);
    const up = () => stop(true),
      cancel = () => stop(false),
      stop = (ok) => {
        window.removeEventListener("pointermove", over);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", cancel);
        end(ok);
      };
    window.addEventListener("pointermove", over);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
  }
  function over(e) {
    const held = drag.current;
    if (!held) return;
    // The page keeps its own order and only looks rearranged: a row that
    // really moved would lose the finger holding it.
    const rows = held.order.map((k) => box.current.children[keys.indexOf(k)]),
      from = held.order.indexOf(held.key),
      own = rows[from].getBoundingClientRect();
    // Sections differ in height, so a swap can put the row far from the
    // finger. Only the way the finger moves may swap it again.
    const way = e.clientY - held.y;
    if (Math.abs(way) < 3) return;
    held.y = e.clientY;
    let to = from;
    // Moves past a neighbour once the finger crosses its middle.
    if (way < 0 && e.clientY < own.top && from > 0) {
      const r = rows[from - 1].getBoundingClientRect();
      if (e.clientY < r.bottom - Math.min(r.height, own.height) / 2)
        to = from - 1;
    } else if (way > 0 && e.clientY > own.bottom && from < rows.length - 1) {
      const r = rows[from + 1].getBoundingClientRect();
      if (e.clientY > r.top + Math.min(r.height, own.height) / 2) to = from + 1;
    }
    const page = box.current.closest(".shade");
    if (e.clientY < 90) page?.scrollBy(0, -12);
    if (e.clientY > innerHeight - 70) page?.scrollBy(0, 12);
    if (to !== from) {
      held.order = move(held.order, from, to);
      setOrder(held.order);
    }
  }
  function end(ok) {
    const held = drag.current;
    drag.current = null;
    setOrder(null);
    if (held && ok && held.order !== keys) save(held.order);
  }
  return (
    <div ref={box} className="sorting-list">
      {keys.map((key, i) => (
        <div
          key={key}
          style={{ order: now.indexOf(key) }}
          className={
            "sortable" + (order && drag.current?.key === key ? " held" : "")
          }
        >
          {row(
            key,
            <>
              <span
                className="grip"
                aria-hidden="true"
                onPointerDown={(e) => start(e, key)}
              >
                <GripVertical />
              </span>
            </>,
            <span className="arrows">
              <button
                aria-label={"Move " + name(key) + " up"}
                disabled={!i}
                onClick={() => save(move(keys, i, i - 1))}
              >
                <ChevronUp />
              </button>
              <button
                aria-label={"Move " + name(key) + " down"}
                disabled={i === keys.length - 1}
                onClick={() => save(move(keys, i, i + 1))}
              >
                <ChevronDown />
              </button>
            </span>,
          )}
        </div>
      ))}
    </div>
  );
}
/**
 * `sections` is [{ key, name, shown, items: [{ key, name, shown, note }] }] in
 * the current order. Changes are saved at once.
 */
export default function EditHome({ sections, save, toggle, reset }) {
  const find = (key) => sections.find((s) => s.key === key);
  // Favorites that are off have no place on Home to move.
  const fixed = (v) => v.flip && !v.shown;
  const line = (v, grip, arrows, main) => (
    <div className="entry">
      {fixed(v) ? <span className="grip" /> : grip}
      <div className="grow">
        {main ? <strong>{v.name}</strong> : v.name}
        {v.note && <small>{v.note}</small>}
      </div>
      {!fixed(v) && arrows}
      <input
        type="checkbox"
        role="switch"
        aria-label={"Show " + v.name}
        checked={v.shown}
        onChange={() => toggle(v)}
      />
    </div>
  );
  return (
    <>
      <h2>Edit Home</h2>
      <p>
        Drag to change the order. Switch off what you don't want to see. Hiding
        never deletes anything.
      </p>
      <Sortable
        keys={sections.map((s) => s.key)}
        name={(k) => find(k).name}
        save={save}
        row={(key, grip, arrows) => {
          const s = find(key);
          return (
            <section>
              {line(s, grip, arrows, true)}
              {s.shown && s.items?.length > 0 && (
                <div className="nested">
                  <Sortable
                    keys={s.items.map((i) => i.key)}
                    name={(k) => s.items.find((i) => i.key === k).name}
                    save={save}
                    row={(k, g, a) =>
                      line(
                        s.items.find((i) => i.key === k),
                        g,
                        a,
                      )
                    }
                  />
                </div>
              )}
            </section>
          );
        }}
      />
      <button onClick={reset}>Show everything</button>
    </>
  );
}
