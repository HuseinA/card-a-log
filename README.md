# card-a-log

A library for the things you own, shown as a card collection. It also tells you when to replace the things that wear out.

![The library page](docs/library.webp)

- **Cards**: many images per item, one main image, and your own fields for each collection (Size for shoes, Rarity for trading cards).
- **Collections and labels**: a broad place (PC) and small labels (Keyboard) to filter by.
- **Simple recycle**: how long each toothbrush lasted, how many spares are left, and when the next one is due.
- **Full recycle**: price, lifespan, how much to save each month, and what you changed to.
- **Expense search**: copies the name, date and price from another database. It can only read one view there.
- **Colours**: light, dark, or any colour code. The text stays readable by itself.

## Try it

You need Docker.

```bash
docker compose up --build
```

Open http://localhost:8010 and log in with `demo-cards`. Everything in it is made up. To remove it again: `docker compose down --volumes`.

## How it works

```
browser ──> FastAPI ──┬─ /api/...   items, images, login
                      ├─ the rest   the built React files
                      ├─ Postgres   its own tables
                      └─ Postgres   card_expenses, read only (optional)
```

One container runs everything except the database.

| Folder | What is in it |
|---|---|
| `backend/app/recycle.py` | All the date and money sums, without any database code |
| `backend/app/items.py` | Buying, replacing and changing items |
| `backend/app/routers/` | The API |
| `backend/tests/` | Tests, run against a real Postgres |
| `frontend/src/pages/` | One file for each page |
| `demo/` | The made-up databases |

An item is one row in `items`. Each piece you own is one row in `copies`: a pack of four toothbrushes is four rows. The dates on a copy give the history, the spares and the savings, so nothing calculated is stored.

## Run it for real

Build the image and give it the settings in [.env.example](.env.example), a Postgres database, and a volume on `/data` for the images. Put it behind a proxy with HTTPS: the login cookie is only sent over HTTPS.

**Expense search.** In the other database, make one view and a user that can only read it:

```sql
CREATE VIEW card_expenses AS
  SELECT e.id, e.item, e.price, e.date, c.name AS category
  FROM expenses e JOIN categories c ON c.id = e.category_id
  WHERE e.owner_id = 1;
CREATE ROLE card_reader LOGIN PASSWORD '...';
GRANT SELECT ON card_expenses TO card_reader;
```

**Forgot the code?** `docker compose exec app python -m app.reset_code`

**Backup.** Copy the database with `pg_dump`, and the `/data/images` folder with any copy tool. Image files never change after they are saved.

## Work on it

```bash
# an empty Postgres for the tests and for development
docker run -d --name card-test-db -e POSTGRES_PASSWORD=test -p 127.0.0.1:55432:5432 postgres:16-alpine

cd backend
python3 -m venv .venv && . .venv/bin/activate
pip install -r requirements-dev.txt
pytest

cd ../frontend     # Node 20.19 or newer
npm install
npm test
npm run dev        # sends /api to localhost:8010, where the demo runs
```

After changing `backend/app/models.py`: `alembic revision --autogenerate -m "what changed"`.

## Safety

- Every API address needs a login, except login, logout and the health check. A test checks this.
- The code is stored as a scrypt hash. Ten wrong tries block a visitor for 15 minutes.
- Uploaded images are opened, turned the right way and saved again as WebP, which removes the GPS location.
- The expense user can't change an expense, even if this app has a bug. A test checks this too.
