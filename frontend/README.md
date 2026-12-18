# AI 코치 프론트엔드 (학습 코치)

Vite + React 19 + TypeScript + React Router. React Compiler를 켜 두었기 때문에 `useMemo`나 `useCallback`을 직접 쓰지 않습니다.

## 실행

```bash
npm install
npm run dev          # http://localhost:5173
npm run typecheck    # 타입 검사만 (tsc -b)
npm run build        # 타입 검사 후 dist/ 생성
```

백엔드(FastAPI)는 8000번 포트에서 먼저 띄워 두세요. 화면에서 `/api/...`로 보내는 요청은 `vite.config.ts`의 프록시가 `http://localhost:8000`으로 넘깁니다. 브라우저 입장에서는 화면과 API가 같은 주소(5173)라서 **백엔드에 CORS 설정을 추가하지 않아도 됩니다.**

## 폴더 구조

```
src/
├─ main.tsx                 StrictMode, BrowserRouter
├─ App.tsx                  라우트: /study, /study/exams/:examId
├─ styles.css               화면 설계의 색, 간격
├─ api/
│  ├─ types.ts              백엔드 응답 모델과 같은 모양의 타입
│  ├─ client.ts             request<T>, postJson<T>, postStream<E>(SSE 읽기), ApiError
│  ├─ documents.ts          자료 목록 / 업로드 / 삭제
│  └─ exams.ts              시험 시작·다시 풀기(스트림), 조회, 답안 제출
├─ hooks/
│  └─ useGeneration.ts      "문제 생성 중" 상태 (진행률, 취소)
├─ components/
│  ├─ Layout.tsx            상단 메뉴
│  ├─ DocumentList.tsx      1. 학습 자료
│  ├─ GeneratingView.tsx    문제 생성 중
│  ├─ QuizView.tsx          시험지
│  ├─ ResultView.tsx        채점 결과, 다시 풀기
│  ├─ ExamMeta.tsx          자료 이름 · 주제 · 회차
│  └─ Alert.tsx             안내 / 오류 상자
└─ pages/
   ├─ StudySetupPage.tsx    출제 설정 → 생성 중 → 시험지로 이동
   └─ ExamPage.tsx          시험지 → 결과 → 다시 풀기 (새로고침 복구)
```

## 화면과 API

| 화면 | 동작 | API |
|---|---|---|
| 출제 설정 | 자료 목록 | `GET /api/documents` |
| | 자료 올리기 | `POST /api/documents` (multipart) |
| | 자료 삭제 | `DELETE /api/documents/{id}` |
| | 시작하기 | `POST /api/exams/stream` (SSE) |
| 시험지 | 제출하고 채점하기 | `POST /api/exams/{id}/answers` |
| 채점 결과 | 다시 풀기 | `POST /api/exams/{id}/retry/stream` (SSE) |
| 새로고침 | 지금 단계 복구 | `GET /api/exams/{id}` |

## 코드에서 짚어 볼 곳

0. **백엔드 스키마와 타입 맞추기** (`api/types.ts`): 백엔드 `schemas/document.py`, `schemas/exam.py`의 Pydantic 모델을 같은 이름, 같은 필드로 옮겼습니다. 백엔드 응답 모양을 바꾸면 이 파일을 고치고 `npm run typecheck`를 실행하세요. 영향을 받는 화면 코드가 모두 오류로 나옵니다. 스트림 이벤트는 `ExamStreamEvent` 유니온 타입으로 정의해서, `switch (message.event)`로 분기하면 `message.data`의 타입이 자동으로 정해집니다.

1. **SSE를 fetch로 읽기** (`api/client.ts`의 `postStream`): `EventSource`는 GET만 지원해서 주제와 문제 수를 보낼 수 없습니다. 그래서 `fetch`로 POST를 보내고, 응답 본문을 조금씩 읽으면서 빈 줄(`\n\n`)을 기준으로 이벤트를 나눕니다.
2. **오류를 두 갈래로 처리**: 스트림을 열기 전의 오류(404, 409, 422)는 HTTP 상태 코드로 오고, 스트림 도중의 오류는 `error` 이벤트로 옵니다. 두 경우 모두 `ApiError`로 바꿔서 화면에서는 `e.message`만 보여 줍니다.
3. **스트림은 버튼 클릭에서 시작**: 개발 모드의 StrictMode는 `useEffect`를 두 번 실행합니다. 시험 시작을 effect에 넣으면 시험이 두 개 만들어지기 때문에, 이벤트 핸들러(`handleStart`, `handleRetry`)에서 시작합니다. 자료 목록 조회처럼 두 번 실행해도 괜찮은 GET만 effect에서 합니다.
4. **취소**: `AbortController`로 연결을 끊습니다. 서버는 다음 이벤트를 보내려다 연결이 끊긴 것을 알고 생성을 멈춥니다.
5. **새로고침 복구** (`ExamPage`): 설정 화면에서 넘어올 때는 시험지를 `navigate` state로 받아 바로 보여 줍니다. 브라우저는 새로고침해도 history state를 유지하므로, 한 번 쓴 시험지는 state에서 지웁니다. 새로고침하면 `GET /api/exams/{id}`의 `phase`를 보고 시험지, 결과, 중단 안내 중 하나를 보여 줍니다.
6. **정답은 결과에서만**: 시험지 응답에는 정답이 없습니다. 화면은 보기 번호(0~3)만 모아 제출하고, 정답과 해설은 채점 응답에서 처음 받습니다.

## 다음 단계에서 바꿀 곳

- **로그인**: `api/client.ts`의 `withAuth()`에서 토큰을 붙이고, `Layout.tsx`의 "로그인 전"을 사용자 이름과 로그아웃 버튼으로 바꿉니다.
- **배포**: `npm run build`로 만든 `dist/`를 Nginx가 서빙하고, `/api`는 FastAPI로 넘깁니다. SSE 경로는 Nginx에서 `proxy_buffering off`를 설정해야 진행률이 한 번에 몰려서 오지 않습니다.
