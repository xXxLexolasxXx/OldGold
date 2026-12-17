'use strict';
(() => {
  const menu = document.getElementById('start-menu');
  const screen = document.getElementById('loading');
  const publicTitle = screen.dataset.scene === 'fantasy' && window.OldGoldNative?.platform !== 'desktop';
  if (publicTitle) screen.dataset.menuPanel = 'main';
  const main = menu.querySelector('[data-panel="main"]');
  const more = main.querySelector('[data-sm="more"]');
  const status = menu.querySelector('.sm-boot-status');
  const visits = new Map();
  const pointer = window.matchMedia('(pointer: coarse)');
  function syncHelp() {
    const type = publicTitle && pointer.matches ? 'coarse' : 'fine';
    for (const row of menu.querySelectorAll('[data-sm-pointer]')) row.hidden = row.dataset.smPointer !== type;
  }
  syncHelp();
  pointer.addEventListener?.('change', syncHelp);

  function orderBack() {
    if (!publicTitle || !main.classList.contains('sm-more') || main.lastElementChild === more) return;
    const focused = document.activeElement === more;
    main.appendChild(more);
    if (focused) more.focus({preventScroll:true});
  }
  function show(panel) {
    const target = menu.querySelector('[data-panel="' + panel + '"]');
    if (!target) return;
    const from = screen.dataset.menuPanel;
    const view = panel === 'main' && main.classList.contains('sm-more') ? 'more' : panel;
    const focus = menu.contains(document.activeElement) ? document.activeElement : null;
    if (from && from !== view) visits.set(from, {focus, scroll:menu.scrollTop});
    for (const p of menu.querySelectorAll('.sm-panel')) p.classList.toggle('hidden', p !== target);
    if (!publicTitle || from === view) return;
    screen.dataset.menuPanel = view;
    if (view === 'more') orderBack();
    const returning = view === 'main' || (view === 'more' && from !== 'main') || (view === 'mode' && from === 'map');
    const visit = returning ? visits.get(view) : null;
    menu.scrollTop = visit?.scroll || 0;
    if (focus) {
      target.tabIndex = -1;
      (visit?.focus?.isConnected && visit.focus.offsetWidth ? visit.focus : target).focus({preventScroll:true});
    }
  }
  function toggleMore() {
    const expanded = main.classList.toggle('sm-more');
    more.querySelector('b').textContent = expanded ? 'Назад' : 'Ещё';
    more.querySelector('small').textContent = expanded ? '' : 'вызов дня, редактор, ачивки';
  }
  window.OldGoldMenuShell = {show, toggleMore, orderBack};

  // The main English UI dictionary arrives before the world scripts and DOMContentLoaded.
  function localize(event) {
    const src = event.target.getAttribute?.('src'), lang = window.I18N;
    if (!lang || (src !== 'js/i18n.js' && src !== 'js/i18n/en-ui.js')) return;
    if (menu.dataset.pending === 'lang') { delete menu.dataset.pending; lang.toggle(); return; }
    menu.querySelector('.lang-name').textContent = lang.other;
    if (lang.lang === 'en' && src !== 'js/i18n/en-ui.js') return;
    lang.walk?.(menu);
    document.removeEventListener('load', localize, true);
  }
  if (publicTitle) document.addEventListener('load', localize, true);
  const resume = menu.querySelector('[data-sm="continue"]');
  try {
    const manual = JSON.parse(localStorage.getItem('feod.save.manual.meta'));
    const auto = JSON.parse(localStorage.getItem('feod.save.auto.meta'));
    if (manual || auto) {
      resume.disabled = false;
      resume.querySelector('small').textContent = 'Открыть последнее сохранение';
    }
  } catch (error) { /* сохранения уточнит игровой загрузчик */ }
  function early(action) {
    delete menu.dataset.pending;
    status.textContent = '';
    if (action === 'new') {
      show('mode');
      if (!publicTitle) menu.dataset.pending = action;
    } else if (action === 'back') show('main');
    else if (publicTitle && action === 'more') { toggleMore(); show('main'); }
    else if (publicTitle && action === 'help') show('help');
    else if (publicTitle && action === 'lang' && window.I18N) window.I18N.toggle();
    else {
      menu.dataset.pending = action;
      status.textContent = 'Подготавливаем игру…';
    }
  }
  menu.addEventListener('click', event => {
    if (menu.dataset.ready) { delete menu.dataset.pending; return; }
    const button = event.target.closest('[data-sm]');
    if (button && !button.disabled) early(button.dataset.sm);
  });
  if (publicTitle) menu.addEventListener('keydown', event => {
    if (!menu.dataset.ready && event.code === 'Space') event.stopPropagation();
  });
  if (publicTitle) window.addEventListener('keydown', event => {
    if (menu.dataset.ready || event.defaultPrevented || event.isComposing || event.key !== 'Escape') return;
    if (!menu.contains(event.target) && event.target !== document.body) return;
    event.preventDefault();
    early(screen.dataset.menuPanel === 'more' ? 'more' : 'back');
  });
})();
