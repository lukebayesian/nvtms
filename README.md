# nvtms · 역할별 설문 랜딩 3종 (사장님 · 직원 · 손님)

주소: https://lukebayesian.github.io/nvtms/

`neoul-landing` 테스트 페이지와 같은 방식입니다. GitHub Pages(정적 페이지, main 브랜치 루트) + Google Apps Script(구글 시트 저장).
neoul-landing 과는 별도 저장소이며, 응답도 새 스프레드시트에 따로 쌓습니다.

| 페이지 | 주소(배포 후) | 전환(설문 제출) | 추가 전환 |
|---|---|---|---|
| 사장님 | `https://lukebayesian.github.io/nvtms/owner/` | 12문항 제출 | 유료 시범 신청(3단 가격 중 선택) · A/B 문구 |
| 직원 | `https://lukebayesian.github.io/nvtms/worker/` | 8문항 제출 | 4주 시범 참여 의사 |
| 손님 | `https://lukebayesian.github.io/nvtms/customer/?store=매장코드` | 7문항 익명 제출 | 멤버십 가입 의사 · '먼저 써 보기' 버튼 클릭 |
| 결과 | `https://lukebayesian.github.io/nvtms/results/` | 페이지별 전환율·95% 구간·판정 | 경로별·A/B별 비교 |

## 판정 기준 (`config.js` 와 `apps-script/Code.gs` 에 같은 값)

- 페이지마다 방문(세션) **50명 이상**이 모이면 판정
- 전환율 = 설문 제출 세션 ÷ 방문 세션 (테스트 방문 제외)
- **4% 이상 성공 · 1% 미만 실패(중단) · 1~4% 보류**(문구 하나만 바꿔 재실험)

## 설정 순서 (약 10분)

0. 저장소 Settings → Pages → Source: Deploy from a branch, Branch: `main` / `(root)` (이미 켜져 있으면 생략).

1. 새 Google 스프레드시트(예: `nvtms 설문 응답`)를 만들고 **확장 프로그램 → Apps Script** 를 엽니다.
2. `apps-script/Code.gs` 내용을 붙여 넣고 저장합니다.
3. **배포 → 새 배포 → 웹 앱**, 실행: 나, 액세스: 모든 사용자 → 배포 → `…/exec` 주소를 복사합니다.
4. 저장소 루트의 `config.js` 에 있는 `SURVEY3_ENDPOINT` 에 붙여 넣고 커밋합니다(1~2분 뒤 Pages에 반영).
5. `https://lukebayesian.github.io/nvtms/owner/?utm_source=test` 로 한 번씩 제출해 시트에 `events`, `responses` 탭이 생기는지 확인합니다(테스트는 판정에서 빠집니다).
6. 시트 메뉴 **설문 3종 → 판정 요약 새로고침** 으로 시트 안에서도 판정을 볼 수 있습니다.

## 배포용 링크 (UTM)

채널별 전체 링크 표(사장님·직원·고객 × 7개 채널 × A/B)와 QR 이미지는 [links/](links/README.md)에 있습니다. 아래는 예시입니다.

`utm_source` 는 채널, `utm_medium` 은 형태, `utm_campaign` 은 회차입니다. 영어 소문자로 씁니다.

| 채널 | 예시 링크 |
|---|---|
| 직접 방문(사장님) | `https://lukebayesian.github.io/nvtms/owner/?utm_source=visit&utm_medium=offline&utm_campaign=w1` |
| 주류 거래처 소개 | `https://lukebayesian.github.io/nvtms/owner/?utm_source=supplier&utm_medium=referral&utm_campaign=w1` |
| 사장님 커뮤니티 | `https://lukebayesian.github.io/nvtms/owner/?utm_source=community&utm_medium=post&utm_campaign=w1` |
| SNS 광고 | `https://lukebayesian.github.io/nvtms/owner/?utm_source=instagram&utm_medium=paid&utm_campaign=w1&utm_content=a` |
| 직원(사장님이 전달) | `https://lukebayesian.github.io/nvtms/worker/?utm_source=owner_invite&utm_medium=messenger&utm_campaign=w1` |
| 손님(테이블 QR) | `https://lukebayesian.github.io/nvtms/customer/?utm_source=qr&utm_medium=table&utm_campaign=w1&store=neoul` |
| 테스트 | 아무 주소 뒤에 `?utm_source=test` 또는 `&test=1` |

사장님 페이지 A/B는 방문자를 무작위로 나눕니다. 특정 문구로 고정하려면 `&v=a`(마감 정산) 또는 `&v=b`(단골 관리)를 붙입니다.

## 기록되는 이벤트

`view` → `scroll_75` → `cta_hero|cta_pricing|cta_bottom|cta_sticky` → `survey_start` → `step_2` → `step_3` → 응답 제출(`responses` 탭, `pilot=Y/N`).
손님 페이지는 `fakedoor_membership`(멤버십 먼저 써 보기 클릭)도 기록합니다.

## 개인정보

- 연락처는 동의한 경우에만 `contacts` 탭에 따로 저장하고, 결과 화면(doGet)으로는 내보내지 않습니다.
- 손님 설문은 연락처 칸이 없습니다(완전 익명).
- 운영자 이름·메일·보유 기간은 `config.js` 의 `SURVEY3_OPERATOR` 에서 바꿉니다.
