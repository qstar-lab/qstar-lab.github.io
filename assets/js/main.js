(() => {
  const languageKey = "qstar-preferred-language";
  const pageClass = [...document.body.classList].find((name) => name.startsWith("page-")) || "page-home";
  const koreanTemplate = document.getElementById("qstar-korean-page");
  if (!koreanTemplate) return;

  const koreanPage = {
    body: koreanTemplate.innerHTML,
    title: koreanTemplate.dataset.title,
    description: koreanTemplate.dataset.description,
  };
  koreanTemplate.remove();
  const pages = {
    en: {
      body: document.body.innerHTML,
      title: document.title,
      description: document.querySelector('meta[name="description"]')?.content || "",
    },
    kr: koreanPage,
  };
  const activeKinds = new Map();
  const description = document.querySelector('meta[name="description"]');
  let header;
  let menuToggle;
  let navigation;
  let languageSwitch;
  let filters;
  let headerScrolled;
  let headerFrame = 0;
  let languageFrame = 0;
  let savedScrollBehavior = null;

  // Cache body elements once per render, and refresh after a language swap.
  const refreshPageElements = () => {
    header = document.querySelector("[data-header]");
    menuToggle = document.querySelector(".menu-toggle");
    navigation = menuToggle && document.getElementById(menuToggle.getAttribute("aria-controls"));
    languageSwitch = document.querySelector(".language-switch");
    filters = new Map();
    document.querySelectorAll(".filter-group").forEach((group) => {
      const inputs = group.querySelectorAll(".filter-input");
      const list = inputs[0] && document.getElementById(inputs[0].getAttribute("aria-controls"));
      if (!list) return;

      filters.set(list.id, {
        inputs,
        items: Array.from(list.querySelectorAll("[data-filter-kind]")),
        yearGroups: list.querySelectorAll("[data-filter-year-group]"),
        yearCounts: list.querySelectorAll("[data-publication-count-kind]"),
      });
    });
    headerScrolled = undefined;
  };

  const readPreferredLanguage = () => {
    try { return localStorage.getItem(languageKey); } catch { return null; }
  };

  const savePreferredLanguage = (language) => {
    try { localStorage.setItem(languageKey, language); } catch { /* Storage can be unavailable. */ }
  };

  const currentLanguage = () => document.documentElement.lang === "ko" ? "kr" : "en";

  const closeMenu = () => {
    if (!menuToggle || !navigation) return;
    menuToggle.setAttribute("aria-expanded", "false");
    navigation.classList.remove("is-open");
  };

  const updateHeader = () => {
    const scrolled = window.scrollY > 8;
    if (scrolled === headerScrolled) return;
    header?.classList.toggle("is-scrolled", scrolled);
    headerScrolled = scrolled;
  };

  const toggleMenu = (toggle) => {
    if (!navigation) return;
    const isOpen = toggle.getAttribute("aria-expanded") === "true";
    toggle.setAttribute("aria-expanded", String(!isOpen));
    navigation.classList.toggle("is-open", !isOpen);
  };

  const updateFilter = ({ inputs, items, yearGroups, yearCounts }, activeKind = "all") => {
    const matchesKind = (kind) => activeKind === "all" || kind === activeKind;
    inputs.forEach((input) => {
      input.checked = input.value === activeKind;
    });
    let visibleCount = 0;
    items.forEach((item) => {
      const visible = matchesKind(item.dataset.filterKind);
      item.hidden = !visible;
      if (!visible) return;
      visibleCount += 1;
      const number = item.querySelector(".publication-number");
      if (number) number.textContent = `[${visibleCount}]`;
    });
    yearGroups.forEach((group) => {
      group.hidden = !group.querySelector("[data-filter-kind]:not([hidden])");
    });
    yearCounts.forEach((count) => {
      count.hidden = !matchesKind(count.dataset.publicationCountKind);
    });
  };

  const updateFilters = () => filters.forEach((filter, id) => updateFilter(filter, activeKinds.get(id)));

  const replacePageLanguage = (language, focusSwitch = false) => {
    const nextPage = pages[language];
    const scrollPosition = window.scrollY;
    const closedYears = new Map();
    filters.forEach(({ yearGroups }, id) => {
      const years = new Set();
      yearGroups.forEach((group) => {
        if (!group.open) years.add(group.dataset.filterYearGroup);
      });
      closedYears.set(id, years);
    });
    cancelAnimationFrame(languageFrame);
    if (savedScrollBehavior === null) savedScrollBehavior = document.documentElement.style.scrollBehavior;
    document.documentElement.classList.add("language-swapping");
    document.documentElement.style.scrollBehavior = "auto";
    document.body.innerHTML = nextPage.body;
    document.body.className = `${pageClass} language-${language}`;
    document.documentElement.lang = language === "kr" ? "ko" : "en";
    document.title = nextPage.title;

    if (description) description.content = nextPage.description;

    refreshPageElements();
    filters.forEach(({ yearGroups }, id) => {
      yearGroups.forEach((group) => {
        group.open = !closedYears.get(id)?.has(group.dataset.filterYearGroup);
      });
    });
    updateHeader();
    updateFilters();
    if (focusSwitch) languageSwitch?.focus({ preventScroll: true });
    window.scrollTo(0, scrollPosition);
    languageFrame = requestAnimationFrame(() => {
      window.scrollTo(0, scrollPosition);
      languageFrame = requestAnimationFrame(() => {
        window.scrollTo(0, scrollPosition);
        document.documentElement.style.scrollBehavior = savedScrollBehavior;
        savedScrollBehavior = null;
        document.documentElement.classList.remove("language-swapping");
        languageFrame = 0;
      });
    });
  };

  const showLanguage = (language, rememberChoice = false, focusSwitch = false) => {
    if (language === currentLanguage()) {
      if (rememberChoice) savePreferredLanguage(language);
      return;
    }
    if (!pages[language]) return;
    replacePageLanguage(language, focusSwitch);
    if (rememberChoice) savePreferredLanguage(language);
  };

  const detectLanguage = () => {
    const savedLanguage = readPreferredLanguage();
    if (savedLanguage === "kr" || savedLanguage === "en") {
      showLanguage(savedLanguage);
      return;
    }
    const browserLanguage = navigator.languages?.[0] || navigator.language || "";
    showLanguage(/^ko(?:[-_]|$)/i.test(browserLanguage) ? "kr" : "en");
  };

  // Delegate once: controls keep working when language switching replaces the body.
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    if (target.closest(".language-switch") && !event.defaultPrevented) {
      showLanguage(currentLanguage() === "kr" ? "en" : "kr", true, event.detail === 0);
      return;
    }

    const toggle = target.closest(".menu-toggle");
    if (toggle) {
      toggleMenu(toggle);
      return;
    }

    if (target.closest(".site-nav a") || !target.closest("[data-header]")) closeMenu();
  });

  document.addEventListener("change", (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.matches(".filter-input") || !input.checked) return;

    const id = input.getAttribute("aria-controls");
    const filter = filters.get(id);
    if (!filter) return;
    if (input.value === "all" || filter.items.some((item) => item.dataset.filterKind === input.value)) {
      activeKinds.set(id, input.value);
    }
    updateFilter(filter, activeKinds.get(id));
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (menuToggle?.getAttribute("aria-expanded") === "true") {
      closeMenu();
      menuToggle.focus();
    }
  });

  window.addEventListener("resize", () => { if (window.innerWidth > 900) closeMenu(); });
  window.addEventListener("scroll", () => {
    if (headerFrame) return;
    headerFrame = requestAnimationFrame(() => {
      headerFrame = 0;
      updateHeader();
    });
  }, { passive: true });
  refreshPageElements();
  updateHeader();
  updateFilters();
  detectLanguage();
})();
