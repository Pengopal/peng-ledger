import React from "react";
// One set drawn for this app: 24 px grid, rounded lines and a soft filled shape.
const icons = {
  groceries: [
    <>
      <path d="M5 9h14l-1.6 9.2a2 2 0 0 1-2 1.8H8.6a2 2 0 0 1-2-1.8z" />
    </>,
    <>
      <path d="M5 9h14l-1.6 9.2a2 2 0 0 1-2 1.8H8.6a2 2 0 0 1-2-1.8zM3.5 9h17M8.5 9 11 4M15.5 9 13 4M10 13v3M14 13v3" />
    </>,
  ],
  eating: [
    <>
      <path d="M4 12h16a8 7 0 0 1-16 0z" />
    </>,
    <>
      <path d="M4 12h16a8 7 0 0 1-16 0zM8.5 19.5h7M9 8.5c-1-1 1-2 0-3.5M13 8.5c-1-1 1-2 0-3.5" />
    </>,
  ],
  online: [
    <>
      <path d="M4 8.5 12 12.5V21l-8-4z" />
    </>,
    <>
      <path d="M4 8.5 12 4.5l8 4V17l-8 4-8-4zM4 8.5l8 4 8-4M12 12.5V21M8 6.5l8 4" />
    </>,
  ],
  clothing: [
    <>
      <path d="M7.5 10.5 V20h9v-9.5L16 5H8z" />
    </>,
    <>
      <path d="M9 4 4 7l1.7 4 1.8-0.7V20h9v-9.7l1.80.7L20 7l-5-3a3 3 0 0 1-6 0z" />
    </>,
  ],
  home: [
    <>
      <path d="M6 10.5 12 5l6 5.5V20H6z" />
    </>,
    <>
      <path d="M3.5 12 12 4.5l8.5 7.5M6 10v10h12V10M10 20v-5.5h4V20" />
    </>,
  ],
  bills: [
    <>
      <circle cx="12" cy="17" r="3" />
    </>,
    <>
      <path d="M3.5 9.5a12.5 12.5 0 0 1 17 0M6.5 13a8 8 0 0 1 11 0" />
      <circle cx="12" cy="17" r="2" />
    </>,
  ],
  subs: [
    <>
      <circle cx="12" cy="12" r="5" />
    </>,
    <>
      <path d="M19.5 10A8 8 0 0 0 5.5 7.5L4 9.5M4 5v4.5h4.5M4.5 14a8 8 0 0 0 14 2.5l1.5-2M20 19v-4.5h-4.5M10.5 9.5v5l4-2.5z" />
    </>,
  ],
  car: [
    <>
      <path d="M3.5 12h17v5h-17z" />
    </>,
    <>
      <path d="M5 12l1.8-5h10.4L19 12M3.5 12h17v5.5h-17zM5.5 17.5v2M18.5 17.5v2M7 14.8h1.5M15.5 14.8H17" />
    </>,
  ],
  travel: [
    <>
      <path d="M11 13.5 20.5 4 15 20.5z" />
    </>,
    <>
      <path d="M20.5 3.5 3.5 10l7 3.5 3.5 7zM10.5 13.5l4-4" />
    </>,
  ],
  health: [
    <>
      <path d="M12 20S4 15 4 9.5A4 4 0 0 1 12 8a4 4 0 0 1 8 1.5C20 15 12 20 12 20z" />
    </>,
    <>
      <path d="M12 20S4 15 4 9.5A4 4 0 0 1 12 8a4 4 0 0 1 8 1.5C20 15 12 20 12 20zM12 10.5v5M9.5 13h5" />
    </>,
  ],
  fun: [
    <>
      <path d="M4 7h11v10H4z" />
    </>,
    <>
      <path d="M4 7h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4zM14.5 7v2M14.5 11v2M14.5 15v2" />
    </>,
  ],
  gifts: [
    <>
      <path d="M5 12h14v8H5z" />
    </>,
    <>
      <path d="M4 8.5h16V12H4zM5.5 12v8h13v-8M12 8.5V20M12 8.5C9 8.5 7.5 7 8 5.5s3-1 4 3c1-4 3.5-4.5 4-3s-1 3-4 3z" />
    </>,
  ],
  charity: [
    <>
      <circle cx="12" cy="7.5" r="3.5" />
    </>,
    <>
      <path d="M12 11S8 8.8 8 6.3A2 2 0 0 1 12 5.5a2 2 0 0 1 4 0.8C16 8.8 12 11 12 11zM3.5 14.5H7l3 1.5h3.5a1.3 1.3 0 0 1 0 2.6H10M14.5 17.5l4-2a1.4 1.4 0 0 1 1.3 2.5L14 21H8l-1.5-1h-3" />
    </>,
  ],
  government: [
    <>
      <path d="M5 9 12 4l7 5z" />
    </>,
    <>
      <path d="M4 9.5 12 4l8 5.5zM6.5 10v7M10.2 10v7M13.8 10v7M17.5 10v7M4 19.5h16" />
    </>,
  ],
  education: [
    <>
      <path d="M3 9.5 12 5l9 4.5-9 4.5z" />
    </>,
    <>
      <path d="M3 9.5 12 5l9 4.5-9 4.5zM7 11.8V16c2.5 2.5 7.5 2.5 10 0v-4.2M21 9.5V15" />
    </>,
  ],
  care: [
    <>
      <path d="M7 11h10v9H7z" />
    </>,
    <>
      <path d="M7 11h10v7.5a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 18.5zM10 11V8h4v3M12 8V5h4M9.5 15.5h5" />
    </>,
  ],
  cash: [
    <>
      <path d="M3.5 7h17v10h-17z" />
    </>,
    <>
      <path d="M3.5 7h17v10h-17z" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M6.5 12h0.01M17.5 12h0.01" />
    </>,
  ],
  other: [
    <>
      <path d="M4.5 4.5H11V11H4.5z" />
    </>,
    <>
      <rect x="4.5" y="4.5" width="6" height="6" rx="1.5" />
      <rect x="13.5" y="4.5" width="6" height="6" rx="1.5" />
      <rect x="4.5" y="13.5" width="6" height="6" rx="1.5" />
      <path d="M16.5 13.5v6M13.5 16.5h6" />
    </>,
  ],
  unsorted: [
    <>
      <circle cx="12" cy="12" r="8" />
    </>,
    <>
      <circle cx="12" cy="12" r="8.2" />
      <path d="M9.6 9.8a2.4 2.4 0 1 1 3.4 2.2c-0.70.4-1 0.8-1 1.6M12 16.6h0.01" />
    </>,
  ],
  own: [
    <>
      <path d="M4 6h16v4H4z" />
    </>,
    <>
      <path d="M4 8.5h14M14.5 5 18 8.5 14.5 12M20 15.5H6M9.5 12 6 15.5 9.5 19" />
    </>,
  ],
  family: [
    <>
      <circle cx="8.5" cy="8" r="3" />
    </>,
    <>
      <circle cx="8.5" cy="8" r="3" />
      <circle cx="16.5" cy="9.5" r="2.3" />
      <path d="M3 19c0-3.5 2.3-5.5 5.5-5.5S14 15.5 14 19M15 14.3c3.3-0.6 6 1.2 6 4.7" />
    </>,
  ],
  skip: [
    <>
      <circle cx="12" cy="12" r="8" />
    </>,
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M6.5 17.5 17.5 6.5" />
    </>,
  ],
  household: [
    <>
      <path d="M8 9.5h8V20H8z" />
    </>,
    <>
      <path d="M8 11a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v9H8zM10.5 9V6h3v3M10.5 6H8.5a2.5 2.5 0 0 1 2.5-2.5h4V6h-1.5M8 13.5h8" />
    </>,
  ],
  electronics: [
    <>
      <path d="M4 5.5h16V15H4z" />
    </>,
    <>
      <path d="M5.5 5.5h13A1.5 1.5 0 0 1 20 7v8H4V7a1.5 1.5 0 0 1 1.5-1.5zM2.5 18.5h19M10 15v0.5h4V15" />
    </>,
  ],
  appliances: [
    <>
      <path d="M6 3.5h12V9H6z" />
    </>,
    <>
      <path d="M7.5 3.5h9A1.5 1.5 0 0 1 18 5v15H6V5a1.5 1.5 0 0 1 1.5-1.5zM6 9.5h12M9 6v1.2M9 12v3M8 20v1M16 20v1" />
    </>,
  ],
  furniture: [
    <>
      <path d="M5.5 12.5h13V17h-13z" />
    </>,
    <>
      <path d="M6 11V7.5A2.5 2.5 0 0 1 8.5 5h7A2.5 2.5 0 0 1 18 7.5V11M6 14v-1.5a1.7 1.7 0 0 0-3.4 0V17.5h18.8v-5a1.7 1.7 0 0 0-3.4 0V14zM5 17.5v2M19 17.5v2" />
    </>,
  ],
  rent: [
    <>
      <path d="M4.5 10.5 12 4.5l7.5 6V13h-15z" />
    </>,
    <>
      <path d="M4 11 12 4.5l8 6.5M6 9.5V20h5M14.5 16.5a2 2 0 1 0 0-0.01M16.5 16.5H21v2M19 16.5v1.5" />
    </>,
  ],
  repairs: [
    <>
      <path d="M5 4h9v5H5z" />
    </>,
    <>
      <path d="M5 4h9l3 2.5V9H5zM9 9v3.5h2V9M9 12.5h2V20H9z" />
    </>,
  ],
  help: [
    <>
      <path d="M9 13h6l2.5 7h-11z" />
    </>,
    <>
      <path d="M12 3.5V13M9 13h6l2.5 7h-11zM10 16.5 9.5 20M14 16.5l0.5 3.5" />
    </>,
  ],
  utilities: [
    <>
      <path d="M12.5 3 6 13.5h5L10.5 21 18 10h-5.5z" />
    </>,
    <>
      <path d="M12.5 3 6 13.5h5L10.5 21 18 10h-5.5z" />
    </>,
  ],
  taxi: [
    <>
      <path d="M4 12h16v5H4z" />
    </>,
    <>
      <path d="M5.5 12 7 7.5h10l1.5 4.5M4 12h16v5.5H4zM6 17.5v2M18 17.5v2M10 7.5V5h4v2.5M7 14.8h1.5M15.5 14.8H17" />
    </>,
  ],
  parking: [
    <>
      <path d="M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" />
    </>,
    <>
      <path d="M6 4h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9.5 17V7.5h3.2a2.8 2.8 0 0 1 0 5.6H9.5" />
    </>,
  ],
  sports: [
    <>
      <path d="M4 9h3v6H4zM17 9h3v6h-3z" />
    </>,
    <>
      <path d="M7 7v10M17 7v10M4 9.5v5M20 9.5v5M7 12h10" />
    </>,
  ],
  games: [
    <>
      <path d="M7 8h10a4 4 0 0 1 4 4v3H3v-3a4 4 0 0 1 4-4z" />
    </>,
    <>
      <path d="M7.5 7.5h9a5 5 0 0 1 4.9 4.2l0.6 3.8a2.3 2.3 0 0 1-4.1 1.7L16 15H8l-1.9 2.2A2.3 2.3 0 0 1 2 15.5l0.6-3.8a5 5 0 0 1 4.9-4.2zM8 9.8v3M6.5 11.3h3M15 10.5v0.01M17 12.5v0.01" />
    </>,
  ],
  hobbies: [
    <>
      <path d="M12 4a8 8 0 1 0 0 16c1.5 0 2-1 1.5-2.2-0.6-1.5 0.3-2.8 2-2.8H18a2.5 2.5 0 0 0 2-3C20 7.5 16.5 4 12 4z" />
    </>,
    <>
      <path d="M12 4a8 8 0 1 0 0 16c1.5 0 2-1 1.5-2.2-0.6-1.5 0.3-2.8 2-2.8H18a2.5 2.5 0 0 0 2-3C20 7.5 16.5 4 12 4zM8 12v0.01M9.5 8.5v0.01M13.5 7.5v0.01M16.5 10v0.01" />
    </>,
  ],
  events: [
    <>
      <path d="M4 20 8.5 9l6.5 6.5z" />
    </>,
    <>
      <path d="M4 20 8.5 9l6.5 6.5zM13 7.5c0-2 1-3 3-3.5M16.5 11c1.5-1 3-1 4 0M15 9l3.5-3.5M9.5 4v0.01M20 15v0.01M20.5 3.5v0.01" />
    </>,
  ],
  jewellery: [
    <>
      <path d="M5 9h14l-7 11z" />
    </>,
    <>
      <path d="M7.5 4.5h9L20 9l-8 11L4 9zM4 9h16M9.5 9 12 20l2.5-11M9.5 9 12 4.5 14.5 9" />
    </>,
  ],
  religious: [
    <>
      <path d="M6 12.5a6 6 0 0 1 12 0V20H6z" />
    </>,
    <>
      <path d="M12 3.5V6M6.5 12.5C6.5 9 9 8.5 12 6c3 2.5 5.5 3 5.5 6.5M5.5 12.5h13V20h-13zM10 20v-3a2 2 0 0 1 4 0v3M3 9v11M21 9v11" />
    </>,
  ],
  banking: [
    <>
      <path d="M3.5 6.5h17v11h-17z" />
    </>,
    <>
      <path d="M5 6h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 18H5a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 5 6zM3.5 10h17M7 14.5h3M15.5 14.5H17" />
    </>,
  ],
  loans: [
    <>
      <path d="M6 3.5h8l4 4V20.5H6z" />
    </>,
    <>
      <path d="M14 3.5H6v17h12v-13zM14 3.5v4h4M9.5 17 14.5 11.5M9.7 12v0.01M14.3 16.5v0.01" />
    </>,
  ],
  insurance: [
    <>
      <path d="M12 3.5 19 6v5.5c0 4-3 7.5-7 9z" />
    </>,
    <>
      <path d="M12 3.5 19 6v5.5c0 4-3 7.5-7 9-4-1.5-7-5-7-9V6zM9 12l2.2 2.2L15.2 10" />
    </>,
  ],
  savings: [
    <>
      <path d="M4 20V14h3.5v6zM10.2 20V10.5h3.5V20zM16.5 20V6H20v14z" />
    </>,
    <>
      <path d="M4 20v-5h3.5v5M10.2 20v-8.5h3.5V20M16.5 20V8H20v12M3 20h18M4 10.5 9.5 6l3 2L18 3.5M14.8 3.5H18v3" />
    </>,
  ],
  taxes: [
    <>
      <path d="M6 3.5h12V20.5l-3-2-3 2-3-2-3 2z" />
    </>,
    <>
      <path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2zM9.5 13.5l5-5M9.7 8.8v0.01M14.3 13.2v0.01" />
    </>,
  ],
  business: [
    <>
      <path d="M4 9h16v3a2.7 2.7 0 0 1-5.3 0 2.7 2.7 0 0 1-5.4 0A2.7 2.7 0 0 1 4 12z" />
    </>,
    <>
      <path d="M5.5 4.5h13L20 9v2.5a2.7 2.7 0 0 1-5.3 0 2.7 2.7 0 0 1-5.4 0 2.7 2.7 0 0 1-5.3 0V9zM4 9h16M5.5 14v6h13v-6M10 20v-3.5h4V20" />
    </>,
  ],
  office: [
    <>
      <path d="M4 8.5h16V13H4z" />
    </>,
    <>
      <path d="M4 8.5h16V19H4zM9 8.5V5.5h6v3M4 13h16M12 12v2.5" />
    </>,
  ],
  software: [
    <>
      <path d="M4 5h16v3.5H4z" />
    </>,
    <>
      <path d="M5.5 4.5h13A1.5 1.5 0 0 1 20 6v12a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18V6a1.5 1.5 0 0 1 1.5-1.5zM4 8.5h16M10 11.5 7.5 14l2.5 2.5M14 11.5l2.5 2.5-2.5 2.5" />
    </>,
  ],
  delivery: [
    <>
      <path d="M3 7h10.5v9.5H3z" />
    </>,
    <>
      <path d="M3 7h10.5v9.5H3zM13.5 10.5H18l3 3v3h-7.5M7 16.5a1.8 1.8 0 1 0 0 0.01M17 16.5a1.8 1.8 0 1 0 0 0.01" />
    </>,
  ],
  books: [
    <>
      <path d="M12 7v13c-2-1.5-5-2-8-2V5c3 0 6 0.5 8 2z" />
    </>,
    <>
      <path d="M12 7v13c-2-1.5-5-2-8-2V5c3 0 6 0.5 8 2zM12 7c2-1.5 5-2 8-2v13c-3 0-6 0.5-8 2M6.5 9c1.2 0 2.2 0.2 3 0.6M6.5 12.5c1.2 0 2.2 0.2 3 0.6" />
    </>,
  ],
  laundry: [
    <>
      <path d="M12 9.5a4 4 0 1 0 0.01 0z" />
    </>,
    <>
      <path d="M6 3.5h12v17H6zM12 9.5a4 4 0 1 0 0.01 0zM9 6.5h0.01M11.5 6.5h0.01M8.5 14c1.2-1 2.3-1 3.5 0s2.3 1 3.5 0" />
    </>,
  ],
  star: [
    <>
      <path d="M12 4l2.5 5 5.50.8-4 3.90.9 5.5L12 16.6z" />
    </>,
    <>
      <path d="M12 4l2.5 5 5.50.8-4 3.90.9 5.5L12 16.6 7.1 19.2l0.9-5.5-4-3.9L9.5 9z" />
    </>,
  ],
  pets: [
    <>
      <circle cx="12" cy="15.5" r="4" />
    </>,
    <>
      <path d="M12 12c-2.5 0-5 2.5-5 5 0 2 2 2.5 5 1.8 3 0.7 5 0.2 5-1.8 0-2.5-2.5-5-5-5zM6 11.5v0.01M9.5 7v0.01M14.5 7v0.01M18 11.5v0.01" />
    </>,
  ],
  kids: [
    <>
      <circle cx="12" cy="12.5" r="7" />
    </>,
    <>
      <circle cx="12" cy="12.5" r="7.5" />
      <path d="M9.5 12v0.01M14.5 12v0.01M9.5 15.2c1.5 1.3 3.5 1.3 5 0M12 5c-0.5-1.5 1-2 1.8-1.2" />
    </>,
  ],
  tool: [
    <>
      <path d="M4 16l6-6 4 4-6 6z" />
    </>,
    <>
      <path d="M14.5 5a4.5 4.5 0 0 0-4.2 6L4 17.3 6.7 20l6.3-6.3a4.5 4.5 0 0 0 6-5.7l-2.8 2.5-2.7-2.7L16 5.2A4.5 4.5 0 0 0 14.5 5z" />
    </>,
  ],
};
// Names used before 1.5.0.
const older = { baby: "kids", pet: "pets", work: "office" };
/** Icons to choose from for the owner's own categories. */
export const ICONS = Object.keys(icons).filter(
  (k) => !["unsorted", "own", "family", "skip"].includes(k),
);
export default function CategoryIcon({ tint, cat, size = 38 }) {
  const [soft, lines] = icons[older[cat.icon] || cat.icon] || icons.other;
  return (
    <span
      className={tint ? "cat-icon direction" : "cat-icon"}
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        background: tint ? undefined : cat.color + "1f",
      }}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke={tint ? "currentColor" : cat.color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ width: "62%", height: "62%" }}
      >
        <g
          fill={tint ? "currentColor" : cat.color}
          fillOpacity=".28"
          stroke="none"
        >
          {soft}
        </g>
        {lines}
      </svg>
    </span>
  );
}
