(function () {
  const PAGES = [
    { group: 'العمل اليومي', items: [
      { id: 'today', label: 'أعمال اليوم', icon: 'today', href: 'today.html', count: 23 },
      { id: 'leads', label: 'العملاء المحتملين', icon: 'person_search', href: 'leads.html', count: 1248 },
      { id: 'opportunities', label: 'الفرص البيعية', icon: 'handshake', href: 'opportunities.html', count: 386 },
    ]},
    { group: 'الإشراف والنمو', items: [
      { id: 'control', label: 'برج المراقبة', icon: 'monitoring', href: 'control-tower.html', alert: true },
      { id: 'growth', label: 'الحملات وما بعد البيع', icon: 'campaign', href: 'growth.html' },
      { id: 'reports', label: 'تقارير CRM', icon: 'insights', href: 'growth.html#reports' },
    ]},
    { group: 'الإعدادات', items: [
      { id: 'workflow', label: 'مصمم مسار العمل', icon: 'account_tree', href: 'workflow.html' },
      { id: 'settings', label: 'إعدادات CRM', icon: 'tune', href: 'workflow.html#rules' },
    ]},
  ];

  const SECTIONS = [
    { id: 'home', label: 'الرئيسية', icon: 'home' },
    { id: 'services', label: 'الخدمات', icon: 'work_outline' },
    { id: 'operations', label: 'التشغيل', icon: 'apartment' },
    { id: 'finance', label: 'المالية', icon: 'account_balance' },
    { id: 'reports', label: 'مركز التقارير', icon: 'bar_chart' },
    { id: 'people', label: 'الموارد البشرية', icon: 'badge' },
    { id: 'customers', label: 'العملاء', icon: 'forum' },
    { id: 'settings', label: 'الإعدادات', icon: 'settings' },
  ];

  const REPS = [
    { id: 'r1', name: 'سارة القحطاني', short: 'سق', color: '#827228', cap: 60, active: true },
    { id: 'r2', name: 'فهد العتيبي', short: 'فع', color: '#247479', cap: 60, active: true },
    { id: 'r3', name: 'نورة الشهري', short: 'نش', color: '#7c4d9a', cap: 50, active: true },
    { id: 'r4', name: 'عبدالله الدوسري', short: 'عد', color: '#b45309', cap: 60, active: true },
    { id: 'r5', name: 'ريم الزهراني', short: 'رز', color: '#0369a1', cap: 45, active: true },
    { id: 'r6', name: 'خالد المطيري', short: 'خم', color: '#be123c', cap: 60, active: true },
    { id: 'r7', name: 'منيرة الغامدي', short: 'مغ', color: '#4d7c0f', cap: 40, active: false },
  ];

  const FIRST = ['محمد', 'عبدالرحمن', 'فيصل', 'سلطان', 'تركي', 'ماجد', 'بندر', 'ناصر', 'سعود', 'يوسف', 'هند', 'لطيفة', 'أمل', 'مها', 'عبير', 'جواهر', 'منى', 'وليد', 'راكان', 'حمد', 'عادل', 'مشاعل', 'دانة', 'ياسر'];
  const LAST = ['الحربي', 'السبيعي', 'الشمري', 'العنزي', 'القرني', 'البقمي', 'الرشيدي', 'السهلي', 'العمري', 'المالكي', 'الجهني', 'الثبيتي', 'آل سعيد', 'الخالدي', 'الفيفي', 'الأحمري', 'اليامي', 'الشهراني'];
  const CITIES = ['الرياض', 'جدة', 'الدمام', 'مكة', 'المدينة', 'الخبر', 'أبها', 'بريدة', 'تبوك', 'الطائف'];
  const SERVICES = [
    { id: 'rec', label: 'استقدام', icon: 'flight_land' },
    { id: 'lease', label: 'تأجير', icon: 'event_repeat' },
    { id: 'transfer', label: 'نقل كفالة', icon: 'swap_horiz' },
  ];
  const NATIONALITIES = ['الفلبين', 'كينيا', 'أوغندا', 'إثيوبيا', 'بنغلاديش', 'سريلانكا', 'الهند', 'إندونيسيا'];
  const JOBS = ['عاملة منزلية', 'سائق خاص', 'طباخة', 'مربية أطفال', 'ممرضة منزلية', 'مزارع'];
  const SOURCES = [
    { id: 'wa', label: 'واتساب', icon: 'chat' },
    { id: 'web', label: 'الموقع', icon: 'language' },
    { id: 'app', label: 'التطبيق', icon: 'smartphone' },
    { id: 'walk', label: 'زيارة الفرع', icon: 'storefront' },
    { id: 'call', label: 'اتصال وارد', icon: 'call' },
    { id: 'snap', label: 'حملة سناب', icon: 'campaign' },
  ];

  function seeded(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const rand = seeded(20261220);
  const pick = (arr, r = rand) => arr[Math.floor(r() * arr.length)];
  const between = (a, b, r = rand) => Math.floor(a + r() * (b - a + 1));

  function person(r = rand) {
    return pick(FIRST, r) + ' ' + pick(LAST, r);
  }
  function phone(r = rand) {
    return '05' + between(0, 9, r) + ' ' + between(100, 999, r) + ' ' + between(1000, 9999, r);
  }
  function maskPhone(p) {
    return p.slice(0, 3) + ' ••• ' + p.slice(-4);
  }
  function initials(name) {
    const parts = name.split(' ').filter(Boolean);
    return (parts[0] || '').charAt(0) + (parts[1] || '').replace('ال', '').charAt(0);
  }
  const nf = new Intl.NumberFormat('en-US');
  function fmt(n) { return nf.format(Math.round(n)); }
  function sar(n) { return fmt(n) + ' ر.س'; }
  function compact(n) {
    if (n >= 1e6) return (n / 1e6).toFixed(2).replace(/\.?0+$/, '') + 'M';
    if (n >= 1e3) return (n / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    return String(n);
  }
  function ago(mins) {
    if (mins < 60) return 'قبل ' + mins + ' د';
    if (mins < 1440) return 'قبل ' + Math.round(mins / 60) + ' س';
    return 'قبل ' + Math.round(mins / 1440) + ' يوم';
  }
  function dur(mins) {
    const sign = mins < 0 ? '-' : '';
    const m = Math.abs(mins);
    if (m < 60) return sign + m + 'د';
    if (m < 1440) return sign + Math.floor(m / 60) + 'س ' + (m % 60 ? (m % 60) + 'د' : '');
    return sign + Math.floor(m / 1440) + 'ي ' + Math.floor((m % 1440) / 60) + 'س';
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function icon(name, cls = '') {
    return '<span class="ic ' + cls + '" aria-hidden="true">' + name + '</span>';
  }
  function avatar(rep, size = 'sm') {
    if (!rep) return '<span class="avatar avatar--' + size + '" style="background:#cbd5e1;color:#475569" title="غير مسند">' + icon('person_off', 'ic--xs') + '</span>';
    return '<span class="avatar avatar--' + size + '" style="background:' + rep.color + '" title="' + esc(rep.name) + '">' + rep.short + '</span>';
  }

  function buildShell(opts) {
    const page = document.querySelector('[data-page]');
    const scroll = document.createElement('div');
    scroll.className = 'app__scroll';
    scroll.id = 'scroll';
    page.parentNode.insertBefore(scroll, page);
    scroll.appendChild(page);

    const app = document.createElement('div');
    app.className = 'app';
    app.innerHTML =
      '<aside class="rail" aria-label="أقسام النظام">' +
        '<div class="rail__brand"><img src="assets/mark.png" alt="إسناد" width="32" height="32"></div>' +
        '<nav class="rail__list">' +
          SECTIONS.map((s) => '<button type="button" class="rail__item' + (s.id === 'customers' ? ' rail__item--active' : '') + '"' + (s.id === 'customers' ? ' aria-current="true"' : '') + '>' + icon(s.icon) + '<span>' + s.label + '</span></button>').join('') +
        '</nav>' +
        '<div class="rail__foot"><span class="avatar" style="background:rgb(255 255 255 / 0.18)">TA</span></div>' +
      '</aside>' +
      '<aside class="panel" aria-label="إدارة علاقات العملاء">' +
        '<div class="panel__head"><h2 class="panel__title">إدارة علاقات العملاء</h2><button class="tool" type="button" aria-label="تثبيت القائمة">' + icon('push_pin', 'ic--sm') + '</button></div>' +
        '<nav class="panel__scroll">' +
          PAGES.map((g) => '<div class="panel__group">' + g.group + '</div>' + g.items.map((p) => {
            const on = p.id === opts.active;
            let tail = '';
            if (p.count) tail = '<span class="panel__count">' + fmt(p.count) + '</span>';
            if (p.alert) tail = '<span class="panel__dot" title="تنبيهات مفتوحة"></span>';
            return '<a class="panel__link' + (on ? ' panel__link--active' : '') + '" href="' + p.href + '"' + (on ? ' aria-current="page"' : '') + '>' + icon(p.icon) + '<span>' + p.label + '</span>' + tail + '</a>';
          }).join('')).join('') +
        '</nav>' +
        '<section class="panel__recent"><h3>آخر الصفحات</h3><a href="leads.html">ملف هند الشمري · Lead</a><a href="opportunities.html">فرصة OPP-20431 · استقدام</a><a href="control-tower.html">برج المراقبة · الفرص</a></section>' +
      '</aside>' +
      '<div class="app__main">' +
        '<header class="header">' +
          '<a class="tool" href="../index.html" aria-label="رجوع">' + icon('arrow_back', 'ic--flip') + '</a>' +
          '<nav class="header__trail" aria-label="مسار الصفحة">' +
            '<a href="../index.html">العملاء</a>' + icon('chevron_left') +
            '<a href="today.html">إدارة علاقات العملاء</a>' + icon('chevron_left') +
            '<strong>' + esc(opts.title) + '</strong>' +
          '</nav>' +
          '<button type="button" class="search-trigger" data-cmdk>' + icon('search') + '<span>بحث في النظام</span><kbd>Ctrl K</kbd></button>' +
          '<button type="button" class="ctx">' + icon('store') + '<span class="ctx__text"><b>فرع الرياض - العليا</b><small>السنة المالية 2026</small></span>' + icon('expand_more', 'ic--sm') + '</button>' +
          '<button type="button" class="tool" aria-label="الإشعارات">' + icon('notifications') + '<span class="tool__badge">7</span></button>' +
          '<button type="button" class="tool" aria-label="اللغة">' + icon('translate') + '</button>' +
          '<span class="avatar" style="background:var(--primary-600)" title="سارة القحطاني">سق</span>' +
        '</header>' +
      '</div>';
    document.body.prepend(app);
    app.querySelector('.app__main').appendChild(scroll);

    const hosts = document.createElement('div');
    hosts.innerHTML =
      '<div class="toasts" id="toasts" role="status" aria-live="polite"></div>' +
      '<div class="scrim" id="scrim"></div>' +
      '<div class="cmdk" id="cmdk" role="dialog" aria-label="بحث"><div class="cmdk__box"><div class="cmdk__input">' + icon('search') + '<input placeholder="ابحث عن صفحة، عميل، أو رقم طلب…" aria-label="بحث"><kbd>Esc</kbd></div><div class="cmdk__list" id="cmdk-list"></div></div></div>';
    document.body.appendChild(hosts);
    initCmdk();
  }

  function initCmdk() {
    const box = document.getElementById('cmdk');
    const input = box.querySelector('input');
    const list = document.getElementById('cmdk-list');
    const all = PAGES.flatMap((g) => g.items.map((p) => ({ ...p, group: g.group })));
    function render(q) {
      const items = all.filter((p) => !q || p.label.includes(q));
      list.innerHTML = '<div class="pop__label">صفحات CRM</div>' + items.map((p) => '<a class="pop__item" href="' + p.href + '">' + icon(p.icon) + '<span>' + p.label + '</span><span class="faint" style="margin-inline-start:auto;font-size:.6875rem">' + p.group + '</span></a>').join('') +
        (q ? '<div class="pop__sep"></div><div class="pop__label">العملاء</div><button class="pop__item">' + icon('person') + '<span>البحث عن «' + esc(q) + '» في 1,634 سجل</span></button>' : '');
    }
    function open() { box.classList.add('is-on'); input.value = ''; render(''); setTimeout(() => input.focus(), 10); }
    function close() { box.classList.remove('is-on'); }
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-cmdk]')) open();
      else if (e.target === box) close();
    });
    input.addEventListener('input', () => render(input.value.trim()));
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open(); }
      if (e.key === 'Escape') close();
    });
  }

  function toast(message, type = 'ok', action) {
    const host = document.getElementById('toasts');
    const el = document.createElement('div');
    const ic = { ok: 'check_circle', bad: 'error', warn: 'warning', info: 'info' }[type] || 'info';
    el.className = 'toast toast--' + type;
    el.innerHTML = icon(ic) + '<span>' + message + '</span>' + (action ? '<button type="button">' + action.label + '</button>' : '');
    if (action) el.querySelector('button').addEventListener('click', () => { action.run(); el.remove(); });
    host.appendChild(el);
    setTimeout(() => { el.style.transition = 'opacity .2s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 220); }, action ? 6000 : 3200);
  }

  let openDrawerEl = null;
  function openDrawer(id) {
    closeDrawer();
    const el = document.getElementById(id);
    el.classList.add('is-on');
    document.getElementById('scrim').classList.add('is-on');
    openDrawerEl = el;
  }
  function closeDrawer() {
    if (openDrawerEl) openDrawerEl.classList.remove('is-on');
    document.getElementById('scrim')?.classList.remove('is-on');
    openDrawerEl = null;
  }
  function openModal(id) {
    const el = document.getElementById(id);
    el.classList.add('is-on');
    const first = el.querySelector('input:not([type=radio]):not([type=checkbox]), select, textarea');
    if (first) setTimeout(() => first.focus(), 60);
  }
  function closeModal(el) {
    const host = typeof el === 'string' ? document.getElementById(el) : el;
    host?.classList.remove('is-on');
  }

  function closePops(except) {
    document.querySelectorAll('.pop.is-on').forEach((p) => { if (p !== except) p.classList.remove('is-on'); });
  }

  document.addEventListener('click', (e) => {
    const popBtn = e.target.closest('[data-pop]');
    if (popBtn) {
      const pop = document.getElementById(popBtn.dataset.pop);
      const on = !pop.classList.contains('is-on');
      closePops(pop);
      pop.classList.toggle('is-on', on);
      e.stopPropagation();
      return;
    }
    if (!e.target.closest('.pop')) closePops();
    if (e.target.id === 'scrim' || e.target.closest('[data-close-drawer]')) closeDrawer();
    const closeM = e.target.closest('[data-close-modal]');
    if (closeM) closeModal(closeM.closest('.modal-host'));
    if (e.target.classList.contains('modal-host')) closeModal(e.target);
    const seg = e.target.closest('.seg button');
    if (seg && !seg.hasAttribute('data-manual')) {
      seg.parentElement.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === seg)));
    }
    const tab = e.target.closest('.tabs button[data-tab]');
    if (tab) {
      const group = tab.closest('.tabs');
      group.querySelectorAll('button[data-tab]').forEach((b) => {
        const on = b === tab;
        b.setAttribute('aria-selected', String(on));
        const panel = document.getElementById(b.dataset.tab);
        if (panel) panel.classList.toggle('hidden', !on);
      });
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const modal = document.querySelector('.modal-host.is-on');
    if (modal) { closeModal(modal); return; }
    closeDrawer();
    closePops();
  });

  function journey(steps) {
    return '<div class="journey">' + steps.map((s) => {
      const cls = s.state === 'now' ? 'jstep--now' : s.state === 'back' ? 'jstep--back' : 'jstep--done';
      const dwell = s.dwell ? '<span class="dwell' + (s.long ? ' dwell--long' : '') + '">' + icon('schedule', 'ic--xs') + s.dwell + '</span>' : '';
      return '<div class="jstep ' + cls + '">' +
        '<div class="jstep__rail"><span class="jstep__node">' + icon(s.icon || 'radio_button_checked') + '</span></div>' +
        '<div class="jstep__card">' +
          '<div class="jstep__title">' + esc(s.title) + (s.badge ? ' ' + s.badge : '') + '<span class="when">' + esc(s.when || '') + '</span></div>' +
          (s.desc ? '<div class="jstep__desc">' + s.desc + '</div>' : '') +
          '<div class="jstep__foot">' + (s.by ? '<span class="row" style="gap:.3rem">' + avatar(s.by, 'xs') + esc(s.by.name) + '</span>' : '<span class="row" style="gap:.3rem">' + icon('smart_toy', 'ic--xs') + 'النظام</span>') + dwell + (s.action ? '<span class="mono ltr">' + esc(s.action) + '</span>' : '') + '</div>' +
        '</div></div>';
    }).join('') + '</div>';
  }

  function sparkline(values, color = 'var(--primary-700)') {
    const w = 72, h = 28, max = Math.max(...values), min = Math.min(...values);
    const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 3 - ((v - min) / (max - min || 1)) * (h - 6)]);
    const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" aria-hidden="true"><path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  window.CRM = {
    mount: buildShell,
    REPS, SERVICES, NATIONALITIES, JOBS, SOURCES, CITIES,
    seeded, rand, pick, between, person, phone, maskPhone, initials,
    fmt, sar, compact, ago, dur, esc, icon, avatar, journey, sparkline,
    toast, openDrawer, closeDrawer, openModal, closeModal, closePops,
    rep: (id) => REPS.find((r) => r.id === id),
    service: (id) => SERVICES.find((s) => s.id === id),
    source: (id) => SOURCES.find((s) => s.id === id),
  };
})();
