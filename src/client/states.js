// 비었을 때, 느릴 때, 끊겼을 때 화면에 나오는 말. 브라우저와 시험(test/states.test.mjs)이 함께 쓴다.
// 문구는 모두 다르고, 언제나 지금 할 수 있는 일을 하나 함께 적는다.
(() => {
  const SLOW = 3000; // 이만큼 기다려도 화면이 오지 않으면 느리다고 말한다(밀리초)
  const day = (w) => { const [, m, d] = w.split('-').map(Number); return `${m}월 ${d}일 주`; };

  const SAY = {
    slow: (n) => `연결이 느립니다. 조금 더 기다려 주세요.${n ? ' 담아 둔 수첩은 전파가 없어도 바로 열립니다.' : ' 빈 수첩은 지금 바로 열립니다.'}`,
    offline: (n) => `인터넷이 끊겼습니다.${n ? ' 담아 둔 수첩은 그대로 쓰실 수 있고,' : ' 빈 수첩은 쓰실 수 있고,'} 다른 지역은 연결된 뒤에 열립니다.`,
    back: () => '다시 연결됐습니다.',
    making: () => '연결이 느려 수첩을 만드는 데 시간이 걸립니다. 고르신 곳은 그대로 있습니다.',
    notMade: (n, online) => (online ? `${n}곳의 장을 불러오지 못했습니다. 다시 눌러 주세요.` : `인터넷이 끊겨 ${n}곳을 아직 담지 못했습니다. 연결되면 다시 눌러 주세요.`),
    noSave: () => '이 브라우저가 저장을 막고 있어, 창을 닫으면 적은 것이 사라집니다. 인쇄해 두세요.',
    // 측정은 일요일마다 있다. 두 주 넘게 새 답이 없으면 갱신이 멈춘 것이다
    stale: (w, now) => (Date.parse(`${w}T00:00Z`) > now - 15 * 864e5 || Number.isNaN(Date.parse(w)) ? '' : `새 답을 받는 일이 멈춰 있습니다. 이 화면의 답은 ${day(w)}의 것입니다. 물을 것과 볼 것은 그대로 쓰실 수 있습니다.`),
    // 지역 찾기. f는 find.js가 돌려준 것, names는 맞는 지역 이름
    find: (f, q, names) => {
      if (!q || (f.hits.length && !f.why)) return '';
      if (f.why === 'up') return `“${f.of}”만 따로 물은 답은 없습니다. 대신 ${names} 답을 보실 수 있습니다.`;
      if (f.why === 'near') return `“${f.of}”의 답은 아직 없습니다. 같은 ${f.group}에서 고르실 수 있는 곳입니다.`;
      return `“${q}”에 맞는 지역을 찾지 못했습니다. 시나 구 이름만 적어 보세요.`;
    },
    many: (n) => `${n}곳이 맞습니다. 아래에서 하나를 눌러 주세요.`,
    // 담아 둔 수첩이 있을 때 첫 화면. 가기 전, 가는 날, 다녀온 뒤에 할 일이 다르다
    resume: (picks, today, wrote) => {
      if (!picks.length) return null;
      const who = picks.length > 1 ? `${picks[0].name} 외 ${['', '한', '두'][picks.length - 1]} 곳` : picks[0].name;
      const dates = picks.map((p) => p.date).filter(Boolean).sort();
      if (dates.includes(today)) return { part: 'visit', say: `오늘 ${picks.length > 1 ? who : picks.find((p) => p.date === today).name}에 가십니다.`, go: '가서 볼 것 열기' };
      if (dates.length && dates.at(-1) < today) return wrote ? { part: 'sum', say: `${who}에 다녀오셨습니다.`, go: '적어 온 것 나란히 보기' } : { part: 'after', say: `${who}에 다녀오셨나요?`, go: '잊기 전에 적기' };
      return { part: 'tonight', say: `${who}에 가실 준비를 하고 계십니다.`, go: '전화로 물을 것 열기' };
    },
    // 지난번에 본 지역에 새 주의 답이 들어왔을 때
    news: (seen, now) => (now && now.week > seen.w ? `지난번에 보신 ${now.name}에 ${day(now.week)}의 답이 들어왔습니다.${now.names ? ` 앞의 주들에 없던 이름이 ${now.names}곳 있습니다.` : ''}` : ''),
  };

  /** 일을 시작하고, SLOW가 지나도 끝나지 않으면 한 번 알린다. 끝나면 알림을 거둔다. */
  function watch(work, onSlow, onDone = () => {}, clock = globalThis) {
    let told = false;
    const t = clock.setTimeout(() => { told = true; onSlow(); }, SLOW);
    const stop = () => { clock.clearTimeout(t); if (told) onDone(); };
    work?.then?.(stop, stop);
    return stop;
  }
  globalThis.STATES = { SLOW, SAY, watch };
})();
