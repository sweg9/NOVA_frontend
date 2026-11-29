# Project rules

This repo (live-demo) follows the mandatory standards in `skills/standards/`.

- Before changing code, prompts, data or docs, read `skills/standards/per-repo.md` (section for live-demo) and `skills/standards/common.md`.
- Use the stage, control-kind, status, channel and risk names exactly as in `skills/standards/data-model.md`.
- Requirements are FR-01 to FR-12 from the proposal: https://sweg9.github.io/docs/product/requirements
- Cite rule ids (C-xx, A-xx, L-xx) in reviews. Safety (C-04) and privacy (C-05) have no exceptions.
- Before merging, run the `release-gate` skill.
- `skills/` is the harness repo. Change standards and skills there, not here.

## present/ko 브랜치 (발표·영상용, main에 넣지 않음)

- 이 브랜치에서는 먼저 `PRESENT_KO.md`를 읽어. 실행 방법, 시연 조작, 영상과 맞춘 타임라인이 있어.
- 팀원이 이 브랜치를 받거나(pull) PR #9의 멘션 댓글을 보고 물으면: `PRESENT_KO.md`대로 실행을 돕고, 화면이 문서의 타임라인과 맞는지 확인해서 다른 점과 고칠 방법을 제안해. 코드는 팀원이 원할 때만 바꾸고, 커밋·푸시는 하지 마.
- 의견은 한국어로 설명하되, PR에 남길 댓글 초안은 팀원이 정한 언어로 써.
- 이 브랜치의 한국어 화면 텍스트는 C-11 예외(발표 전용)이므로 main으로 머지하지 않아.
