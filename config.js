// 역할별 설문 3종(사장님·직원·손님)이 함께 쓰는 설정. 이 파일은 누구나 볼 수 있으므로 비밀 값을 넣지 않는다.
// 1) Google Apps Script 웹 앱 주소(…/exec). apps-script/Code.gs 를 배포한 뒤 넣는다. README.md 참고.
//    비워 두면 "미리보기 모드"가 되어 응답과 방문 기록이 어디에도 저장되지 않는다.
window.SURVEY3_ENDPOINT = 'https://script.google.com/macros/s/AKfycbyXl4uXfsdXylQ5e3vCcN6LdkE-v_2oGT4UI296Zthk_mnjoEXXwI41RmZcWgz_YLT4/exec';

// 2) 판정 기준. 결과 화면과 Code.gs 가 같은 값을 쓴다(Code.gs 의 CRITERIA 도 같이 바꾼다).
//    - 전환율 = 설문 제출 수 ÷ 방문 수(방문 세션, 테스트 제외)
//    - 방문 50명 미만이면 "표본 부족"으로 판정하지 않는다(페이지별로 센다).
//    - 4% 이상 성공 · 1% 미만 실패(중단) · 그 사이는 보류(문구 하나만 바꿔 재실험)
window.SURVEY3_CRITERIA = { minVisitors: 50, success: 0.04, fail: 0.01 };

// 3) 개인정보 안내에 나오는 운영자 정보
window.SURVEY3_OPERATOR = { name: '박슬기', email: 'lukebayesian@gmail.com', keepUntil: '2027년 3월 31일' };
