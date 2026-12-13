# How It Works

The app has a Next.js console, a FastAPI server, and a SQLite database. In production, Caddy puts them behind one HTTPS hostname.

- **Console:** Cloudscape provides the UI components. TanStack Query loads workspace data and clears it when your session ends.
- **API:** FastAPI defines and validates each request. TypeScript request and response types come from the generated OpenAPI schema.
- **Storage:** SQLModel defines the tables and Alembic applies migrations. SQLite uses WAL mode on a persistent local disk.
- **Sessions:** Registration hashes your password with Argon2 and creates a workspace. The browser gets an opaque session cookie. The server stores a digest of the session token.

## Workspaces and Records

Each account has its own workspace. The server resolves the workspace from the session and scopes zone and record queries to that workspace. A record set belongs to one hosted zone. A record name and type identify a record set within that zone.

Creating a zone adds its default NS and SOA records. The same record validation runs for quick create, the wizard, and bulk API requests. Write transactions keep conflicting updates and failed bulk operations from leaving partial changes.
