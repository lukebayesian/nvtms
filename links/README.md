# 채널별 UTM 링크

페이지 × 채널 × A/B 안별 배포 링크입니다. 같은 표를 [utm_links.csv](utm_links.csv)(엑셀·구글 시트에서 열림)로도 둡니다.

- `utm_source` 채널 · `utm_medium` 형태 · `utm_campaign` 페이지와 회차(2612 = 2026년 12월) · `utm_content` 광고·전단 문구 A/B
- 사장님 링크의 `v=a|b`는 첫 화면 문구를 고정합니다(A 마감 정산, B 단골 관리). 직원·고객의 A/B는 광고·전단 문구 차이를 구분하는 표시입니다.
- 우선순위: 주력(먼저 배포) · 보조(여력 있을 때) · 비권장(대상과 맞지 않음, 예산 낭비 가능)
- 테스트는 이 링크를 쓰지 말고 주소 끝에 `?utm_source=test`를 붙입니다.

## 사장님 (`/owner/`)

| 채널 | 우선순위 | 안 | 링크 |
|---|---|---|---|
| 네이버 검색광고 | 주력 | A | https://lukebayesian.github.io/nvtms/owner/?utm_source=naver_sa&utm_medium=cpc&utm_campaign=owner_pilot_2612&utm_content=a&v=a |
| 네이버 검색광고 | 주력 | B | https://lukebayesian.github.io/nvtms/owner/?utm_source=naver_sa&utm_medium=cpc&utm_campaign=owner_pilot_2612&utm_content=b&v=b |
| 인스타그램 | 보조 | A | https://lukebayesian.github.io/nvtms/owner/?utm_source=instagram&utm_medium=paid_social&utm_campaign=owner_pilot_2612&utm_content=a&v=a |
| 인스타그램 | 보조 | B | https://lukebayesian.github.io/nvtms/owner/?utm_source=instagram&utm_medium=paid_social&utm_campaign=owner_pilot_2612&utm_content=b&v=b |
| 네이버 카페 | 주력 | A | https://lukebayesian.github.io/nvtms/owner/?utm_source=naver_cafe&utm_medium=community&utm_campaign=owner_pilot_2612&utm_content=a&v=a |
| 네이버 카페 | 주력 | B | https://lukebayesian.github.io/nvtms/owner/?utm_source=naver_cafe&utm_medium=community&utm_campaign=owner_pilot_2612&utm_content=b&v=b |
| 밴드 | 보조 | A | https://lukebayesian.github.io/nvtms/owner/?utm_source=band&utm_medium=community&utm_campaign=owner_pilot_2612&utm_content=a&v=a |
| 밴드 | 보조 | B | https://lukebayesian.github.io/nvtms/owner/?utm_source=band&utm_medium=community&utm_campaign=owner_pilot_2612&utm_content=b&v=b |
| 유튜브 | 보조 | A | https://lukebayesian.github.io/nvtms/owner/?utm_source=youtube&utm_medium=video&utm_campaign=owner_pilot_2612&utm_content=a&v=a |
| 유튜브 | 보조 | B | https://lukebayesian.github.io/nvtms/owner/?utm_source=youtube&utm_medium=video&utm_campaign=owner_pilot_2612&utm_content=b&v=b |
| 직접 영업·전단 QR | 주력 | A | https://lukebayesian.github.io/nvtms/owner/?utm_source=sales&utm_medium=offline_qr&utm_campaign=owner_pilot_2612&utm_content=a&v=a |
| 직접 영업·전단 QR | 주력 | B | https://lukebayesian.github.io/nvtms/owner/?utm_source=sales&utm_medium=offline_qr&utm_campaign=owner_pilot_2612&utm_content=b&v=b |
| 지인 소개 | 주력 | A | https://lukebayesian.github.io/nvtms/owner/?utm_source=referral&utm_medium=messenger&utm_campaign=owner_pilot_2612&utm_content=a&v=a |
| 지인 소개 | 주력 | B | https://lukebayesian.github.io/nvtms/owner/?utm_source=referral&utm_medium=messenger&utm_campaign=owner_pilot_2612&utm_content=b&v=b |

## 직원 (`/worker/`)

| 채널 | 우선순위 | 안 | 링크 |
|---|---|---|---|
| 네이버 검색광고 | 비권장 | A | https://lukebayesian.github.io/nvtms/worker/?utm_source=naver_sa&utm_medium=cpc&utm_campaign=worker_survey_2612&utm_content=a |
| 네이버 검색광고 | 비권장 | B | https://lukebayesian.github.io/nvtms/worker/?utm_source=naver_sa&utm_medium=cpc&utm_campaign=worker_survey_2612&utm_content=b |
| 인스타그램 | 보조 | A | https://lukebayesian.github.io/nvtms/worker/?utm_source=instagram&utm_medium=paid_social&utm_campaign=worker_survey_2612&utm_content=a |
| 인스타그램 | 보조 | B | https://lukebayesian.github.io/nvtms/worker/?utm_source=instagram&utm_medium=paid_social&utm_campaign=worker_survey_2612&utm_content=b |
| 네이버 카페 | 보조 | A | https://lukebayesian.github.io/nvtms/worker/?utm_source=naver_cafe&utm_medium=community&utm_campaign=worker_survey_2612&utm_content=a |
| 네이버 카페 | 보조 | B | https://lukebayesian.github.io/nvtms/worker/?utm_source=naver_cafe&utm_medium=community&utm_campaign=worker_survey_2612&utm_content=b |
| 밴드 | 보조 | A | https://lukebayesian.github.io/nvtms/worker/?utm_source=band&utm_medium=community&utm_campaign=worker_survey_2612&utm_content=a |
| 밴드 | 보조 | B | https://lukebayesian.github.io/nvtms/worker/?utm_source=band&utm_medium=community&utm_campaign=worker_survey_2612&utm_content=b |
| 유튜브 | 보조 | A | https://lukebayesian.github.io/nvtms/worker/?utm_source=youtube&utm_medium=video&utm_campaign=worker_survey_2612&utm_content=a |
| 유튜브 | 보조 | B | https://lukebayesian.github.io/nvtms/worker/?utm_source=youtube&utm_medium=video&utm_campaign=worker_survey_2612&utm_content=b |
| 직접 영업·전단 QR | 주력 | A | https://lukebayesian.github.io/nvtms/worker/?utm_source=sales&utm_medium=offline_qr&utm_campaign=worker_survey_2612&utm_content=a |
| 직접 영업·전단 QR | 주력 | B | https://lukebayesian.github.io/nvtms/worker/?utm_source=sales&utm_medium=offline_qr&utm_campaign=worker_survey_2612&utm_content=b |
| 지인 소개 | 주력 | A | https://lukebayesian.github.io/nvtms/worker/?utm_source=referral&utm_medium=messenger&utm_campaign=worker_survey_2612&utm_content=a |
| 지인 소개 | 주력 | B | https://lukebayesian.github.io/nvtms/worker/?utm_source=referral&utm_medium=messenger&utm_campaign=worker_survey_2612&utm_content=b |

## 고객 (`/customer/`)

| 채널 | 우선순위 | 안 | 링크 |
|---|---|---|---|
| 네이버 검색광고 | 비권장 | A | https://lukebayesian.github.io/nvtms/customer/?utm_source=naver_sa&utm_medium=cpc&utm_campaign=customer_survey_2612&utm_content=a |
| 네이버 검색광고 | 비권장 | B | https://lukebayesian.github.io/nvtms/customer/?utm_source=naver_sa&utm_medium=cpc&utm_campaign=customer_survey_2612&utm_content=b |
| 인스타그램 | 주력 | A | https://lukebayesian.github.io/nvtms/customer/?utm_source=instagram&utm_medium=paid_social&utm_campaign=customer_survey_2612&utm_content=a |
| 인스타그램 | 주력 | B | https://lukebayesian.github.io/nvtms/customer/?utm_source=instagram&utm_medium=paid_social&utm_campaign=customer_survey_2612&utm_content=b |
| 네이버 카페 | 보조 | A | https://lukebayesian.github.io/nvtms/customer/?utm_source=naver_cafe&utm_medium=community&utm_campaign=customer_survey_2612&utm_content=a |
| 네이버 카페 | 보조 | B | https://lukebayesian.github.io/nvtms/customer/?utm_source=naver_cafe&utm_medium=community&utm_campaign=customer_survey_2612&utm_content=b |
| 밴드 | 비권장 | A | https://lukebayesian.github.io/nvtms/customer/?utm_source=band&utm_medium=community&utm_campaign=customer_survey_2612&utm_content=a |
| 밴드 | 비권장 | B | https://lukebayesian.github.io/nvtms/customer/?utm_source=band&utm_medium=community&utm_campaign=customer_survey_2612&utm_content=b |
| 유튜브 | 보조 | A | https://lukebayesian.github.io/nvtms/customer/?utm_source=youtube&utm_medium=video&utm_campaign=customer_survey_2612&utm_content=a |
| 유튜브 | 보조 | B | https://lukebayesian.github.io/nvtms/customer/?utm_source=youtube&utm_medium=video&utm_campaign=customer_survey_2612&utm_content=b |
| 직접 영업·전단 QR | 보조 | A | https://lukebayesian.github.io/nvtms/customer/?utm_source=sales&utm_medium=offline_qr&utm_campaign=customer_survey_2612&utm_content=a&store=neoul |
| 직접 영업·전단 QR | 보조 | B | https://lukebayesian.github.io/nvtms/customer/?utm_source=sales&utm_medium=offline_qr&utm_campaign=customer_survey_2612&utm_content=b&store=neoul |
| 지인 소개 | 보조 | A | https://lukebayesian.github.io/nvtms/customer/?utm_source=referral&utm_medium=messenger&utm_campaign=customer_survey_2612&utm_content=a |
| 지인 소개 | 보조 | B | https://lukebayesian.github.io/nvtms/customer/?utm_source=referral&utm_medium=messenger&utm_campaign=customer_survey_2612&utm_content=b |
| 매장 테이블 QR | 주력 | A | https://lukebayesian.github.io/nvtms/customer/?utm_source=qr&utm_medium=table&utm_campaign=customer_survey_2612&utm_content=a&store=neoul |
| 매장 테이블 QR | 주력 | B | https://lukebayesian.github.io/nvtms/customer/?utm_source=qr&utm_medium=table&utm_campaign=customer_survey_2612&utm_content=b&store=neoul |

## QR 이미지 (직접 영업·전단, 매장 테이블)

`qr/` 폴더의 PNG를 내려받아 전단·명함·테이블 스티커에 넣습니다. 인쇄 크기는 가로 2.5cm 이상을 권합니다.

| 파일 | 페이지 | 채널 | 안 |
|---|---|---|---|
| [qr/qr_owner_sales_a.png](qr/qr_owner_sales_a.png) | 사장님 | 직접 영업·전단 QR | A |
| [qr/qr_owner_sales_b.png](qr/qr_owner_sales_b.png) | 사장님 | 직접 영업·전단 QR | B |
| [qr/qr_worker_sales_a.png](qr/qr_worker_sales_a.png) | 직원 | 직접 영업·전단 QR | A |
| [qr/qr_worker_sales_b.png](qr/qr_worker_sales_b.png) | 직원 | 직접 영업·전단 QR | B |
| [qr/qr_customer_sales_a.png](qr/qr_customer_sales_a.png) | 고객 | 직접 영업·전단 QR | A |
| [qr/qr_customer_sales_b.png](qr/qr_customer_sales_b.png) | 고객 | 직접 영업·전단 QR | B |
| [qr/qr_customer_qr_a.png](qr/qr_customer_qr_a.png) | 고객 | 매장 테이블 QR | A |
| [qr/qr_customer_qr_b.png](qr/qr_customer_qr_b.png) | 고객 | 매장 테이블 QR | B |
