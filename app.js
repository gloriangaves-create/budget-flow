/**
 * BudgetFlow — Персональний трекер фінансів та бюджету
 * Pure Modular Vanilla JavaScript (Zero external runtime dependencies)
 */

(function () {
  'use strict';

  const STORAGE_KEY = 'budgetflow_state_v1';
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const CURRENCIES = {
    UAH: { symbol: '₴', code: 'UAH', label: '₴ UAH' },
    USD: { symbol: '$', code: 'USD', label: '$ USD' },
    EUR: { symbol: '€', code: 'EUR', label: '€ EUR' }
  };

  /**
   * Warm Swiss Financial Ledger Category Palette
   * Strictly emerald, teal, sage, amber, ochre, terracotta, bronze, slate-blue, olive — zero purple/violet.
   */
  const CATEGORIES = [
    { id: 'Зарплата', label: 'Зарплата', group: 'income', color: 'hsl(158, 62%, 34%)', code: 'ЗП' },
    { id: 'Фріланс', label: 'Фріланс', group: 'income', color: 'hsl(182, 58%, 36%)', code: 'ФР' },
    { id: 'Інвестиції', label: 'Інвестиції', group: 'income', color: 'hsl(142, 46%, 38%)', code: 'ІН' },
    { id: 'Продукти', label: 'Продукти', group: 'expense', color: 'hsl(160, 54%, 36%)', code: 'ПР' },
    { id: 'Житло', label: 'Житло', group: 'expense', color: 'hsl(202, 50%, 42%)', code: 'ЖТ' },
    { id: 'Транспорт', label: 'Транспорт', group: 'expense', color: 'hsl(36, 84%, 45%)', code: 'ТР' },
    { id: 'Кафе', label: 'Кафе', group: 'expense', color: 'hsl(24, 72%, 48%)', code: 'КФ' },
    { id: "Здоров'я", label: "Здоров'я", group: 'expense', color: 'hsl(174, 56%, 36%)', code: 'ЗД' },
    { id: 'Підписки', label: 'Підписки', group: 'expense', color: 'hsl(192, 46%, 44%)', code: 'ПД' },
    { id: 'Розваги', label: 'Розваги', group: 'expense', color: 'hsl(12, 70%, 50%)', code: 'РЗ' },
    { id: 'Інше', label: 'Інше', group: 'both', color: 'hsl(84, 34%, 40%)', code: 'ІШ' }
  ];

  const EXPENSE_CATEGORIES = CATEGORIES.filter((c) => c.group === 'expense' || c.group === 'both');

  const UK_MONTHS_SHORT = [
    'Січ', 'Лют', 'Бер', 'Кві', 'Тра', 'Чер',
    'Лип', 'Сер', 'Вер', 'Жов', 'Лис', 'Гру'
  ];

  const UK_MONTHS_FULL = [
    'Січень', 'Лютий', 'Березень', 'Квітень', 'Травень', 'Червень',
    'Липень', 'Серпень', 'Вересень', 'Жовтень', 'Листопад', 'Грудень'
  ];

  // Utility helpers for dates
  function getTodayISO() {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function getCurrentMonthISO() {
    return getTodayISO().slice(0, 7);
  }

  function shiftMonth(ym, delta) {
    const [yearStr, monthStr] = ym.split('-');
    let year = parseInt(yearStr, 10);
    let monthIndex = parseInt(monthStr, 10) - 1 + delta;
    while (monthIndex < 0) {
      monthIndex += 12;
      year -= 1;
    }
    while (monthIndex >= 12) {
      monthIndex -= 12;
      year += 1;
    }
    return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  }

  function getDaysInMonth(ym) {
    const [y, m] = ym.split('-').map(Number);
    return new Date(y, m, 0).getDate();
  }

  function formatMonthLabel(ym) {
    if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return '';
    const [y, m] = ym.split('-').map(Number);
    return `${UK_MONTHS_FULL[m - 1]} ${y}`;
  }

  function formatShortDate(isoDate) {
    if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || '';
    const [y, m, d] = isoDate.split('-').map(Number);
    return `${d} ${UK_MONTHS_SHORT[m - 1].toLowerCase()}. ${y}`;
  }

  function generateId() {
    return 'tx_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  }

  function getCategoryMeta(catId) {
    return CATEGORIES.find((c) => c.id === catId) || CATEGORIES[CATEGORIES.length - 1];
  }

  // Application State
  const state = {
    theme: 'light',
    currency: 'UAH',
    selectedMonth: getCurrentMonthISO(),
    chartMode: '6m', // '6m' | 'daily'
    formType: 'expense', // 'expense' | 'income'
    editingId: null,
    highlightedCategory: null,
    filters: {
      search: '',
      type: 'all',
      category: 'all'
    },
    transactions: [],
    budgets: {}
  };

  // DOM References (every ID statically present in index.html)
  const dom = {
    prevMonthBtn: document.getElementById('prev-month-btn'),
    filterMonth: document.getElementById('filter-month'),
    nextMonthBtn: document.getElementById('next-month-btn'),
    currencySelect: document.getElementById('currency-select'),
    loadDemoBtn: document.getElementById('load-demo-btn'),
    themeToggleBtn: document.getElementById('theme-toggle-btn'),
    themeIconMoon: document.getElementById('theme-icon-moon'),
    themeIconSun: document.getElementById('theme-icon-sun'),

    metricBalance: document.getElementById('metric-balance'),
    metricBalanceSub: document.getElementById('metric-balance-sub'),
    metricIncome: document.getElementById('metric-income'),
    metricIncomeSub: document.getElementById('metric-income-sub'),
    metricExpense: document.getElementById('metric-expense'),
    metricExpenseSub: document.getElementById('metric-expense-sub'),
    metricSavings: document.getElementById('metric-savings'),
    metricSavingsSub: document.getElementById('metric-savings-sub'),

    donutMonthLabel: document.getElementById('donut-month-label'),
    donutSvg: document.getElementById('donut-svg'),
    donutCenterLabel: document.getElementById('donut-center-label'),
    donutCenterAmount: document.getElementById('donut-center-amount'),
    donutCenterPct: document.getElementById('donut-center-pct'),
    donutLegend: document.getElementById('donut-legend'),

    cashflowSubtitle: document.getElementById('cashflow-subtitle'),
    chartMode6m: document.getElementById('chart-mode-6m'),
    chartModeDaily: document.getElementById('chart-mode-daily'),
    cashflowSvgContainer: document.getElementById('cashflow-svg-container'),
    cashflowSvg: document.getElementById('cashflow-svg'),
    cashflowTooltip: document.getElementById('cashflow-tooltip'),

    formPanelTitle: document.getElementById('form-panel-title'),
    editModeBanner: document.getElementById('edit-mode-banner'),
    cancelEditBtn: document.getElementById('cancel-edit-btn'),
    transactionForm: document.getElementById('transaction-form'),
    editingTxId: document.getElementById('editing-tx-id'),
    typeBtnExpense: document.getElementById('type-btn-expense'),
    typeBtnIncome: document.getElementById('type-btn-income'),
    txTitle: document.getElementById('tx-title'),
    txAmount: document.getElementById('tx-amount'),
    txDate: document.getElementById('tx-date'),
    txCategory: document.getElementById('tx-category'),
    txNote: document.getElementById('tx-note'),
    submitTxBtn: document.getElementById('submit-tx-btn'),
    resetFormBtn: document.getElementById('reset-form-btn'),

    openBudgetModalBtn: document.getElementById('open-budget-modal-btn'),
    budgetTotalSummary: document.getElementById('budget-total-summary'),
    budgetProgressList: document.getElementById('budget-progress-list'),

    filterSearch: document.getElementById('filter-search'),
    filterType: document.getElementById('filter-type'),
    filterCategory: document.getElementById('filter-category'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),
    ledgerCountLabel: document.getElementById('ledger-count-label'),
    ledgerFilteredNet: document.getElementById('ledger-filtered-net'),
    transactionsList: document.getElementById('transactions-list'),
    ledgerEmptyState: document.getElementById('ledger-empty-state'),
    emptyLoadDemoBtn: document.getElementById('empty-load-demo-btn'),

    exportCsvBtn: document.getElementById('export-csv-btn'),
    exportJsonBtn: document.getElementById('export-json-btn'),
    importJsonBtn: document.getElementById('import-json-btn'),
    importJsonInput: document.getElementById('import-json-input'),
    clearDataBtn: document.getElementById('clear-data-btn'),

    budgetModalBackdrop: document.getElementById('budget-modal-backdrop'),
    closeBudgetModalBtn: document.getElementById('close-budget-modal-btn'),
    budgetLimitsForm: document.getElementById('budget-limits-form'),
    budgetInputsContainer: document.getElementById('budget-inputs-container'),
    cancelBudgetModalBtn: document.getElementById('cancel-budget-modal-btn'),
    saveBudgetsBtn: document.getElementById('save-budgets-btn'),

    confirmClearBackdrop: document.getElementById('confirm-clear-backdrop'),
    closeClearModalBtn: document.getElementById('close-clear-modal-btn'),
    cancelClearBtn: document.getElementById('cancel-clear-btn'),
    confirmClearBtn: document.getElementById('confirm-clear-btn'),

    toastRegion: document.getElementById('toast-region')
  };

  // ==========================================================================
  // Formatting & Persistence
  // ==========================================================================

  function getCurrencySymbol() {
    return (CURRENCIES[state.currency] || CURRENCIES.UAH).symbol;
  }

  function formatMoney(value, options = {}) {
    const { showSign = false, decimals = 2 } = options;
    const sym = getCurrencySymbol();
    const num = Number(value) || 0;
    const absVal = Math.abs(num);
    const formatted = absVal.toLocaleString('uk-UA', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
    if (num < 0) {
      return `−${sym}${formatted}`;
    }
    if (showSign && num > 0) {
      return `+${sym}${formatted}`;
    }
    return `${sym}${formatted}`;
  }

  function formatCompactMoney(value) {
    const sym = getCurrencySymbol();
    const num = Math.abs(Number(value) || 0);
    if (num >= 1000000) {
      return `${sym}${(num / 1000000).toFixed(1)}M`;
    }
    if (num >= 1000) {
      const k = num >= 10000 ? Math.round(num / 1000) : (num / 1000).toFixed(1).replace(/\.0$/, '');
      return `${sym}${k}k`;
    }
    return `${sym}${Math.round(num)}`;
  }

  function saveState() {
    try {
      const payload = {
        theme: state.theme,
        currency: state.currency,
        selectedMonth: state.selectedMonth,
        chartMode: state.chartMode,
        transactions: state.transactions,
        budgets: state.budgets
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch (err) {
      console.error('Помилка збереження у localStorage:', err);
    }
  }

  function sanitizeTransaction(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const type = raw.type === 'income' ? 'income' : 'expense';
    const amount = Number(raw.amount);
    if (!Number.isFinite(amount) || amount <= 0) return null;
    const title = String(raw.title || '').trim();
    if (!title) return null;
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.date || '')) ? String(raw.date) : getTodayISO();
    const catExists = CATEGORIES.some((c) => c.id === raw.category);
    const category = catExists ? raw.category : 'Інше';
    const note = String(raw.note || '').trim().slice(0, 180);
    return {
      id: String(raw.id || generateId()),
      type,
      title: title.slice(0, 90),
      amount: Math.round(amount * 100) / 100,
      category,
      date,
      note
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;

      if (parsed.theme === 'dark' || parsed.theme === 'light') {
        state.theme = parsed.theme;
      }
      if (parsed.currency && CURRENCIES[parsed.currency]) {
        state.currency = parsed.currency;
      }
      if (parsed.selectedMonth && /^\d{4}-\d{2}$/.test(parsed.selectedMonth)) {
        state.selectedMonth = parsed.selectedMonth;
      }
      if (parsed.chartMode === 'daily' || parsed.chartMode === '6m') {
        state.chartMode = parsed.chartMode;
      }
      if (Array.isArray(parsed.transactions)) {
        state.transactions = parsed.transactions
          .map(sanitizeTransaction)
          .filter(Boolean);
      }
      if (parsed.budgets && typeof parsed.budgets === 'object') {
        const cleanBudgets = {};
        EXPENSE_CATEGORIES.forEach((cat) => {
          const val = Number(parsed.budgets[cat.id]);
          if (Number.isFinite(val) && val > 0) {
            cleanBudgets[cat.id] = Math.round(val * 100) / 100;
          }
        });
        state.budgets = cleanBudgets;
      }
    } catch (err) {
      console.error('Помилка читання localStorage:', err);
    }
  }

  function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast-message';
    toast.textContent = message;
    dom.toastRegion.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3200);
  }

  // ==========================================================================
  // Theme & Controls Sync
  // ==========================================================================

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
    const isDark = state.theme === 'dark';
    dom.themeIconMoon.hidden = isDark;
    dom.themeIconSun.hidden = !isDark;
  }

  function populateFilterCategories() {
    dom.filterCategory.innerHTML = '';
    const allOpt = document.createElement('option');
    allOpt.value = 'all';
    allOpt.textContent = 'Усі категорії';
    dom.filterCategory.appendChild(allOpt);

    CATEGORIES.forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = cat.id;
      opt.textContent = cat.label;
      dom.filterCategory.appendChild(opt);
    });
  }

  function populateFormCategories(selectedValue) {
    const currentType = state.formType;
    const primary = CATEGORIES.filter((c) => c.group === currentType || c.group === 'both');
    const secondary = CATEGORIES.filter((c) => c.group !== currentType && c.group !== 'both');

    dom.txCategory.innerHTML = '';

    const primaryGroup = document.createElement('optgroup');
    primaryGroup.label = currentType === 'income' ? 'Категорії доходів' : 'Категорії витрат';
    primary.forEach((cat) => {
      const opt = document.createElement('option');
      opt.value = cat.id;
      opt.textContent = cat.label;
      primaryGroup.appendChild(opt);
    });
    dom.txCategory.appendChild(primaryGroup);

    if (secondary.length > 0) {
      const secondaryGroup = document.createElement('optgroup');
      secondaryGroup.label = 'Інші категорії';
      secondary.forEach((cat) => {
        const opt = document.createElement('option');
        opt.value = cat.id;
        opt.textContent = cat.label;
        secondaryGroup.appendChild(opt);
      });
      dom.txCategory.appendChild(secondaryGroup);
    }

    if (selectedValue && CATEGORIES.some((c) => c.id === selectedValue)) {
      dom.txCategory.value = selectedValue;
    } else if (primary.length > 0) {
      dom.txCategory.value = primary[0].id;
    }
  }

  function setFormType(type, preserveCategory) {
    state.formType = type === 'income' ? 'income' : 'expense';
    const isIncome = state.formType === 'income';

    dom.typeBtnIncome.classList.toggle('is-active', isIncome);
    dom.typeBtnIncome.setAttribute('aria-pressed', String(isIncome));

    dom.typeBtnExpense.classList.toggle('is-active', !isIncome);
    dom.typeBtnExpense.setAttribute('aria-pressed', String(!isIncome));

    populateFormCategories(preserveCategory);
  }

  // ==========================================================================
  // Realistic Ukrainian Demo Data Generator
  // ==========================================================================

  function buildDemoDataset() {
    const baseMonth = getCurrentMonthISO();
    const todayDay = Math.min(parseInt(getTodayISO().slice(8, 10), 10) || 18, 28);

    const makeDate = (monthOffset, day) => {
      const ym = shiftMonth(baseMonth, monthOffset);
      const maxD = getDaysInMonth(ym);
      const safeDay = String(Math.min(Math.max(1, day), maxD)).padStart(2, '0');
      return `${ym}-${safeDay}`;
    };

    const demoTransactions = [
      // Current month (offset 0)
      { type: 'income', title: 'Основна зарплата (IT-компанія)', amount: 62000, category: 'Зарплата', date: makeDate(0, Math.min(5, todayDay)), note: 'Виплата за першу половину та основний оклад' },
      { type: 'income', title: 'Дизайн та верстка лендингу', amount: 14500, category: 'Фріланс', date: makeDate(0, Math.min(11, todayDay)), note: 'Замовлення для локальної кав’ярні' },
      { type: 'income', title: 'Купонна виплата ОВДП', amount: 3400, category: 'Інвестиції', date: makeDate(0, Math.min(14, todayDay)), note: 'Військові облігації у портфелі' },

      { type: 'expense', title: 'Оренда квартири та комунальні', amount: 16800, category: 'Житло', date: makeDate(0, Math.min(3, todayDay)), note: 'Квартира + електроенергія та інтернет' },
      { type: 'expense', title: 'Щотижнева закупівля в Сільпо', amount: 4250, category: 'Продукти', date: makeDate(0, Math.min(4, todayDay)), note: 'Овочі, риба, молочні продукти' },
      { type: 'expense', title: 'Фермерський ринок та АТБ', amount: 3680, category: 'Продукти', date: makeDate(0, Math.min(10, todayDay)), note: 'Фрукти, крупи, побутові дрібниці' },
      { type: 'expense', title: 'Продукти додому (Novus)', amount: 2920, category: 'Продукти', date: makeDate(0, Math.min(16, todayDay)), note: 'М’ясо, сир, кава в зернах' },
      { type: 'expense', title: 'Проїзний, метро та поїздки Uklon', amount: 2450, category: 'Транспорт', date: makeDate(0, Math.min(8, todayDay)), note: 'Поїздки містом та картка транспорту' },
      { type: 'expense', title: 'Вечеря з друзями та спешелті кава', amount: 3480, category: 'Кафе', date: makeDate(0, Math.min(12, todayDay)), note: 'Бістро в центрі + кав’ярня біля дому' },
      { type: 'expense', title: 'Стоматологічний огляд і аптека', amount: 2900, category: "Здоров'я", date: makeDate(0, Math.min(9, todayDay)), note: 'Профілактична гігієна та вітаміни' },
      { type: 'expense', title: 'Хмарне сховище, YouTube Premium, IDE', amount: 1390, category: 'Підписки', date: makeDate(0, Math.min(2, todayDay)), note: 'Щомісячні цифрові сервіси' },
      { type: 'expense', title: 'Квитки в театр та книгарня Сенс', amount: 2750, category: 'Розваги', date: makeDate(0, Math.min(15, todayDay)), note: 'Дві нові книги українських авторів та вистава' },
      { type: 'expense', title: 'Донат на благодійний збір', amount: 2500, category: 'Інше', date: makeDate(0, Math.min(6, todayDay)), note: 'Підтримка волонтерського фонду' },

      // Month -1
      { type: 'income', title: 'Основна зарплата', amount: 62000, category: 'Зарплата', date: makeDate(-1, 5), note: 'Щомісячна виплата' },
      { type: 'income', title: 'Консультація з фронтенд-архітектури', amount: 9200, category: 'Фріланс', date: makeDate(-1, 18), note: 'Аудит продуктивності застосунку' },
      { type: 'expense', title: 'Оренда квартири та комунальні', amount: 16400, category: 'Житло', date: makeDate(-1, 3), note: 'Оренда + водопостачання' },
      { type: 'expense', title: 'Продукти за місяць', amount: 11400, category: 'Продукти', date: makeDate(-1, 12), note: 'Супермаркети та локальна пекарня' },
      { type: 'expense', title: 'Транспорт та квитки Укрзалізниці', amount: 3150, category: 'Транспорт', date: makeDate(-1, 20), note: 'Подорож Інтерсіті на вихідні' },
      { type: 'expense', title: 'Кафе та обіди', amount: 3100, category: 'Кафе', date: makeDate(-1, 15), note: 'Бізнес-ланчі та кава' },
      { type: 'expense', title: 'Цифрові підписки', amount: 1390, category: 'Підписки', date: makeDate(-1, 2), note: 'Музика, хмара, робочі сервіси' },
      { type: 'expense', title: 'Кіно та концерт', amount: 2100, category: 'Розваги', date: makeDate(-1, 24), note: 'Вечірній вихід' },

      // Month -2
      { type: 'income', title: 'Основна зарплата', amount: 60000, category: 'Зарплата', date: makeDate(-2, 5), note: 'Щомісячна виплата' },
      { type: 'income', title: 'Дивіденди та відсотки за депозитом', amount: 2800, category: 'Інвестиції', date: makeDate(-2, 22), note: 'Гривневий ощадний рахунок' },
      { type: 'expense', title: 'Оренда квартири та комунальні', amount: 16100, category: 'Житло', date: makeDate(-2, 3), note: 'Щомісячний платіж' },
      { type: 'expense', title: 'Продукти харчування', amount: 10850, category: 'Продукти', date: makeDate(-2, 11), note: 'Сільпо та фермерська лавка' },
      { type: 'expense', title: 'Абонемент у спортзал та аналізи', amount: 4200, category: "Здоров'я", date: makeDate(-2, 7), note: 'Квартальне тренування' },
      { type: 'expense', title: 'Міський транспорт та таксі', amount: 2100, category: 'Транспорт', date: makeDate(-2, 17), note: 'Поїздки містом' },
      { type: 'expense', title: 'Кав’ярні та зустрічі', amount: 2650, category: 'Кафе', date: makeDate(-2, 19), note: '' },

      // Month -3
      { type: 'income', title: 'Основна зарплата', amount: 60000, category: 'Зарплата', date: makeDate(-3, 5), note: 'Щомісячна виплата' },
      { type: 'income', title: 'Фріланс: інтеграція платіжного шлюзу', amount: 16000, category: 'Фріланс', date: makeDate(-3, 21), note: 'Проєкт під ключ' },
      { type: 'expense', title: 'Оренда квартири та комунальні', amount: 15900, category: 'Житло', date: makeDate(-3, 3), note: '' },
      { type: 'expense', title: 'Продукти харчування', amount: 11200, category: 'Продукти', date: makeDate(-3, 14), note: '' },
      { type: 'expense', title: 'Нові кросівки та подарунок близьким', amount: 5400, category: 'Інше', date: makeDate(-3, 25), note: 'День народження сестри' },
      { type: 'expense', title: 'Кафе та ресторани', amount: 3400, category: 'Кафе', date: makeDate(-3, 16), note: '' },

      // Month -4
      { type: 'income', title: 'Основна зарплата', amount: 58000, category: 'Зарплата', date: makeDate(-4, 5), note: '' },
      { type: 'expense', title: 'Оренда квартири та комунальні', amount: 15800, category: 'Житло', date: makeDate(-4, 3), note: '' },
      { type: 'expense', title: 'Продукти харчування', amount: 10300, category: 'Продукти', date: makeDate(-4, 13), note: '' },
      { type: 'expense', title: 'Поїздка в Карпати (вихідні)', amount: 6800, category: 'Розваги', date: makeDate(-4, 19), note: 'Садиба та похід у гори' },
      { type: 'expense', title: 'Транспорт і квитки', amount: 2800, category: 'Транспорт', date: makeDate(-4, 18), note: '' },

      // Month -5
      { type: 'income', title: 'Основна зарплата', amount: 58000, category: 'Зарплата', date: makeDate(-5, 5), note: '' },
      { type: 'income', title: 'Купон ОВДП', amount: 3100, category: 'Інвестиції', date: makeDate(-5, 14), note: '' },
      { type: 'expense', title: 'Оренда квартири та комунальні', amount: 15800, category: 'Житло', date: makeDate(-5, 3), note: '' },
      { type: 'expense', title: 'Продукти харчування', amount: 9950, category: 'Продукти', date: makeDate(-5, 10), note: '' },
      { type: 'expense', title: 'Кафе, книги та підписки', amount: 3950, category: 'Кафе', date: makeDate(-5, 22), note: '' }
    ].map((item, idx) => ({
      id: `demo_${Date.now().toString(36)}_${idx}`,
      ...item
    }));

    // Realistic monthly budgets demonstrating safe (<80%), warning (80-100%), and alert (>100%)
    const demoBudgets = {
      'Житло': 17500,      // 16800 / 17500 = 96% (Amber warning)
      'Продукти': 12500,   // 10850 / 12500 = 86.8% (Amber warning)
      'Транспорт': 3500,   // 2450 / 3500 = 70% (Emerald safe)
      'Кафе': 3200,        // 3480 / 3200 = 108.8% (Coral alert)
      "Здоров'я": 4500,    // 2900 / 4500 = 64.4% (Emerald safe)
      'Підписки': 1800,    // 1390 / 1800 = 77.2% (Emerald safe)
      'Розваги': 3500,     // 2750 / 3500 = 78.6% (Emerald safe)
      'Інше': 4000         // 2500 / 4000 = 62.5% (Emerald safe)
    };

    return { baseMonth, demoTransactions, demoBudgets };
  }

  function loadDemoData() {
    const { baseMonth, demoTransactions, demoBudgets } = buildDemoDataset();
    state.transactions = demoTransactions;
    state.budgets = demoBudgets;
    state.selectedMonth = baseMonth;
    state.currency = 'UAH';
    state.filters = { search: '', type: 'all', category: 'all' };
    dom.filterSearch.value = '';
    dom.filterType.value = 'all';
    dom.filterCategory.value = 'all';
    dom.currencySelect.value = 'UAH';
    dom.filterMonth.value = baseMonth;
    exitEditMode();
    saveState();
    renderAll();
    showToast('Демо-дані за 6 місяців та ліміти бюджету завантажено');
  }

  // ==========================================================================
  // Filtering & Metrics Calculation
  // ==========================================================================

  function getMonthTransactions(ym) {
    return state.transactions.filter((tx) => tx.date.startsWith(ym));
  }

  function getFilteredTransactions() {
    const query = state.filters.search.trim().toLowerCase();
    return state.transactions
      .filter((tx) => {
        if (state.selectedMonth && !tx.date.startsWith(state.selectedMonth)) {
          return false;
        }
        if (state.filters.type !== 'all' && tx.type !== state.filters.type) {
          return false;
        }
        if (state.filters.category !== 'all' && tx.category !== state.filters.category) {
          return false;
        }
        if (query) {
          const hay = `${tx.title} ${tx.note} ${tx.category}`.toLowerCase();
          if (!hay.includes(query)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return b.id.localeCompare(a.id);
      });
  }

  function renderSummaryMetrics() {
    let totalAllTime = 0;
    state.transactions.forEach((tx) => {
      totalAllTime += tx.type === 'income' ? tx.amount : -tx.amount;
    });

    const monthTxs = getMonthTransactions(state.selectedMonth);
    let monthIncome = 0;
    let monthExpense = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    monthTxs.forEach((tx) => {
      if (tx.type === 'income') {
        monthIncome += tx.amount;
        incomeCount += 1;
      } else {
        monthExpense += tx.amount;
        expenseCount += 1;
      }
    });

    const monthNet = monthIncome - monthExpense;
    const savingsRate = monthIncome > 0 ? ((monthIncome - monthExpense) / monthIncome) * 100 : 0;

    dom.metricBalance.textContent = formatMoney(totalAllTime);
    dom.metricBalance.classList.toggle('is-negative', totalAllTime < 0);
    dom.metricBalanceSub.textContent = `Сальдо за ${formatMonthLabel(state.selectedMonth).toLowerCase()}: ${formatMoney(monthNet, { showSign: true })}`;

    dom.metricIncome.textContent = formatMoney(monthIncome);
    dom.metricIncomeSub.textContent = `${incomeCount} ${pluralizeUk(incomeCount, 'надходження', 'надходження', 'надходжень')} у вибраному місяці`;

    dom.metricExpense.textContent = formatMoney(monthExpense);
    dom.metricExpenseSub.textContent = `${expenseCount} ${pluralizeUk(expenseCount, 'витрата', 'витрати', 'витрат')} у вибраному місяці`;

    dom.metricSavings.textContent = `${savingsRate.toFixed(1)}%`;
    dom.metricSavings.classList.toggle('is-positive', monthIncome > 0 && savingsRate >= 20);
    dom.metricSavings.classList.toggle('is-negative', monthIncome > 0 && savingsRate < 0);

    if (monthIncome === 0 && monthExpense === 0) {
      dom.metricSavingsSub.textContent = 'Додайте доходи для розрахунку норми';
    } else if (monthIncome === 0 && monthExpense > 0) {
      dom.metricSavingsSub.textContent = 'Витрати без зафіксованих доходів за місяць';
    } else if (savingsRate >= 20) {
      dom.metricSavingsSub.textContent = 'Відмінний темп накопичення капіталу';
    } else if (savingsRate >= 0) {
      dom.metricSavingsSub.textContent = 'Позитивний баланс грошового потоку';
    } else {
      dom.metricSavingsSub.textContent = 'Витрати перевищують доходи за місяць';
    }
  }

  function pluralizeUk(count, one, few, many) {
    const n = Math.abs(count) % 100;
    const n1 = n % 10;
    if (n > 10 && n < 20) return many;
    if (n1 > 1 && n1 < 5) return few;
    if (n1 === 1) return one;
    return many;
  }

  // ==========================================================================
  // Interactive Pure SVG Donut Chart
  // ==========================================================================

  function polarToCartesian(cx, cy, r, angleDeg) {
    const rad = ((angleDeg - 90) * Math.PI) / 180;
    return {
      x: cx + r * Math.cos(rad),
      y: cy + r * Math.sin(rad)
    };
  }

  function describeAnnularSector(cx, cy, rOuter, rInner, startAngle, endAngle) {
    const sweep = endAngle - startAngle;
    if (sweep >= 359.95) {
      // Split full circle into two 180-degree annular halves
      const midAngle = startAngle + 180;
      return (
        describeAnnularSector(cx, cy, rOuter, rInner, startAngle, midAngle) +
        ' ' +
        describeAnnularSector(cx, cy, rOuter, rInner, midAngle, startAngle + 359.95)
      );
    }

    const largeArc = sweep > 180 ? 1 : 0;
    const outerStart = polarToCartesian(cx, cy, rOuter, endAngle);
    const outerEnd = polarToCartesian(cx, cy, rOuter, startAngle);
    const innerStart = polarToCartesian(cx, cy, rInner, startAngle);
    const innerEnd = polarToCartesian(cx, cy, rInner, endAngle);

    return [
      'M', outerStart.x.toFixed(2), outerStart.y.toFixed(2),
      'A', rOuter, rOuter, 0, largeArc, 0, outerEnd.x.toFixed(2), outerEnd.y.toFixed(2),
      'L', innerStart.x.toFixed(2), innerStart.y.toFixed(2),
      'A', rInner, rInner, 0, largeArc, 1, innerEnd.x.toFixed(2), innerEnd.y.toFixed(2),
      'Z'
    ].join(' ');
  }

  function renderDonutChart() {
    const monthTxs = getMonthTransactions(state.selectedMonth);
    dom.donutMonthLabel.textContent = `Витрати за ${formatMonthLabel(state.selectedMonth).toLowerCase()}`;

    const totalsMap = new Map();
    let totalExpenses = 0;

    monthTxs.forEach((tx) => {
      if (tx.type === 'expense') {
        totalExpenses += tx.amount;
        totalsMap.set(tx.category, (totalsMap.get(tx.category) || 0) + tx.amount);
      }
    });

    const breakdown = Array.from(totalsMap.entries())
      .map(([catId, amount]) => {
        const meta = getCategoryMeta(catId);
        return {
          id: catId,
          label: meta.label,
          color: meta.color,
          amount,
          pct: totalExpenses > 0 ? (amount / totalExpenses) * 100 : 0
        };
      })
      .sort((a, b) => b.amount - a.amount);

    dom.donutSvg.innerHTML = '';
    dom.donutLegend.innerHTML = '';
    dom.donutSvg.classList.remove('has-highlight');

    const cx = 105;
    const cy = 105;
    const rOuter = 90;
    const rInner = 60;

    const setCenterDefault = () => {
      dom.donutCenterLabel.textContent = 'Усього витрат';
      dom.donutCenterAmount.textContent = formatMoney(totalExpenses, { decimals: 0 });
      dom.donutCenterPct.textContent = totalExpenses > 0 ? `${breakdown.length} кат.` : '0%';
    };

    if (breakdown.length === 0) {
      const emptyRing = document.createElementNS(SVG_NS, 'circle');
      emptyRing.setAttribute('cx', String(cx));
      emptyRing.setAttribute('cy', String(cy));
      emptyRing.setAttribute('r', String((rOuter + rInner) / 2));
      emptyRing.setAttribute('fill', 'none');
      emptyRing.setAttribute('stroke', 'var(--border-subtle)');
      emptyRing.setAttribute('stroke-width', String(rOuter - rInner));
      dom.donutSvg.appendChild(emptyRing);

      setCenterDefault();

      const emptyLi = document.createElement('li');
      emptyLi.className = 'panel-subtitle';
      emptyLi.style.padding = '0.75rem 0.25rem';
      emptyLi.textContent = 'У вибраному місяці ще немає витрат для побудови структури.';
      dom.donutLegend.appendChild(emptyLi);
      return;
    }

    setCenterDefault();

    const sliceNodes = new Map();
    const legendNodes = new Map();

    const highlightCategory = (catId) => {
      const target = breakdown.find((item) => item.id === catId);
      if (!target) return;
      dom.donutSvg.classList.add('has-highlight');
      sliceNodes.forEach((node, id) => node.classList.toggle('is-highlighted', id === catId));
      legendNodes.forEach((node, id) => node.classList.toggle('is-highlighted', id === catId));
      dom.donutCenterLabel.textContent = target.label;
      dom.donutCenterAmount.textContent = formatMoney(target.amount, { decimals: 0 });
      dom.donutCenterPct.textContent = `${target.pct.toFixed(1)}%`;
    };

    const clearHighlight = () => {
      dom.donutSvg.classList.remove('has-highlight');
      sliceNodes.forEach((node) => node.classList.remove('is-highlighted'));
      legendNodes.forEach((node) => node.classList.remove('is-highlighted'));
      setCenterDefault();
    };

    let currentAngle = 0;
    const gapDeg = breakdown.length > 1 ? 1.4 : 0;

    breakdown.forEach((item) => {
      const rawSweep = (item.amount / totalExpenses) * 360;
      const start = currentAngle + gapDeg / 2;
      const end = currentAngle + Math.max(rawSweep - gapDeg / 2, 0.8);
      currentAngle += rawSweep;

      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', describeAnnularSector(cx, cy, rOuter, rInner, start, end));
      path.setAttribute('fill', item.color);
      path.setAttribute('class', 'donut-slice');
      path.setAttribute('tabindex', '0');
      path.setAttribute('role', 'button');
      path.setAttribute('aria-label', `${item.label}: ${formatMoney(item.amount)} (${item.pct.toFixed(1)}%)`);

      path.addEventListener('mouseenter', () => highlightCategory(item.id));
      path.addEventListener('focus', () => highlightCategory(item.id));
      path.addEventListener('mouseleave', clearHighlight);
      path.addEventListener('blur', clearHighlight);
      path.addEventListener('click', () => {
        state.filters.category = state.filters.category === item.id ? 'all' : item.id;
        dom.filterCategory.value = state.filters.category;
        renderTransactionsLedger();
      });

      dom.donutSvg.appendChild(path);
      sliceNodes.set(item.id, path);

      // Legend row
      const li = document.createElement('li');
      li.className = 'legend-item';
      li.tabIndex = 0;
      li.title = 'Натисніть, щоб відфільтрувати журнал за цією категорією';

      const swatch = document.createElement('span');
      swatch.className = 'legend-swatch';
      swatch.style.backgroundColor = item.color;

      const nameSpan = document.createElement('span');
      nameSpan.className = 'legend-name';
      nameSpan.textContent = item.label;

      const amountSpan = document.createElement('span');
      amountSpan.className = 'legend-amount';
      amountSpan.textContent = formatMoney(item.amount, { decimals: 0 });

      const pctSpan = document.createElement('span');
      pctSpan.className = 'legend-pct';
      pctSpan.textContent = `${item.pct.toFixed(1)}%`;

      li.append(swatch, nameSpan, amountSpan, pctSpan);

      li.addEventListener('mouseenter', () => highlightCategory(item.id));
      li.addEventListener('focus', () => highlightCategory(item.id));
      li.addEventListener('mouseleave', clearHighlight);
      li.addEventListener('blur', clearHighlight);
      li.addEventListener('click', () => {
        state.filters.category = state.filters.category === item.id ? 'all' : item.id;
        dom.filterCategory.value = state.filters.category;
        renderTransactionsLedger();
      });

      dom.donutLegend.appendChild(li);
      legendNodes.set(item.id, li);
    });
  }

  // ==========================================================================
  // Interactive Pure SVG Cashflow Bar Chart (6-Month Trend & Daily View)
  // ==========================================================================

  function buildCashflowBuckets() {
    if (state.chartMode === 'daily') {
      const daysCount = getDaysInMonth(state.selectedMonth);
      const buckets = [];
      for (let d = 1; d <= daysCount; d += 1) {
        const dayStr = String(d).padStart(2, '0');
        const isoDate = `${state.selectedMonth}-${dayStr}`;
        buckets.push({
          key: isoDate,
          axisLabel: d === 1 || d === daysCount || d % 5 === 0 ? String(d) : '',
          tooltipTitle: formatShortDate(isoDate),
          income: 0,
          expense: 0
        });
      }
      const indexByDate = new Map(buckets.map((b, i) => [b.key, i]));
      getMonthTransactions(state.selectedMonth).forEach((tx) => {
        const idx = indexByDate.get(tx.date);
        if (idx !== undefined) {
          if (tx.type === 'income') buckets[idx].income += tx.amount;
          else buckets[idx].expense += tx.amount;
        }
      });
      return buckets;
    }

    // Default: 6-month trend ending at selectedMonth
    const buckets = [];
    for (let offset = -5; offset <= 0; offset += 1) {
      const ym = shiftMonth(state.selectedMonth, offset);
      const [y, m] = ym.split('-').map(Number);
      buckets.push({
        key: ym,
        axisLabel: `${UK_MONTHS_SHORT[m - 1]} '${String(y).slice(2)}`,
        tooltipTitle: formatMonthLabel(ym),
        income: 0,
        expense: 0
      });
    }
    const indexByMonth = new Map(buckets.map((b, i) => [b.key, i]));
    state.transactions.forEach((tx) => {
      const ym = tx.date.slice(0, 7);
      const idx = indexByMonth.get(ym);
      if (idx !== undefined) {
        if (tx.type === 'income') buckets[idx].income += tx.amount;
        else buckets[idx].expense += tx.amount;
      }
    });
    return buckets;
  }

  function renderCashflowChart() {
    const isDaily = state.chartMode === 'daily';
    dom.chartMode6m.classList.toggle('is-active', !isDaily);
    dom.chartMode6m.setAttribute('aria-pressed', String(!isDaily));
    dom.chartModeDaily.classList.toggle('is-active', isDaily);
    dom.chartModeDaily.setAttribute('aria-pressed', String(isDaily));

    dom.cashflowSubtitle.textContent = isDaily
      ? `Щоденний рух коштів за ${formatMonthLabel(state.selectedMonth).toLowerCase()}`
      : 'Порівняння доходів та витрат за останні 6 місяців';

    const buckets = buildCashflowBuckets();
    dom.cashflowSvg.innerHTML = '';
    dom.cashflowTooltip.hidden = true;

    const svgWidth = 620;
    const svgHeight = 220;
    const padLeft = 56;
    const padRight = 14;
    const padTop = 16;
    const padBottom = 30;
    const plotW = svgWidth - padLeft - padRight;
    const plotH = svgHeight - padTop - padBottom;

    let maxVal = 0;
    buckets.forEach((b) => {
      if (b.income > maxVal) maxVal = b.income;
      if (b.expense > maxVal) maxVal = b.expense;
    });

    const niceMax = maxVal > 0 ? Math.ceil((maxVal * 1.12) / 100) * 100 : 1000;

    // Horizontal grid lines & Y-axis labels
    const ticks = 4;
    for (let i = 0; i <= ticks; i += 1) {
      const ratio = i / ticks;
      const y = padTop + plotH - ratio * plotH;
      const val = niceMax * ratio;

      const line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('x1', String(padLeft));
      line.setAttribute('x2', String(svgWidth - padRight));
      line.setAttribute('y1', y.toFixed(1));
      line.setAttribute('y2', y.toFixed(1));
      line.setAttribute('class', i === 0 ? 'chart-axis-line' : 'chart-grid-line');
      dom.cashflowSvg.appendChild(line);

      const label = document.createElementNS(SVG_NS, 'text');
      label.setAttribute('x', String(padLeft - 8));
      label.setAttribute('y', (y + 3.5).toFixed(1));
      label.setAttribute('text-anchor', 'end');
      label.setAttribute('class', 'chart-axis-text');
      label.textContent = i === 0 ? `${getCurrencySymbol()}0` : formatCompactMoney(val);
      dom.cashflowSvg.appendChild(label);
    }

    const slotWidth = plotW / buckets.length;

    const showBucketTooltip = (bucket, slotCenterRatio) => {
      const net = bucket.income - bucket.expense;
      dom.cashflowTooltip.innerHTML = `
        <div class="tooltip-title">${escapeHtml(bucket.tooltipTitle)}</div>
        <div class="tooltip-row"><span>Доходи:</span><span class="num" style="color: var(--color-income)">${escapeHtml(formatMoney(bucket.income))}</span></div>
        <div class="tooltip-row"><span>Витрати:</span><span class="num" style="color: var(--color-expense)">${escapeHtml(formatMoney(bucket.expense))}</span></div>
        <div class="tooltip-row"><span>Сальдо:</span><span class="num">${escapeHtml(formatMoney(net, { showSign: true }))}</span></div>
      `;
      dom.cashflowTooltip.hidden = false;

      const containerWidth = dom.cashflowSvgContainer.clientWidth || 560;
      const tooltipWidth = 195;
      const rawLeft = slotCenterRatio * containerWidth - tooltipWidth / 2;
      const clampedLeft = Math.max(8, Math.min(containerWidth - tooltipWidth - 8, rawLeft));
      dom.cashflowTooltip.style.left = `${clampedLeft}px`;
    };

    const hideTooltip = () => {
      dom.cashflowTooltip.hidden = true;
    };

    buckets.forEach((bucket, idx) => {
      const slotX = padLeft + idx * slotWidth;
      const group = document.createElementNS(SVG_NS, 'g');
      group.setAttribute('class', 'bar-group');
      group.setAttribute('tabindex', '0');
      group.setAttribute(
        'aria-label',
        `${bucket.tooltipTitle}: доходи ${formatMoney(bucket.income)}, витрати ${formatMoney(bucket.expense)}`
      );

      // Hover band
      const hoverBand = document.createElementNS(SVG_NS, 'rect');
      hoverBand.setAttribute('x', slotX.toFixed(2));
      hoverBand.setAttribute('y', String(padTop));
      hoverBand.setAttribute('width', slotWidth.toFixed(2));
      hoverBand.setAttribute('height', String(plotH));
      hoverBand.setAttribute('rx', '3');
      hoverBand.setAttribute('class', 'bar-hover-band');
      group.appendChild(hoverBand);

      const barGap = isDaily ? 1.5 : 5;
      const barWidth = isDaily
        ? Math.max(3, Math.min(7, (slotWidth - barGap - 2) / 2))
        : Math.min(24, (slotWidth - barGap - 16) / 2);

      const pairWidth = barWidth * 2 + barGap;
      const startX = slotX + (slotWidth - pairWidth) / 2;

      // Income bar
      const incH = bucket.income > 0 ? Math.max(2.5, (bucket.income / niceMax) * plotH) : 0;
      if (incH > 0) {
        const incRect = document.createElementNS(SVG_NS, 'rect');
        incRect.setAttribute('x', startX.toFixed(2));
        incRect.setAttribute('y', (padTop + plotH - incH).toFixed(2));
        incRect.setAttribute('width', barWidth.toFixed(2));
        incRect.setAttribute('height', incH.toFixed(2));
        incRect.setAttribute('rx', isDaily ? '1.5' : '3');
        incRect.setAttribute('fill', 'var(--color-income)');
        incRect.setAttribute('class', 'bar-rect');
        group.appendChild(incRect);
      }

      // Expense bar
      const expH = bucket.expense > 0 ? Math.max(2.5, (bucket.expense / niceMax) * plotH) : 0;
      if (expH > 0) {
        const expRect = document.createElementNS(SVG_NS, 'rect');
        expRect.setAttribute('x', (startX + barWidth + barGap).toFixed(2));
        expRect.setAttribute('y', (padTop + plotH - expH).toFixed(2));
        expRect.setAttribute('width', barWidth.toFixed(2));
        expRect.setAttribute('height', expH.toFixed(2));
        expRect.setAttribute('rx', isDaily ? '1.5' : '3');
        expRect.setAttribute('fill', 'var(--color-expense)');
        expRect.setAttribute('class', 'bar-rect');
        group.appendChild(expRect);
      }

      // X-axis label
      if (bucket.axisLabel) {
        const xText = document.createElementNS(SVG_NS, 'text');
        xText.setAttribute('x', (slotX + slotWidth / 2).toFixed(2));
        xText.setAttribute('y', String(svgHeight - 9));
        xText.setAttribute('text-anchor', 'middle');
        xText.setAttribute('class', 'chart-axis-text');
        xText.textContent = bucket.axisLabel;
        group.appendChild(xText);
      }

      const centerRatio = (slotX + slotWidth / 2) / svgWidth;
      group.addEventListener('mouseenter', () => showBucketTooltip(bucket, centerRatio));
      group.addEventListener('focus', () => showBucketTooltip(bucket, centerRatio));
      group.addEventListener('mouseleave', hideTooltip);
      group.addEventListener('blur', hideTooltip);

      dom.cashflowSvg.appendChild(group);
    });
  }

  // ==========================================================================
  // Category Budget Limits Progress Rendering & Modal
  // ==========================================================================

  function renderBudgetLimits() {
    const monthTxs = getMonthTransactions(state.selectedMonth);
    const spentByCategory = {};
    monthTxs.forEach((tx) => {
      if (tx.type === 'expense') {
        spentByCategory[tx.category] = (spentByCategory[tx.category] || 0) + tx.amount;
      }
    });

    const configuredCats = EXPENSE_CATEGORIES.filter((cat) => (state.budgets[cat.id] || 0) > 0);
    let totalBudgeted = 0;
    let totalSpentAgainstBudgets = 0;

    configuredCats.forEach((cat) => {
      totalBudgeted += state.budgets[cat.id];
      totalSpentAgainstBudgets += spentByCategory[cat.id] || 0;
    });

    dom.budgetTotalSummary.innerHTML = `
      <span>Використано лімітів (${escapeHtml(formatMonthLabel(state.selectedMonth))}):</span>
      <strong class="num">${escapeHtml(formatMoney(totalSpentAgainstBudgets, { decimals: 0 }))} / ${escapeHtml(formatMoney(totalBudgeted, { decimals: 0 }))}</strong>
    `;

    dom.budgetProgressList.innerHTML = '';

    if (configuredCats.length === 0) {
      const emptyLi = document.createElement('li');
      emptyLi.className = 'panel-subtitle';
      emptyLi.textContent = 'Ліміти ще не встановлено. Натисніть «Налаштувати», щоб задати місячні межі витрат за категоріями.';
      dom.budgetProgressList.appendChild(emptyLi);
      return;
    }

    configuredCats.forEach((cat) => {
      const limit = state.budgets[cat.id];
      const spent = spentByCategory[cat.id] || 0;
      const pct = limit > 0 ? (spent / limit) * 100 : 0;
      const clampedWidth = Math.min(100, Math.max(0, pct));

      let statusClass = 'status-safe';
      let noteClass = '';
      let statusLabel = `Залишок: ${formatMoney(Math.max(0, limit - spent), { decimals: 0 })}`;

      if (pct > 100) {
        statusClass = 'status-alert';
        noteClass = 'is-alert';
        statusLabel = `Перевищено на ${formatMoney(spent - limit, { decimals: 0 })}`;
      } else if (pct >= 80) {
        statusClass = 'status-warning';
        noteClass = 'is-warning';
        statusLabel = `Увага: залишилось ${formatMoney(limit - spent, { decimals: 0 })}`;
      }

      const li = document.createElement('li');
      li.className = 'budget-item';
      li.innerHTML = `
        <div class="budget-item-top">
          <span class="budget-cat-info">
            <span class="cat-dot" style="background-color: ${cat.color}"></span>
            <span>${escapeHtml(cat.label)}</span>
          </span>
          <span class="budget-figures">
            <strong>${escapeHtml(formatMoney(spent, { decimals: 0 }))}</strong> / ${escapeHtml(formatMoney(limit, { decimals: 0 }))}
          </span>
        </div>
        <div class="progress-track" role="progressbar" aria-label="Ліміт категорії ${escapeHtml(cat.label)}" aria-valuenow="${Math.round(pct)}" aria-valuemin="0" aria-valuemax="100">
          <div class="progress-fill ${statusClass}" style="width: ${clampedWidth.toFixed(1)}%"></div>
        </div>
        <div class="budget-status-note ${noteClass}">
          <span>${escapeHtml(statusLabel)}</span>
          <span class="num">${pct.toFixed(0)}%</span>
        </div>
      `;
      dom.budgetProgressList.appendChild(li);
    });
  }

  function openBudgetModal() {
    dom.budgetInputsContainer.innerHTML = '';
    const sym = getCurrencySymbol();

    EXPENSE_CATEGORIES.forEach((cat) => {
      const inputId = `budget-limit-input-${cat.code.toLowerCase()}`;
      const existing = state.budgets[cat.id] || '';
      const wrapper = document.createElement('div');
      wrapper.className = 'field-group';
      wrapper.innerHTML = `
        <label for="${inputId}" class="field-label">${escapeHtml(cat.label)} (${escapeHtml(sym)})</label>
        <input
          type="number"
          id="${inputId}"
          data-category="${escapeHtml(cat.id)}"
          class="field-input"
          min="0"
          step="50"
          placeholder="Без ліміту"
          value="${existing !== '' ? existing : ''}"
        >
      `;
      dom.budgetInputsContainer.appendChild(wrapper);
    });

    dom.budgetModalBackdrop.hidden = false;
    const firstInput = dom.budgetInputsContainer.querySelector('input');
    if (firstInput) firstInput.focus();
  }

  function closeBudgetModal() {
    dom.budgetModalBackdrop.hidden = true;
  }

  // ==========================================================================
  // Transactions Ledger & CRUD Handlers
  // ==========================================================================

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function renderTransactionsLedger() {
    const filtered = getFilteredTransactions();

    let net = 0;
    filtered.forEach((tx) => {
      net += tx.type === 'income' ? tx.amount : -tx.amount;
    });

    dom.ledgerCountLabel.textContent = `Знайдено записів: ${filtered.length}`;
    dom.ledgerFilteredNet.textContent = `Підсумок вибірки: ${formatMoney(net, { showSign: true })}`;

    dom.transactionsList.innerHTML = '';

    if (filtered.length === 0) {
      dom.ledgerEmptyState.hidden = false;
      return;
    }

    dom.ledgerEmptyState.hidden = true;

    filtered.forEach((tx) => {
      const catMeta = getCategoryMeta(tx.category);
      const isIncome = tx.type === 'income';
      const signedAmount = isIncome
        ? `+${formatMoney(tx.amount)}`
        : `−${formatMoney(tx.amount)}`;

      const li = document.createElement('li');
      li.className = 'ledger-row';

      const badge = document.createElement('div');
      badge.className = 'cat-badge-icon';
      badge.style.color = catMeta.color;
      badge.setAttribute('aria-hidden', 'true');
      badge.textContent = catMeta.code;

      const details = document.createElement('div');
      details.className = 'ledger-details';
      details.innerHTML = `
        <div class="ledger-title-line">
          <span class="ledger-title">${escapeHtml(tx.title)}</span>
          <span class="category-tag">${escapeHtml(catMeta.label)}</span>
        </div>
        <div class="ledger-submeta">
          <span class="num">${escapeHtml(formatShortDate(tx.date))}</span>
          ${tx.note ? `<span>&bull;</span><span class="ledger-note" title="${escapeHtml(tx.note)}">${escapeHtml(tx.note)}</span>` : ''}
        </div>
      `;

      const amountEl = document.createElement('div');
      amountEl.className = `ledger-amount ${isIncome ? 'type-income' : 'type-expense'}`;
      amountEl.textContent = signedAmount;

      const actions = document.createElement('div');
      actions.className = 'row-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'row-action-btn edit-btn';
      editBtn.title = 'Редагувати операцію';
      editBtn.setAttribute('aria-label', `Редагувати: ${tx.title}`);
      editBtn.innerHTML = `
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 20h9"/>
          <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/>
        </svg>
      `;
      editBtn.addEventListener('click', () => startEditTransaction(tx.id));

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'row-action-btn delete-btn';
      deleteBtn.title = 'Видалити операцію';
      deleteBtn.setAttribute('aria-label', `Видалити: ${tx.title}`);
      deleteBtn.innerHTML = `
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M3 6h18"/>
          <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/>
          <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
        </svg>
      `;
      deleteBtn.addEventListener('click', () => deleteTransaction(tx.id));

      actions.append(editBtn, deleteBtn);
      li.append(badge, details, amountEl, actions);
      dom.transactionsList.appendChild(li);
    });
  }

  function startEditTransaction(txId) {
    const target = state.transactions.find((t) => t.id === txId);
    if (!target) return;

    state.editingId = target.id;
    dom.editingTxId.value = target.id;
    dom.formPanelTitle.textContent = 'Редагування операції';
    dom.editModeBanner.hidden = false;
    dom.submitTxBtn.textContent = 'Зберегти зміни';

    setFormType(target.type, target.category);
    dom.txTitle.value = target.title;
    dom.txAmount.value = String(target.amount);
    dom.txDate.value = target.date;
    dom.txNote.value = target.note || '';

    dom.txTitle.focus();
    dom.transactionForm.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function exitEditMode() {
    state.editingId = null;
    dom.editingTxId.value = '';
    dom.formPanelTitle.textContent = 'Нова операція';
    dom.editModeBanner.hidden = true;
    dom.submitTxBtn.textContent = 'Додати операцію';
    dom.txTitle.value = '';
    dom.txAmount.value = '';
    dom.txNote.value = '';
    const defaultDate = getTodayISO().startsWith(state.selectedMonth)
      ? getTodayISO()
      : `${state.selectedMonth}-01`;
    dom.txDate.value = defaultDate;
    setFormType('expense');
  }

  function deleteTransaction(txId) {
    const idx = state.transactions.findIndex((t) => t.id === txId);
    if (idx === -1) return;
    const [removed] = state.transactions.splice(idx, 1);
    if (state.editingId === txId) {
      exitEditMode();
    }
    saveState();
    renderAll();
    showToast(`Запис «${removed.title}» видалено`);
  }

  function handleFormSubmit(event) {
    event.preventDefault();
    const title = dom.txTitle.value.trim();
    const amount = parseFloat(dom.txAmount.value);
    const date = dom.txDate.value;
    const category = dom.txCategory.value;
    const note = dom.txNote.value.trim();

    if (!title) {
      dom.txTitle.focus();
      showToast('Будь ласка, введіть назву операції');
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      dom.txAmount.focus();
      showToast('Вкажіть коректну суму більше нуля');
      return;
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      dom.txDate.focus();
      showToast('Виберіть коректну дату операції');
      return;
    }

    const roundedAmount = Math.round(amount * 100) / 100;

    if (state.editingId) {
      const idx = state.transactions.findIndex((t) => t.id === state.editingId);
      if (idx !== -1) {
        state.transactions[idx] = {
          ...state.transactions[idx],
          type: state.formType,
          title,
          amount: roundedAmount,
          category,
          date,
          note
        };
      }
      const txMonth = date.slice(0, 7);
      state.selectedMonth = txMonth;
      dom.filterMonth.value = txMonth;
      exitEditMode();
      saveState();
      renderAll();
      showToast('Зміни в операції збережено');
      return;
    }

    const newTx = {
      id: generateId(),
      type: state.formType,
      title,
      amount: roundedAmount,
      category,
      date,
      note
    };

    state.transactions.push(newTx);
    const txMonth = date.slice(0, 7);
    if (txMonth !== state.selectedMonth) {
      state.selectedMonth = txMonth;
      dom.filterMonth.value = txMonth;
    }

    const keepType = state.formType;
    const keepCat = category;
    dom.txTitle.value = '';
    dom.txAmount.value = '';
    dom.txNote.value = '';
    setFormType(keepType, keepCat);

    saveState();
    renderAll();
    showToast(keepType === 'income' ? 'Дохід успішно додано' : 'Витрату успішно додано');
  }

  // ==========================================================================
  // Export CSV / Export JSON / Import JSON / Clear Data
  // ==========================================================================

  function triggerDownload(filename, content, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportCsv() {
    if (state.transactions.length === 0) {
      showToast('Немає записів для експорту в CSV');
      return;
    }

    const escapeCsvCell = (val) => {
      const s = String(val ?? '');
      if (/[",\n\r]/.test(s)) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };

    const headers = ['ID', 'Дата', 'Тип', 'Категорія', 'Назва', 'Сума', 'Валюта', 'Нотатка'];
    const sorted = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date));

    const rows = sorted.map((tx) => [
      tx.id,
      tx.date,
      tx.type === 'income' ? 'Дохід' : 'Витрата',
      tx.category,
      tx.title,
      tx.amount.toFixed(2),
      state.currency,
      tx.note || ''
    ].map(escapeCsvCell).join(','));

    // UTF-8 BOM ensures Ukrainian Cyrillic opens cleanly in spreadsheet apps
    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    triggerDownload(`budgetflow-export-${getTodayISO()}.csv`, csvContent, 'text/csv;charset=utf-8;');
    showToast('CSV-файл успішно експортовано');
  }

  function exportJson() {
    const payload = {
      app: 'BudgetFlow',
      version: 1,
      exportedAt: new Date().toISOString(),
      currency: state.currency,
      budgets: state.budgets,
      transactions: state.transactions
    };
    const jsonStr = JSON.stringify(payload, null, 2);
    triggerDownload(`budgetflow-backup-${getTodayISO()}.json`, jsonStr, 'application/json;charset=utf-8;');
    showToast('Резервну копію JSON збережено');
  }

  function handleImportJsonFile(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || ''));
        const rawTxs = Array.isArray(parsed)
          ? parsed
          : (parsed && Array.isArray(parsed.transactions) ? parsed.transactions : null);

        if (!rawTxs) {
          showToast('Некоректний формат JSON-файлу');
          return;
        }

        const validTxs = rawTxs.map(sanitizeTransaction).filter(Boolean);

        if (parsed && parsed.currency && CURRENCIES[parsed.currency]) {
          state.currency = parsed.currency;
          dom.currencySelect.value = state.currency;
        }

        if (parsed && parsed.budgets && typeof parsed.budgets === 'object') {
          const cleanBudgets = {};
          EXPENSE_CATEGORIES.forEach((cat) => {
            const val = Number(parsed.budgets[cat.id]);
            if (Number.isFinite(val) && val > 0) {
              cleanBudgets[cat.id] = Math.round(val * 100) / 100;
            }
          });
          state.budgets = cleanBudgets;
        }

        state.transactions = validTxs;

        if (validTxs.length > 0) {
          const latestDate = [...validTxs].sort((a, b) => b.date.localeCompare(a.date))[0].date;
          state.selectedMonth = latestDate.slice(0, 7);
          dom.filterMonth.value = state.selectedMonth;
        }

        exitEditMode();
        saveState();
        renderAll();
        showToast(`Імпортовано записів: ${validTxs.length}`);
      } catch (err) {
        console.error('JSON import error:', err);
        showToast('Помилка читання JSON-файлу');
      } finally {
        dom.importJsonInput.value = '';
      }
    };
    reader.readAsText(file);
  }

  // ==========================================================================
  // Master Render & Event Wiring
  // ==========================================================================

  function renderAll() {
    renderSummaryMetrics();
    renderDonutChart();
    renderCashflowChart();
    renderBudgetLimits();
    renderTransactionsLedger();
  }

  function bindEvents() {
    // Month navigation
    dom.prevMonthBtn.addEventListener('click', () => {
      state.selectedMonth = shiftMonth(state.selectedMonth, -1);
      dom.filterMonth.value = state.selectedMonth;
      saveState();
      renderAll();
    });

    dom.nextMonthBtn.addEventListener('click', () => {
      state.selectedMonth = shiftMonth(state.selectedMonth, 1);
      dom.filterMonth.value = state.selectedMonth;
      saveState();
      renderAll();
    });

    dom.filterMonth.addEventListener('change', () => {
      if (/^\d{4}-\d{2}$/.test(dom.filterMonth.value)) {
        state.selectedMonth = dom.filterMonth.value;
        saveState();
        renderAll();
      }
    });

    // Currency switch
    dom.currencySelect.addEventListener('change', () => {
      if (CURRENCIES[dom.currencySelect.value]) {
        state.currency = dom.currencySelect.value;
        saveState();
        renderAll();
      }
    });

    // Theme toggle
    dom.themeToggleBtn.addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      applyTheme();
      saveState();
    });

    // Demo data buttons
    dom.loadDemoBtn.addEventListener('click', loadDemoData);
    dom.emptyLoadDemoBtn.addEventListener('click', loadDemoData);

    // Cashflow chart range toggle
    dom.chartMode6m.addEventListener('click', () => {
      state.chartMode = '6m';
      saveState();
      renderCashflowChart();
    });

    dom.chartModeDaily.addEventListener('click', () => {
      state.chartMode = 'daily';
      saveState();
      renderCashflowChart();
    });

    // Transaction form type & submission
    dom.typeBtnExpense.addEventListener('click', () => setFormType('expense'));
    dom.typeBtnIncome.addEventListener('click', () => setFormType('income'));
    dom.transactionForm.addEventListener('submit', handleFormSubmit);
    dom.resetFormBtn.addEventListener('click', exitEditMode);
    dom.cancelEditBtn.addEventListener('click', exitEditMode);

    // Ledger filters
    dom.filterSearch.addEventListener('input', () => {
      state.filters.search = dom.filterSearch.value;
      renderTransactionsLedger();
    });

    dom.filterType.addEventListener('change', () => {
      state.filters.type = dom.filterType.value;
      renderTransactionsLedger();
    });

    dom.filterCategory.addEventListener('change', () => {
      state.filters.category = dom.filterCategory.value;
      renderTransactionsLedger();
    });

    dom.resetFiltersBtn.addEventListener('click', () => {
      state.filters = { search: '', type: 'all', category: 'all' };
      dom.filterSearch.value = '';
      dom.filterType.value = 'all';
      dom.filterCategory.value = 'all';
      renderTransactionsLedger();
    });

    // Budget Limits Modal
    dom.openBudgetModalBtn.addEventListener('click', openBudgetModal);
    dom.closeBudgetModalBtn.addEventListener('click', closeBudgetModal);
    dom.cancelBudgetModalBtn.addEventListener('click', closeBudgetModal);
    dom.budgetModalBackdrop.addEventListener('click', (e) => {
      if (e.target === dom.budgetModalBackdrop) closeBudgetModal();
    });

    dom.budgetLimitsForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const inputs = dom.budgetInputsContainer.querySelectorAll('input[data-category]');
      const updated = {};
      inputs.forEach((inp) => {
        const cat = inp.getAttribute('data-category');
        const val = parseFloat(inp.value);
        if (cat && Number.isFinite(val) && val > 0) {
          updated[cat] = Math.round(val * 100) / 100;
        }
      });
      state.budgets = updated;
      saveState();
      closeBudgetModal();
      renderBudgetLimits();
      showToast('Місячні бюджетні ліміти оновлено');
    });

    // Data Portability & Clear Confirmation Modal
    dom.exportCsvBtn.addEventListener('click', exportCsv);
    dom.exportJsonBtn.addEventListener('click', exportJson);
    dom.importJsonBtn.addEventListener('click', () => dom.importJsonInput.click());
    dom.importJsonInput.addEventListener('change', handleImportJsonFile);

    const closeClearModal = () => {
      dom.confirmClearBackdrop.hidden = true;
    };

    dom.clearDataBtn.addEventListener('click', () => {
      dom.confirmClearBackdrop.hidden = false;
      dom.cancelClearBtn.focus();
    });

    dom.closeClearModalBtn.addEventListener('click', closeClearModal);
    dom.cancelClearBtn.addEventListener('click', closeClearModal);
    dom.confirmClearBackdrop.addEventListener('click', (e) => {
      if (e.target === dom.confirmClearBackdrop) closeClearModal();
    });

    dom.confirmClearBtn.addEventListener('click', () => {
      state.transactions = [];
      state.budgets = {};
      exitEditMode();
      saveState();
      closeClearModal();
      renderAll();
      showToast('Усі локальні дані очищено');
    });

    // Global Escape key closes open modals
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (!dom.budgetModalBackdrop.hidden) closeBudgetModal();
        if (!dom.confirmClearBackdrop.hidden) closeClearModal();
      }
    });
  }

  function init() {
    loadState();
    applyTheme();
    populateFilterCategories();
    setFormType('expense');

    dom.filterMonth.value = state.selectedMonth;
    dom.currencySelect.value = state.currency;
    dom.txDate.value = getTodayISO();

    bindEvents();
    renderAll();
  }

  init();
})();
