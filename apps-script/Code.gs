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
var ROLE_NAMES = { owner: '사장님', worker: '직원', customer: '손님' };
var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'store', 'referrer', 'variant', 'test'];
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
  if (ROLES.indexOf(role) < 0) return json_({ ok: false, error: 'bad role' });
  var sid = clean_(body.sid, 40);
  if (!sid) return json_({ ok: false, error: 'no sid' });

  // 같은 방문 세션에서 너무 많이 보내면 무시한다(새로고침 반복·자동 요청 방지).
  var cache = CacheService.getScriptCache();
  var hits = Number(cache.get(sid) || 0) + 1;
  cache.put(sid, String(hits), 21600);
  if (hits > 80) return json_({ ok: true, ignored: true });

  var utm = UTM_KEYS.map(function (k) { return safe_(clean_(body[k], k === 'utm_term' ? 40 : 30)); });
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (body.type === 'event') {
      var event = clean_(body.event, 30);
      if (!/^[a-z0-9_]+$/.test(event)) return json_({ ok: false, error: 'bad event' });
      sheet_('events', ['time', 'role', 'sid', 'event'].concat(UTM_KEYS))
        .appendRow([now_(), role, sid, event].concat(utm));
      return json_({ ok: true });
    }

    if (body.type === 'response') {
      var answers = body.answers || {};
      if (answers.website) return json_({ ok: true }); // 숨은 칸이 채워졌으면 봇으로 보고 저장하지 않는다.
      var eligible = answers.adult === '확인' ? 'Y' : 'N';
      var pilot = body.pilot === true ? 'Y' : 'N';

      // 문항 열은 처음 들어온 순서대로 자동으로 늘린다.
      var sh = sheet_('responses', ['time', 'role', 'sid', 'eligible', 'pilot'].concat(UTM_KEYS));
      var header = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
      var keys = Object.keys(answers).filter(function (k) { return ['nickname', 'contact', 'consent', 'website'].indexOf(k) < 0; });
      keys.forEach(function (k) {
        if (header.indexOf(k) < 0) {
          header.push(k);
          sh.getRange(1, header.length).setValue(k);
        }
      });
      var row = header.map(function () { return ''; });
      var base = [now_(), role, sid, eligible, pilot].concat(utm);
      base.forEach(function (v, i) { row[i] = v; });
      keys.forEach(function (k) { row[header.indexOf(k)] = safe_(clean_(answers[k], 300)); });
      sh.appendRow(row);

      if (answers.consent === '동의' && (answers.contact || answers.nickname)) {
        sheet_('contacts', ['time', 'role', 'sid', 'nickname', 'contact', 'pilot'])
          .appendRow([now_(), role, sid, safe_(clean_(answers.nickname, 30)), safe_(clean_(answers.contact, 80)), pilot]);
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
  ROLES.forEach(function (role) {
    var ev = events.filter(function (e) { return e.role === role; });
    var rs = responses.filter(function (r) { return r.role === role; });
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
  ROLES.forEach(function (role) {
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
