<div align="center">

# Watermark Studio

### PDF watermarking, refined.

A privacy-first, browser-based workspace for designing and applying precise watermarks to PDF documents.

[![CI](https://github.com/a1n2a3s6/watermark-studio/actions/workflows/ci.yml/badge.svg)](https://github.com/a1n2a3s6/watermark-studio/actions/workflows/ci.yml)\n\n[Website](https://anasalhelaly.com) · [Report a bug](../../issues/new?template=bug_report.yml) · [Request a feature](../../issues/new?template=feature_request.yml)

</div>

> **Status: Early development (0.1.0 foundation).** This is an initial functional slice, not a claim of production readiness or unlimited large-file support.

## Current capabilities

- Load a PDF locally and preview pages with PDF.js.
- Create multiple independent text and image watermark layers in a redesigned, responsive editing workspace.\n- Select, show/hide, duplicate, reorder, and delete layers.\n- Export visible layers together in stack order, with per-layer position, opacity, rotation, scale, color, and content.
- Use the 3×3 position pad, live drag positioning, page navigation, and preview zoom controls.
- Adjust opacity, rotation, scale, and normalized position; placement is mapped against each page's PDF rotation.
- Apply to every page or the active page.
- Export with pdf-lib without rasterizing source pages.
- Reopen the exported PDF and verify its page count.

## Run locally

Requires Node.js 20.19+ or 22.12+.

```bash
npm install
npm run dev
```

## Quality checks

```bash
npm run typecheck
npm test
npm run build
```

## Architecture

React + TypeScript + Vite; PDF.js for rendering; pdf-lib for PDF modification; Vitest for tests. Processing happens in the browser and document bytes are not intentionally uploaded.

The test suite also includes a 200-page mixed-size functional export regression that checks page-count preservation. It is not a throughput or memory benchmark and does not establish support for arbitrary large or complex PDFs.

## Large PDF limitations

This version loads the source document into memory through pdf-lib. It does **not** provide true streaming or guarantee safe processing of arbitrary large PDFs. Worker isolation, cancellation, memory profiling, encrypted-file UX, mixed-page geometry tests, and a reproducible 200+ page benchmark remain roadmap items. Do not treat large-file support as production-verified yet.

Other limitations: standard PDF fonts only; no custom font upload, undo/redo, page-range selector, tiled patterns, or virtualized thumbnails.

## Roadmap

- [x] Initial application and local PDF pipeline
- [x] Rotated-page coordinate mapping and export regression fixtures
- [ ] Advanced typography, custom fonts, and guides
- [ ] Worker processing, cancellation, and 200+ page benchmark
- [ ] Accessibility, security, and end-to-end verification
- [ ] Release hardening and reviewed screenshots

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Never commit private documents, generated PDFs, credentials, or personal data.

## Security

See [SECURITY.md](SECURITY.md).

## License

Apache-2.0. See [LICENSE](LICENSE).

## Credits

Created and maintained by **[Anas Alhelaly](https://anasalhelaly.com)**.


## Search visibility

The deployed Vercel site includes a canonical URL, descriptive page metadata, Open Graph and Twitter cards, a SoftwareApplication JSON-LD entity, a web manifest, a crawlable robots.txt, and an XML sitemap. These technical signals help search engines understand and discover the application; indexing and rankings are not guaranteed.

- Live application: https://watermark-studio-brown.vercel.app/
- Sitemap: https://watermark-studio-brown.vercel.app/sitemap.xml
- Robots: https://watermark-studio-brown.vercel.app/robots.txt
