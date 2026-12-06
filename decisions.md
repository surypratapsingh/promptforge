# Decisions

## 2026-12-06 Treat a share link with no prompt text as broken
- Decision: decodeSpec returns null when the decoded object has no non-empty field.
- Context: Valid JSON such as 123 or {} loaded an empty form and said 'Loaded a shared prompt'.
- Alternatives rejected: Keep returning an empty spec (misleading message).
- Consequences: Share links of an empty prompt cannot be made, so nothing real is lost.
