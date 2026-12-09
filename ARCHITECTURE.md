# Architecture

The architecture is specified in [System Architecture](specs/01-architecture/SYSTEM_ARCHITECTURE.md), with detail in the mobile, database, GPS, offline, media, and backup specifications. The central decisions proposed are local-first persistence in SQLite, a modular React Native/TypeScript client, ports around platform services, and portable export/import formats. These are proposals pending review, not implementation commitments beyond the product principles.
