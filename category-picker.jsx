import React, { useMemo, useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import CategoryIcon from "./category-icons";
import { categoriesOf, categoryOf } from "./categories";
export const outside = [
  { id: "own", name: "My own account", color: "#7fb4ff", icon: "own" },
  { id: "family", name: "Family", color: "#f0a7d6", icon: "family" },
  { id: "skip", name: "Not spending", color: "#a5a5af", icon: "skip" },
];
export function CategoryGrid({
  d,
  spent = [],
  active,
  pick,
  more = [],
  create,
  incoming,
}) {
  const [find, setFind] = useState(""),
    every = [...(incoming ? [] : categoriesOf(d)), ...more],
    usual = useMemo(() => {
      const n = new Map();
      for (const e of spent)
        if (e.kind === "spend" && e.cat && e.cat !== "cash")
          n.set(e.cat, (n.get(e.cat) || 0) + 1);
      return [...n]
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([id]) => id);
    }, [spent]),
    word = find.trim().toLowerCase(),
    tile = (c) => (
      <button
        key={c.id}
        type="button"
        aria-pressed={active === c.id}
        onClick={() => pick(c.id)}
      >
        <CategoryIcon cat={c} size={44} />
        {c.name}
      </button>
    ),
    found = every.filter((c) => c.name.toLowerCase().includes(word)),
    top = usual.map((id) => every.find((c) => c.id === id)).filter(Boolean);
  return (
    <>
      {every.length > 4 && (
        <input
          type="search"
          className="find"
          aria-label="Find a category"
          placeholder="Find a category"
          value={find}
          onChange={(e) => setFind(e.target.value)}
          // Inside a form, Enter must not save it.
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
        />
      )}
      {!word && top.length > 3 && (
        <>
          <small>Used most</small>
          <div className="cat-grid">{top.map(tile)}</div>
          <small>All</small>
        </>
      )}
      {!found.length && <p>No category with this name.</p>}
      <div className="cat-grid">
        {found.map(tile)}
        {create && (
          <button type="button" onClick={create}>
            <span className="cat-icon plus">
              <Plus />
            </span>
            New category
          </button>
        )}
      </div>
    </>
  );
}

export function CategoryPicker({
  d,
  spent,
  value,
  onChange,
  current,
  repair = false,
  incoming = false,
}) {
  const [expanded, setExpanded] = useState(false);
  const more = repair
    ? outside
        .filter((c) => !incoming || c.id === "family")
        .map((c) => (c.id === "family" ? { ...c, name: "Family transfer" } : c))
    : [];
  const id = value || current;
  const cat = more.find((c) => c.id === id) || (id ? categoryOf(d, id) : null);
  const keep = "Keep current choice" + (cat && !value ? " · " + cat.name : "");
  function pick(id) {
    onChange(id);
    setExpanded(false);
  }
  return (
    <div className="category-picker">
      <button
        type="button"
        className="entry"
        aria-label={repair ? "Category" : "New category"}
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <CategoryIcon cat={cat || categoryOf(d, "")} />
        <span className="grow">
          {value ? cat.name : repair ? keep : "Choose category"}
        </span>
        <ChevronDown />
      </button>
      {expanded && (
        <div className="picker-options">
          {repair && (
            <button type="button" className="entry" onClick={() => pick("")}>
              Keep current choice
            </button>
          )}
          <CategoryGrid
            d={d}
            spent={spent}
            active={id}
            pick={pick}
            more={more}
            incoming={incoming}
          />
        </div>
      )}
    </div>
  );
}
