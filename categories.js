// Spending categories, and the built-in rules that sort payments by shop name.
export const CATEGORIES = [
  ["groceries", "Groceries", "#5fd38d"],
  ["eating", "Eating out", "#ff9a5c"],
  ["online", "Online shopping", "#b28cff"],
  ["clothing", "Clothing", "#ff7fb0"],
  ["home", "Home & property", "#58b4ff"],
  ["bills", "Bills & internet", "#49cfd6"],
  ["subs", "Subscriptions", "#8f9bff"],
  ["car", "Car & fuel", "#ffc857"],
  ["travel", "Travel", "#6cc5ff"],
  ["health", "Health", "#ff7a7a"],
  ["fun", "Fun", "#f58cf0"],
  ["gifts", "Gifts", "#ff9d8a"],
  ["charity", "Charity", "#7bdc9b"],
  ["government", "Government fees", "#a9b4c8"],
  ["education", "Education", "#ffd36b"],
  ["care", "Personal care", "#8be0c4"],
  ["cash", "Cash spending", "#74d680"],
  ["other", "Other", "#a5a5af"],
].map(([id, name, color]) => ({ id, name, color, icon: id }));
export const UNSORTED = {
  id: "",
  name: "Uncategorised",
  color: "#c9a13b",
  icon: "unsorted",
};
export const categoriesOf = (d) => [...CATEGORIES, ...(d.money?.cats || [])];
export const categoryOf = (d, id) =>
  categoriesOf(d).find((c) => c.id === id) || UNSORTED;

// Well-known names. The first match wins, so exact brands come before words.
// Banks often cut names short, so patterns use the start of a name.
const brands = [
  ["groceries", "Imtiaz", /\bimtiaz\b/],
  ["groceries", "Carrefour", /\bcarrefour/],
  ["groceries", "Al-Fatah", /\bal[- ]?fatah\b/],
  ["groceries", "Metro", /\bmetro (cash|habib)/],
  ["groceries", "Chase Value", /\bchase (up|value)/],
  ["groceries", "Naheed", /\bnaheed\b/],
  ["groceries", "Panda", /\bpanda\b/],
  ["groceries", "Al Othaim", /\b(al ?)?othaim/],
  ["groceries", "Danube", /\bdanube/],
  ["groceries", "Tamimi", /\btamimi/],
  ["groceries", "Lulu", /\blulu\b/],
  ["groceries", "BinDawood", /\bbin ?dawood/],
  ["online", "Daraz", /\bdaraz/],
  ["online", "Amazon", /\bamazon|\bamzn/],
  ["online", "noon", /\bnoon\b/],
  ["online", "AliExpress", /\bali ?express/],
  ["online", "Temu", /\btemu\b/],
  ["online", "SHEIN", /\bshein/],
  ["online", "eBay", /\bebay\b/],
  ["online", "Jarir", /\bjarir/],
  ["eating", "HungerStation", /\bhungersta/],
  ["eating", "foodpanda", /\bfood ?panda/],
  ["eating", "Jahez", /\bjahez/],
  ["eating", "KFC", /\bkfc\b/],
  ["eating", "McDonald's", /\bmc ?donald/],
  ["eating", "Al Baik", /\bal ?baik/],
  ["eating", "Herfy", /\bherfy/],
  ["eating", "Kababjees", /\bkababjees/],
  ["eating", "Starbucks", /\bstarbucks/],
  ["eating", "Domino's", /\bdomino/],
  ["eating", "Pizza Hut", /\bpizza hut/],
  ["clothing", "Outfitters", /\boutfitters/],
  ["clothing", "J.", /^j\.( |$)|junaid jamshed/],
  ["clothing", "Khaadi", /\bkhaadi/],
  ["clothing", "Gul Ahmed Ideas", /\bideas\b|gul ahmed/],
  ["clothing", "Bonanza Satrangi", /\bbonanza/],
  ["clothing", "Bata", /\bbata\b/],
  ["clothing", "Servis", /\bservis\b/],
  ["clothing", "Stylo", /\bstylo\b/],
  ["clothing", "Zellbury", /\bzellbury/],
  ["clothing", "Engine", /^engine\b/],
  ["clothing", "Cougar", /\bcougar\b/],
  ["clothing", "Guess", /\bguess\b/],
  ["clothing", "Zara", /\bzara\b/],
  ["clothing", "H&M", /\bh ?& ?m\b/],
  ["clothing", "Nike", /\bnike\b/],
  ["clothing", "Adidas", /\badidas\b/],
  ["subs", "Claude", /\banthropic|\bclaude\b/],
  ["subs", "ChatGPT", /\bopenai|\bchatgpt/],
  ["subs", "Grok", /\bgrok\b|\bxai\b/],
  ["subs", "Cursor", /^cursor\b/],
  ["subs", "GitHub", /\bgithub/],
  ["subs", "Netflix", /\bnetflix/],
  ["subs", "Spotify", /\bspotify/],
  ["subs", "YouTube", /\byoutube/],
  ["subs", "Apple", /\bapple\.com/],
  ["subs", "Microsoft", /\bmicrosoft|\bmsft\b/],
  ["subs", "Oracle", /\boracle\b/],
  ["subs", "Adobe", /\badobe\b/],
  ["subs", "Vercel", /\bvercel\b/],
  ["subs", "GoDaddy", /\bgodaddy/],
  ["subs", "Namecheap", /\bnamecheap/],
  ["subs", "Hostinger", /\bhostinger/],
  ["fun", "Minecraft", /\bminecraft/],
  ["subs", "Google", /\bgoogle\b/],
  ["bills", "STC", /\bstc\b|\bsaudi tel/],
  ["bills", "Mobily", /\bmobily/],
  ["bills", "Jazz", /\bjazz\b(?! ?cash)/],
  ["bills", "Zong", /\bzong\b/],
  ["bills", "Telenor", /\btelenor/],
  ["bills", "Ufone", /\bufone/],
  ["bills", "PTCL", /\bptcl\b/],
  ["bills", "StormFiber", /\bstorm ?fiber/],
  ["bills", "Nayatel", /\bnayatel/],
  ["bills", "K-Electric", /\bk[- ]?electric/],
  ["car", "Shell", /\bshell\b/],
  ["car", "PSO", /\bpso\b|pakistan state oil/],
  ["car", "Total", /\btotal (parco|energies)/],
  ["car", "HASCOL", /\bhascol/],
  ["car", "Aramco", /\baramco/],
  ["car", "Toyota", /\btoyota/],
  ["car", "Honda", /\bhonda\b/],
  ["car", "Suzuki", /\bsuzuki\b/],
  ["travel", "Uber", /\buber\b/],
  ["travel", "Careem", /\bcareem/],
  ["travel", "inDrive", /\bindrive/],
  ["travel", "PIA", /\bpakistan int(\.|ernational)|\bpia\b|\bpk airlines/],
  ["travel", "flynas", /\bflynas/],
  ["travel", "flyadeal", /\bflyadeal/],
  ["travel", "Saudia", /\bsaudia\b/],
  ["travel", "Airbnb", /\bairbnb/],
  ["travel", "Booking.com", /\bbooking\.com/],
  ["health", "Nahdi", /\bnahdi/],
  ["health", "Al-Dawaa", /\bal ?-?dawaa/],
  ["health", "Dvago", /\bdvago/],
  ["fun", "Webook", /\bwebook/],
  ["gifts", "Lattafa", /\blattafa/],
  ["charity", "Edhi", /\bedhi\b/],
  ["charity", "Al-Khidmat", /\bal[- ]?khidmat/],
  ["charity", "Shaukat Khanum", /\bshaukat khanum/],
  ["government", "NADRA", /\bnadra\b/],
];
// Words that say what a shop sells, whoever owns it.
const words = [
  ["subs", /\bsubscr/],
  ["health", /pharma|\bhospital|\bclinic|\bmedic|\bdental|\blaborator/],
  [
    "eating",
    /\bcafe\b|\bcaf[eé]|coffee|restaurant|\bpizza|burger|\bbakers?\b|bakery|patisserie|\bdonut|\bkeba?b|\bmandi\b|\bgrill|\bbroast|\bbiryani|\bsweets\b|\bice cream|\bfoods?\b/,
  ],
  [
    "car",
    /\bcng\b|petrol|\bfuel|filling|gas station|\bservice (area|station)|\btyres?\b|\bautos?\b|\bmotors?\b|\btoll\b|m[- ]?tag/,
  ],
  [
    "travel",
    /airlines?\b|airways|\bhotel|\bresort|\btravels?\b|\brailway|\bmetro\b|\btaxi/,
  ],
  [
    "clothing",
    /\bshoes?\b|footwear|\bcloth|garment|\bfabric|\btailor|\bboutique|\bfashion/,
  ],
  [
    "groceries",
    /\bgrocer|super ?(store|market)|hyper ?market|\bmart\b|\bkiryana|\bbaqala/,
  ],
  ["gifts", /perfume|\bscents?\b|flower|\bblooms?\b|florist|\bgifts?\b|jewel/],
  ["fun", /entertain|cinema|cineplex|\bgam(es?|ing)\b|\bpark\b|\bfun\b/],
  [
    "education",
    /school|college|university|academy|\btuition|\bbooks?\b|stationer/,
  ],
  ["care", /\bsalon|\bbarber|\bspa\b|beauty|cosmetic/],
  ["charity", /\bfoundation\b|\bwelfare\b|\btrust\b|\bmasjid|\bcharity|zakat/],
  [
    "government",
    /passport|\bvisa fee|\bexcise|\bfbr\b|\btraffic|challan|name reg|\bmunicipal/,
  ],
  [
    "bills",
    /internet|broadband|\bfiber|electric (supply|power)|\bgas bill|\bsui (northern|southern)|\bwater\b|\btelecom/,
  ],
  [
    "home",
    /propert(y|ies)|real estate|\brent\b|furniture|\bhousing|\bhardware|electronics|\bbuilders?\b|\bpaints?\b/,
  ],
];
const wallets = [
  ["NayaPay", /\bnaya ?pay\b/i],
  ["JazzCash", /\bjazz ?cash\b/i],
  ["Easypaisa", /\beasy ?paisa\b/i],
  ["SadaPay", /\bsada ?pay\b/i],
  ["STC Bank", /\bstc (pay|bank)\b/i],
  ["urpay", /\bur ?pay\b/i],
];
const countries =
  "PAK|PK|SAU|SA|USA|US|GBR|GB|UK|ARE|AE|UAE|CAN|CA|SGP|SG|IRL|IE|NLD|NL|DEU|DE|FRA|FR|QAT|QA|BHR|BH|KWT|KW|OMN|OM|TUR|TR|IND|IN|CHN|CN|HKG|HK|AUS|AU|LUX|CHE|SWE|ESP|ITA|MYS|EGY|JOR";
const cities =
  "karachi lahore islamabad rawalpindi faisalabad multan peshawar quetta hyderabad sialkot gujranwala gujrat bahawalpur sargodha sukkur larkana sahiwal okara abbottabad mardan murree skardu gilgit jhelum kasur sheikhupura rahim-yar-khan riyadh jeddah makkah mecca madinah medina dammam khobar dhahran jubail tabuk abha taif dubai sharjah ajman doha manama muscat kuwait london dublin singapore toronto".split(
    " ",
  );
// Banks print the city in full or cut short.
const isCity = (word) => {
  const w = word.toLowerCase();
  return cities.some((c) => c === w || (w.length > 4 && c.startsWith(w)));
};
const banks =
  /\s+(?:hbl(?:\/konnect)?|ubl|mcb|abl|nbp|snb|(?:united|habib|meezan|faysal|allied|askari|soneri|js|bank al[- ]?falah|bank al[- ]?habib|bank of punjab|dubai islamic|standard chartered|al rajhi|national)(?:\s+(?:bank|limited|ltd))*|bank\s+(?:al[- ]?falah|al[- ]?habib|of punjab)(?:\s+(?:limited|ltd))?)\s*$/i;
const looksLikeDate = /^\W*\d{1,4}[/.-]\d{1,2}[/.-]\d{2,4}\b/;
const title = (s) =>
  /[a-z]{2}/.test(s)
    ? s
    : s
        .toLowerCase()
        .replace(/(^|[\s(/&-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());

export const ruleFor = (who) => {
  const text = who.toLowerCase(),
    brand = brands.find(([, , rule]) => rule.test(text));
  if (brand) return { cat: brand[0], name: brand[1] };
  const word = words.find(([, rule]) => rule.test(text));
  return word ? { cat: word[0] } : null;
};
const memo = new Map();
/**
 * One shop's versions share a key: "EXAMPLE STORE Lahor Lahore PAK" and
 * "Example Store". The key is empty when the bank gave no name.
 */
export function tidy(who) {
  if (memo.has(who)) return memo.get(who);
  const result = read(who);
  memo.set(who, result);
  return result;
}
function read(who) {
  if (looksLikeDate.test(who))
    return { key: "", name: "Unknown shop", wallet: "", cat: "" };
  let text = who.replace(/\s+/g, " ").trim();
  if (!text) return { key: "", name: "", wallet: "", cat: "" };
  const wallet = wallets.find(([, rule]) => rule.test(text));
  if (wallet) {
    const person = text
        .replace(wallet[1], " ")
        .replace(/\b(bank|limited|ltd)\b\.?/gi, " ")
        .replace(/\s+/g, " ")
        .trim(),
      name = (title(person) + " " + wallet[0]).trim();
    return {
      key: name.toLowerCase(),
      name,
      person,
      wallet: wallet[0],
      // No person: a top-up or payment to the wallet itself.
      cat: person ? "" : "bills",
    };
  }
  const rule = ruleFor(text);
  if (rule?.name)
    return {
      key: rule.name.toLowerCase(),
      name: rule.name,
      wallet: "",
      cat: rule.cat,
    };
  const whole = text;
  text = text
    .replace(/^merchant\s+/i, "")
    .replace(/\s*\+?\d{7,}/g, " ")
    .replace(new RegExp("\\s+(?:" + countries + ")$"), "")
    .replace(banks, "")
    .trim();
  const parts = text.split(/\s+/);
  while (parts.length > 1 && isCity(parts[parts.length - 1])) parts.pop();
  while (
    parts.length > 1 &&
    /^(pvt|private|ltd|limited|llp|llc|inc)\.?-?$/i.test(
      parts[parts.length - 1],
    )
  )
    parts.pop();
  text = parts.join(" ").replace(/[\s,.*-]+$/, "") || whole;
  return {
    key: text
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim(),
    name: title(text),
    person: text,
    wallet: "",
    cat: rule?.cat || "",
  };
}
/** "JOHN D." and "J DOE" are "John Doe", but "JOHN SMITH" is not. */
export function isName(who, name) {
  const split = (s) =>
      s
        .toLowerCase()
        .split(/[^\p{L}]+/u)
        .filter(Boolean),
    a = split(who),
    b = split(name);
  return (
    a.length > 1 &&
    a.length === b.length &&
    a.every((w, i) => w.startsWith(b[i]) || b[i].startsWith(w)) &&
    a.some((w, i) => w === b[i] && w.length > 2)
  );
}
