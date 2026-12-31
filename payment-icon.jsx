import React from "react";
import {
  ArrowUpRight,
  UserRound,
  ArrowLeftRight,
  Check,
  MinusCircle,
  Split,
} from "lucide-react";
import CategoryIcon from "./category-icons";
import { categoryOf } from "./categories";
export function PaymentIcon({ flow, d, e, selected }) {
  const Icon = selected
    ? Check
    : flow === "own"
      ? ArrowLeftRight
      : flow === "excluded"
        ? MinusCircle
        : e?.part && !e.cat
          ? Split
          : flow === "in"
            ? UserRound
            : ArrowUpRight;
  return !selected && e?.cat && ["in", "out"].includes(flow) ? (
    <CategoryIcon size={35} cat={categoryOf(d, e.cat)} tint />
  ) : (
    <span className="cat-icon direction" aria-hidden="true">
      <Icon />
    </span>
  );
}
