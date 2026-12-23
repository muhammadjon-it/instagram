# ADR-0027 — Stable API error envelope

Status: accepted

## Decision

Return stable error codes, translation keys, optional field errors and a request ID.

## Why

The frontend supports three languages and must translate safely without exposing internal errors.
