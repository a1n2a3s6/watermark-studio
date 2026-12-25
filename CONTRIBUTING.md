# Contributing

1. Open an issue describing the bug or proposal.
2. Fork the repository and create a focused branch.
3. Install dependencies with `npm install`.
4. Run `npm run typecheck`, `npm test`, and `npm run build`.
5. Add tests for PDF behavior changes.

## PDF integrity
- Never rasterize source pages as a shortcut.
- Preserve page boxes and rotation unless explicitly changed.
- Test portrait, landscape, mixed dimensions, and rotated pages.
- Do not claim large-file performance without reproducible measurements.
- Never commit private PDFs or extracted document content.