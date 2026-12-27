(() => {
  'use strict';
  const BASE = document.body.dataset.base || '';
  const { SAY, watch } = globalThis.STATES;
  const KEY = 'go-and-see:v1';
  const MAX = 3;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  // 수첩의 네 자리, 자리마다의 그림과 빛
  const TABS = [['tonight', '전화'], ['visit', '가서'], ['after', '다녀와서'], ['sum', '견주기']];
  const THING = { tonight: 'call', visit: 'visit', after: 'after', sum: 'sum' };
  const NEXT = { tonight: ['visit', '가서 볼 것 펴기'], visit: ['after', '다녀와서 적기'], after: ['sum', '적어 온 것 나란히 보기'] };
  const LIGHT = { tonight: 'night', visit: 'day', after: 'dusk', sum: 'day' };

  // ── 기억: 이 기기 안에만 둔다 ─────────────────────────────
  const empty = () => ({ picks: [], marks: {}, text: {}, num: {}, bell: {}, order: [], html: {}, seen: {} });
  let store = empty();
  let canSave = true;
  try { store = { ...empty(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* 깨졌으면 새로 시작 */ }
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch {
      if (canSave) toast(SAY.noSave());
      canSave = false;
    }
  };
  // 단추에는 "요양병원"을 뺀 이름만. 빼면 한 글자가 되거나 겹치면 그대로 둔다
  const shortName = (n) => { const s = n.replace(/\s*요양병원$/, ''); return s.length > 1 && store.picks.filter((p) => p.name.replace(/\s*요양병원$/, '') === s).length === 1 ? s : n; };
  const picked = (id) => store.picks.find((p) => p.id === id);

  let toastTimer;
  function toast(msg) {
    let t = $('.toast');
    if (!t) { t = document.createElement('p'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
    t.textContent = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.remove(), 2800);
  }

  // 느리거나 끊겼을 때 화면 아래에 머무는 한 줄. 할 일이 끝나면 거둔다
  function notice(text) {
    $('.notice')?.remove();
    if (!text) return;
    const d = document.createElement('div'); d.className = 'notice'; d.setAttribute('role', 'status');
    d.innerHTML = `<p>${esc(text)}</p>${$('[data-notebook]') ? '' : `<a class="btn" href="${BASE}/notebook/${store.picks.length ? '' : '#blank'}">${store.picks.length ? '수첩 열기' : '빈 수첩 열기'}</a>`}`;
    document.body.append(d);
  }
  const lost = () => notice(SAY.offline(store.picks.length));
  function network() {
    window.addEventListener('offline', lost);
    window.addEventListener('online', () => { notice(''); toast(SAY.back()); });
    if (navigator.onLine === false) lost();
    // 화면을 옮기는데 3초가 넘으면 알린다. 새 화면이 열리면 이 화면과 함께 사라진다
    document.addEventListener('click', (ev) => {
      const a = ev.target.closest?.('a[href]');
      if (!a || ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || a.target || a.origin !== location.origin || a.pathname === location.pathname) return;
      moving();
    });
  }
  let stopMoving = () => {};
  function moving() { stopMoving(); stopMoving = watch(null, () => (navigator.onLine === false ? lost() : notice(SAY.slow(store.picks.length)))); }

  const tomorrow = () => { const d = new Date(Date.now() + 864e5); return local(d); };
  const local = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const dayWord = (s) => { const d = new Date(`${s}T00:00`); return Number.isNaN(+d) ? '' : `${d.getMonth() + 1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일`; };
  const timeWord = (t) => { const [h, m] = (t || '').split(':').map(Number); return Number.isNaN(h) || t === '' || t == null ? '' : `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시${m ? ` ${m}분` : ''}`; };

  function leafInfo(a) {
    const d = a.dataset;
    return { id: d.id, name: d.name, region: d.region, ask: d.ask, asked: d.asked, regionName: d.regionName, path: d.path, map: d.map, week: d.week };
  }
  function add(leaf) {
    if (picked(leaf.dataset.id)) return true;
    if (store.picks.length >= MAX) { toast('하루에 세 곳이면 충분합니다. 수첩에서 한 곳을 빼고 담아 주세요.'); return false; }
    store.picks.push({ ...leafInfo(leaf), date: tomorrow(), time: ['11:30', '14:00', '15:30'].find((t) => !store.picks.some((p) => p.time === t)) || '' });
    store.order.push(leaf.dataset.id);
    store.html[leaf.dataset.id] = pristine(leaf);
    save();
    keepOffline();
    return true;
  }
  function remove(id) {
    store.picks = store.picks.filter((p) => p.id !== id);
    store.order = store.order.filter((x) => x !== id);
    delete store.html[id]; // 적은 것(marks, text)은 남겨 두어 다시 담으면 돌아온다
    save();
  }
  // 적은 것이 섞이기 전의 깨끗한 장. 네 주가 지나 병원 화면이 사라져도 수첩에는 남는다.
  function pristine(leaf) {
    const c = leaf.cloneNode(true);
    $$('[aria-pressed]', c).forEach((b) => b.setAttribute('aria-pressed', 'false'));
    $$('textarea', c).forEach((t) => { t.textContent = ''; t.removeAttribute('style'); });
    $$('[data-when]', c).forEach((w) => { w.textContent = ''; });
    return c.outerHTML;
  }
  async function fetchLeaf(path) {
    const res = await fetch(BASE + encodeURI(decodeURI(path)), { signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(String(res.status));
    return $('[data-leaf]', new DOMParser().parseFromString(await res.text(), 'text/html'));
  }

  function keepOffline() {
    const sw = navigator.serviceWorker?.controller;
    if (sw && store.picks.length) sw.postMessage({ keep: [`${BASE}/notebook/`, `${BASE}/fonts.css`, `${BASE}/app.js`, ...TABS.map(([k]) => `${BASE}/art/${THING[k]}.avif`), ...store.picks.map((p) => BASE + encodeURI(p.path))] });
  }

  // ── 수첩 한 장을 쓸 수 있게 ─────────────────────────────
  const grow = (t) => { t.style.height = 'auto'; t.style.height = `${t.scrollHeight + 2}px`; };
  function wake(leaf) {
    const id = leaf.dataset.id;
    const mk = (store.marks[id] ??= {});
    const tx = (store.text[id] ??= {});
    const touch = () => { if (id !== 'blank' && !picked(id) && !leaf.closest('[data-filled]')) { if (add(leaf)) { toast('적으신 곳을 내 수첩에 담았습니다.'); paintAdd(); countNav(); } } save(); };
    $$('[data-item]', leaf).forEach((li) => {
      const k = li.dataset.item;
      const btns = $$('[data-mark]', li);
      const paint = () => btns.forEach((b) => b.setAttribute('aria-pressed', String(mk[k] === b.dataset.mark)));
      btns.forEach((b) => b.addEventListener('click', () => {
        if (mk[k] === b.dataset.mark) delete mk[k]; else mk[k] = b.dataset.mark;
        paint(); touch();
      }));
      paint();
      const ta = $('[data-note]', li);
      if (ta) {
        ta.value = tx[k] || '';
        ta.addEventListener('input', () => { if (ta.value.trim()) tx[k] = ta.value; else delete tx[k]; grow(ta); touch(); });
      }
      const calc = $('[data-calc]', li);
      if (calc) {
        const out = $('[data-calc-out]', li);
        const say = () => {
          const n = Math.floor(Number(calc.value));
          if (!(n >= 1 && n <= 2000)) { out.textContent = '1부터 2000 사이의 수를 넣으면 법이 정한 밤 당직 인원의 아래 선이 나옵니다.'; return; }
          out.textContent = `입원하신 분이 ${n}명이면, 당직은 간호사 ${Math.ceil(n / 80)}명과 의사 ${Math.ceil(n / 300)}명이 법이 정한 아래 선입니다. 의사 자리에는 치과의사나 한의사도 됩니다. 자체 기준으로 두는 예외도 있으니, 들은 수가 다르면 까닭을 물어보세요.`;
        };
        const nums = (store.num[id] ??= {});
        calc.value = nums[k] ?? '';
        if (calc.value) say();
        calc.addEventListener('input', () => { nums[k] = calc.value; say(); touch(); });
      }
      const timer = $('[data-timer]', li);
      if (timer) bell(timer, ta, `${id} ${k}`);
    });
    $$('[data-copy]', leaf).forEach((b) => { b.hidden = false; b.addEventListener('click', () => copy(b.dataset.copy, '이름을 복사했습니다. 검색 칸에 붙여 넣으세요.')); });
    $$('[data-print]', leaf).forEach((b) => { b.hidden = false; b.addEventListener('click', () => window.print()); });
    const addBtn = $('[data-add]', leaf);
    const paintAdd = () => { if (addBtn) addBtn.textContent = picked(id) ? '내 수첩 열기' : '내 수첩에 넣기'; };
    if (addBtn) {
      addBtn.hidden = false; paintAdd();
      addBtn.addEventListener('click', () => {
        if (picked(id)) { location.href = `${BASE}/notebook/`; return; }
        if (add(leaf)) { paintAdd(); countNav(); toast('내 수첩에 담았습니다.'); }
      });
    }
    requestAnimationFrame(() => $$('textarea', leaf).forEach((t) => { if (t.value) grow(t); }));
  }

  // 재던 시각을 기억해, 화면을 다시 열거나 꺼졌다 켜져도 이어서 잰다
  function bell(btn, ta, key) {
    let tick;
    const word = (s) => (s >= 60 ? `${Math.floor(s / 60)}분 ${s % 60}초` : `${s}초`);
    const sec = () => Math.max(0, Math.round((Date.now() - store.bell[key]) / 1000));
    const run = () => {
      btn.classList.add('on');
      const say = () => { btn.textContent = `누가 왔어요, 멈추기 (${word(sec())})`; };
      say(); clearInterval(tick); tick = setInterval(() => (btn.isConnected ? say() : clearInterval(tick)), 1000);
    };
    if (Date.now() - store.bell[key] > 36e5) store.bell[key] = 0; // 한 시간이 넘었으면 잊고 둔 것이다
    if (store.bell[key]) run();
    btn.addEventListener('click', () => {
      if (!store.bell[key]) { store.bell[key] = Date.now(); save(); run(); return; }
      const s = Math.max(1, sec());
      clearInterval(tick); store.bell[key] = 0; save(); btn.classList.remove('on'); btn.textContent = '한 번 더 재기';
      ta.value = `${ta.value ? `${ta.value.trimEnd()}\n` : ''}${word(s)} 만에 왔다`;
      ta.dispatchEvent(new Event('input'));
      toast(`${word(s)}. 수첩에 적었습니다.`);
    });
  }

  async function copy(text, msg) {
    try { await navigator.clipboard.writeText(text); toast(msg); } catch {
      const t = document.createElement('textarea'); t.value = text; document.body.append(t); t.select();
      const ok = document.execCommand('copy'); t.remove();
      toast(ok ? msg : '복사하지 못했습니다. 길게 눌러 직접 복사해 주세요.');
    }
  }

  // ── 첫 화면: 지역 찾기 ─────────────────────────────────
  function search() {
    const box = $('[data-search]'); if (!box || !globalThis.findRegions) return;
    box.hidden = false;
    const links = $$('[data-find]'); const none = $('[data-none]'); const near = $('[data-hits]');
    const table = JSON.parse($('[data-unmeasured]')?.textContent || '{}');
    const items = links.map((a) => ({ words: a.dataset.find.split('|'), group: a.dataset.in }));
    const quick = near.innerHTML; // 칸이 비었을 때 바로 여는 곳
    let hits = [];
    const run = () => {
      const q = $('#q').value.trim();
      const f = globalThis.findRegions(q, items, table);
      hits = q && f.hits.length ? f.hits.map((i) => links[i]) : [];
      const show = new Set(f.hits);
      links.forEach((a, i) => { a.hidden = !show.has(i); });
      $$('[data-group]').forEach((g) => { g.hidden = !$$('a', g).some((a) => !a.hidden); });
      // 맞는 지역은 칸 바로 아래에도 놓는다. 아래 목록까지 내려가지 않아도 된다
      near.innerHTML = !q ? quick : hits.slice(0, 8).map((a) => `<a href="${a.getAttribute('href')}">${esc(a.textContent)}</a>`).join('');
      const say = SAY.find(f, q, hits.map((a) => a.textContent).join(', '));
      none.hidden = !say;
      none.innerHTML = say && `${esc(say)} 병원 이름을 이미 아신다면 <a href="${BASE}/notebook/#blank">빈 수첩</a>도 있습니다.`;
    };
    $('#q').addEventListener('input', run);
    box.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const q = $('#q').value.trim();
      const exact = hits.filter((a) => a.dataset.find.split('|').includes(q));
      const go = hits.length === 1 ? hits[0] : exact.length === 1 ? exact[0] : null;
      if (go) { moving(); location.href = go.href; return; }
      if (hits.length > 1 && none.hidden) { none.hidden = false; none.textContent = SAY.many(hits.length); }
      if (hits.length) $('a', near).focus(); else $('#q').focus();
    });
    run();
  }
  function resume() {
    const p = $('[data-resume]'); if (!p) return;
    const wrote = store.picks.some((x) => Object.keys(store.marks[x.id] || {}).length || Object.keys(store.text[x.id] || {}).length);
    const r = SAY.resume(store.picks, local(new Date()), wrote);
    if (r) {
      p.hidden = false; $('.hero').classList.add('back');
      // 가는 날에는 아침, 다녀온 뒤에는 저녁 빛의 식탁을 보인다
      const light = { visit: 'morning', after: 'dusk', sum: 'dusk' }[r.part];
      if (light) {
        $('.hero').dataset.light = light; document.body.dataset.light = light;
        const ink = $('.ink-layer'); if (ink) ink.hidden = true;
        $$('[data-art] > picture:first-child > *').forEach((x) => ['srcset', 'src'].forEach((k) => { if (x.hasAttribute(k)) x.setAttribute(k, x.getAttribute(k).replace('-night.', `-${light}.`)); }));
      }
      p.innerHTML = `<span>${esc(r.say)}</span> <a class="btn" href="${BASE}/notebook/">${esc(r.go)}</a>`;
      $('a', p).addEventListener('click', () => sessionStorage.setItem('part', r.part));
    }
    const n = $('[data-news]');
    const news = Object.entries(store.seen).map(([slug, seen]) => {
      const a = $(`[data-slug="${CSS.escape(slug)}"]`);
      return a && { a, say: SAY.news(seen, { week: a.dataset.week, name: a.textContent, names: Number(a.dataset.new) }) };
    }).filter((x) => x?.say).slice(0, 2);
    if (n && news.length) { n.hidden = false; n.innerHTML = news.map((x) => `<a href="${x.a.getAttribute('href')}">${esc(x.say)}</a>`).join(''); }
  }

  // 한 번 해 보기: 표시하면 붉은 글씨가 써지고, AI의 말 위로 올라간다
  // 첫 화면의 수첩 한 장. 처음 온 분에게는 잠시 뒤 스스로 한 번 보이고, 누르면 그때부터는 누른 대로 움직인다
  function tryit() {
    const box = $('[data-try]'); if (!box) return;
    const list = $('.try-list', box); const [ai, mine] = [$('.try-ai', box), $('.try-mine', box)];
    const hand = $('.try-hand', mine); const say = $('[data-end]', box); const start = say.textContent;
    const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
    const set = (b) => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      const from = [ai, mine].map((x) => x.getBoundingClientRect().top);
      $$('[data-mark]', box).forEach((x) => x.setAttribute('aria-pressed', String(on && x === b)));
      hand.textContent = on ? b.dataset.hand : '';
      list.prepend(on ? mine : ai);
      say.textContent = on ? say.dataset.end : start;
      if (calm) return;
      if (on) hand.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 650, easing: 'ease-out' });
      [ai, mine].forEach((x, i) => { const d = from[i] - x.getBoundingClientRect().top; if (d) x.animate([{ transform: `translateY(${d}px)` }, { transform: `translateY(${d}px)`, offset: 0.4 }, { transform: 'none' }], { duration: 1300, easing: 'cubic-bezier(.3,.7,.2,1)' }); });
    };
    let timer;
    $$('[data-mark]', box).forEach((b) => { b.disabled = false; b.addEventListener('click', () => { clearTimeout(timer); eye?.disconnect(); say.setAttribute('role', 'status'); set(b); }); });
    const eye = calm || store.picks.length || !('IntersectionObserver' in window) ? null : new IntersectionObserver((es) => {
      if (!es.some((x) => x.isIntersecting)) return;
      eye.disconnect(); timer = setTimeout(() => set($('[data-mark="good"]', box)), 1500);
    }, { threshold: 0.6 });
    eye?.observe(list);
  }
  const countNav = () => $$('[data-notebook-link]').forEach((a) => { a.textContent = store.picks.length ? `내 수첩 ${store.picks.length}` : '내 수첩'; });

  // ── 지역 화면: 고르기 ──────────────────────────────────
  function choose() {
    const form = $('[data-choose]'); if (!form) return;
    const boxes = $$('[data-pick]', form); const bar = $('[data-bar]', form);
    if (form.dataset.week) { store.seen[form.dataset.choose] = { w: form.dataset.week }; save(); }
    const want = new Set(store.picks.map((p) => p.id));
    const paint = () => {
      boxes.forEach((b) => { b.checked = want.has(b.dataset.pick); b.disabled = !b.checked && want.size >= MAX; });
      bar.hidden = want.size === 0;
      const names = [...want].map((id) => boxes.find((b) => b.dataset.pick === id)?.dataset.name || picked(id)?.name);
      $('[data-bar-text]', bar).textContent = want.size === MAX ? `세 곳을 다 골랐습니다. ${names.join(', ')}` : names.join(', ');
    };
    boxes.forEach((b) => b.addEventListener('change', () => { if (b.checked) want.add(b.dataset.pick); else want.delete(b.dataset.pick); paint(); }));
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const btn = $('button', bar); btn.disabled = true; btn.textContent = '적는 중';
      store.picks.filter((p) => !want.has(p.id)).forEach((p) => remove(p.id));
      let fail = 0;
      const stop = watch(null, () => notice(SAY.making()), () => notice(''));
      for (const id of want) {
        if (picked(id)) continue;
        const href = boxes.find((b) => b.dataset.pick === id).closest('li').querySelector('a').getAttribute('href');
        try { add(await fetchLeaf(href.slice(BASE.length))); } catch { fail += 1; }
      }
      stop();
      if (fail) { btn.disabled = false; btn.textContent = '다시 만들기'; toast(SAY.notMade(fail, navigator.onLine !== false)); return; }
      moving();
      location.href = `${BASE}/notebook/`;
    });
    paint();
  }

  // ── 내 수첩 ────────────────────────────────────────────
  const SVG = {
    good: '<svg viewBox="0 0 40 40" role="img" aria-label="괜찮다"><path d="M21 5.500C11 5 5 12 5.400 21 5.800 30 13 35 21 34.600 30 34 35.300 27.500 34.700 19 34 10.500 27 5 17.500 6.800"/></svg>',
    hmm: '<svg viewBox="0 0 40 40" role="img" aria-label="모르겠다"><path d="M20.500 5.500C16 14 10 24 5 33.500 15 32.600 25 33 35.300 32.800 31 23.500 25.500 14 19.600 6.800"/></svg>',
    bad: '<svg viewBox="0 0 40 40" role="img" aria-label="걸린다"><path d="M7 7.500C15 15 25 25.500 33.600 33.400M33 6.500C25 15 15 25 6.500 34"/></svg>',
  };
  async function notebook() {
    const root = $('[data-notebook]'); if (!root) return;
    const hash = decodeURIComponent(location.hash);
    if (hash.startsWith('#p=')) {
      let got = 0;
      for (const path of hash.slice(3).split(',').slice(0, MAX)) {
        if (!/^\/r\/[a-z-]+\/[0-9A-Za-z가-힣-]+\/$/.test(path)) continue;
        try { const l = await fetchLeaf(path); const had = picked(l.dataset.id); if (add(l) && !had) got += 1; } catch { toast('보내 주신 곳 가운데 불러오지 못한 곳이 있습니다.'); }
      }
      history.replaceState(null, '', location.pathname);
      if (got) toast(`${got}곳을 수첩에 담았습니다.`);
    }
    const blank = $('#blank');
    if (blank) wake(blank);
    const filled = $('[data-filled]');
    const onlyBlank = location.hash === '#blank';
    draw();

    function draw() {
      countNav();
      const has = store.picks.length > 0;
      document.body.classList.toggle('has-picks', has && !onlyBlank);
      $('[data-empty]').hidden = has;
      filled.hidden = !has;
      $('[data-blank-wrap]').hidden = has && !onlyBlank;
      if (!has) { document.body.removeAttribute('data-light'); return; }
      let part = sessionStorage.getItem('part') || startPart();
      let cur = store.picks.find((p) => p.id === sessionStorage.getItem('cur'))?.id || store.picks[0].id;
      filled.innerHTML = `<section class="cover">${TABS.map(([k]) => `<picture class="thing" data-thing="${k}" hidden><source type="image/avif" srcset="${BASE}/art/${THING[k]}.avif"><img src="${BASE}/art/${THING[k]}.webp" alt="" loading="lazy"></picture>`).join('')}<h1>내 수첩</h1><details class="sched"${sessionStorage.getItem('sched') === '1' ? ' open' : ''}><summary><span data-sched>${sched()}</span></summary><ol class="trip">${store.picks.map(trip).join('')}</ol></details></section>
<div class="tabs"><div class="tabs-in"><div class="when-tabs" role="tablist" aria-label="언제">${TABS.map(([k, w]) => `<button type="button" role="tab" id="tab-${k}" data-tab="${k}" aria-controls="panel">${w}</button>`).join('')}</div>
<div class="place-tabs" role="group" aria-label="어느 곳">${store.picks.length > 1 ? store.picks.map((p) => `<button type="button" data-cur="${esc(p.id)}" aria-label="${esc(p.name)}">${esc(shortName(p.name))}</button>`).join('') : ''}</div></div></div>
<div id="panel" role="tabpanel"><div data-leaves></div><section class="sum" data-sum></section></div>
<div class="acts-nb"><button type="button" class="btn" data-go-next></button><button type="button" class="plainbtn" data-print-all>수첩 모두 인쇄</button><button type="button" class="plainbtn" data-send-link>다른 휴대폰으로 보내기</button></div>`;
      $('.sched', filled).addEventListener('toggle', (ev) => sessionStorage.setItem('sched', ev.target.open ? '1' : '0'));
      const leaves = $('[data-leaves]', filled);
      for (const p of store.picks) {
        const t = document.createElement('template');
        t.innerHTML = store.html[p.id] || '';
        const l = t.content.firstElementChild;
        if (!l) continue;
        $('h1', l)?.replaceWith(Object.assign(document.createElement('h2'), { className: 'h1', textContent: p.name }));
        $('[data-when]', l).textContent = [dayWord(p.date), timeWord(p.time)].filter(Boolean).join(' ');
        leaves.append(l); wake(l);
      }
      let was;
      const show = () => {
        $$('[data-tab]', filled).forEach((b) => { const on = b.dataset.tab === part; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
        document.body.dataset.light = LIGHT[part];
        $('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.body).getPropertyValue('--band').trim());
        $$('[data-thing]', filled).forEach((x) => { const on = x.dataset.thing === part; if (on && x.hidden && was) x.classList.add('now'); x.hidden = !on; });
        was = part;
        $('#panel').setAttribute('aria-labelledby', `tab-${part}`);
        $$('[data-cur]', filled).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.cur === cur)));
        $('.place-tabs', filled).hidden = part === 'sum' || store.picks.length < 2;
        $$('[data-leaf]', leaves).forEach((l) => { l.hidden = part === 'sum' || l.dataset.id !== cur; $$('[data-part]', l).forEach((s) => { s.hidden = s.dataset.part !== part; }); $$('textarea', l).forEach((t) => { if (t.value && t.offsetParent) grow(t); }); });
        const go = $('[data-go-next]', filled); go.hidden = part === 'sum'; go.textContent = NEXT[part]?.[1] || '';
        const sum = $('[data-sum]', filled); sum.hidden = part !== 'sum';
        if (part === 'sum') board(sum);
        sessionStorage.setItem('part', part); sessionStorage.setItem('cur', cur);
      };
      const toTabs = () => { const t = $('.tabs', filled); if (t.getBoundingClientRect().top <= 1) window.scrollTo({ top: $('#panel', filled).getBoundingClientRect().top + window.scrollY - t.offsetHeight }); };
      const tabs = $$('[data-tab]', filled);
      tabs.forEach((b, i) => {
        b.addEventListener('click', () => { part = b.dataset.tab; show(); toTabs(); });
        b.addEventListener('keydown', (ev) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[ev.key]; if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; n.click(); n.focus(); } });
      });
      $$('[data-cur]', filled).forEach((b) => b.addEventListener('click', () => { cur = b.dataset.cur; show(); toTabs(); }));
      $$('[data-trip]', filled).forEach((li) => {
        const p = picked(li.dataset.trip);
        $$('input', li).forEach((i) => i.addEventListener('change', () => { p[i.name] = i.value; save(); $('[data-sched]', filled).textContent = sched(); const l = $$('[data-leaf]', leaves).find((x) => x.dataset.id === p.id); if (l) $('[data-when]', l).textContent = [dayWord(p.date), timeWord(p.time)].filter(Boolean).join(' '); }));
        $('[data-cal]', li).addEventListener('click', () => calendar(p));
        $('[data-remove]', li).addEventListener('click', () => { remove(p.id); draw(); toast(`${p.name}: 수첩에서 뺐습니다. 적은 것은 남아 있어, 다시 담으면 돌아옵니다.`); });
      });
      $('[data-go-next]', filled).addEventListener('click', () => { part = NEXT[part][0]; show(); toTabs(); });
      // 탭이 위에 붙으면 뒤를 종이로 막는다
      const stick = () => { const t = $('.tabs', filled); t.classList.toggle('stuck', t.getBoundingClientRect().top <= 0 && window.scrollY > 0); };
      window.onscroll = stick; stick();
      $('[data-print-all]', filled).addEventListener('click', () => window.print());
      $('[data-send-link]', filled).addEventListener('click', sendLink);
      show();
      fresh();
    }
    window.addEventListener('beforeprint', () => $$('textarea').forEach((t) => { t.style.height = ''; }));
    window.addEventListener('afterprint', () => { document.body.classList.remove('sum-only'); $$('textarea').forEach((t) => { if (t.value && t.offsetParent) grow(t); }); });
  }

  function startPart() {
    const today = local(new Date());
    const dates = store.picks.map((p) => p.date).filter(Boolean).sort();
    if (dates.some((d) => d === today)) return 'visit';
    return dates.length && dates.at(-1) < today ? 'after' : 'tonight';
  }
  const sched = () => {
    const ds = [...new Set(store.picks.map((p) => dayWord(p.date)).filter(Boolean))];
    return `${ds.length === 1 ? ds[0] : ds.length ? `${ds.length}일에 나눠서` : '가는 날 고르기'}, ${['', '한', '두', '세'][store.picks.length]}\u00a0곳. 고치기`;
  };
  const trip = (p) => `<li data-trip="${esc(p.id)}"><p class="name">${esc(p.name)} <small>${esc(p.regionName)}</small></p><p class="hint" data-fresh hidden></p>
<div class="row"><label class="vh" for="d-${esc(p.id)}">${esc(p.name)} 가는 날</label><input id="d-${esc(p.id)}" type="date" name="date" value="${esc(p.date)}"><label class="vh" for="t-${esc(p.id)}">${esc(p.name)} 가는 시각</label><input id="t-${esc(p.id)}" type="time" name="time" value="${esc(p.time)}"></div>
<div class="row"><a class="plainbtn" href="https://map.naver.com/p/search/${esc(p.map)}" rel="noopener">지도</a><button type="button" class="plainbtn" data-cal>달력에 넣기</button><button type="button" class="plainbtn" data-remove>빼기</button></div></li>`;

  // 고른 뒤에 새 주 측정이 들어왔으면 알리고, 장을 새것으로 바꾼다(적은 것은 그대로)
  async function fresh() {
    for (const p of store.picks) {
      try {
        const l = await fetchLeaf(p.path);
        if (l && l.dataset.id === p.id && l.dataset.week > p.week) {
          store.html[p.id] = pristine(l);
          const el = $(`[data-trip="${CSS.escape(p.id)}"] [data-fresh]`);
          const [, m, d] = l.dataset.week.split('-').map(Number);
          if (el) { el.hidden = false; el.textContent = `고르신 뒤에 AI의 답이 새로 들어왔습니다(${m}월 ${d}일 주). 이 화면을 다시 열면 새 말로 바뀌고, 적으신 것은 그대로 있습니다.`; }
          p.week = l.dataset.week; save();
        }
      } catch { /* 전파가 없거나 화면이 사라졌다. 담아 둔 장을 그대로 쓴다. */ }
    }
  }

  function filledItems(p) {
    const t = document.createElement('template'); t.innerHTML = store.html[p.id] || '';
    return $$('[data-item]', t.content).map((li) => ({ k: li.dataset.item, s: li.dataset.short, m: store.marks[p.id]?.[li.dataset.item], t: store.text[p.id]?.[li.dataset.item], part: li.closest('[data-part]').dataset.part }))
      .filter((x) => x.m || x.t);
  }
  const ordered = () => [...store.picks].sort((a, b) => store.order.indexOf(a.id) - store.order.indexOf(b.id));

  // 표시와 그 뜻. 뜻은 화면에도 작게 적는다
  const mark = (k) => `<span class="m">${SVG[k]}<span aria-hidden="true">${SVG[k].match(/aria-label="([^"]+)"/)[1]}</span></span>`;
  function board(el) {
    const ps = ordered();
    const all = new Map(ps.map((p) => [p.id, filledItems(p)]));
    const any = [...all.values()].some((x) => x.length);
    // 표시만이 아니라 손으로 적기만 한 것도 나란히 놓는다
    const keys = new Map();
    for (const items of all.values()) for (const i of items) if (!keys.has(i.k)) keys.set(i.k, i.s);
    const side = ps.length > 1 && any;
    const cmp = [...keys].filter(([k]) => k !== 'a-scene').map(([k, s]) => `<li><h4>${esc(s)}</h4><ul class="tally">${ps.map((p) => { const x = all.get(p.id).find((i) => i.k === k); return `<li><span class="vh">${esc(p.name)}</span><b aria-hidden="true">${esc(shortName(p.name))}</b>${x ? '' : '<small>적지 않음</small>'}${x?.m ? mark(x.m) : ''}${x?.t ? `<p class="hand">${esc(x.t)}</p>` : ''}</li>`; }).join('')}</ul></li>`).join('');
    const named = (p) => { const t = document.createElement('template'); t.innerHTML = store.html[p.id] || ''; return $('.named', t.content)?.textContent || ''; };
    el.classList.toggle('three', ps.length > 2);
    el.innerHTML = `<div class="sum-head"><h2>${any ? '내가 보고 온 것' : '아직 적은 것이 없습니다'}</h2>
<p class="lead">${any ? `${ps.length > 1 ? '마음이 가는 차례로 옮겨 보세요. 이 차례는 점수가 아니라 내 마음입니다.' : '한 곳을 더 담으면 나란히 놓고 볼 수 있습니다.'}` : '“가서”에서 표시하거나 적으면, 여기에 나란히 놓입니다.'}</p></div>
${any ? `<ol class="board">${ps.map((p, i) => card(p, all.get(p.id), i, ps.length, side)).join('')}</ol>
${side && cmp ? `<div class="cmp-wrap" style="--n:${ps.length}"><h3>하나씩 나란히</h3><ul class="cmp-names" aria-hidden="true">${ps.map((p) => `<li>${esc(shortName(p.name))}</li>`).join('')}</ul><ol class="cmp">${cmp}</ol></div>` : ''}
<div class="none-print"><button type="button" class="btn" data-send>형제에게 보내기</button> <button type="button" class="plainbtn" data-print-sum>이 장 인쇄</button></div>` : ''}
<div class="below"><p><strong>AI가 한 말은 여기로 내렸습니다</strong></p>${ps.map((p) => `<p>${esc(p.name)}: ${esc(named(p))}</p>`).join('')}<p>이름이 많이 나온 것은 좋은 병원이라는 뜻이 아닙니다. 출처: GenRank.com${[...new Map(ps.filter((p) => p.ask).map((p) => [p.ask, p])).values()].map((p) => `, <a href="${esc(p.ask)}" rel="noopener">“${esc(p.asked)}”에 AI들이 한 답</a>`).join('')}</p></div>`;
    $$('[data-move]', el).forEach((b) => b.addEventListener('click', () => {
      const ids = ps.map((p) => p.id); const i = ids.indexOf(b.dataset.id); const j = i + Number(b.dataset.move);
      [ids[i], ids[j]] = [ids[j], ids[i]]; store.order = ids; save(); board(el);
      ($(`[data-id="${CSS.escape(b.dataset.id)}"][data-move="${b.dataset.move}"]:not(:disabled)`, el) || $(`[data-id="${CSS.escape(b.dataset.id)}"]:not(:disabled)`, el))?.focus();
    }));
    $('[data-send]', el)?.addEventListener('click', () => sendText(ps, all));
    $('[data-print-sum]', el)?.addEventListener('click', () => { document.body.classList.add('sum-only'); window.print(); });
  }
  function card(p, items, i, n, side) {
    const scene = items.find((x) => x.k === 'a-scene')?.t;
    const rest = items.filter((x) => x.k !== 'a-scene');
    const rank = { good: 0, hmm: 1, bad: 2 };
    rest.sort((a, b) => (rank[a.m] ?? 3) - (rank[b.m] ?? 3));
    return `<li><header><h3>${esc(p.name)}</h3>${n > 1 ? `<div class="move"><button type="button" data-id="${esc(p.id)}" data-move="-1" aria-label="${esc(p.name)} 위로"${i ? '' : ' disabled'}>↑</button><button type="button" data-id="${esc(p.id)}" data-move="1" aria-label="${esc(p.name)} 아래로"${i < n - 1 ? '' : ' disabled'}>↓</button></div>` : ''}</header>
${scene ? `<p class="mine">${esc(scene)}</p>` : ''}
${side ? (items.length ? `<ul class="quick">${rest.filter((x) => x.m).map((x) => `<li>${SVG[x.m]}${esc(x.s)}</li>`).join('')}</ul>` : '<p class="hint">아직 적은 것이 없습니다.</p>') : rest.length ? `<ul class="tally">${rest.map((x) => `<li>${x.m ? mark(x.m) : '<span></span>'}<div><p>${esc(x.s)}</p>${x.t ? `<p class="hand">${esc(x.t)}</p>` : ''}</div></li>`).join('')}</ul>` : '<p class="hint">아직 적은 것이 없습니다.</p>'}</li>`;
  }

  const WORD = { good: '○', hmm: '△', bad: '×' };
  async function share(text, url) {
    if (navigator.share) { try { await navigator.share({ text, ...(url ? { url } : {}) }); return; } catch (e) { if (e.name === 'AbortError') return; } }
    copy([text, url].filter(Boolean).join('\n'), '복사했습니다. 카카오톡이나 문자에 붙여 넣으세요.');
  }
  function sendText(ps, all) {
    share(ps.map((p) => `[${p.name}] ${dayWord(p.date)}\n${all.get(p.id).map((x) => `${WORD[x.m] || '·'} ${x.s}${x.t ? `: ${x.t.replace(/\n/g, ' / ')}` : ''}`).join('\n') || '아직 적은 것이 없음'}`).join('\n\n'));
  }
  function sendLink() {
    const u = `${location.origin}${BASE}/notebook/#p=${encodeURIComponent(store.picks.map((p) => decodeURI(p.path)).join(','))}`;
    share(`요양병원 방문 수첩: ${store.picks.map((p) => p.name).join(', ')}. 열면 같은 곳이 담깁니다. 제가 적은 것은 들어 있지 않습니다.`, u);
  }

  function calendar(p) {
    if (!p.date) { toast('가는 날을 먼저 골라 주세요.'); return; }
    const d = p.date.replace(/-/g, '');
    const t = (p.time || '').replace(':', '');
    const x = (s) => String(s).replace(/([\\;,])/g, '\\$1').replace(/\n/g, '\\n');
    const end = () => { const e = new Date(`${p.date}T${p.time}`); e.setHours(e.getHours() + 1); return `${local(e).replace(/-/g, '')}T${String(e.getHours()).padStart(2, '0')}${String(e.getMinutes()).padStart(2, '0')}00`; };
    const next = () => { const e = new Date(`${p.date}T00:00`); e.setDate(e.getDate() + 1); return local(e).replace(/-/g, ''); };
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//go-and-see//KO', 'BEGIN:VEVENT', `UID:${p.id}-${d}@go-and-see`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`,
      t ? `DTSTART:${d}T${t}00` : `DTSTART;VALUE=DATE:${d}`, t ? `DTEND:${end()}` : `DTEND;VALUE=DATE:${next()}`,
      `SUMMARY:${x(`${p.name} 가 보기`)}`, `DESCRIPTION:${x(`수첩 열기: ${location.origin}${BASE}/notebook/`)}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${x(`${p.name}, 수첩 챙기기`)}`, 'TRIGGER:-PT1H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' }));
    a.download = `${p.name} 가 보기.ics`; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast('달력 파일을 받았습니다. 열면 일정이 들어갑니다.');
  }

  // 갱신이 두 주 넘게 멈췄으면 그대로 말한다
  function stale() {
    $$('[data-stale]').forEach((el) => { const t = SAY.stale(el.dataset.stale, Date.now()); el.hidden = !t; el.textContent = t; });
  }

  // ── 시작 ───────────────────────────────────────────────
  countNav(); stale(); network(); search(); resume(); tryit(); choose(); notebook();
  if (!$('[data-notebook]')) $$('[data-leaf]').forEach(wake);
  window.addEventListener('pageshow', (ev) => { if (ev.persisted) location.reload(); });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register(`${BASE}/sw.js`).then(() => navigator.serviceWorker.ready).then(() => setTimeout(keepOffline, 600)).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', keepOffline);
  }
})();
