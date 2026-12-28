# 맛핀 재팬

유튜버가 다녀간 일본 맛집을 지도에서 찾고 여행에 필요한 가게를 저장하는 한국어 웹사이트입니다.

[맛집 지도](https://matpin-japan.aidopro.chatgpt.site/) · [유튜버별 맛집](https://matpin-japan.aidopro.chatgpt.site/#creators) · [커뮤니티](https://matpin-japan.aidopro.chatgpt.site/#community) · [개인정보 처리방침](https://matpin-japan.aidopro.chatgpt.site/privacy)

## 주요 기능

- 도쿄, 오사카, 후쿠오카, 교토, 고베의 맛집 80곳과 유튜버 채널 11개의 초기 자료를 담았습니다. 도시, 채널, 음식 종류, 영상 게시일, 방문일, 반영일로 검색할 수 있습니다.
- YouTube 영상, Google 지도와 Dopro의 공개 지도 목록으로 연결됩니다. 영상 원본이 없는 경우에는 검색 링크로 표시합니다.
- 카드, 목록과 상세 화면에서 가게별 상세 조회수를 볼 수 있습니다. 2026년 12월 29일부터 집계하며 같은 브라우저에서 같은 가게를 30분 이내에 다시 열면 중복으로 세지 않습니다. 조회순 정렬에서 동률일 때는 추천순을 따릅니다.
- 비회원도 맛집 저장, 후기, 댓글과 영업 상태 제보를 이용할 수 있습니다. 무작위 닉네임으로 글을 쓰고 글마다 정한 4자리 비밀번호로 수정합니다.
- Google 로그인이 설정된 경우 같은 브라우저에서 담은 비회원 맛집을 로그인한 계정으로 옮깁니다. 기존 목록과 겹치는 항목은 한 번만 저장합니다. 비회원으로 작성한 글과 제보는 해당 브라우저에 남습니다.
- 운영자는 영업 여부, 이전, 폐업, 리뉴얼 등 제보를 검토하고 CSV 또는 TSV 형식으로 자료를 갱신합니다. 승인으로 달라진 내용을 공지에서 확인할 수 있습니다.

## 기술 구성

React, TypeScript, Vinext, Cloudflare Workers, Cloudflare D1, Drizzle ORM을 사용합니다. 공개 저장소에는 소스와 초기 맛집 자료가 포함됩니다. 운영 데이터베이스, 계정별 저장 내역, 운영용 원본 시트 주소와 비밀 키는 포함하지 않습니다.

## 로컬 실행

Node.js 24와 npm을 권장합니다. 아래 명령은 새로 복제한 저장소의 루트에서 Bash로 실행합니다. 로컬 최초 실행 때만 비밀 키를 생성하고 빈 데이터베이스에 마이그레이션을 순서대로 적용합니다.

```bash
npm ci
node -e "const fs=require('node:fs'), key=require('node:crypto').randomBytes(32).toString('hex'); fs.writeFileSync('.dev.vars', 'COMMUNITY_SECRET='+key+'\n',{flag:'wx',mode:0o600})"
npm test
npm run build
for migration in drizzle/0*.sql
do
  node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local \
    --config dist/server/wrangler.json --persist-to .wrangler/state --file "$migration" || exit 1
done
npm run start
```

터미널에 표시되는 주소를 엽니다. 개발 서버에서 변경을 확인하려면 실행 중인 서버를 종료한 다음 `npm run dev`를 실행합니다. 인증 서비스가 설정되지 않아도 비회원 기능을 테스트할 수 있습니다.

## 서버 설정

| 환경 변수 | 용도 |
| --- | --- |
| `COMMUNITY_SECRET` | 무작위로 생성해 유지하는 서버 전용 키입니다. 기존 키를 교체하면 이전 식별값과 비밀번호 검증값을 재현할 수 없습니다. |
| `MATPIN_ORIGIN` | 끝에 슬래시가 없는 HTTPS 서비스 주소입니다. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | 이 배포용으로 발급한 Google 웹 애플리케이션 인증 정보입니다. |
| `MODERATOR_EMAIL` | 신뢰할 수 있는 호스팅 인증으로 관리 권한을 받을 계정입니다. |
| `SOURCE_SHEET_URL` | 운영자에게만 보여 줄 원본 시트 링크입니다. |

Google 인증 플랫폼에서 웹 애플리케이션을 만들고 승인된 리디렉션 URI에 서비스 주소 뒤로 `/api/login/google/callback`을 붙여 등록합니다. 홈페이지는 서비스 루트, 개인정보 처리방침은 `/privacy`입니다. Google 로그인에는 `openid` 범위만 요청합니다. 로그인 제공자 설정이 빠지면 화면에서 준비 중으로 표시합니다.

서버가 일회용 상태값과 브라우저 쿠키를 확인하고 Google ID 토큰을 검증합니다. 계정 식별값과 저장 목록을 연결할 때 세션 발급과 이동을 한 트랜잭션으로 처리합니다. 테스트는 외부 요청을 모의 처리하고 메모리 데이터베이스에서 두 기기 간 이어보기, 중복 제거, 로그인 취소, 세션 만료, 계정 간 분리와 연결 해제를 점검합니다.

## 배포 시 주의 사항

- 공개용 `.openai/hosting.json`에는 운영 프로젝트 ID가 없습니다. 복제본을 배포할 때는 본인의 프로젝트와 D1 바인딩 `DB`를 사용하세요.
- 기본 운영자 인증은 신뢰할 수 있는 Sites 앞단이 검증한 헤더를 전제로 합니다. 다른 호스팅에서는 외부가 보낸 인증 헤더를 모두 제거하고 검증된 인증 방식으로 교체한 뒤 운영자 기능을 사용하세요.
- 환경 변수는 서버 비밀 설정에 등록하세요. 로컬 설정 파일과 데이터베이스는 버전 관리에서 제외됩니다.
- 식당 메뉴 사진은 설명을 위한 AI 생성 예시입니다. 채널 배너와 프로필, 서비스 로고 및 상표의 권리는 각 권리자에게 있습니다. Pretendard 글꼴의 라이선스는 [OFL.txt](public/font/OFL.txt)에서 확인할 수 있습니다.
