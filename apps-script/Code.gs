/**
 * 역할별 설문 랜딩 3종(사장님 owner · 직원 worker · 손님 customer) 백엔드.
 * 새 Google 스프레드시트 → 확장 프로그램 → Apps Script 에 이 파일을 붙여 넣고
 * "배포 → 새 배포 → 웹 앱(실행: 나, 액세스: 모든 사용자)"으로 배포한 뒤 …/exec 주소를 config.js 에 넣는다.
 *
 * 탭(시트)은 처음 기록될 때 자동으로 만든다.
 *   events     : 방문·클릭·단계 이벤트 (UTM 포함)
 *   responses  : 설문 응답 (연락처 제외)
 *   contacts   : 동의한 연락처만 (doGet 으로 절대 내보내지 않음)
 *   판정 요약   : 수동 확인용. 메뉴 "설문 3종 → 판정 요약 새로고침"
 */

// config.js 의 SURVEY3_CRITERIA 와 같은 값이어야 한다.
var CRITERIA = { minVisitors: 50, success: 0.04, fail: 0.01 };
var ROLES = ['owner', 'worker', 'customer'];
var ROLE_NAMES = { owner: '사장님', worker: '직원', customer: '손님', intro: '소개 페이지' };
// page: 응답이 들어온 화면. 비어 있으면 역할별 단독 페이지(/owner 등), 'intro' 면 제품 소개 페이지(/intro/).
var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'store', 'referrer', 'variant', 'test', 'page'];
var INTRO = 'intro'; // 소개 페이지의 방문·역할 선택 이벤트는 role=intro 로 기록한다.
var PRIVATE_KEYS = ['nickname', 'contact', 'consent', 'website', 'comment'];

function sheet_(name, header) {
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var sh = book.getSheetByName(name);
  if (!sh) {
    sh = book.insertSheet(name);
    sh.appendRow(header);
    sh.setFrozenRows(1);
  }
  return sh;
}

// 시트 첫 행(제목)에 없는 열은 끝에 더하고, 값은 제목 이름에 맞춰 넣는다.
// 열이 나중에 늘어나도 예전 행과 새 행이 어긋나지 않는다.
function appendByName_(sh, obj) {
  var header = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  Object.keys(obj).forEach(function (k) {
    if (header.indexOf(k) < 0) {
      header.push(k);
      sh.getRange(1, header.length).setValue(k);
    }
  });
  sh.appendRow(header.map(function (h) { return obj[h] === undefined ? '' : obj[h]; }));
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function clean_(value, max) {
  return String(value == null ? '' : value).replace(/[\r\n\t]+/g, ' ').trim().slice(0, max || 60);
}

// 시트에서 = + - @ 로 시작하는 값은 수식으로 해석될 수 있으므로 앞에 ' 를 붙인다.
function safe_(value) {
  var s = String(value == null ? '' : value);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function now_() {
  return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm:ss');
}

function doPost(e) {
  var body;
  try {
    body = JSON.parse(e.postData.contents);
  } catch (err) {
    return json_({ ok: false, error: 'bad json' });
  }
  var role = clean_(body.role, 10);
  var isEvent = body.type === 'event';
  if (ROLES.indexOf(role) < 0 && !(isEvent && role === INTRO)) return json_({ ok: false, error: 'bad role' });
  var sid = clean_(body.sid, 40);
  if (!sid) return json_({ ok: false, error: 'no sid' });

  // 같은 방문 세션에서 너무 많이 보내면 무시한다(새로고침 반복·자동 요청 방지).
  var cache = CacheService.getScriptCache();
  var hits = Number(cache.get(sid) || 0) + 1;
  cache.put(sid, String(hits), 21600);
  if (hits > 80) return json_({ ok: true, ignored: true });

  var utm = {};
  UTM_KEYS.forEach(function (k) { utm[k] = safe_(clean_(body[k], k === 'utm_term' ? 40 : 30)); });
  var withUtm = function (obj) { Object.keys(utm).forEach(function (k) { obj[k] = utm[k]; }); return obj; };
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (body.type === 'event') {
      var event = clean_(body.event, 30);
      if (!/^[a-z0-9_]+$/.test(event)) return json_({ ok: false, error: 'bad event' });
      appendByName_(sheet_('events', ['time', 'role', 'sid', 'event'].concat(UTM_KEYS)),
        withUtm({ time: now_(), role: role, sid: sid, event: event }));
      return json_({ ok: true });
    }

    if (body.type === 'response') {
      var answers = body.answers || {};
      if (answers.website) return json_({ ok: true }); // 숨은 칸이 채워졌으면 봇으로 보고 저장하지 않는다.
      var eligible = answers.adult === '확인' ? 'Y' : 'N';
      var pilot = body.pilot === true ? 'Y' : 'N';

      // 문항 열은 처음 들어온 순서대로 자동으로 늘린다.
      var sh = sheet_('responses', ['time', 'role', 'sid', 'eligible', 'pilot'].concat(UTM_KEYS));
      var row = withUtm({ time: now_(), role: role, sid: sid, eligible: eligible, pilot: pilot });
      Object.keys(answers).forEach(function (k) {
        if (['nickname', 'contact', 'consent', 'website'].indexOf(k) >= 0 || !/^[a-z0-9_]{1,30}$/.test(k)) return;
        row[k] = safe_(clean_(answers[k], 300));
      });
      appendByName_(sh, row);

      if (answers.consent === '동의' && (answers.contact || answers.nickname)) {
        appendByName_(sheet_('contacts', ['time', 'role', 'sid', 'nickname', 'contact', 'pilot', 'page']),
          { time: now_(), role: role, sid: sid, nickname: safe_(clean_(answers.nickname, 30)), contact: safe_(clean_(answers.contact, 80)), pilot: pilot, page: utm.page });
      }
      return json_({ ok: true });
    }
    return json_({ ok: false, error: 'bad type' });
  } finally {
    lock.releaseLock();
  }
}

function rows_(name) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh || sh.getLastRow() < 2) return [];
  var values = sh.getDataRange().getValues();
  var header = values.shift();
  return values.map(function (r) {
    var o = {};
    header.forEach(function (h, i) { o[h] = r[i]; });
    return o;
  });
}

// 95% 윌슨 신뢰구간. 표본이 작을 때 정규 근사보다 안정적이다.
function wilson_(x, n) {
  if (!n) return [0, 0];
  var z = 1.96, p = x / n, d = 1 + z * z / n;
  var c = (p + z * z / (2 * n)) / d;
  var h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}

function verdict_(views, rate) {
  if (views < CRITERIA.minVisitors) return { code: 'pending', label: '표본 부족(진행 중)' };
  if (rate >= CRITERIA.success) return { code: 'success', label: '성공' };
  if (rate < CRITERIA.fail) return { code: 'fail', label: '실패(중단)' };
  return { code: 'hold', label: '보류(문구 하나 바꿔 재실험)' };
}

function funnel_(events, responses) {
  var bySid = {};
  events.forEach(function (e) {
    (bySid[e.sid] = bySid[e.sid] || {})[e.event] = true;
  });
  var sids = Object.keys(bySid).filter(function (s) { return bySid[s].view; });
  var has = function (pred) { return sids.filter(function (s) { return pred(bySid[s]); }).length; };
  var respSids = {};
  var pilotSids = {};
  responses.forEach(function (r) {
    respSids[r.sid] = true;
    if (r.pilot === 'Y') pilotSids[r.sid] = true;
  });
  var views = sids.length;
  var resp = Object.keys(respSids).length;
  var pilot = Object.keys(pilotSids).length;
  var rate = views ? resp / views : 0;
  return {
    views: views,
    clicks: has(function (f) { return Object.keys(f).some(function (k) { return k.indexOf('cta_') === 0; }); }),
    fakedoor: has(function (f) { return Object.keys(f).some(function (k) { return k.indexOf('fakedoor_') === 0; }); }),
    scroll75: has(function (f) { return f.scroll_75; }),
    starts: sids.filter(function (s) { return bySid[s].survey_start || respSids[s]; }).length,
    responses: resp,
    pilot: pilot,
    bounce: has(function (f) { return Object.keys(f).length === 1; }),
    rate: rate,
    ci: wilson_(resp, views),
    pilotRate: views ? pilot / views : 0,
    verdict: verdict_(views, rate),
  };
}

function groupBy_(list, key) {
  var out = {};
  list.forEach(function (x) { var k = x[key] || '(없음)'; (out[k] = out[k] || []).push(x); });
  return out;
}

function summary_() {
  var events = rows_('events').filter(function (e) { return e.test !== 'Y'; });
  var responses = rows_('responses').filter(function (r) { return r.test !== 'Y'; });
  var result = { ok: true, criteria: CRITERIA, updated: now_(), roles: {} };
  var fromIntro = function (x) { return x.page === INTRO; };
  ROLES.forEach(function (role) {
    // 역할별 단독 페이지 성적만 본다. 소개 페이지에서 들어온 기록은 아래 intro 에서 따로 센다.
    var ev = events.filter(function (e) { return e.role === role && !fromIntro(e); });
    var rs = responses.filter(function (r) { return r.role === role && !fromIntro(r); });
    var item = funnel_(ev, rs);

    var evBySrc = groupBy_(ev, 'utm_source');
    var rsBySrc = groupBy_(rs, 'utm_source');
    item.channels = Object.keys(evBySrc).map(function (src) {
      var f = funnel_(evBySrc[src], rsBySrc[src] || []);
      return { source: src, views: f.views, responses: f.responses, pilot: f.pilot, rate: f.rate };
    }).sort(function (a, b) { return b.views - a.views; });

    if (role === 'owner') {
      var evByV = groupBy_(ev, 'variant');
      var rsByV = groupBy_(rs, 'variant');
      item.variants = ['a', 'b'].map(function (v) {
        var f = funnel_(evByV[v] || [], rsByV[v] || []);
        return { variant: v, views: f.views, responses: f.responses, pilot: f.pilot, rate: f.rate, pilotRate: f.pilotRate };
      });
    }

    // 선택형 문항 합계(자유 서술·연락처 제외).
    var counts = {};
    rs.forEach(function (r) {
      Object.keys(r).forEach(function (k) {
        if (['time', 'role', 'sid', 'eligible', 'pilot'].concat(UTM_KEYS, PRIVATE_KEYS).indexOf(k) >= 0) return;
        if (r[k] === '' || r[k] == null) return;
        counts[k] = counts[k] || {};
        counts[k][r[k]] = (counts[k][r[k]] || 0) + 1;
      });
    });
    item.counts = counts;
    result.roles[role] = item;
  });

  // 소개 페이지(/intro/): 방문 → 역할 선택 → 설문 제출. 전환율 = 제출 ÷ 소개 페이지 방문.
  var iev = events.filter(fromIntro);
  var irs = responses.filter(fromIntro);
  var intro = funnel_(iev, irs);
  intro.byRole = ROLES.map(function (role) {
    var picked = {};
    iev.forEach(function (e) { if (e.event === 'pick_' + role) picked[e.sid] = true; });
    var done = {};
    var pilot = {};
    irs.forEach(function (r) { if (r.role === role) { done[r.sid] = true; if (r.pilot === 'Y') pilot[r.sid] = true; } });
    return { role: role, picks: Object.keys(picked).length, responses: Object.keys(done).length, pilot: Object.keys(pilot).length };
  });
  var ievBySrc = groupBy_(iev, 'utm_source');
  var irsBySrc = groupBy_(irs, 'utm_source');
  intro.channels = Object.keys(ievBySrc).map(function (src) {
    var f = funnel_(ievBySrc[src], irsBySrc[src] || []);
    return { source: src, views: f.views, responses: f.responses, pilot: f.pilot, rate: f.rate };
  }).sort(function (a, b) { return b.views - a.views; });
  // 버튼별 효과: 버튼을 누른 방문 세션 수와, 그중 설문을 제출한 세션 수.
  // cta_* (설문으로 가는 버튼들: 떠 있는 버튼 cta_float_survey, 첫 화면 cta_hero, 위쪽 메뉴 cta_nav)를 센다.
  var submitted = {};
  irs.forEach(function (r) { submitted[r.sid] = true; });
  var clickedBy = {};
  iev.forEach(function (e) {
    if (!/^cta_/.test(e.event)) return;
    (clickedBy[e.event] = clickedBy[e.event] || {})[e.sid] = true;
  });
  intro.buttons = Object.keys(clickedBy).map(function (name) {
    var sids = Object.keys(clickedBy[name]);
    var done = sids.filter(function (sid) { return submitted[sid]; }).length;
    return { event: name, clicks: sids.length, submitted: done, rate: sids.length ? done / sids.length : 0 };
  }).sort(function (a, b) { return b.clicks - a.clicks; });
  result.roles.intro = intro;
  return result;
}

function doGet() {
  return json_(summary_());
}

// 시트 안에서 바로 보는 판정 요약 탭.
function refreshSummary() {
  var s = summary_();
  var book = SpreadsheetApp.getActiveSpreadsheet();
  var sh = book.getSheetByName('판정 요약') || book.insertSheet('판정 요약');
  sh.clear();
  var pct = function (x) { return (x * 100).toFixed(1) + '%'; };
  var rows = [['페이지', '방문', '버튼 클릭', '설문 시작', '제출', '시범 신청', '전환율', '95% 신뢰구간', '바로 이탈', '판정']];
  ROLES.concat([INTRO]).forEach(function (role) {
    var f = s.roles[role];
    rows.push([ROLE_NAMES[role], f.views, f.clicks, f.starts, f.responses, f.pilot, pct(f.rate),
      pct(f.ci[0]) + ' ~ ' + pct(f.ci[1]), f.views ? pct(f.bounce / f.views) : '0.0%', f.verdict.label]);
  });
  rows.push(['', '', '', '', '', '', '', '', '', '']);
  rows.push(['기준', '방문 ' + CRITERIA.minVisitors + '명 이상', '성공 ' + pct(CRITERIA.success) + ' 이상', '실패 ' + pct(CRITERIA.fail) + ' 미만', '갱신 ' + s.updated, '', '', '', '', '']);
  sh.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  sh.setFrozenRows(1);
}

function onOpen() {
  SpreadsheetApp.getUi().createMenu('설문 3종').addItem('판정 요약 새로고침', 'refreshSummary').addToUi();
}
