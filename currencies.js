const names = new Intl.DisplayNames(["en"], { type: "currency" });
const extra = {
  FOK: "Faroese Króna",
  GGP: "Guernsey Pound",
  IMP: "Isle of Man Pound",
  JEP: "Jersey Pound",
  KID: "Kiribati Dollar",
  TVD: "Tuvaluan Dollar",
  ZWG: "Zimbabwe Gold",
  XCG: "Caribbean Guilder",
};
export const currencyName = (code) => extra[code] || names.of(code);
const normalize = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
export function filterCurrencies(units, q, current) {
  const key = normalize(q);
  const score = (c) =>
    !key
      ? Number(c !== current)
      : c.toLowerCase() === key
        ? 0
        : c.toLowerCase().startsWith(key)
          ? 1
          : 2;
  return units
    .filter((c) => normalize(c + " " + currencyName(c)).includes(key))
    .sort(
      (a, b) =>
        score(a) - score(b) || currencyName(a).localeCompare(currencyName(b)),
    );
}
