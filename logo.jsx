import React from "react";
import {
  siTesla,
  siMicrosoft,
  siApple,
  siAmazon,
  siGoogle,
  siNvidia,
  siAmd,
  siMeta,
  siIntel,
  siNetflix,
  siSpotify,
  siAdobe,
  siQualcomm,
  siCoinbase,
  siDell,
  siIbm,
  siNike,
  siBoeing,
  siCisco,
  siOracle,
  siPalantir,
  siShopify,
  siSalesforce,
  siVisa,
  siPaypal,
  siSony,
  siWalmart,
  siSnapchat,
  siZoom,
  siAirbnb,
  siUber,
  siFord,
  siBitcoin,
  siEthereum,
  siSpacex,
} from "simple-icons";
const logos = {
  TSLA: siTesla,
  MSFT: siMicrosoft,
  AAPL: siApple,
  AMZN: siAmazon,
  GOOGL: siGoogle,
  GOOG: siGoogle,
  NVDA: siNvidia,
  AMD: siAmd,
  META: siMeta,
  INTC: siIntel,
  NFLX: siNetflix,
  SPOT: siSpotify,
  ADBE: siAdobe,
  QCOM: siQualcomm,
  COIN: siCoinbase,
  DELL: siDell,
  IBM: siIbm,
  NKE: siNike,
  BA: siBoeing,
  CSCO: siCisco,
  ORCL: siOracle,
  PLTR: siPalantir,
  SHOP: siShopify,
  CRM: siSalesforce,
  V: siVisa,
  PYPL: siPaypal,
  SONY: siSony,
  WMT: siWalmart,
  SNAP: siSnapchat,
  ZM: siZoom,
  ABNB: siAirbnb,
  UBER: siUber,
  F: siFord,
  "BTC-USD": siBitcoin,
  "ETH-USD": siEthereum,
};
export default function Logo({ symbol, name = "", exchange }) {
  const logo =
    symbol === "SPCX" && /space exploration|spacex/i.test(name)
      ? siSpacex
      : logos[symbol];
  const bg = logo ? "#" + logo.hex : "#384467";
  const light = logo && parseInt(logo.hex.slice(2, 4), 16) > 180;
  return (
    <span
      aria-hidden="true"
      className="stock-logo"
      style={{ background: bg, color: light ? "#10121c" : "#fff" }}
    >
      {logo ? (
        <svg viewBox="0 0 24 24" fill="currentColor">
          <path d={logo.path} />
        </svg>
      ) : (
        symbol.replace(/^\^/, "").slice(0, 3)
      )}
    </span>
  );
}
