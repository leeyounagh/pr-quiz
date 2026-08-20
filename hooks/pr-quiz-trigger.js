#!/usr/bin/env node
/**
 * PostToolUse(Bash) 훅 — `gh pr create` 가 성공하면 PR 이해 확인 자료 생성을 지시한다.
 *
 * PR 번호는 생성 "후"에만 알 수 있으므로 PreToolUse 가 아니라 PostToolUse 여야 한다.
 * 훅은 파일을 직접 만들지 않는다 — 모델에게 pr-quiz 스킬 호출을 지시할 뿐이다.
 * 어떤 실패에서도 통과(fail-open): 훅 고장이 PR 생성 흐름을 막아서는 안 된다.
 */

let data = '';
process.stdin.on('data', chunk => (data += chunk));
process.stdin.on('end', () => {
  try {
    const input = JSON.parse(data);

    if (input.tool_name !== 'Bash') process.exit(0);

    const command = input.tool_input?.command || '';
    if (!/\bgh\s+pr\s+create\b/.test(command)) process.exit(0);

    // 결과 필드는 하네스 버전에 따라 tool_response / tool_output, 문자열 / 객체가 섞인다.
    // 어느 쪽이든 문자열로 눌러서 URL 만 찾는다.
    const flat = v =>
      typeof v === 'string'
        ? v
        : v && typeof v === 'object'
          ? [v.stdout, v.stderr, v.output, v.content].filter(x => typeof x === 'string').join('\n')
          : '';
    const output = [flat(input.tool_response), flat(input.tool_output)].join('\n');

    // 성공하면 gh 가 PR URL 을 찍는다. 없으면 실패했거나 취소된 것 — 조용히 통과.
    const match = /https:\/\/github\.com\/[^/\s]+\/[^/\s]+\/pull\/(\d+)/.exec(output || '');
    if (!match) process.exit(0);

    const [url, number] = [match[0], match[1]];

    // 출력 폴더는 PR_QUIZ_DIR, 없으면 ~/Downloads — SKILL.md §2 와 같은 규칙.
    const home = process.env.HOME || process.env.USERPROFILE || '~';
    const outDir = process.env.PR_QUIZ_DIR || `${home}/Downloads`;

    const additionalContext =
      `[pr-quiz] PR #${number} 이 생성되었습니다 (${url}). ` +
      `사용자 상시 요청에 따라, 이제 \`pr-quiz\` 스킬을 호출해 이 PR 의 이해 확인 자료를 만드세요. ` +
      `산출물은 "${outDir}/<오늘날짜>-pr${number}-<영문슬러그>-이해.html" 이며, ` +
      `저장 후 브라우저로 엽니다. ` +
      `사용자가 "이번엔 스킵"이라고 말한 경우에만 건너뜁니다.`;

    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PostToolUse',
          additionalContext,
        },
      })
    );
  } catch {
    // 파싱·IO 실패로 PR 흐름을 막지 않는다.
  }
  process.exit(0);
});
