/* global window, document, AbortController */
(function () {
  const endpoint = window.SURVEY3_ENDPOINT || '';
  const C = window.SURVEY3_CRITERIA || { minVisitors: 50, success: 0.04, fail: 0.01 };
  const board = document.querySelector('#board');
  const error = document.querySelector('#error');
  const NAMES = { owner: '사장님 페이지', worker: '직원 페이지', customer: '손님 페이지', intro: '제품 소개 페이지 (/intro, 3개 역할 통합)' };
  const CONVERT = { owner: '유료 시범 신청', worker: '4주 시범 참여 의사', customer: '멤버십 가입 의사', intro: '시범 신청·가입 의사' };
  const ROLE_KO = { owner: '사장님', worker: '직원', customer: '손님' };
  const pct = (x) => `${(x * 100).toFixed(1)}%`;

  document.querySelector('#criteria').textContent =
    `페이지마다 방문 ${C.minVisitors}명 이상이 모이면 판정합니다. 전환율(설문 제출 ÷ 방문) ${pct(C.success)} 이상 성공 · ${pct(C.fail)} 미만 실패(중단) · 그 사이 보류.`;

  function add(parent, tag, text, className) {
    const el = document.createElement(tag);
    if (text !== undefined && text !== '') el.textContent = text;
    if (className) el.className = className;
    parent.appendChild(el);
    return el;
  }

  function table(parent, headers, rows) {
    const t = add(add(parent, 'div', '', 'table-scroll'), 'table', '', 'funnel');
    const head = add(add(t, 'thead'), 'tr');
    headers.forEach((h) => { add(head, 'th', h).scope = 'col'; });
    const body = add(t, 'tbody');
    rows.forEach((cells) => {
      const row = add(body, 'tr');
      cells.forEach((c) => add(row, 'td', String(c)));
    });
  }

  function kpi(parent, label, value, detail) {
    const box = add(parent, 'div', '', 'kpi');
    add(box, 'span', label);
    add(box, 'strong', value);
    if (detail) add(box, 'small', detail);
  }

  // 0~10% 눈금 위에 전환율, 95% 신뢰구간, 실패선·성공선을 함께 그린다.
  function gauge(parent, f) {
    const max = Math.max(0.1, f.ci[1] * 1.1);
    const pos = (x) => `${Math.min(100, (x / max) * 100)}%`;
    const g = add(parent, 'div', '', 'gauge');
    g.setAttribute('role', 'img');
    g.setAttribute('aria-label', `전환율 ${pct(f.rate)}, 95% 신뢰구간 ${pct(f.ci[0])}~${pct(f.ci[1])}`);
    add(g, 'i').style.width = pos(f.rate);
    const ci = add(g, 'span', '', 'ci');
    ci.style.left = pos(f.ci[0]);
    ci.style.width = `calc(${pos(f.ci[1])} - ${pos(f.ci[0])})`;
    // 두 선이 가까우면 글자가 겹치므로 실패선은 위, 성공선은 아래에 적는다.
    [[C.fail, `실패선 ${pct(C.fail)}`, 'mark'], [C.success, `성공선 ${pct(C.success)}`, 'mark below']].forEach(([x, label, cls]) => {
      const m = add(g, 'span', '', cls);
      m.style.left = pos(x);
      add(m, 'b', label);
    });
  }

  function render(data) {
    board.textContent = '';
    add(board, 'p', `갱신 ${data.updated || '-'}`, 'results-note');
    ['owner', 'worker', 'customer', 'intro'].forEach((role) => {
      const f = data.roles[role];
      if (!f) return;
      const card = add(board, 'section', '', 'role-card');
      add(card, 'h2', NAMES[role]);
      add(card, 'span', f.verdict.label, `verdict ${f.verdict.code}`);
      const left = Math.max(0, C.minVisitors - f.views);
      if (left) add(card, 'p', `판정까지 방문 ${left}명 더 필요합니다.`, 'results-note');

      const grid = add(card, 'div', '', 'kpis');
      kpi(grid, '방문(세션)', f.views, `목표 ${C.minVisitors}명`);
      kpi(grid, '전환율', pct(f.rate), `95% 구간 ${pct(f.ci[0])}~${pct(f.ci[1])}`);
      kpi(grid, '설문 제출', f.responses, `시작 ${f.starts} · 완료율 ${f.starts ? pct(f.responses / f.starts) : '0.0%'}`);
      kpi(grid, CONVERT[role], f.pilot, `방문 대비 ${pct(f.pilotRate)}`);
      gauge(card, f);

      table(card, ['단계', '세션 수', '방문 대비'], [
        ['방문', f.views, '100%'],
        ['스크롤 75%', f.scroll75, pct(f.views ? f.scroll75 / f.views : 0)],
        ['설문 버튼 클릭', f.clicks, pct(f.views ? f.clicks / f.views : 0)],
        ...(role === 'customer' ? [['멤버십 먼저 써 보기 클릭', f.fakedoor, pct(f.views ? f.fakedoor / f.views : 0)]] : []),
        ['설문 시작', f.starts, pct(f.views ? f.starts / f.views : 0)],
        ['설문 제출 (전환)', f.responses, pct(f.rate)],
        [CONVERT[role], f.pilot, pct(f.pilotRate)],
        ['아무것도 안 하고 나감', f.bounce, pct(f.views ? f.bounce / f.views : 0)],
      ]);

      if (f.byRole) {
        add(card, 'h3', '고른 역할별');
        table(card, ['역할', '역할 선택', '설문 제출', '선택 대비 제출', '시범·가입 의사'],
          f.byRole.map((r) => [ROLE_KO[r.role], r.picks, r.responses, pct(r.picks ? r.responses / r.picks : 0), r.pilot]));
      }

      if (f.buttons) {
        const BTN = { cta_float_survey: '떠 있는 "설문 참여하기"', cta_hero: '첫 화면 "설문 참여하기"', cta_nav: '위쪽 메뉴 "설문 참여"' };
        add(card, 'h3', '버튼별 클릭과 제출');
        add(card, 'p', '버튼을 누른 방문 중 설문까지 제출한 비율입니다. 표본이 작을 때는 방향만 봅니다.', 'results-note');
        table(card, ['버튼', '누른 방문', '그중 제출', '제출률'],
          f.buttons.length ? f.buttons.map((b) => [BTN[b.event] || b.event, b.clicks, b.submitted, pct(b.rate)]) : [['아직 기록 없음', 0, 0, '0.0%']]);
      }

      add(card, 'h3', '유입 경로(utm_source)별');
      table(card, ['경로', '방문', '제출', '전환율', CONVERT[role]],
        (f.channels || []).map((c) => [c.source, c.views, c.responses, pct(c.rate), c.pilot]));

      if (f.variants) {
        add(card, 'h3', 'A/B 문구별 (A 마감 정산 · B 단골 관리)');
        table(card, ['안', '방문', '제출', '전환율', '시범 신청률'],
          f.variants.map((v) => [v.variant.toUpperCase(), v.views, v.responses, pct(v.rate), pct(v.pilotRate)]));
      }

      const keys = Object.keys(f.counts || {});
      if (keys.length) {
        const details = add(card, 'details');
        add(details, 'summary', '문항별 합계');
        keys.forEach((k) => {
          add(details, 'h3', k);
          const entries = Object.entries(f.counts[k]).sort((a, b) => b[1] - a[1]);
          const total = entries.reduce((s, [, n]) => s + n, 0);
          table(details, ['보기', '응답', '비율'], entries.map(([label, n]) => [label, n, pct(n / total)]));
        });
      }
    });
    add(board, 'p', '전환율은 방문 세션(같은 브라우저 탭) 기준이며, ?utm_source=test 또는 ?test=1 로 들어온 방문은 제외합니다. 방문 50명에서 전환 2명(4%)의 95% 구간은 약 1.1~13.5%로 넓으므로, 판정은 "방향 확인"으로 보고 보류 구간이면 표본을 늘립니다.', 'results-note');
  }

  // 예시 데이터: 화면 구조 확인용. 실제 값이 아니다.
  function demo() {
    const ci = (x, n) => {
      const z = 1.96; const p = x / n; const d = 1 + (z * z) / n;
      const c = (p + (z * z) / (2 * n)) / d;
      const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
      return [Math.max(0, c - h), Math.min(1, c + h)];
    };
    const verdict = (v, r) => (v < C.minVisitors ? { code: 'pending', label: '표본 부족(진행 중)' }
      : r >= C.success ? { code: 'success', label: '성공' }
        : r < C.fail ? { code: 'fail', label: '실패(중단)' } : { code: 'hold', label: '보류(문구 하나 바꿔 재실험)' });
    const make = (views, clicks, starts, responses, pilot, extra) => ({
      views, clicks, starts, responses, pilot, scroll75: Math.round(views * 0.55), fakedoor: extra || 0,
      bounce: Math.round(views * 0.42), rate: responses / views, ci: ci(responses, views), pilotRate: pilot / views,
      verdict: verdict(views, responses / views),
      channels: [
        { source: 'visit', views: Math.round(views * 0.5), responses: Math.ceil(responses * 0.6), pilot: Math.ceil(pilot * 0.6), rate: Math.ceil(responses * 0.6) / Math.round(views * 0.5) },
        { source: 'community', views: Math.round(views * 0.3), responses: Math.floor(responses * 0.3), pilot: 0, rate: Math.floor(responses * 0.3) / Math.round(views * 0.3) },
        { source: 'sns', views: views - Math.round(views * 0.5) - Math.round(views * 0.3), responses: responses - Math.ceil(responses * 0.6) - Math.floor(responses * 0.3), pilot: 0, rate: 0 },
      ],
      counts: {},
    });
    const owner = make(64, 18, 9, 4, 2);
    owner.variants = [
      { variant: 'a', views: 33, responses: 3, pilot: 2, rate: 3 / 33, pilotRate: 2 / 33 },
      { variant: 'b', views: 31, responses: 1, pilot: 0, rate: 1 / 31, pilotRate: 0 },
    ];
    owner.counts = { mismatch: { '1~3회': 2, '4~8회': 1, '0회': 1 } };
    const intro = make(80, 20, 12, 5, 3);
    intro.buttons = [{ event: 'cta_float_survey', clicks: 9, submitted: 3, rate: 1 / 3 }, { event: 'cta_hero', clicks: 7, submitted: 2, rate: 2 / 7 }];
    intro.byRole = [{ role: 'owner', picks: 6, responses: 3, pilot: 2 }, { role: 'worker', picks: 4, responses: 1, pilot: 0 }, { role: 'customer', picks: 5, responses: 1, pilot: 1 }];
    render({ updated: '예시 데이터', roles: { owner, worker: make(52, 10, 3, 2, 1), customer: make(38, 12, 6, 3, 2, 7), intro } });
    const banner = document.createElement('p');
    banner.className = 'test-banner';
    banner.textContent = '예시 데이터입니다. 실제 결과가 아닙니다.';
    board.prepend(banner);
  }

  // ---------- 로딩 팝업 ----------
  // Apps Script 는 실제 진행률을 알려 주지 않는다. 그래서 단계(요청 → 수신 → 계산)로 구간을 나누고,
  // 응답을 기다리는 동안에는 경과 시간에 따라 85%까지만 천천히 올린다. 받으면 90%, 화면을 그리면 100%.
  const loader = document.querySelector('#loader');
  const pctText = document.querySelector('#loader-pct');
  const bar = document.querySelector('#loader-bar');
  const fill = document.querySelector('#loader-fill');
  const stepText = document.querySelector('#loader-step');
  const title = document.querySelector('#loader-title');
  const actions = document.querySelector('#loader-actions');
  let shown = 0;
  let ticker = null;

  function setProgress(value, step) {
    shown = Math.max(shown, Math.min(100, Math.round(value)));
    pctText.textContent = `${shown}%`;
    fill.style.width = `${shown}%`;
    bar.setAttribute('aria-valuenow', String(shown));
    if (step) stepText.textContent = step;
  }

  function openLoader() {
    shown = 0;
    loader.classList.remove('failed');
    title.textContent = '로딩중...';
    actions.hidden = true;
    setProgress(0, '요청 보내는 중 (1/3)');
    if (!loader.open) loader.showModal();
  }

  function waitProgress() {
    const started = Date.now();
    window.clearInterval(ticker);
    ticker = window.setInterval(() => {
      setProgress(10 + 75 * (1 - Math.exp(-(Date.now() - started) / 3000)));
    }, 100);
  }

  function failLoader(message) {
    window.clearInterval(ticker);
    loader.classList.add('failed');
    title.textContent = '불러오지 못했습니다';
    stepText.textContent = message;
    actions.hidden = false;
    document.querySelector('#loader-retry').focus();
  }

  const pause = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));
  let loading = false;

  async function load() {
    error.textContent = '';
    if (!endpoint) {
      error.textContent = '저장 주소(config.js 의 SURVEY3_ENDPOINT)가 비어 있어 미리보기 모드입니다. 예시 데이터로 화면을 확인할 수 있습니다.';
      return;
    }
    if (loading) return;
    loading = true;
    openLoader();
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 20000);
    try {
      setProgress(10, '시트에서 결과를 받는 중 (2/3)');
      waitProgress();
      const response = await window.fetch(endpoint, { signal: controller.signal });
      const data = await response.json();
      if (!data.ok) throw new Error('rejected');
      window.clearInterval(ticker);
      setProgress(90, '전환율과 판정 계산 중 (3/3)');
      await pause(150);
      render(data);
      setProgress(100, '완료');
      await pause(400);
      loader.close();
    } catch (err) {
      failLoader(err && err.name === 'AbortError'
        ? '응답이 20초 넘게 없습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.'
        : '결과를 받지 못했습니다. 잠시 후 다시 시도해 주세요. 계속되면 Apps Script 배포 상태를 확인해 주세요.');
    } finally {
      window.clearTimeout(timer);
      window.clearInterval(ticker);
      loading = false;
    }
  }

  document.querySelector('#loader-retry').addEventListener('click', load);
  document.querySelector('#loader-close').addEventListener('click', () => {
    loader.close();
    error.textContent = '결과를 불러오지 못했습니다. "결과 불러오기"를 눌러 다시 시도할 수 있습니다.';
  });
  // 불러오는 중에는 Esc 로 닫히지 않게 한다. 실패했을 때는 닫기 버튼으로 닫는다.
  loader.addEventListener('cancel', (event) => event.preventDefault());

  document.querySelector('#reload').addEventListener('click', load);
  document.querySelector('#demo').addEventListener('click', demo);
  if (endpoint) load();
})();
