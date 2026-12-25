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


## Unreleased — Studio experience and discoverability

- Rebuild the editor shell with a clearer document navigator, canvas toolbar, live zoom, watermark presets, a 3×3 position pad, and grouped design controls.
- Add dedicated mobile workspace tabs and responsive layouts for phone, tablet, laptop, and wide desktop viewports.
- Add descriptive homepage content, canonical metadata, Open Graph/Twitter metadata, SoftwareApplication JSON-LD, a web manifest, favicon, robots.txt, and sitemap.xml for the verified Vercel deployment.
- Add a 15 MB client-side limit for watermark image uploads.

## Unreleased — Layer-based watermark editor

- Introduce a multi-layer watermark model while retaining compatibility with the original single-watermark export API.
- Add independent text/image layers with visibility, selection, duplication, deletion, and stack reordering.
- Render all visible layers in the live canvas and support selecting/dragging each layer independently.
- Export all visible layers in stack order to every page or the selected page.
- Validate layer settings and reject exports with no visible layers.
- Add regression tests for multiple text layers, mixed text/image layers, and hidden-layer validation.
