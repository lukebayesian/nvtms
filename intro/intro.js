/* global window, document, sessionStorage, FormData, IntersectionObserver, AbortController, URLSearchParams */
// 제품 소개 페이지(/intro/). 페이지 안에서 역할을 고르면 그 역할의 설문을 펼친다.
// 기록 규칙(apps-script/Code.gs 와 맞춤)
// - 소개 페이지 자체의 방문·클릭·역할 선택: role=intro, page=intro
// - 역할을 고른 뒤의 설문 시작·단계·제출: role=owner|worker|customer, page=intro
//   → 단독 페이지(/owner 등) 성적과 섞이지 않고, 결과 화면에 "소개 페이지" 카드로 따로 나온다.
(function () {
  const endpoint = window.SURVEY3_ENDPOINT || '';
  const $ = (selector) => document.querySelector(selector);
  const params = new URLSearchParams(window.location.search);
  const PAGE = 'intro';
  const NAMES = { owner: '사장님 매장 운영 설문', worker: '매장 직원 근무·마감 설문', customer: '손님 익명 설문' };

  function stored(key, make) {
    try {
      let value = sessionStorage.getItem(key);
      if (!value) {
        value = make();
        sessionStorage.setItem(key, value);
      }
      return value;
    } catch {
      return make();
    }
  }

  const clean = (value, max) => (value || '').toString().trim().slice(0, max || 60);
  const slug = (value) => clean(value, 30).toLowerCase().replace(/[^a-z0-9_-]/g, '');
  const sid = stored('s3-sid-intro', () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  const utm = JSON.parse(stored('s3-utm-intro', () => JSON.stringify({
    utm_source: slug(params.get('utm_source') || params.get('src')) || 'direct',
    utm_medium: slug(params.get('utm_medium')),
    utm_campaign: slug(params.get('utm_campaign')),
    utm_content: slug(params.get('utm_content')),
    utm_term: clean(params.get('utm_term'), 40),
    store: slug(params.get('store')),
    referrer: (() => { try { return document.referrer ? new URL(document.referrer).hostname : ''; } catch { return ''; } })(),
    test: params.get('test') === '1' || slug(params.get('utm_source')) === 'test' ? 'Y' : '',
  })));

  let role = ''; // 고른 역할. 고르기 전에는 이벤트를 role=intro 로 보낸다.

  async function post(body) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15000);
    try {
      const response = await window.fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ role: role || PAGE, ...body, sid, page: PAGE, variant: '', ...utm }),
        signal: controller.signal,
        keepalive: true,
      });
      const result = await response.json();
      if (!result.ok) throw new Error(result.error || 'rejected');
      return result;
    } finally {
      window.clearTimeout(timer);
    }
  }

  const sent = new Set();
  function track(event, once, asIntro) {
    const key = `${asIntro ? PAGE : role}:${event}`;
    if (once && sent.has(key)) return;
    sent.add(key);
    if (!endpoint) return;
    post({ type: 'event', event, ...(asIntro ? { role: PAGE } : {}) }).catch(() => {});
  }

  // ---------- 기능 탭 (방향키로도 이동) ----------
  const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
  function selectTab(tab) {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', (event) => {
      const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!move) return;
      const next = tabs[(i + move + tabs.length) % tabs.length];
      selectTab(next);
      next.focus();
    });
  });

  // ---------- 설문 ----------
  const form = $('#survey-form');
  const box = $('#survey-box');
  const doneText = JSON.parse($('#done-text').textContent);
  let steps = [];
  let current = 0;
  let sending = false;
  let started = false;
  let finished = false;

  // ---------- 설문 창(팝업) ----------
  // 바깥(어두운 배경)을 누르거나 Esc 를 눌러도 닫히지 않는다. 오른쪽 위 "닫기"로만 닫는다.
  // 답하는 중에 닫으면 한 번 묻고, 고른 답은 지우지 않아 다시 열면 이어서 할 수 있다.
  const modal = $('#survey-modal');
  const modalBody = $('#modal-body');
  const confirmBox = $('#close-confirm');
  const toTop = () => { modalBody.scrollTop = 0; };

  function showPickStage() {
    role = '';
    started = false;
    $('#modal-pick').hidden = false;
    box.hidden = true;
    $('#done').hidden = true;
    $('#survey-title').textContent = '설문 참여';
    document.querySelectorAll('[data-pick]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  }

  function openModal() {
    confirmBox.hidden = true;
    if (!modal.open) {
      document.documentElement.classList.add('modal-open');
      modal.showModal();
    }
    toTop();
    $('#survey-title').focus({ preventScroll: true });
  }

  function closeModal() {
    confirmBox.hidden = true;
    modal.close();
  }
  modal.addEventListener('close', () => document.documentElement.classList.remove('modal-open'));
  // Esc 로 닫히지 않게 막는다(브라우저의 기본 닫기 동작 차단).
  modal.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') event.preventDefault();
    if (event.key !== 'Tab') return;
    // Tab 키 초점이 창 밖(주소창 등)으로 나가지 않고 창 안에서 돈다.
    const items = Array.from(modal.querySelectorAll('button, [href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])'))
      .filter((el) => !el.disabled && (el.checkVisibility ? el.checkVisibility() : el.getClientRects().length > 0));
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement) || document.activeElement === $('#survey-title'))) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  modal.addEventListener('cancel', (event) => event.preventDefault());

  $('#modal-close').addEventListener('click', () => {
    // 답을 하나라도 고른 뒤 제출 전이면 한 번 묻는다.
    if (started && !finished) {
      confirmBox.hidden = false;
      $('#keep-going').focus();
    } else {
      closeModal();
    }
  });
  $('#keep-going').addEventListener('click', () => {
    confirmBox.hidden = true;
    $('#modal-close').focus();
  });
  $('#confirm-close').addEventListener('click', closeModal);

  function showStep(index) {
    current = index;
    steps.forEach((step, i) => { step.hidden = i !== index; });
    $('#step-label').textContent = `${index + 1} / ${steps.length} · ${steps[index].dataset.name}`;
    $('#progress-bar').style.width = `${((index + 1) / steps.length) * 100}%`;
    $('#prev').hidden = index === 0;
    $('#next').hidden = index === steps.length - 1;
    $('#submit').hidden = index !== steps.length - 1;
    $('#form-error').textContent = '';
    if (index > 0) track(`step_${index + 1}`, true);
  }

  function pick(next) {
    // 같은 입장의 설문을 하던 중이면 처음부터 다시 만들지 않고 이어서 연다.
    if (next === role && !finished && !box.hidden) {
      openModal();
      return;
    }
    role = next;
    finished = false;
    started = false;
    form.replaceChildren(document.getElementById(`tpl-${next}`).content.cloneNode(true));
    steps = Array.from(form.querySelectorAll('.step'));
    $('#survey-title').textContent = NAMES[next];
    $('#submit').textContent = doneText[next].submit;
    document.querySelectorAll('[data-pick]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.pick === next)));
    $('#modal-pick').hidden = true;
    box.hidden = false;
    $('#done').hidden = true;
    showStep(0);
    track(`pick_${next}`, true, true);
    openModal();
  }

  document.querySelectorAll('[data-pick]').forEach((button) => {
    button.addEventListener('click', () => pick(button.dataset.pick));
  });
  $('#change-role').addEventListener('click', () => {
    showPickStage();
    toTop();
    $('#survey-title').focus({ preventScroll: true });
  });

  function validate(step) {
    let firstInvalid = null;
    step.querySelectorAll('.q[data-required]').forEach((question) => {
      const selects = Array.from(question.querySelectorAll('select'));
      const ok = selects.length
        ? selects.every((s) => s.value)
        : Boolean(question.querySelector(`input[name="${question.dataset.required}"]:checked`));
      question.classList.toggle('invalid', !ok);
      if (!ok && !firstInvalid) firstInvalid = question;
    });
    if (firstInvalid) {
      $('#form-error').textContent = '표시된 필수 문항에 답해 주세요.';
      firstInvalid.querySelector('input, select').focus();
      return false;
    }
    $('#form-error').textContent = '';
    return true;
  }

  function collect() {
    const data = new FormData(form);
    const answers = {};
    for (const key of new Set(data.keys())) answers[key] = data.getAll(key).join(', ').trim().slice(0, 300);
    if (!answers.consent) {
      delete answers.nickname;
      delete answers.contact;
    }
    return answers;
  }

  form.addEventListener('change', (event) => {
    const question = event.target.closest('.q');
    if (question) question.classList.remove('invalid');
    if (!steps[current].querySelector('.q.invalid')) $('#form-error').textContent = '';
    if (!started) {
      started = true;
      track('survey_start', true);
    }
  });

  $('#next').addEventListener('click', () => {
    if (!validate(steps[current])) return;
    showStep(current + 1);
    toTop();
  });
  $('#prev').addEventListener('click', () => showStep(current - 1));

  function finish(title, copy) {
    finished = true;
    box.hidden = true;
    $('#done').hidden = false;
    $('#done-title').textContent = title;
    $('#done-copy').textContent = copy;
    toTop();
    $('#done-title').focus({ preventScroll: true });
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (current < steps.length - 1) {
      $('#next').click();
      return;
    }
    if (sending || !validate(steps[current])) return;

    const contactBox = form.elements.contact;
    if (contactBox) {
      const typed = contactBox.value.trim() || (form.elements.nickname && form.elements.nickname.value.trim());
      if (typed && !form.elements.consent.checked) {
        $('#form-error').textContent = '연락처를 남기려면 동의에 체크해 주세요. 원하지 않으면 칸을 비워 주세요.';
        form.elements.consent.focus();
        return;
      }
    }

    const pilot = Boolean(form.querySelector('input[data-pilot]:checked'));
    const text = doneText[role];
    if (!endpoint) {
      finish('미리보기 모드입니다', '저장 주소가 설정되지 않아 응답이 저장되지 않았습니다.');
      return;
    }
    sending = true;
    const button = $('#submit');
    const label = button.textContent;
    button.disabled = true;
    button.textContent = '보내는 중…';
    try {
      await post({ type: 'response', pilot, answers: collect() });
      finish(text.title, pilot ? text.pilot : text.copy);
    } catch {
      $('#form-error').textContent = '전송을 확인하지 못했습니다. 연결 상태를 확인하고 다시 눌러 주세요.';
    } finally {
      button.disabled = false;
      button.textContent = label;
      sending = false;
    }
  });

  // 설문으로 가는 버튼·링크: 클릭을 기록하고(cta_nav, cta_hero, cta_float_survey) 설문 창을 연다.
  // 페이지를 맨 아래로 내리지 않는다. 설문을 하던 중이면 그 자리에서 이어서 열린다.
  document.querySelectorAll('[data-cta]').forEach((el) => {
    el.addEventListener('click', (event) => {
      event.preventDefault();
      track(`cta_${el.dataset.cta}`, false, true);
      openModal();
    });
  });

  // 개인정보 안내의 운영자 정보
  const op = window.SURVEY3_OPERATOR || {};
  document.querySelectorAll('[data-op]').forEach((el) => {
    if (el.dataset.op === 'email') {
      el.textContent = op.email || '';
      el.href = `mailto:${op.email || ''}`;
    } else {
      el.textContent = op[el.dataset.op] || '';
    }
  });

  // ---------- 오른쪽 아래 떠 있는 버튼 ----------
  // "설문 참여하기"는 항상 보인다. 단, 폰처럼 좁은 화면에서 설문 영역이 화면에 들어오면
  // 입력 칸을 가리지 않도록 잠시 숨긴다. "위로 가기"는 맨 위에서는 숨긴다(이미 맨 위라서).
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const narrow = window.matchMedia('(max-width: 719px)');
  const floatSurvey = $('#float-survey');
  const floatTop = $('#float-top');
  let surveyVisible = false;

  function updateFloat() {
    floatSurvey.classList.toggle('is-hidden', surveyVisible && narrow.matches);
    // 좁은 화면에서 설문을 하는 동안 "위로 가기"는 화살표만 남겨 보기 칸을 덜 가린다.
    floatTop.classList.toggle('compact', surveyVisible && narrow.matches);
    floatTop.classList.toggle('is-hidden', window.scrollY < 300);
  }
  new IntersectionObserver(([entry]) => {
    surveyVisible = entry.isIntersecting;
    updateFloat();
  }, { rootMargin: '0px 0px -30% 0px' }).observe($('#survey'));
  window.addEventListener('scroll', updateFloat, { passive: true });
  narrow.addEventListener('change', updateFloat);

  // 이동한 곳으로 키보드 초점도 옮긴다. 움직임 줄이기 설정이면 바로 이동한다.
  function jump(event, target, focusEl) {
    event.preventDefault();
    target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
    focusEl.focus({ preventScroll: true });
  }
  // "위로 가기"는 기록하지 않는다(luke 요청).
  floatTop.addEventListener('click', (event) => jump(event, document.body, $('#top')));
  updateFloat();

  window.addEventListener('scroll', () => {
    const depth = (window.scrollY + window.innerHeight) / document.documentElement.scrollHeight;
    if (depth >= 0.75) track('scroll_75', true, true);
  }, { passive: true });

  if (utm.test) {
    const banner = document.createElement('p');
    banner.className = 'test-banner';
    banner.textContent = '테스트 방문입니다. 이 방문과 응답은 판정에서 제외됩니다.';
    document.body.prepend(banner);
  }

  track('view', true, true);
})();
