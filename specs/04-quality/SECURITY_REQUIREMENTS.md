# Security and privacy requirements

**Status:** Initial proposal

- Location, journey, expense, and media metadata are private local data by default.
- No telemetry or remote upload is assumed; any future collection requires a separate reviewed requirement and explicit user choice.
- Validate archive entry paths, sizes, versions, checksums, and content before restore; prevent path traversal and partial destructive application.
- Treat export files as sensitive; explain destination and included media before sharing.
- Do not claim encryption at rest unless the selected platform/database design provides and tests it.
- Optional encrypted backup requires a documented cipher/KDF, key handling and recovery limitations, and interoperability tests before implementation.
- Minimize requested permissions; request location/media access in context and handle denial or revocation.
