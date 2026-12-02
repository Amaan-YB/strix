# Think-64 --- Grandmaster AI

**An AI-powered chess coaching, analysis, and improvement platform.**

> **Stockfish calculates. Gemini explains. chess.js validates.**

Think-64 combines a chess engine, a rules-aware chess application, and
conversational AI to help players understand their games---not merely
see an evaluation number. It brings game importing, engine analysis,
personalized coaching, progress tracking, and play against distinct AI
opponents into one platform.

------------------------------------------------------------------------

## Contents

-   [Overview](#overview)
-   [Problem](#problem)
-   [Idea and solution](#idea-and-solution)
-   [Features](#features)
-   [Technology stack](#technology-stack)
-   [Architecture](#architecture)
-   [Key workflows](#key-workflows)
-   [Database](#database)
-   [Backend API](#backend-api)
-   [Project structure](#project-structure)
-   [Setup](#setup)
-   [Environment configuration](#environment-configuration)
-   [Running locally](#running-locally)
-   [Security and performance](#security-and-performance)
-   [Development status and roadmap](#development-status-and-roadmap)
-   [Contributing](#contributing)
-   [License](#license)
-   [Acknowledgements](#acknowledgements)

------------------------------------------------------------------------

## Overview

Think-64, also known as **Grandmaster AI**, is a full-stack chess
improvement platform. Its central idea is to combine reliable chess
calculation with explanations that players can understand and use.

The platform brings together:

-   An interactive chessboard with legal move validation.
-   Stockfish-powered position and game analysis.
-   Chess.com and Lichess account connections and game imports.
-   A game library and move-by-move review experience.
-   A dashboard for chess statistics and training information.
-   An AI coach experience inspired by Mikhail Tal.
-   Five AI opponents with different nominal playing strengths and
    styles.

The product is designed around a clear separation of responsibilities:
chess rules are handled by `chess.js`, calculations are provided by
Stockfish, and Gemini turns engine-backed information into
natural-language coaching.

## Problem

### Engine analysis is not the same as teaching

Chess engines can calculate strong moves and evaluate positions, but an
evaluation such as `+1.8` does not automatically explain why a move is
strong, what threat was missed, or what lesson a player should take
away.

### Language models are not authoritative chess engines

Generative AI can explain concepts conversationally, but a language
model alone may misread a position, suggest an illegal move, or invent
an evaluation or variation. Chess calculations need a dedicated engine
and legal moves need a rules authority.

### Players need improvement over time

A player benefits from identifying recurring tactical, positional,
opening, and endgame weaknesses---not just reviewing one isolated game.
Progress tracking and personalized practice can make analysis more
useful.

### Chess improvement is fragmented

Playing, importing games, analyzing positions, reviewing mistakes, and
receiving coaching often happen across separate tools. Think-64 aims to
bring these activities into one coherent workflow.

## Idea and solution

Think-64 gives each core technology a bounded responsibility.

### `chess.js` --- rules and game state

Used for legal move validation, game-state management, check and
game-ending conditions, FEN and PGN handling, SAN notation, promotion,
and move history.

### Stockfish 19 WASM --- chess calculations

Used for position evaluation, best-move calculation, principal
variations, MultiPV analysis, and game analysis. The project has a
worker-based UCI engine service so expensive calculations can be
performed away from the browser's main UI thread. The backend also
exposes engine-related API routes for supported workflows.

### Google Gemini --- natural-language coaching

Gemini is used to explain engine-backed chess information, support the
coach conversation, and provide accessible descriptions of chess ideas.
It is not the authority for legal moves or engine evaluations.

The intended flow is:

1.  The chess position is represented and validated by the chess layer.
2.  Stockfish evaluates the position and supplies candidate moves and
    variations.
3.  Gemini receives relevant engine information and the user's question.
4.  The application presents a conversational explanation grounded in
    the chess analysis.

------------------------------------------------------------------------

## Features

The following describes the platform's developed capabilities based on
the supplied project documentation and development history. Features
that depend on external credentials, deployed configuration, or final
integration testing should be validated in the target environment before
release.

### 1. Interactive chessboard

-   Legal move validation using `chess.js`.
-   FEN and PGN support and SAN notation.
-   Move history, undo, and move navigation.
-   Captured-piece display and pawn promotion.
-   Check, checkmate, stalemate, and draw handling.
-   Board flipping.
-   Legal-move indicators, last-move highlighting, and check-king
    highlighting.
-   Board themes, piece styles, and visual customization.

### 2. Stockfish analysis

-   Stockfish 19 WASM integration.
-   Worker-based UCI communication and an engine task queue.
-   MultiPV analysis and configurable search depth.
-   Position evaluation and best-move suggestions.
-   Evaluation bar, best-move arrows, and advantage graph.
-   Full-game analysis and critical-position review.

### 3. Chess.com and Lichess integrations

**Chess.com** - Public API-based profile and rating retrieval. -
Username validation. - Game archive retrieval and game importing.

**Lichess** - OAuth 2.0 PKCE account authorization. - Backend token
handling. - NDJSON game export/import. - Account disconnection and token
revocation.

Imported games are stored with platform and game metadata. The
implementation includes deduplication and account synchronization. The
exact deduplication key and stored fields are determined by the current
database and service implementation.

### 4. Game Library

-   Imported-game history.
-   Platform, speed, and result filters.
-   Search, sorting, and pagination.
-   Game replay and move navigation.
-   PGN export and game deletion.
-   Entry points to Stockfish analysis.

### 5. Move classification and game review

The analysis experience uses the following move labels:

  Classification   Meaning
  ---------------- ------------------------------------------------------
  Book             Recognized opening-book move
  Forced           A move treated as forced by the classification logic
  Best             Engine's top choice
  Excellent        Very strong move
  Good             Reasonable move
  Inaccuracy       Noticeable loss in position quality
  Mistake          Significant loss
  Blunder          Serious error

Related analysis capabilities include opening recognition using ECO
codes, FEN and evaluation normalization, win-probability changes,
accuracy and ACPL calculations, critical moments, an interactive
evaluation graph, and move-by-move inspection.

**Accuracy note:** Think-64's accuracy calculation should be treated as
its own metric. It is not claimed to reproduce Chess.com's proprietary
algorithm exactly.

### 6. Personalized dashboard

The dashboard is designed to present database-backed user information,
including:

-   Connected Chess.com and Lichess accounts.
-   Platform ratings.
-   Win rate and wins/draws/losses.
-   Games analyzed and average analysis accuracy.
-   Recent games.
-   Coaching insights and daily training tasks.
-   Platform filtering and account synchronization.

The dashboard API supports an overview request with a platform filter
(`all`, `lichess`, or `chesscom`) and a task-toggle operation.

### 7. AI Coach Hub --- Mikhail Tal

The coach experience is inspired by Mikhail Tal, the eighth World Chess
Champion, and uses an attacking, creative, and engaging coaching
persona.

Developed capabilities include: - Conversational coach interface. -
Gemini-powered explanations grounded in Stockfish output. - Persistent
chat history. - Position evaluation and quick prompts. - Tactical Lab
and suggested positions. - Master Walkthrough experience.

The custom-position board has had further interaction requirements
identified, including click-to-move, drag-and-drop, piece
placement/removal, and FEN loading. Verify the current implementation
before describing all of those controls as complete.

### 8. Play vs AI bots

The platform's five designed opponents are:

  Bot            Nominal Elo Intended style
  ------------ ------------- -------------------------------------------
  Shelby                 650 Beginner, enthusiastic, and inexperienced
  Kiefer                1100 Direct and tactical
  Be Real               1300 Aggressive and pressure-oriented
  Fikaru                1750 Dynamic and attacking
  Strix_Myth            1840 Positional and calculating

The bot system is designed around Stockfish move calculation, strength
settings, personality preferences, and `chess.js` move validation. The
ratings are **nominal targets**, not independently certified playing
strengths. Elo calibration requires match testing and should not be
inferred from a displayed number alone.

Custom character portraits have been generated for the bots. Their final
asset integration should be checked in the current repository.

### 9. Authentication and account persistence

The application uses Supabase Auth and a shared authentication context.
Connected Chess.com and Lichess accounts are stored in Supabase so they
can be reloaded after a user signs back into the application.

Google OAuth setup has been worked on, but its successful end-to-end
status should be confirmed in the target environment before it is
advertised as a fully working sign-in method.

------------------------------------------------------------------------

## Technology stack

The following technologies are part of the documented project
architecture. Exact installed versions should be taken from the
repository's package manifest and lockfile.

  -----------------------------------------------------------------------
  Technology                          Role in Think-64
  ----------------------------------- -----------------------------------
  React                               Component-based frontend

  TypeScript                          Typed application code

  Vite                                Frontend development and build
                                      tooling

  Tailwind CSS                        Utility-first styling

  Radix UI / shadcn-style components  UI primitives and reusable
                                      interface elements

  Framer Motion                       UI animation

  Recharts                            Dashboard and analysis
                                      visualizations

  Node.js                             Backend runtime

  Express                             HTTP API and backend routing

  `chess.js`                          Chess rules, legal moves, and game
                                      state

  Stockfish 19 WASM                   Chess engine calculations

  Web Workers                         Isolated engine execution

  UCI                                 Communication protocol for the
                                      chess engine

  Supabase Auth                       User authentication and sessions

  Supabase / PostgreSQL               Persistent application data

  Google Gemini API                   Conversational explanations and
                                      coaching

  Chess.com API                       Public player/game data

  Lichess API                         OAuth and game export/import
  -----------------------------------------------------------------------

### Why these resources are used

-   **React** organizes the interface into reusable pages and
    components.
-   **TypeScript** makes data contracts and application logic easier to
    reason about.
-   **Vite** provides the frontend development and production build
    pipeline.
-   **Express** hosts backend routes and operations that should not run
    in the browser.
-   **chess.js** owns the legal chess game state.
-   **Stockfish** calculates chess positions and candidate moves.
-   **Gemini** explains engine-backed information in human language.
-   **Supabase** provides authentication and persistent PostgreSQL
    storage.
-   **Web Workers** keep engine calculations from blocking the browser's
    main thread.
-   **Recharts** visualizes ratings, statistics, and evaluation trends.

------------------------------------------------------------------------

## Architecture

The diagram below shows the logical architecture. It is not a claim that
every engine operation travels through the backend: Stockfish WASM can
execute in a browser worker, while the application also has backend
engine endpoints.

``` mermaid
flowchart TD
    U[User] --> FE[React + TypeScript Frontend]

    FE --> AUTH[Supabase Auth]
    FE --> API[Express API]
    FE --> CJ[chess.js]
    FE --> WORKER[Stockfish WASM Worker]

    API --> INTEGRATIONS[Chess Account Integrations]
    API --> DASH[Dashboard Services]
    API --> COACH[Coach Service]
    API --> GAMES[Game and Analysis Services]
    API --> DB[(Supabase PostgreSQL)]

    COACH --> GEMINI[Google Gemini API]
    INTEGRATIONS --> CHESSCOM[Chess.com API]
    INTEGRATIONS --> LICHESS[Lichess API / OAuth]

    AUTH --> DB
    DASH --> DB
    GAMES --> DB
    COACH --> DB

    WORKER --> SF[Stockfish Engine]
```

### Main architectural layers

**Frontend** - Renders dashboard, chessboard, game library, analysis,
coach, bot selection, and settings. - Manages interaction and calls
application services/APIs. - Uses the chess layer to maintain and
validate board state.

**Backend** - Handles API requests, authentication checks, account
integrations, persistence, and server-side AI operations. - Coordinates
dashboard, game, integration, and coach services.

**Chess layer** - `chess.js` manages legal moves and game state. -
Stockfish evaluates positions and returns engine recommendations.

**AI layer** - Gemini turns relevant engine findings and user questions
into explanations.

**Data layer** - Supabase Auth identifies users. - PostgreSQL stores
profiles, connections, imported games, analyses, training data, and chat
history.

------------------------------------------------------------------------

## Key workflows

### 1. Authentication

``` mermaid
sequenceDiagram
    actor User
    participant UI as React / AuthContext
    participant Auth as Supabase Auth
    participant API as Express API
    participant DB as PostgreSQL

    User->>UI: Sign in
    UI->>Auth: Authenticate
    Auth-->>UI: Session and JWT
    UI->>API: Request with bearer token
    API->>API: Authenticate request
    API->>DB: Read or write permitted data
    DB-->>API: Result
    API-->>UI: JSON response
```

The application uses a shared authentication helper to obtain request
headers. The exact database access mode and RLS behavior depend on how
each backend client is initialized; do not assume every route uses the
user's JWT merely because the frontend sends one.

### 2. Importing games

``` mermaid
sequenceDiagram
    actor User
    participant UI as React
    participant API as Express
    participant Platform as Chess.com / Lichess
    participant DB as Supabase

    User->>UI: Connect chess account
    UI->>API: Connection request
    API->>Platform: Validate profile or complete OAuth
    Platform-->>API: Account data / authorization
    API->>DB: Persist connected account
    User->>UI: Sync games
    UI->>API: Sync request
    API->>Platform: Retrieve archives or NDJSON stream
    Platform-->>API: Games and metadata
    API->>API: Parse and deduplicate
    API->>DB: Save imported games
    API-->>UI: Sync summary
```

### 3. Game analysis

``` mermaid
sequenceDiagram
    participant UI as React
    participant Chess as chess.js
    participant Engine as Stockfish Worker
    participant API as Express
    participant DB as Supabase

    UI->>Chess: Load PGN and replay moves
    Chess-->>UI: Position / FEN data
    loop Positions to analyze
        UI->>Engine: Analyze FEN
        Engine-->>UI: Evaluation, best move, variation
    end
    UI->>UI: Classify moves and identify critical moments
    UI->>API: Persist or retrieve analysis
    API->>DB: Store / load analysis
    DB-->>API: Analysis data
    API-->>UI: Analysis response
```

### 4. AI coaching

``` mermaid
sequenceDiagram
    actor User
    participant UI as Coach UI
    participant API as Express / Coach Service
    participant Engine as Stockfish
    participant Gemini as Gemini API
    participant DB as Supabase

    User->>UI: Ask about a position
    UI->>API: Send question and position context
    API->>Engine: Obtain engine analysis
    Engine-->>API: Evaluation and candidate lines
    API->>Gemini: Request grounded explanation
    Gemini-->>API: Natural-language response
    API->>DB: Persist conversation
    API-->>UI: Coach response
```

The exact engine execution location can differ by workflow. The
important design constraint is that Gemini's explanation should be
grounded in actual chess-engine output.

### 5. Playing against bots

1.  The player selects an opponent and side.
2.  The application initializes the game state.
3.  The player's move is validated by `chess.js`.
4.  The bot configuration determines its intended strength and style.
5.  Stockfish supplies candidate moves.
6.  The bot selects a move according to its configuration.
7.  `chess.js` validates the selected move before it changes the game
    state.
8.  The game continues until a terminal condition is reached.

The exact persistence and post-game review behavior should be checked
against the current bot implementation.

### 6. Dashboard

The frontend requests the dashboard overview. The backend aggregates the
user's account, game, analysis, insight, and training information and
returns data for the dashboard to render. Platform filters allow the
user to view all sources or an individual chess platform.

------------------------------------------------------------------------

## Database

Supabase PostgreSQL is the persistent data layer. The project history
identifies the following application tables:

  Table                    Purpose
  ------------------------ ------------------------------------------
  `profiles`               Application user profile information
  `connected_accounts`     Connected Chess.com and Lichess accounts
  `imported_games`         Imported games and associated metadata
  `game_analyses`          Stored game-analysis information
  `daily_training_tasks`   User training tasks
  `coaching_insights`      Personalized coaching insights
  `coach_chat_messages`    AI coach conversation history

Known migration files from the development history include:

-   `supabase/migrations/001_import_games.sql`
-   `supabase/migrations/005_coach_chat.sql`

This table list is a project-history inventory, not a complete SQL
schema. Column definitions, constraints, foreign keys, indexes,
triggers, and RLS policies must be read from the migrations in the
checkout being deployed.

### Conceptual relationships

``` mermaid
erDiagram
    PROFILES ||--o{ CONNECTED_ACCOUNTS : has
    PROFILES ||--o{ IMPORTED_GAMES : owns
    PROFILES ||--o{ DAILY_TRAINING_TASKS : has
    PROFILES ||--o{ COACHING_INSIGHTS : receives
    PROFILES ||--o{ COACH_CHAT_MESSAGES : has
    IMPORTED_GAMES ||--o{ GAME_ANALYSES : has
```

This is a logical overview, not a substitute for the actual foreign-key
definitions.

### Row Level Security

Row Level Security (RLS) allows PostgreSQL to restrict which rows a user
can access. User-owned records should be scoped to the authenticated
user's identity. Backend operations that use a Supabase service-role
credential bypass RLS, so those operations must enforce authorization
explicitly.

------------------------------------------------------------------------

## Backend API

The following endpoints are documented in the project development
history. Request and response payloads are intentionally not fabricated;
consult the route handlers and service types for the exact contracts.

  ------------------------------------------------------------------------------------
  Method                  Endpoint                             Purpose
  ----------------------- ------------------------------------ -----------------------
  `POST`                  `/api/engine/analyze`                Analyze a chess
                                                               position

  `POST`                  `/api/engine/best-move`              Retrieve a best-move
                                                               recommendation

  `POST`                  `/api/engine/analyze-game`           Analyze a game

  `GET`                   `/api/dashboard/overview`            Retrieve dashboard
                                                               overview data

  `POST`                  `/api/dashboard/tasks/:id/toggle`    Toggle a training task

  `GET`                   `/api/integrations/accounts`         Retrieve connected
                                                               accounts

  `POST`                  `/api/integrations/sync-all`         Synchronize connected
                                                               chess accounts

  `GET`                   `/api/coach/history`                 Retrieve coach
                                                               conversation history

  `POST`                  `/api/coach/chat`                    Send a message to the
                                                               AI coach

  `DELETE`                `/api/coach/history`                 Clear coach
                                                               conversation history

  `GET`                   `/api/games/imported/:id/analysis`   Retrieve stored
                                                               analysis for an
                                                               imported game
  ------------------------------------------------------------------------------------

Other account-connection, OAuth callback, import, and game-library
routes may also exist. The route files are the source of truth for the
complete API surface.

------------------------------------------------------------------------

## Project structure

The following is a conceptual guide to the main areas of the
application. File names and directory contents can evolve during
development.

``` text
Think-64/
├── src/
│   ├── components/       # Reusable interface and feature components
│   ├── pages/            # Application pages
│   ├── services/         # Frontend API/service integrations
│   ├── context/          # Shared React state, including authentication
│   ├── lib/              # Shared utilities and client setup
│   └── assets/           # Images, bot portraits, and visual assets
│
├── server.ts             # Backend/development server entry point
├── server/
│   ├── routes/           # Express API routes
│   ├── services/         # Backend business logic
│   └── middleware/       # Request/authentication middleware
│
├── supabase/
│   └── migrations/       # SQL schema and policy migrations
│
├── public/               # Public static assets
├── package.json          # Dependencies and scripts
├── vite.config.ts        # Vite configuration
└── README.md
```

Use the actual repository tree when navigating the project; this diagram
describes the major architectural areas rather than guaranteeing every
listed directory exists in every branch.

------------------------------------------------------------------------

## Setup

### Prerequisites

-   Node.js compatible with the project's dependencies.
-   npm (or the package manager indicated by the lockfile).
-   Git.
-   A Supabase project for authentication and database features.
-   A Google Gemini API key for AI coaching.
-   A Lichess OAuth application for Lichess account connections.

Chess.com public API access is used for the Chess.com integration. Check
the current integration implementation for any additional requirements.

### Clone and install

``` bash
git clone <repository-url>
cd Think-64
npm install
```

### Supabase setup

1.  Create a Supabase project.
2.  Configure the authentication providers used by the application.
3.  Apply the SQL migrations in `supabase/migrations/` in the intended
    order.
4.  Configure the project URL and public client key.
5.  Configure backend credentials only in the server environment.
6.  Review the database's RLS policies before using real user data.

### Lichess setup

1.  Register an OAuth application with Lichess.
2.  Configure the callback URL to match the application's actual
    callback route and local/production URL.
3.  Add the required OAuth configuration to the backend environment.
4.  Test account connection, game import, disconnection, and token
    revocation.

------------------------------------------------------------------------

## Environment configuration

Create a local `.env` file and populate it using the variable names
referenced by the application. The following is a **template of
configuration categories**, not a guarantee that every variable name is
identical in every branch:

``` env
# Frontend / Vite
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=

# Backend-only credentials
SUPABASE_SERVICE_ROLE_KEY=
GEMINI_API_KEY=

# Lichess OAuth configuration, if required by the current implementation
LICHESS_CLIENT_ID=
LICHESS_CLIENT_SECRET=

# Application URL
APP_URL=
```

Check the actual references to `process.env` and `import.meta.env`
before using this template.

**Credential safety** - Never commit `.env` files. - Never expose the
Supabase service-role key in a `VITE_` variable. - Keep Gemini
credentials on the backend. - Keep private OAuth tokens on the
backend. - The Supabase public/anon key is designed for client use, but
database access must be protected by correctly configured RLS and
backend authorization.

------------------------------------------------------------------------

## Running locally

The development command used during project development is:

``` bash
npm run dev
```

The project has used a `tsx watch`-based server entry point during
development. Check the current `package.json` scripts to confirm whether
one command starts both the backend and Vite or whether separate
processes are required.

Build using the script defined in the package manifest, commonly:

``` bash
npm run build
```

Use the repository's actual scripts for type-checking, linting, testing,
and production startup. Do not assume a script exists if it is not
defined in `package.json`.

------------------------------------------------------------------------

## Security and performance

### Security principles

-   Authenticate user requests before accessing private user data.
-   Apply RLS to user-owned database records.
-   Keep service-role credentials, Gemini keys, and private OAuth tokens
    on the backend.
-   Validate incoming API data.
-   Do not assume that sending a JWT from the frontend automatically
    means every database query is executed under that user's identity.
-   When a backend route uses a service-role client, it must enforce
    ownership and authorization explicitly.

### Performance principles

-   Run expensive Stockfish work in a Web Worker where the client-side
    engine is used.
-   Queue engine requests to manage engine execution.
-   Reuse persisted/cached game analysis where appropriate.
-   Stream Lichess exports rather than requiring the entire export to be
    loaded into memory.
-   Paginate game-library results.
-   Avoid unnecessary dashboard and integration requests.

These are the architectural approaches used or intended in the project.
Review the current code before treating every item as a verified
production guarantee.

------------------------------------------------------------------------

## Development status and roadmap

The project has developed substantial functionality across the
chessboard, engine analysis, account integrations, dashboard, AI coach,
and bot experiences. Useful areas for continued work and release
validation include:

-   Verify Google OAuth end-to-end in the deployed environment.
-   Test Lichess and Chess.com account synchronization with real
    accounts.
-   Validate database migrations and RLS policies against the deployed
    Supabase project.
-   Calibrate bot playing strengths with repeatable match testing.
-   Verify bot-game persistence and post-game review.
-   Finish and test custom-position editing in Tactical Lab.
-   Expand automated tests for chess rules, analysis, integrations, and
    authentication.
-   Add deployment documentation and production monitoring.
-   Add real screenshots and a short product walkthrough.

Bot Elo values are targets, not guaranteed ratings. Analysis accuracy is
an application metric, not an exact reproduction of another platform's
proprietary formula.

------------------------------------------------------------------------

## Contributing

Contributions are welcome.

1.  Fork the repository.
2.  Create a focused feature branch.
3.  Follow the existing code structure and conventions.
4.  Keep chess legality, engine calculations, and AI explanations in
    their intended layers.
5.  Test the change and run the available build/type-check scripts.
6.  Open a pull request with a clear description and testing notes.

Do not commit credentials, tokens, `.env` files, or user data. For large
architectural changes, discuss the approach before introducing duplicate
services or replacing existing infrastructure.

------------------------------------------------------------------------

## License

No license is declared in this document. Add a repository `LICENSE` file
and update this section before presenting the project as open source.
Without a license, others do not automatically receive permission to
reuse, modify, or distribute the code.

------------------------------------------------------------------------

## Acknowledgements

-   [Stockfish](https://stockfishchess.org/) --- chess engine.
-   [chess.js](https://github.com/jhlywa/chess.js) --- chess rules and
    game-state library.
-   [Supabase](https://supabase.com/) --- authentication and database
    platform.
-   [Google Gemini](https://ai.google.dev/) --- generative AI platform.
-   [Chess.com](https://www.chess.com/) --- chess platform and public
    API.
-   [Lichess](https://lichess.org/) --- chess platform and API.
-   [Tailwind CSS](https://tailwindcss.com/) --- styling.
-   [Radix UI](https://www.radix-ui.com/) --- accessible UI primitives.
-   [Framer Motion](https://www.framer.com/motion/) --- animation.
-   [Recharts](https://recharts.org/) --- charts and visualizations.

------------------------------------------------------------------------

**Think-64 / Grandmaster AI**\
*Understand the move. Learn the reason. Become a stronger player.*
