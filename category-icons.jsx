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
  star: [
    <>
      <path d="M12 4l2.5 5 5.50.8-4 3.90.9 5.5L12 16.6z" />
    </>,
    <>
      <path d="M12 4l2.5 5 5.50.8-4 3.90.9 5.5L12 16.6 7.1 19.2l0.9-5.5-4-3.9L9.5 9z" />
    </>,
  ],
  pet: [
    <>
      <circle cx="12" cy="15.5" r="4" />
    </>,
    <>
      <path d="M12 12c-2.5 0-5 2.5-5 5 0 2 2 2.5 5 1.8 3 0.7 5 0.2 5-1.8 0-2.5-2.5-5-5-5zM6 11.5v0.01M9.5 7v0.01M14.5 7v0.01M18 11.5v0.01" />
    </>,
  ],
  work: [
    <>
      <path d="M4 8.5h16V13H4z" />
    </>,
    <>
      <path d="M4 8.5h16V19H4zM9 8.5V5.5h6v3M4 13h16M12 12v2.5" />
    </>,
  ],
  baby: [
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
/** Icons to choose from for the owner's own categories. */
export const ICONS = Object.keys(icons).filter(
  (k) => !["unsorted", "own", "family", "skip"].includes(k),
);
export default function CategoryIcon({ cat, size = 38 }) {
  const [soft, lines] = icons[cat.icon] || icons.other;
  return (
    <span
      className="cat-icon"
      aria-hidden="true"
      style={{ width: size, height: size, background: cat.color + "1f" }}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke={cat.color}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ width: "62%", height: "62%" }}
      >
        <g fill={cat.color} fillOpacity=".28" stroke="none">
          {soft}
        </g>
        {lines}
      </svg>
    </span>
  );
}
