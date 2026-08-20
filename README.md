# pr-quiz

> 코드는 머지되지만 이해는 머지되지 않는다.

내가 올린 PR 을 **읽기 자료가 아니라 시험지**로 되돌려주는 [Claude Code](https://claude.com/claude-code) 스킬. `gh pr create` 직후 자동으로, PR diff 를 읽어 self-contained HTML 한 장을 만든다. 열면 이렇게 흘러간다.

```
예측 관문 (20자 이상 안 쓰면 본문이 안 열림)
   ↓
설명   전제 용어 → 구조 다이어그램 → 한 줄 요약 → 핵심 직관 → 코드(실행 순서대로)
   ↓
퀴즈   5문항 (객관식 · 주관식 · "진짜 머지된 코드 고르기")
   ↓
해설   전 문항을 풀거나 제출해야 잠금이 풀린다
   ↓
채점   답안을 내보내 대화창에 주면 AI 가 주관식을 개념 단위로 채점한다
```

## 왜 만들었나

AI 가 대신 짠 PR 일수록 **"리뷰는 통과했는데 내가 설명은 못 하는"** 상태가 쌓인다. 그 간극은 문서를 더 읽어서 닫히지 않는다 — 읽었다는 감각과 설명할 수 있다는 능력은 다르기 때문이다.

그래서 이 스킬은 두 가지를 강제한다.

1. **읽기 전에 예측을 쓰게 한다.** 20자를 채우지 않으면 본문이 열리지 않고, 제출한 예측은 페이지 하단에 그대로 남아 나중에 답과 대조된다. 틀린 예측은 지워지지 않는다 — 그게 학습 신호다.
2. **답을 못 쓰면 해설이 안 열린다.** 객관식은 정답을 골라야, 주관식은 제출해야 잠금이 풀린다. "해설부터 보기" 를 구조적으로 막는다.

## 결과물

파일 하나(`.html`, 외부 의존 0). 브라우저로 열면 끝이고, 그 안에 든 것들:

| 요소 | 하는 일 |
|---|---|
| 예측 관문 | 본문을 가려두고 예측을 받는다. `localStorage` 에 저장돼 다시 열어도 유지 |
| 진행 게이지 | 읽기 진행률 · 퀴즈 진행률 두 줄이 상단에 고정 |
| 다이어그램 킷 | 흐름(`.dk-pipe`) · 전후 비교(`.dk-ba`) · 분기(`.dk-branch`) · 계층(`.dk-layer`). ASCII 아트 금지 |
| 결함 찾기 문항 | **진짜 머지된 코드**와 동작이 달라지는 변형을 나란히 놓고 고르게 한 뒤, "가짜를 배포하면 무엇이 어떻게 잘못되나" 를 주관식으로 잇는다 |
| 오답 피드백 | 오답 보기마다 **왜 아닌지**가 뜬다. 정답 표시가 아니라 오답의 논파 |
| 답안 내보내기 | 예측 + 객관식 선택 + 주관식 답을 `-답안.txt` 로 저장. 그 경로를 대화창에 주면 AI 채점 |
| 놀이터 힌트 | 오답이 2개 이상이면 "직접 만져보는 페이지" 를 만들라는 안내가 뜬다 |
| 라이트/다크 | `prefers-color-scheme` 대응 |

다크 모드, 모바일 폭까지 템플릿 CSS 가 다 들고 있다. 모델이 채우는 것은 **내용과 정답표뿐**이다 — 그래서 PR 이 바뀌어도 UX 는 늘 같다.

## 설치

### 1. 스킬

```bash
git clone https://github.com/leeyounagh/pr-quiz ~/.claude/skills/pr-quiz
```

레포 루트가 곧 스킬 폴더다(`SKILL.md` + `assets/template.html`). 프로젝트 단위로 쓰려면 `<repo>/.claude/skills/pr-quiz` 로 클론해도 된다.

### 2. (선택) `gh pr create` 자동 트리거 훅

PR 을 만들 때마다 자동으로 뜨게 하려면 `hooks/pr-quiz-trigger.js` 를 `PostToolUse` 훅으로 등록한다.

```bash
cp ~/.claude/skills/pr-quiz/hooks/pr-quiz-trigger.js ~/.claude/scripts/
```

`~/.claude/settings.json`:

```json
{
  "hooks": {
    "PostToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": "node \"$HOME/.claude/scripts/pr-quiz-trigger.js\"", "timeout": 15 }
        ]
      }
    ]
  }
}
```

훅은 파일을 직접 만들지 않는다. `gh pr create` 출력에서 PR URL 을 찾았을 때만 "이 PR 로 자료를 만들라" 는 지시를 모델에게 흘린다. 어떤 실패에서도 조용히 통과한다(fail-open) — 훅이 고장나도 PR 생성 흐름을 막지 않는다.

### 3. 출력 폴더

기본값은 `~/Downloads`. 바꾸려면 환경변수 하나:

```bash
export PR_QUIZ_DIR="$HOME/Documents/pr-quiz"
```

`SKILL.md` §2 와 훅이 같은 규칙(`PR_QUIZ_DIR` → 없으면 `~/Downloads`)을 읽는다. 개인 설정으로 절대경로를 박아 쓰는 것도 상관없다 — 고칠 곳은 `SKILL.md` §2 한 곳이다.

## 사용법

```
# 훅을 걸었으면: gh pr create 직후 자동으로 물어본다

# 수동
/pr-quiz              ← 현재 브랜치의 PR
/pr-quiz 1973         ← PR 번호 지정
"PR 퀴즈 만들어줘"     ← 자연어도 트리거

# 채점 (페이지에서 "답안 내보내기" 후)
"~/Downloads/2026-08-20-pr1973-...-답안.txt 채점해줘"
```

채점은 페이지의 키워드 검사가 아니라 **AI 가 개념 단위로** 한다. 표현이 달라도 인과가 맞으면 정답, 부분 점수를 인정하고 빠진 개념을 짚는다. 페이지 안의 키워드 매칭은 "기대한 개념이 안 보인다" 는 **힌트**일 뿐이고, 확신하면 같은 버튼을 한 번 더 눌러 그대로 제출할 수 있다.

## 레포 구조

```
SKILL.md                    스킬 본문 — 수집 → 출력 → 본문 5절 계약 → 퀴즈 계약 → 채점 → 원칙
assets/template.html        HTML 템플릿 (CSS + 엔진). 모델은 {{마커}} 만 채운다
hooks/pr-quiz-trigger.js    gh pr create 감지용 PostToolUse 훅 (선택)
```

`SKILL.md` 가 정하는 것 중 핵심 두 가지:

**본문 5절 고정** — ① 전제 용어(모른다고 가정하고 먼저 푼다) ② 구조 다이어그램(예시 데이터 필수) ③ 한 줄 요약 ④ 핵심 직관("이걸 이해했다는 건 곧 무엇을 아는 것인가" 한 문장) ⑤ 코드(**파일 나열이 아니라 런타임 실행 순서**로).

**퀴즈 5문항 고정** — 유형 태그를 붙인다: `설계 판단`(왜 다른 방법이 아닌가) · `개발자 일반 지식`(이 PR 을 넘어 다음에도 쓰는 지식) · `결함 찾기`(진짜 vs 변형) · `비즈니스 규칙`(사용자·운영자 입장에서 왜 위험한가). 함정 문제는 만들지 않는다.

## 설계 원칙

- **레포에 아무것도 남기지 않는다.** 커밋·PR 본문·work-log 어디에도 이 파일을 언급하지 않는다. 로컬 출력 폴더에만 쌓이는 개인 학습물이다.
- **시점 문서.** 부제에 기준 날짜와 규모를 박는다. 코드가 변해 낡아도 "그때의 설명" 으로 유효하다.
- **지어낸 코드 금지.** 발췌는 전부 실제 diff 에서 복사한다. 함수명 나열로 설명을 대체하지 않는다.
- **템플릿 CSS·엔진은 손대지 않는다.** 매 PR 마다 같은 UX 가 나오는 것이 이 스킬의 값이다.
- **작은 PR 도 만든다.** 다만 분량은 실질에 맞춘다 — 3줄짜리 PR 에 억지로 5절을 채우지 않는다.

## 요구사항

- Claude Code (스킬 · 훅 지원 버전)
- [`gh`](https://cli.github.com/) CLI — 인증 완료 상태
- Node.js (훅을 쓸 때만)

## 한계

- 답안 `-답안.txt` 는 **브라우저 다운로드**라 `PR_QUIZ_DIR` 이 아니라 브라우저 기본 다운로드 폴더로 떨어진다(브라우저 설정 소관).
- 예측·답안은 `localStorage` 에 저장된다. 시크릿 창이나 다른 브라우저로 열면 처음부터 시작한다.
- 산출물·프롬프트가 **한국어** 기준이다. 다른 언어로 쓰려면 `SKILL.md` 의 절 제목과 태그 문구를 바꿔야 한다.

---

<details>
<summary>English summary</summary>

**pr-quiz** is a Claude Code skill that turns your own pull request into a quiz instead of a document.

Triggered right after `gh pr create` (or manually), it reads the real diff and generates one self-contained HTML file: a **prediction gate** (the explanation stays hidden until you write down what you think happened), a five-section explanation (terms → structure diagrams → one-liners → the core intuition → code in *runtime order*), and **five quiz questions** — including "spot the flaw", where the actually-merged code sits next to a variant that behaves differently. Solutions unlock only after every question is answered. Export your answers and hand the file path back to Claude for concept-level grading of the free-text ones.

It exists because AI-written PRs pile up a specific debt: review passed, but you can't explain it. Reading more doesn't close that gap — being tested does.

Install: `git clone https://github.com/leeyounagh/pr-quiz ~/.claude/skills/pr-quiz`. Output goes to `$PR_QUIZ_DIR` (default `~/Downloads`). Content and prompts are Korean; the template CSS/engine is language-agnostic.

</details>
