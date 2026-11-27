# CLAUDE.md - @repo/server-shared

Prisma 스키마(`prisma/schema/`: user, inventory, world)와 PrismaService, 환경 변수(`initEnv`, `env`, 루트 `.env`), 예외 필터, 인터셉터, winston 로거.

```bash
pnpm --filter @repo/server-shared db:push   # 스키마 반영
pnpm --filter @repo/server-shared prisma studio
```

환경 변수: DATABASE_URL, API_PORT, APP_ENV, JWT_SECRET, JWT_EXPIRES_IN_SECONDS (zod 검증).
