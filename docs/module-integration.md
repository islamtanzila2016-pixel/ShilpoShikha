# Module Integration Contract

Module A owns craft learning, lesson progress, quizzes, project submissions, and assessment. Modules B and C can integrate through the API and stable user IDs without writing to Module A tables directly.

## Member 3 Identity

Member C's authentication API issues an HS256 JWT with these claims:

```json
{
  "sub": "stable-id-from-users-table",
  "name": "Account display name",
  "role": "learner",
  "exp": 1893456000,
  "iss": "optional-configured-issuer",
  "aud": "optional-configured-audience"
}
```

Supported roles are `learner`, `artisan`, `buyer`, `assessor`, and `admin`. `sub` must be a stable ID from Member C's users table. Set the same signing secret in `SHILPO_AUTH_JWT_SECRET`; configure issuer or audience checks only when Member C includes those claims. The browser stores the bearer token under `shilposhikha.accessToken` and sends it to protected routes. The API derives identity and role from the verified token, ignores user IDs in request bodies, and mirrors learner/assessor display names into Module A's foreign-key tables. Never share the signing secret in source control or chat.

With `SHILPO_AUTH_JWT_SECRET` empty, the API uses its named local learner and assessor records to support standalone development. This local mode is not suitable for deployment.

## Role-Based Dashboard Routing

After login, the shared app shell should call `GET /api/auth/me` and mount only the dashboard owned by that role: `learner` opens Module A, `artisan` and `buyer` open Module B, and `admin` opens Module C. An `assessor` can use Module A's project-review flow. Do not render Rupa's standalone learner profile for a signed-in account; Module A reads the JWT `name` and `sub` for its greeting and learner progress.

## Member 2 Artisan Activation

Use `GET /api/learners/{userId}/qualification` with an `artisan` or `admin` bearer token to verify learning evidence before seller activation. The response includes each craft's `completedLevels`, `approvedLevels`, and `highestApprovedLevel`; a level appears as approved only after an assessor accepts its project. Member B owns artisan profiles, certificates, products, prices, and stock tables.

`GET /api/learner/summary` is for the authenticated learner to restore their own course progress and project status. `GET /api/projects/{submissionId}` is available to the owning learner and assessor/admin roles. Use these responses to display assessment evidence; do not infer approval from a client-side flag.

## Member 3 AI Feedback

Member A calls `POST /api/ai/feedback` with a learner bearer token and this context:

```json
{
  "craftId": "nakshi-kantha",
  "levelId": "beginner",
  "completedLessons": 2,
  "latestScore": 75
}
```

For a shared OpenAI-compatible chat-completions provider, set `AI_API_URL`, `AI_API_KEY`, and `AI_MODEL`. This provider is used for project feedback and lesson tutoring. A dedicated feedback service can override it with `AI_FEEDBACK_URL` and `AI_FEEDBACK_TOKEN`; it should return `{"feedback":"Bangla feedback text"}`. If the AI provider is unavailable or not configured, Module A returns local guidance.

For live in-course teaching, Module A calls `POST /api/ai/tutor` with the learner token and current lesson context:

```json
{
  "craftId": "nakshi-kantha",
  "levelId": "beginner",
  "lessonIndex": 0,
  "question": "রানিং স্টিচ কীভাবে সমান রাখব?"
}
```

The shared chat-completions provider receives a system instruction plus the learner name, craft, level, lesson content, and question. Its `choices[0].message.content` answer is returned to the lesson panel. If Member C provides a dedicated tutor service, set `AI_TUTOR_URL` and optionally `AI_TUTOR_TOKEN`; this takes precedence over the shared provider and must return `{"answer":"..."}`. Without a configured provider, the API gives lesson-context guidance and identifies that source; it does not pretend the fallback is AI.

## Member A Routes

| Route | Access | Purpose |
| --- | --- | --- |
| `GET /api/health` | Public | API and MySQL readiness |
| `GET /api/auth/me` | Any signed-in role | Current Member C identity |
| `GET /api/crafts` | Public | Seven craft categories and levels |
| `GET /api/courses?craftId={craftId}` | Public | Beginner, intermediate, and advanced courses |
| `GET /api/courses/{craftId}/{levelId}/lessons` | Public | Bengali lesson titles, summaries, duration, and content |
| `GET /api/courses/{craftId}/{levelId}/lessons/{index}/quiz` | Public | MCQ prompts and options; answer keys stay server-side |
| `POST /api/lessons/complete` | Learner | Mark a lesson completed |
| `POST /api/quizzes/submit` | Learner | Server-side MCQ scoring and pass status |
| `POST /api/projects` | Learner | Submit a project photo and note |
| `POST /api/projects/{id}/review` | Assessor/admin | Approve a submission or request revision |
| `GET /api/learner/summary` | Learner | Own progress and submission status |
| `GET /api/learners/{id}/qualification` | Artisan/admin | Approved learning evidence for activation |
| `POST /api/ai/feedback` | Learner | Member C feedback adapter |
| `POST /api/ai/tutor` | Learner | Lesson-context Bangla tutor adapter |

All modules use the `shilposhikha` MySQL database. Module A-owned tables are `crafts`, `courses`, `lessons`, `quiz_questions`, `lesson_progress`, `quiz_attempts`, and `project_submissions`; `learners` and `assessors` are identity projections keyed by Member C's stable user IDs. Course, lesson, and quiz read APIs are used by the React learner screens; quiz answer keys are never returned to the browser.