# ADR-0026 — Idempotent mutations

Status: accepted

## Decision

Use idempotency keys and database uniqueness constraints for retryable mutations.

## Why

Double clicks and reconnects must not duplicate follows, likes, uploads or messages.
