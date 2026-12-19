# Re:mind (Frontend)

계획이 틀어져도 마감은 지켜주는, 대학생 과제 전용 AI 마감 내비게이션 **Re:mind**.
과제를 작업 단위로 나누고, 마감일에서 거꾸로 일정을 배치하고, 마감 위험도를 보여주고, 계획이 틀어지면 남은 일정을 다시 짜 줍니다.

> 1박2일 해커톤 프로젝트 · 프론트엔드 레포 · 기획·API 문서는 Notion에서 공유

## 기술 스택

| 영역 | 사용 |
| --- | --- |
| 프레임워크 | Next.js 15 (App Router) + React 19 + TypeScript |
| 캘린더 | FullCalendar 6 |
| 상태 저장 | React Context + localStorage |
| 백엔드 | FastAPI (별도 레포). 연결 전에는 목 모드로 동작 |

## 실행 방법

```bash
npm install
cp .env.example .env.local
npm run dev        # http://localhost:3000
```

- Node.js 20 이상
- `.env.local`

| 변수 | 설명 |
| --- | --- |
| `NEXT_PUBLIC_USE_MOCK` | `true` 면 백엔드 없이 목데이터로 동작, `false` 면 실제 백엔드 호출 |
| `NEXT_PUBLIC_API_BASE_URL` | 백엔드 주소 (끝에 `/` 없이) |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL. 비우면 로그인 없이 데모 사용자로 동작 |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable(anon) 키. 브라우저에 공개되는 키라 비밀 키를 넣지 않는다 |

## 데모 보는 법

1. 로그인 화면에서 **시연용 테스트 계정**(이메일)으로 로그인 → 데모 사용자(정하은, 시드 데이터, 12/14 18:00)로 홈 진입
   - 테스트 계정은 Supabase에 만들고, 백엔드 `DEMO_ACCOUNT_EMAIL`에 같은 이메일을 넣는다
   - 다른 계정(Google 등)은 새 사용자로 온보딩부터 시작
2. 홈에서 "못 했어요" → 위험도 변화 확인 → "AI 일정 재조정" / "긴급 마감 모드"
3. 시연 전 데이터 되돌리기: 백엔드 `/docs`에서 `POST /demo/reset`

## 로그인 구조

- `src/lib/auth.ts`: Supabase 클라이언트, 이메일·Google 로그인, 로그아웃
- `src/lib/backend.ts` `call()`: 요청마다 `Authorization: Bearer <access token>`을 붙인다. 401이면 로그아웃 후 로그인 화면으로
- `src/app/auth/callback`: Google 로그인에서 돌아오는 곳. Supabase 대시보드 Authentication > URL Configuration 의 Redirect URLs 에 `https://<배포 주소>/auth/callback` 을 넣어야 한다

## 폴더 구조

```
src/
  app/                     화면 (Next.js App Router)
    onboarding/            S-01 입력·설문 / result: S-02 유형 결과
    (tabs)/home            S-03 홈 대시보드
    (tabs)/calendar        S-07 캘린더 (FullCalendar)
    (tabs)/mypage          S-07 마이페이지 (+ 개발자 도구)
    (tabs)/tasks           과제 관리 (진행중 / 완료)
    (tabs)/study           스터디룸 (준비 중)
    tasks/new              과제 등록 1단계 / info: 2단계 / plan: 3단계 일정 확인
    tasks/[id]             S-06 과제 상세 체크리스트
  components/              공용 컴포넌트
  lib/
    api.ts                 백엔드 호출 전부 여기. 목/실제 전환 스위치
    store.tsx              앱 상태 + localStorage 저장, 일정 생성·재조정 액션
    scheduler.ts           역산 배치(EDF), 남은 여유 시간 계산
    recurring.ts           반복 불가용 시간(수면·알바)을 일정으로 펼침
    subtasks.ts            세부 작업 시간을 총 시간에 맞게 조정
    week.ts                주간 날짜·집계 도우미 (홈 화면)
    risk.ts                마감 위험도, 진행률, 보정 계수
    persona.ts             설문 → 유형 분류
    labels.ts              문구·설문 문항·색상
    mock/                  목 세분화 템플릿, 샘플 데이터
  types/index.ts           모든 타입
```

## 협업 규칙

### 브랜치

| 브랜치 | 용도 |
| --- | --- |
| `main` | 제출·배포용. 마지막에 `develop` 을 한 번에 머지 |
| `develop` | 작업 기준 브랜치. 모든 PR 의 대상 |
| `feat/이슈번호-이름` | 작업 브랜치. `develop` 에서 만든다 (예: `feat/3-fix-buffer`) |

### 작업 순서

1. 이슈를 만든다 (템플릿 사용)
2. `develop` 최신화 후 브랜치를 만든다
   ```bash
   git checkout develop
   git pull
   git checkout -b feat/이슈번호-이름
   ```
3. 작업 → 커밋 → 푸시
4. `develop` 으로 PR 을 만들고 본문에 `Closes #이슈번호` 를 쓴다
5. 확인 후 머지 (머지하면 이슈가 자동으로 닫힌다)

### 이슈

- 제목: `타입: 한 줄 설명` (예: `fix: 유형별 버퍼를 명세 값으로 맞추기`)
- 라벨: 우선순위 1개(`P0` 필수 / `P1` 시간 여유 시 / `P2` 추후) + 종류 1개(타입과 같은 이름)
- 본문: 내용 / 할 일 체크리스트 / 참고 파일

### 커밋 메시지

```
타입: 한 줄 설명 (#이슈번호)
```

| 타입 | 쓰는 때 |
| --- | --- |
| `feat` | 새 기능, 화면 추가 |
| `fix` | 버그·값 수정 |
| `refactor` | 동작은 같고 구조만 정리 |
| `style` | 디자인·CSS 적용 |
| `docs` | 문서 (README, 명세 등) |
| `chore` | 설정, 의존성, 세팅 |

- 설명은 한글로, 마침표 없이, 무엇을 했는지 한 줄로
- 예: `feat: 과제 등록 화면 추가 (#4)`, `fix: 마감 위험도 계산 오류 수정 (#7)`

### PR

- 제목은 커밋과 같은 형식 (`타입: 설명`)
- 본문은 템플릿(`.github/PULL_REQUEST_TEMPLATE.md`)을 채운다
- 머지 전 `npm run build` 가 통과하는지 확인한다

## 참고 문서

- 서비스 기획, 기능 명세, 백엔드 API 문서는 GitHub에 올리지 않고 Notion에서 백엔드와 공유한다.
- 백엔드 연동은 `src/lib/api.ts` 한 곳에서만 한다.
