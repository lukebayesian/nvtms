/* global window, document, AbortController */
(function () {
  const endpoint = window.SURVEY3_ENDPOINT || '';
  const C = window.SURVEY3_CRITERIA || { minVisitors: 50, success: 0.04, fail: 0.01 };
  const board = document.querySelector('#board');
  const error = document.querySelector('#error');
  const NAMES = { owner: '사장님 페이지', worker: '직원 페이지', customer: '손님 페이지' };
  const CONVERT = { owner: '유료 시범 신청', worker: '4주 시범 참여 의사', customer: '멤버십 가입 의사' };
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
    ['owner', 'worker', 'customer'].forEach((role) => {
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
    render({ updated: '예시 데이터', roles: { owner, worker: make(52, 10, 3, 2, 1), customer: make(38, 12, 6, 3, 2, 7) } });
    const banner = document.createElement('p');
    banner.className = 'test-banner';
    banner.textContent = '예시 데이터입니다. 실제 결과가 아닙니다.';
    board.prepend(banner);
  }

  async function load() {
    error.textContent = '';
    if (!endpoint) {
      error.textContent = '저장 주소(config.js 의 SURVEY3_ENDPOINT)가 비어 있어 미리보기 모드입니다. 예시 데이터로 화면을 확인할 수 있습니다.';
      return;
    }
    board.textContent = '불러오는 중…';
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 20000);
    try {
      const response = await window.fetch(endpoint, { signal: controller.signal });
      const data = await response.json();
      if (!data.ok) throw new Error('rejected');
      render(data);
    } catch {
      board.textContent = '';
      error.textContent = '결과를 불러오지 못했습니다. 잠시 후 다시 눌러 주세요.';
    } finally {
      window.clearTimeout(timer);
    }
  }

  document.querySelector('#reload').addEventListener('click', load);
  document.querySelector('#demo').addEventListener('click', demo);
  if (endpoint) load();
})();
