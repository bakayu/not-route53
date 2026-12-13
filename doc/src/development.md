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

## Run the reviewer guide

Start mdBook from the repository root in a third terminal. Port 3000 belongs to Next.js.

```sh
mdbook serve doc --port 3001
```

Open [the local guide](http://localhost:3001/) or follow a demo link in the console. On localhost or a loopback address the console opens this local book, including when you run a production build locally. The deployed console opens [GitHub Pages](https://bakayu.github.io/not-route53/). The API reference always opens on the console's own origin.

Run `mdbook build doc` to generate the static site in `doc/book`.

### Adding demo screenshots

Save annotated screenshots under `doc/src/assets/screenshots/`. Use short, descriptive filenames such as `records-create.png` or `zones-import-preview.png`. Keep the original captures outside the published book.

Replace each screenshot note in its chapter with a relative image link. Describe the action shown in the alt text.

```markdown
![Quick create with the record name, IPv4 value, and Create records button highlighted](./assets/screenshots/records-create.png)
```

Check the image in the local guide before publishing. Use a demo account and crop out any personal details.
