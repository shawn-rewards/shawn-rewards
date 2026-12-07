const themeKey = "shawn-rewards-theme";

try {
  const savedTheme = localStorage.getItem(themeKey);
  if (savedTheme === "dark" || savedTheme === "light") {
    document.documentElement.dataset.theme = savedTheme;
  }
} catch {
  // The theme switch still works when browser storage is unavailable.
}

document.addEventListener("DOMContentLoaded", () => {
  const categories = ["Bank Accounts", "Credit Cards", "Brokerage Accounts", "Other Rewards"];
  const dateFormat = new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  const nameOrder = new Intl.Collator("en", { sensitivity: "base", numeric: true });
  const offerSorts = {
    "name-asc": (a, b) => nameOrder.compare(a.name, b.name),
    "name-desc": (a, b) => nameOrder.compare(b.name, a.name),
    expires(a, b) {
      if (a.expiresOn === b.expiresOn) return 0;
      if (a.expiresOn === null) return 1;
      if (b.expiresOn === null) return -1;
      return a.expiresOn.localeCompare(b.expiresOn);
    },
    verified: (a, b) => (b.lastVerified ?? "").localeCompare(a.lastVerified ?? ""),
  };

  const themeToggle = document.querySelector("#theme-toggle");
  const themeLabel = document.querySelector("#theme-label");
  const directoryControls = document.querySelector("#directory-controls");
  const search = document.querySelector("#offer-search");
  const sort = document.querySelector("#offer-sort");
  const filters = document.querySelector("#filters");
  const sampleNote = document.querySelector("#sample-note");
  const resultCount = document.querySelector("#result-count");
  const offerGroups = document.querySelector("#offer-groups");
  const emptyPanel = document.querySelector("#empty-panel");
  const emptyMessage = document.querySelector("#empty-message");
  const resetFilters = document.querySelector("#reset-filters");
  const retry = document.querySelector("#retry");

  let selectedCategory = "";
  let offers;
  let renderedOn;
  let expirationTimer;

  function element(tag, className, label) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (label !== undefined) node.textContent = label;
    return node;
  }

  function updateThemeToggle() {
    const nextMode = document.documentElement.dataset.theme === "dark" ? "Light mode" : "Dark mode";
    themeLabel.textContent = nextMode;
    themeToggle.setAttribute("aria-label", "Switch to " + nextMode.toLowerCase());
  }

  themeToggle.addEventListener("click", () => {
    const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = nextTheme;
    updateThemeToggle();
    try {
      localStorage.setItem(themeKey, nextTheme);
    } catch {
      // Keep the current theme even when it cannot be saved for the next visit.
    }
  });

  function isDate(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T00:00:00Z");
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }

  function httpsUrl(value) {
    if (typeof value !== "string" || !/^https:\/\//i.test(value)) return null;
    try {
      const url = new URL(value);
      return url.username || url.password ? null : url.href;
    } catch {
      return null;
    }
  }

  function emailAddress(value) {
    return typeof value === "string" && /^[a-z0-9._+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(value)
      ? value
      : null;
  }

  function normalizeOffer(offer) {
    if (!offer || !categories.includes(offer.category)) return null;

    const { name, bonus, eligibility, expiresOn, lastVerified, sample } = offer;
    if (typeof name !== "string" || !name.trim()) return null;
    if (![bonus, eligibility].every(value => value === null || (typeof value === "string" && value.trim()))) return null;
    if (expiresOn !== null && !isDate(expiresOn)) return null;
    if (lastVerified !== null && !isDate(lastVerified)) return null;
    if (sample !== undefined && typeof sample !== "boolean") return null;

    const referralUrl = httpsUrl(offer.referralUrl);
    const referralEmail = emailAddress(offer.referralEmail);
    const referralCode = typeof offer.referralCode === "string" ? offer.referralCode.trim() : "";
    if (!referralUrl && !referralEmail && !referralCode) return null;

    return { name, category: offer.category, bonus, eligibility, expiresOn, lastVerified, sample, referralUrl, referralEmail, referralCode };
  }

  function localDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return [year, month, day].join("-");
  }

  function displayDate(value) {
    const time = element("time", "", dateFormat.format(new Date(value + "T00:00:00Z")));
    time.dateTime = value;
    return time;
  }

  function action(label, href, offer) {
    const control = element(offer.sample ? "button" : "a", "action", label);
    if (offer.sample) {
      control.type = "button";
      control.disabled = true;
    } else {
      control.href = href;
    }
    control.setAttribute("aria-label", label + " for " + offer.name);
    return control;
  }

  function createReferralCode(offer) {
    const block = element("div", "bonus");
    const row = element("div", "referral-code");
    const controls = element("span", "referral-code-controls");
    const copy = element("button", "action", "Copy");
    const feedback = element("span", "copy-feedback");

    copy.type = "button";
    copy.setAttribute("aria-label", "Copy referral code for " + offer.name);
    feedback.setAttribute("role", "status");

    let feedbackTimer;
    let latestAttempt = 0;

    copy.addEventListener("click", async () => {
      const attempt = ++latestAttempt;
      clearTimeout(feedbackTimer);
      feedback.textContent = "";
      try {
        await navigator.clipboard.writeText(offer.referralCode);
      } catch {
        if (attempt === latestAttempt) {
          feedback.textContent = "Couldn’t copy automatically. Select the code to copy it manually.";
        }
        return;
      }

      if (attempt !== latestAttempt) return;
      feedback.textContent = "Copied";
      feedbackTimer = setTimeout(() => {
        feedback.textContent = "";
      }, 2000);
    });

    controls.append(element("code", "", offer.referralCode), copy);
    row.append(element("span", "", "Referral code"), controls);
    block.append(row, feedback);
    return block;
  }

  function createOfferCard(offer) {
    const card = element("article", "offer-card");
    const heading = element("div", "card-heading");
    const mark = element("span", "provider-mark", Array.from(offer.name.trim())[0].toUpperCase());
    mark.setAttribute("aria-hidden", "true");

    const title = element("div");
    title.append(element("h4", "", offer.name));
    if (offer.bonus) title.append(element("p", "bonus", offer.bonus));
    if (offer.referralCode) title.append(createReferralCode(offer));
    heading.append(mark, title);
    if (offer.sample) heading.append(element("span", "sample-label", "Sample"));
    card.append(heading);

    if (offer.eligibility) {
      const eligibility = element("p", "eligibility");
      eligibility.append(element("strong", "", "Eligibility"), " · " + offer.eligibility);
      card.append(eligibility);
    }

    const footer = element("div", "offer-footer");
    const dates = element("dl", "offer-dates");
    for (const [label, value] of [["Expires", offer.expiresOn], ["Last verified", offer.lastVerified]]) {
      if (value === null) continue;
      const date = element("dd");
      date.append(displayDate(value));
      dates.append(element("dt", "", label), date);
    }
    if (dates.childElementCount) footer.append(dates);

    const actions = element("div", "offer-actions");
    if (offer.referralUrl) actions.append(action("View offer", offer.referralUrl, offer));
    if (offer.referralEmail) {
      const recipient = encodeURIComponent(offer.referralEmail).replace("%40", "@");
      const message = new URLSearchParams({
        subject: "Referral request for " + offer.name,
        body: "Hi Shawn, could you send me a referral for " + offer.name + "? Thanks!",
      });
      const mailto = "mailto:" + recipient + "?" + message.toString().replaceAll("+", "%20");
      actions.append(action("Request by email", mailto, offer));
    }
    if (actions.childElementCount) footer.append(actions);
    if (footer.childElementCount) card.append(footer);
    return card;
  }

  function renderOffers() {
    if (!offers) return;

    const today = localDateKey(new Date());
    renderedOn = today;
    const active = offers.filter(offer => offer.expiresOn === null || offer.expiresOn >= today);
    const query = search.value.trim().toLowerCase();
    const terms = query ? query.split(/\s+/) : [];
    const visible = active.filter(offer => {
      if (selectedCategory && selectedCategory !== offer.category) return false;
      const text = [offer.name, offer.category, offer.bonus, offer.eligibility, offer.referralCode].join(" ").toLowerCase();
      return terms.every(term => text.includes(term));
    });

    const compareOffers = offerSorts[sort.value];
    const sections = document.createDocumentFragment();
    for (const category of categories) {
      const matches = visible.filter(offer => offer.category === category);
      if (matches.length === 0) continue;
      if (compareOffers) matches.sort(compareOffers);

      const group = element("section");
      const grid = element("div", "offer-grid");
      grid.append(...matches.map(createOfferCard));
      group.append(element("h3", "category-heading", category), grid);
      sections.append(group);
    }
    offerGroups.replaceChildren(sections);

    const hasFilters = Boolean(selectedCategory || query);
    const canClear = hasFilters && active.length > 0;
    sampleNote.hidden = !visible.some(offer => offer.sample);
    resultCount.textContent = visible.length === 1 ? "1 offer" : visible.length + " offers";
    emptyPanel.hidden = visible.length > 0;
    if (emptyPanel.hidden) return;

    emptyMessage.textContent = canClear ? "No offers match your search or category." : "There are no current referral offers.";
    resetFilters.hidden = !canClear;
  }

  function selectCategory(category) {
    selectedCategory = category;
    for (const button of filters.children) {
      button.setAttribute("aria-pressed", String(button.dataset.category === category));
    }
    renderOffers();
  }

  for (const category of ["", ...categories]) {
    const button = element("button", "filter-button", category || "All offers");
    button.type = "button";
    button.dataset.category = category;
    button.setAttribute("aria-pressed", String(category === selectedCategory));
    button.addEventListener("click", () => selectCategory(category));
    filters.append(button);
  }

  async function loadOffers() {
    emptyPanel.hidden = true;
    retry.hidden = true;
    resultCount.textContent = "Loading offers…";
    try {
      const response = await fetch("./referrals.json", { cache: "no-cache" });
      if (!response.ok) throw new Error("Offer file request failed.");

      const data = await response.json();
      if (!Array.isArray(data)) throw new Error("Expected an array of referral offers.");
      const records = data.map(normalizeOffer).filter(Boolean);
      if (data.length && !records.length) throw new Error("No valid referral offers in the file.");
      offers = records;
    } catch {
      resultCount.textContent = "Offers unavailable";
      emptyMessage.textContent = "The offer list couldn’t load. Please try again.";
      resetFilters.hidden = true;
      retry.hidden = false;
      emptyPanel.hidden = false;
      return;
    }
    renderOffers();
  }

  function refreshAtMidnight() {
    clearTimeout(expirationTimer);
    const now = new Date();
    if (renderedOn !== localDateKey(now)) renderOffers();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    expirationTimer = setTimeout(refreshAtMidnight, midnight - now);
  }

  search.addEventListener("input", renderOffers);
  sort.addEventListener("change", renderOffers);
  resetFilters.addEventListener("click", () => {
    search.value = "";
    selectCategory("");
    search.focus();
  });
  retry.addEventListener("click", loadOffers);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshAtMidnight();
  });

  updateThemeToggle();
  themeToggle.hidden = false;
  directoryControls.hidden = false;
  filters.hidden = false;
  refreshAtMidnight();
  loadOffers();
});
