# ADR-0024 — PostgreSQL and Prisma as the data source of truth

Status: accepted

## Decision

Use PostgreSQL for durable relational data and Prisma schema plus migrations as the versioned source of truth.

## Why

The project already selected PostgreSQL and Prisma. Relations, uniqueness and transactions are central to privacy and idempotent mutations.
