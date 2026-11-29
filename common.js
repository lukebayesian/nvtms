/* global window, document, sessionStorage, localStorage, FormData, IntersectionObserver, AbortController, URLSearchParams */
// 역할별 설문 랜딩 3종이 함께 쓰는 스크립트.
// - UTM 기록: 첫 방문 때 주소의 utm_* 값을 세션에 저장해, 이후 모든 이벤트와 응답에 붙인다.
// - 전환 측정: view → cta_* → scroll_75 → survey_start → step_2/3 → (pilot_apply) → 응답 제출
// - 서버(apps-script/Code.gs)는 이 기록으로 페이지별 전환율과 성공·실패 판정을 계산한다.
(function () {
  const role = document.body.dataset.role; // owner | worker | customer
  const endpoint = window.SURVEY3_ENDPOINT || '';
  const $ = (selector) => document.querySelector(selector);
  const params = new URLSearchParams(window.location.search);

  function stored(storage, key, make) {
    try {
      let value = storage.getItem(key);
      if (!value) {
        value = make();
        storage.setItem(key, value);
      }
      return value;
    } catch {
      return make();
    }
  }

  // 이름 없는 임의 식별값. 같은 방문의 조회·클릭·제출을 이어 전환율을 계산한다.
  const sid = stored(sessionStorage, `s3-sid-${role}`, () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10));

  const clean = (value, max) => (value || '').toString().trim().slice(0, max || 60);
  const slug = (value) => clean(value, 30).toLowerCase().replace(/[^a-z0-9_-]/g, '');

  // 첫 방문 때 들어온 경로(퍼스트 터치)를 유지한다. 예전 링크 방식(?src=visit)도 받는다.
  const utm = JSON.parse(stored(sessionStorage, `s3-utm-${role}`, () => JSON.stringify({
    utm_source: slug(params.get('utm_source') || params.get('src')) || 'direct',
    utm_medium: slug(params.get('utm_medium')),
    utm_campaign: slug(params.get('utm_campaign')),
    utm_content: slug(params.get('utm_content')),
    utm_term: clean(params.get('utm_term'), 40),
    store: slug(params.get('store')),
    referrer: (() => { try { return document.referrer ? new URL(document.referrer).hostname : ''; } catch { return ''; } })(),
    test: params.get('test') === '1' || slug(params.get('utm_source')) === 'test' ? 'Y' : '',
  })));

  // 사장님 페이지 A/B: ?v=a|b 로 고정하거나, 없으면 무작위로 나눈 뒤 이 브라우저에 기억한다.
  let variant = '';
  if (document.body.dataset.ab === 'on') {
    const forced = slug(params.get('v'));
    variant = forced === 'a' || forced === 'b' ? forced
      : stored(localStorage, 's3-variant', () => (Math.random() < 0.5 ? 'a' : 'b'));
    document.querySelectorAll('[data-variant]').forEach((el) => { el.hidden = el.dataset.variant !== variant; });
  }

  async function post(body) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 15000);
    try {
      // text/plain 이면 Apps Script 가 CORS 사전 요청 없이 받는다.
      const response = await window.fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ ...body, role, sid, variant, ...utm }),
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
  function track(event, once) {
    if (once && sent.has(event)) return;
    sent.add(event);
    if (!endpoint) {
      if (utm.test) window.console.info('[미리보기] 이벤트', event, { role, variant, ...utm });
      return;
    }
    post({ type: 'event', event }).catch(() => {});
  }

  // ---------- 설문 단계 ----------
  const form = $('#survey-form');
  const steps = Array.from(form.querySelectorAll('.step'));
  let current = 0;
  let sending = false;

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

  function openSurvey(from) {
    track(`cta_${from}`);
    $('#landing').hidden = true;
    $('#sticky').hidden = true;
    $('#survey').hidden = false;
    window.scrollTo(0, 0);
    $('#survey-title').focus({ preventScroll: true });
  }

  function validate(step) {
    let firstInvalid = null;
    step.querySelectorAll('.q[data-required]').forEach((question) => {
      // 고르기 상자(select)가 있는 문항은 모든 상자를, 아니면 보기 하나를 골랐는지 본다.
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
    // 동의하지 않은 연락처는 보내지 않는다.
    if (!answers.consent) {
      delete answers.nickname;
      delete answers.contact;
    }
    return answers;
  }

  // 시범 신청 여부: data-pilot 표시가 있는 보기를 골랐으면 전환(시범 신청)으로 센다.
  const pilotChosen = () => Boolean(form.querySelector('input[data-pilot]:checked'));

  function finish(title, copy) {
    form.hidden = true;
    $('#step-label').hidden = true;
    $('.progress').hidden = true;
    $('#done').hidden = false;
    $('#done-title').textContent = title;
    $('#done-copy').textContent = copy;
    $('#done-title').focus();
  }

  document.querySelectorAll('[data-cta]').forEach((button) => {
    button.addEventListener('click', () => openSurvey(button.dataset.cta));
  });

  // 페이크 도어 버튼: 누른 기록을 남기고, 준비 중이라고 정직하게 알린 뒤 설문으로 보낸다.
  document.querySelectorAll('[data-fakedoor]').forEach((button) => {
    button.addEventListener('click', () => {
      track(`fakedoor_${button.dataset.fakedoor}`, true);
      const note = document.getElementById(button.getAttribute('aria-controls'));
      if (note) note.hidden = false;
    });
  });

  $('#back-home').addEventListener('click', () => {
    $('#survey').hidden = true;
    $('#landing').hidden = false;
    $('#sticky').hidden = false;
    window.scrollTo(0, 0);
  });

  let started = false;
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
    window.scrollTo(0, 0);
  });
  $('#prev').addEventListener('click', () => showStep(current - 1));

  const doneCopy = JSON.parse(document.getElementById('done-text').textContent);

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

    const pilot = pilotChosen();
    if (!endpoint) {
      finish('미리보기 모드입니다', `저장 주소가 설정되지 않아 응답이 전송·저장되지 않았습니다. (시범 신청: ${pilot ? '예' : '아니오'})`);
      return;
    }

    sending = true;
    const button = $('#submit');
    const label = button.textContent;
    button.disabled = true;
    button.textContent = '보내는 중…';
    try {
      await post({ type: 'response', pilot, answers: collect() });
      finish(doneCopy.title, pilot ? doneCopy.pilot : doneCopy.copy);
    } catch {
      $('#form-error').textContent = '전송을 확인하지 못했습니다. 연결 상태를 확인하고 다시 눌러 주세요.';
      button.disabled = false;
      button.textContent = label;
    } finally {
      sending = false;
    }
  });

  // 개인정보 안내의 운영자 정보는 config.js 에서 채운다.
  const op = window.SURVEY3_OPERATOR || {};
  document.querySelectorAll('[data-op]').forEach((el) => {
    const key = el.dataset.op;
    if (key === 'email') {
      el.textContent = op.email || '';
      el.href = `mailto:${op.email || ''}`;
    } else {
      el.textContent = op[key] || '';
    }
  });

  // 첫 CTA 가 화면 위로 사라지면 하단 고정 버튼을 보여 준다.
  const heroCta = document.querySelector('[data-cta="hero"]');
  new IntersectionObserver(([entry]) => {
    $('#sticky').classList.toggle('show', !entry.isIntersecting && entry.boundingClientRect.top < 0);
  }).observe(heroCta);

  // 가격·핵심 섹션까지 읽었는지(스크롤 75%) 한 번만 기록한다.
  window.addEventListener('scroll', () => {
    const depth = (window.scrollY + window.innerHeight) / document.documentElement.scrollHeight;
    if (depth >= 0.75 && !$('#landing').hidden) track('scroll_75', true);
  }, { passive: true });

  if (utm.test) {
    const banner = document.createElement('p');
    banner.className = 'test-banner';
    banner.textContent = '테스트 방문입니다. 이 방문과 응답은 판정에서 제외됩니다.';
    document.body.prepend(banner);
  }

  showStep(0);
  track('view', true);
})();
