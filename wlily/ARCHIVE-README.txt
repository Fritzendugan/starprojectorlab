# wlily's characters — preserved collection

Creator: wlily / teru64 (linked Pixiv user 11277533; current display name at capture: teru65).
Original shop: https://wlily.booth.pm/
Preservation upload: hecko, https://opengameart.org/content/wlilys-characters
Public mirror and interactive viewer: https://pip.mdna.in/wlily/
Captured: 2026-12-03

## What this bundle contains

- `downloads/`: ten ZIP files, byte-for-byte as served by OpenGameArt.
- `previews/`: ten original PNG previews from OpenGameArt, originally from BOOTH.
- `booth/`: 47 additional recovered BOOTH thumbnail images, unchanged.
- `data/collection.json`: per-file hashes, original ZIP member names, measured sizes,
  technical/VRM metadata, recovered BOOTH names, descriptions and source links.
- `data/source.json`: OpenGameArt description, tags and all six public provenance comments.
- `data/creator-context.json`: creator/product context with exact Japanese descriptions,
  separately labelled assistant translations, snapshot dates, URLs and qualifications.
- `SHA256SUMS.txt`: checksums of the files inside this bundle.

The archive mirrors this ten-file OGA collection, not every work the creator ever made.
Raw HTML and response headers are retained privately on SPL, not republished in this bundle.

## Licence evidence

OpenGameArt labels the entire collection CC0. Five embedded VRM licence fields say CC0;
five say Other and contain the permissive VRoid licence URL. Seven recovered BOOTH
product descriptions explicitly say CC0. The early dona, i and k captures only list
contents. These are separate evidence layers, preserved rather than silently normalized.
Original metadata and original descriptions remain in the JSON files.

## Names and version caveats

0000ik.zip → d5867 (preview-UUID association; archived product download was 08hdt.zip,
not 0000ik.zip; binary/version equality has NOT been established).
akuma.zip → akumA (BOOTH filename AKUMA.zip).
djkst.zip → DJneko.
dona.zip → ドーナツ3dモデル (Doughnut 3D model; hecko repackaged dona.rar as this ZIP).
fica2.0.zip → fica2.0.
i.zip → i.
ivuy.zip → lgui.
k.zip → k.
kugt.zip → heq.
qketuki.zip → vampire (BOOTH filename Qketuki.zip).

Snapshot dates are capture dates, not original release dates. Placeholder VRM title/author
values are not used to replace the creator attribution. The 2024-03-26 shop snapshot
contains the catalog; its hidden private-shop banner is not proof of shop closure.

## Use

Every ZIP contains a Blender source and a VRM. Two also contain Unity packages.
Use unlit materials. In particular fica2.0 has a concave head, so ordinary shaded
materials can look incorrect. Opening historical Blender/Unity files is your choice;
they were not executed to build this archive.

The public browser viewer reads original VRM bytes with locally vendored Three.js.
It is an inspection viewer, not a full VRM runtime: no tracking, generated walk cycle,
spring-bone simulation, procedural MToon outlines or guaranteed modern Unity import.
