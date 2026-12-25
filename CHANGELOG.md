# Changelog

## Unreleased — 0.1.0 foundation
- Initial React and TypeScript application.
- Browser PDF loading and page preview.
- Text and image watermark controls.
- PDF export with reopen/page-count validation.
- Initial documentation and GitHub contribution templates.

## Unreleased

- Map normalized watermark positions from the visible page orientation into PDF user space for 0°, 90°, 180°, and 270° page rotations.
- Compensate watermark angle for the page rotation so the configured angle remains visually consistent.
- Add geometry unit tests and an export regression test for rotated pages.
- Add a 200-page mixed-size export regression that checks page-count preservation without claiming performance or memory guarantees.
