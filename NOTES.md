# Book App — Notes (React + Django)

Personal notes from walking through this project: what the code does, how the
pieces connect, and one real bug we fixed along the way.

## 1. Project layout

```
REACT-DJANGO/
├── client/app/            React frontend (Vite)
│   └── src/
│       ├── App.jsx        the whole UI + logic
│       ├── main.jsx        mounts App into the page
│       ├── App.css / index.css
├── server/
│   ├── requirements.txt
│   └── newproject/         Django project
│       ├── manage.py
│       ├── db.sqlite3       the actual database file
│       ├── newproject/      project-level settings/urls
│       │   ├── settings.py
│       │   └── urls.py
│       └── api/             the Django "app" with our logic
│           ├── models.py
│           ├── serializer.py
│           ├── views.py
│           ├── urls.py
│           └── migrations/0001_initial.py
```

Two separate servers run this project:
- Vite dev server (React) — usually `http://localhost:5173`
- Django dev server (API) — `http://127.0.0.1:8000`

They're different origins, so the backend needs CORS enabled — see §5.

## 2. Frontend: `App.jsx`

One React component holds everything:

**State (its "memory"):**
```js
const [books, setBook] = useState([]);      // list fetched from the API
const [title, setTitle] = useState('');      // "add book" title input
const [releaseYear, setReleaseYear] = useState(''); // "add book" year input
const [newTitle, setNewTitle] = useState(''); // "change title" input
```

**Lifecycle:**
```js
useEffect(() => { fetchBooks(); }, []);
```
Empty dependency array `[]` = run once, right after first render. This is
what loads the initial book list on page load.

**The four actions**, each an `async` function that calls `fetch(...)` against
Django, then updates `books` state so the UI re-renders:

| Function | HTTP method | Endpoint | State update |
|---|---|---|---|
| `fetchBooks()` | GET | `/api/books/` | `setBook(data)` — replace whole list |
| `addBook()` | POST | `/api/books/create/` | `setBook(prev => [...prev, data])` — append |
| `updateTitle(pk, release_year)` | PUT | `/api/books/<pk>/` | `setBook(prev => prev.map(...))` — replace one |
| `deleteBook(pk)` | DELETE | `/api/books/<pk>/` | `setBook(prev => prev.filter(...))` — remove one |

**JSX (the `return (...)`)** describes the screen as a function of state:
- Two inputs + "Add Book" button at the top, wired via `onChange`/`onClick`.
- `books.map(book => ...)` renders one row per book, each with its own
  "New Book Title" input, "Change Title" button, and "Delete Book" button.
- Each row needs `key={book.id}` — React uses this to track list items.

**Execution order, concretely:**
1. `main.jsx` calls `createRoot(...).render(<App />)` — this is the real
   starting point, not the top of `App.jsx`.
2. `App()` runs top to bottom: `useState` calls initialize state,
   `useEffect` *registers* (doesn't run yet) a callback, function
   definitions are just declared, then `return` produces the first render
   (list is empty at this point).
3. After that first render, React runs the `useEffect` callback →
   `fetchBooks()` fires for real → GET request goes out → response comes
   back → `setBook(data)` → React re-renders with the real list.
4. From then on, everything is event-driven: `addBook` / `updateTitle` /
   `deleteBook` only run when their button is clicked.

### Bug we found and fixed

Original code had:
```js
updateTitle = async (pk, release_year) => { ... }   // ❌ no const/let
```
Because ES modules run in strict mode, assigning to an undeclared variable
throws `ReferenceError: updateTitle is not defined` instead of silently
creating a global. Fix: add `const`:
```js
const updateTitle = async (pk, release_year) => { ... }   // ✅
```

## 3. Backend: Django REST API

**`models.py`** — the only place the database schema is *written by hand*:
```python
class Book(models.Model):
    title = models.CharField(max_length=100)
    release_year = models.IntegerField()
```

**`serializer.py`** — converts between `Book` model instances and JSON:
```python
class BookSerializer(serializers.ModelSerializer):
    class Meta:
        model = Book
        fields = '__all__'
```

**`views.py`** — one function per operation, using Django REST Framework's
`@api_view` decorator to restrict allowed HTTP methods:

- `get_books` (GET) → `Book.objects.all()` → serialize → return JSON
- `create_book` (POST) → validate incoming data with serializer → `.save()`
- `book_detail(pk)` (PUT, DELETE) → look up one `Book` by primary key, then
  either re-save it (PUT) or `.delete()` it (DELETE); 404 if not found

**`urls.py`** (app-level) maps paths to those view functions:
```python
path('books/', get_books)
path('books/create/', create_book)
path('books/<int:pk>/', book_detail)
```
The project-level `urls.py` mounts all of this under `/api/`.

## 4. The database: `db.sqlite3`

- It's a **binary SQLite file**, not something you edit directly or write
  code inside.
- The only code you actually wrote toward it is the `Book` class in
  `models.py`.
- `python manage.py makemigrations` reads `models.py` and **auto-generates**
  `api/migrations/0001_initial.py` — a description of "create a table like
  this." You don't hand-write migration files.
- `python manage.py migrate` executes that migration against `db.sqlite3`,
  physically creating the table (named `api_book` — Django's convention is
  `<app label>_<model name>`).
- After that, every ORM call in `views.py` becomes a real SQL statement
  against that table:

  | Python (ORM) | SQL executed |
  |---|---|
  | `Book.objects.all()` | `SELECT * FROM api_book;` |
  | `serializer.save()` (create) | `INSERT INTO api_book (...) VALUES (...)` |
  | `serializer.save()` (update) | `UPDATE api_book SET ... WHERE id=...` |
  | `book.delete()` | `DELETE FROM api_book WHERE id=...` |

Confirmed real data already sitting in the table when we inspected it:
`id 1: Sarita's New Book (1999)`, `id 2: Harry Potter (1999)`,
`id 3: Big bang theory (2007)` — proof the full chain (React form → POST →
`create_book` → `.save()`) already worked end-to-end at least once.

## 5. Full request/response flow (one round trip)

```
User clicks a button in React
        │
        ▼
fetch(url, { method, body }) ── HTTP request ──▶ Django urls.py
        │                                              │
        │                                              ▼
        │                                        views.py function
        │                                              │
        │                                              ▼
        │                                     serializer.py (Book ⇄ JSON)
        │                                              │
        │                                              ▼
        │                                        models.py → db.sqlite3
        │                                              │
        ◀── JSON response ────────────────────────────┘
        │
        ▼
setBook(...) updates React state
        │
        ▼
React re-renders the screen
```

**Why cross-origin calls work at all:** frontend (Vite) and backend
(Django) run on different ports/origins. `settings.py` has
`corsheaders` installed and `CORS_ALLOW_ALL_ORIGINS = True`, which is what
lets the browser's `fetch()` calls succeed instead of being blocked by CORS.

## 6. Still incomplete / worth knowing

- `CORS_ALLOW_ALL_ORIGINS = True` is fine for local dev but should be
  scoped down before any real deployment.
- No validation/error messages are shown to the user in the UI — failed
  requests only `console.error(...)`, silently, from the user's point of
  view.
- `bookData` built at the top of `addBook()` is unused dead code (the fetch
  call rebuilds the object inline instead).
