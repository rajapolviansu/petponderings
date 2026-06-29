# Code Review Standards

## PR Scope & Description

Every PR needs a clear description that maps the scope:
- What problem does this solve or feature does it add?
- What files or systems are affected?
- Any breaking changes or migrations?

Reviewers should understand the intent without digging through commits.

## Code Clarity

Write code that's straightforward to follow:
- **Naming**: Variables, functions, and classes should say what they do. No abbreviations that need decoding.
- **Structure**: Keep functions focused on one thing. Complex logic gets a comment explaining the approach.
- **No surprises**: Avoid side effects, magic values, or implicit behavior. If something isn't obvious, make it explicit.

## Security & Bug Prevention

- Never commit secrets, keys, or `.env` files.
- Validate all external input (API parameters, file uploads, user data).
- Handle errors explicitly — don't swallow exceptions silently.
- Log errors for debugging, but never log PII (emails, names, IPs, tokens).

## Testing

Include tests for logic changes and new features. One-line fixes or documentation updates don't need tests.