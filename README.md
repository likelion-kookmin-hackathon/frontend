# AI 마감 내비게이션 (프론트엔드)

계획이 틀어져도 마감은 지켜주는 대학생 과제 전용 AI 마감 내비게이션. Next.js + TypeScript + FullCalendar.
디자인 없이 만든 **기초 세팅**이라 화면은 임시 스타일이에요. 로직·구조·화면 골격은 완성돼 있고, 디자인이 나오면 화면만 덮어쓰면 됩니다.

## 실행 방법

```bash
npm install
cp .env.example .env.local   # 이미 있으면 생략
npm run dev                  # http://localhost:3000
```

- Node.js 20 이상 필요
- `.env.local` 의 `NEXT_PUBLIC_USE_MOCK=true` 면 백엔드 없이 목데이터로 전부 동작해요
- 백엔드가 준비되면 `NEXT_PUBLIC_USE_MOCK=false` 와 `NEXT_PUBLIC_API_BASE_URL` 만 바꾸면 됩니다 (명세: `docs/API_SPEC.md`)

## 빠르게 데모 보는 법

1. 앱 실행 → 온보딩 설문 → 결과 화면 → 홈
2. 홈 아래 탭 **마이** → "샘플 데이터 불러오기" (3개 과제와 수업·알바 일정이 채워져요)
3. 홈에서 "못 했어요" 누르기 → 위험도 변화 확인 → "AI 일정 재조정" / "긴급 마감 모드"
4. 마이 → "데모용 현재 시각 고정"으로 시연 시각을 고정할 수 있어요

## 폴더 구조

```
src/
  app/                     화면 (Next.js App Router)
    onboarding/            S-01 입력·설문 / result: S-02 유형 결과
    (tabs)/home            S-03 홈 대시보드
    (tabs)/calendar        S-07 캘린더 (FullCalendar)
    (tabs)/mypage          S-07 마이페이지 (+ 개발자 도구)
    tasks/new              S-04 과제 등록 / plan: S-05 일정 결과
    tasks/[id]             S-06 과제 상세 체크리스트
  components/              공용 컴포넌트 (SlotRow, RiskBadge, CalendarView …)
  lib/
    api.ts                 ★ 백엔드 호출 전부 여기. 목/실제 전환 스위치
    store.tsx              앱 상태 + localStorage 저장, 일정 생성/재조정 액션
    scheduler.ts           역산 배치(EDF), 남은 여유 시간 계산
    risk.ts                마감 위험도, 진행률, 보정 계수
    persona.ts             설문 → 유형 분류
    labels.ts              문구·설문 문항·색상
    mock/                  목 세분화 템플릿, 샘플 데이터
  types/index.ts           모든 타입 (백엔드와 주고받는 JSON 형태)
docs/
  ISSUES.md                태스크 분류 (GitHub 이슈로 옮길 목록)
  API_SPEC.md              프론트가 필요로 하는 백엔드 API
```

## 디자인이 나오면 어디를 고치나요

- 색·폰트·간격: `src/app/globals.css` 와 각 화면의 `className`
- 화면 구조: `src/app/**/page.tsx` 의 JSX 부분만 바꾸세요. **함수/상태 로직(위쪽 코드)은 건드리지 않아도 돼요**
- 캘린더 색: `src/app/(tabs)/calendar/page.tsx` 의 `events`, 위험도 색은 `src/lib/labels.ts` 의 `RISK_COLOR`

## 혼자 작업할 때 git 흐름 (이슈 → 브랜치 → PR → 머지)

1. 이슈 만들기 (`docs/ISSUES.md` 제목 그대로 복사)
2. `git checkout -b feat/이슈번호-짧은이름`
3. 작업 후 `git add . && git commit -m "feat: 설명 (#이슈번호)"` → `git push -u origin 브랜치명`
4. GitHub에서 PR 만들기 (본문에 `Closes #이슈번호`) → **Merge** 누르면 이슈가 자동으로 닫혀요
5. `git checkout main && git pull`

## 알려진 한계 (MVP)

- 일정 배치는 15분 단위 그리디 방식이라 최적해는 아니에요
- 완벽주의형의 "수정·점검" 블록은 재조정할 때마다 남은 작업의 20%로 다시 잡혀요
- 데이터는 브라우저 localStorage 에만 저장돼요 (백엔드 DB 연동 시 `lib/store.tsx` 교체)
