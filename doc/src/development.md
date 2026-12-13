# Development

## Prerequisites

- Python 3.12 and uv
- Node.js 24 and npm
- mdBook 0.5.4 to build these docs

## Run the App

Start the API in one terminal.

```sh
cd backend
uv sync --locked
uv run --locked alembic upgrade head
uv run --locked uvicorn app.main:app --reload
```

Start the console in a second terminal.

```sh
cd frontend
npm ci
npm run dev
```

Open http://localhost:3000. The development server forwards API requests to port 8000. Set `ROUTE53_API_ORIGIN` for a different backend address.

## Run Checks

```sh
(cd backend && uv run --locked ruff check . && uv run --locked ruff format --check . && uv run --locked pytest)
(cd frontend && npm test && npm run lint && npm run typecheck && npm run build)
```

If you change an API contract, regenerate the schema and the frontend declarations.

```sh
(cd backend && uv run --locked python -m scripts.export_openapi)
(cd frontend && npm run generate:api)
```

Preview this guide with `mdbook serve doc`. Build the static site with `mdbook build doc`. The output goes to `doc/book`.
