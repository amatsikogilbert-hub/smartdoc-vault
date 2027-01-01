# SmartDoc Vault prototype

A static, browser-only document image organizer. The redesigned interface keeps the existing scan, camera, preview adjustments, category/search filters, local vault, backup export, print summary, demo upgrade and demo PIN flows.

## Important limitations

- This app does **not** verify authenticity or reliably detect tampering. The score is a rough image-readiness estimate based on image dimensions, edge detail, exposure, a reference-number format check and a limited scan for common editor metadata.
- Files and the optional PIN are stored in browser local storage without encryption. The PIN is only a page-level prompt; it does not protect the files. Do not use this prototype for sensitive documents.
- Payment and licence flows are simulations only; there is no payment processor or real licence.
- Browser data can be cleared or storage limits can be reached. Use Export backup to download a JSON file; that file includes the document images and is not encrypted.
- Existing storage keys (`smartdoc_vault_docs_v1`, `smartdoc_vault_pro_v1`, `smartdoc_vault_pin_v1`) and document record fields are retained for compatibility. New records also carry a `scoreType` marker; older saved scores are identified as legacy instead of being reinterpreted as image readiness.

## Run locally

Serve this directory as a static site (for example, `python3 -m http.server 8000`) and open `index.html`. Camera access normally requires HTTPS or localhost. No build step or external dependencies are required.
