# Testes Ponta a Ponta (E2E) — MonitoraSom

Relatório e guia de execução da suíte automatizada de testes E2E criada para a **Issue #71 (Sprint 6)**, cobrindo a integração completa entre **Frontend (Next.js)**, **Backend (Node.js/Express/Prisma)**, **Banco de Dados (PostgreSQL)** e **Microserviço (Python/FastAPI + FFmpeg + Gemini IA)**.

---

## Como Executar

### Pré-requisitos
- Docker e Docker Compose com os 4 containers ativos (`frontend`, `backend`, `microservice`, `db`).
- Node.js 20+ instalado na máquina host.

### Comandos
```bash
# 1. Subir a stack completa na raiz do projeto
docker-compose up -d

# 2. Instalar Playwright e navegador Chromium (apenas na primeira vez)
cd e2e
npm install
npx playwright install chromium

# 3. Rodar todos os testes E2E
npm run test:e2e

# (Opcional) Abrir o relatório visual HTML gerado pelo Playwright
npm run test:e2e:report