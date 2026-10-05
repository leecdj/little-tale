#!/bin/bash
# variantKey → 접수 상점(MID) 조회.  **읽기 전용 · 결제 생성 없음 · 콘솔 로그인 불필요.**
#
# 왜 있나 (2026-10-05 사고 · docs/DEV-LESSONS.md C17):
#   토스는 MID를 API 키가 아니라 «결제 UI»가 정한다. 라이브 전환 뒤 모든 결제가 중단됐는데
#   원인은 `renderPaymentWindow()`를 인자 없이 불러 쓴 기본 UI(`DEFAULT`)가 **계약 미완료 MID**에
#   묶여 있었던 것이다. 그 결합은 코드로 검증할 수 없고(외부 상태), 이 조회로만 보인다.
#
# 쓰는 법:  npm run toss-variant-mid            # 기본값(라이브 클라이언트 키·기본 variantKey 목록)
#           npm run toss-variant-mid -- <키> <variantKey…>
#
# 🔴 함정 둘:
#   ① `UNAUTHORIZED_KEY`는 **원인이 둘**이다 — 출처(`Origin`) 누락 **과** 틀린 키가 같은 코드를 준다.
#      이 스크립트는 Origin을 항상 올바르게 보내므로, **여기서 그 코드가 나오면 키 문제**다.
#      반대로 손으로 curl 할 때 나오면 Origin부터 의심한다(키를 의심하면 헛돈다).
#   ② 없는 이름은 404 + `4015`. 양성을 믿기 전에 **대조군으로 그걸 한 번 본다**(C11 카나리아).
set -u

# 라이브 위젯 클라이언트 키 — 공개 값이다(프로덕션 번들에 그대로 박혀 있다). 시크릿 키 아님.
CK="${1:-live_gck_REDACTED}"
shift 2>/dev/null || true
if [ "$#" -gt 0 ]; then VARIANTS=("$@"); else
  # DEFAULT = 인자 없이 부를 때 쓰이는 기본 UI(이 사고의 원인) · littletale_pay = 현행 계약
  # zzz… = 대조군. 404가 나와야 위 둘의 200이 증거가 된다.
  VARIANTS=(DEFAULT littletale_pay __control_does_not_exist__)
fi

for V in "${VARIANTS[@]}"; do
  printf '%-32s ' "$V"
  curl -s --max-time 20 \
    "https://api.tosspayments.com/v1/payment-widget/widget-groups/keys?variantKey=$V" \
    -H "Authorization: Basic $(printf '%s:' "$CK" | base64)" \
    -H "Origin: https://littletale.co.kr" \
    -H "Content-Type: application/json"
  echo
done
