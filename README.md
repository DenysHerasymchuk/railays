<p align="center">
  <img src="docs/logo.png" alt="Mascot: a baby rain cloud peeking out of a corner" width="240">
</p>

<h1 align="center">railays</h1>

<p align="center">
  <img src="https://img.shields.io/badge/Rust-stable-000000?logo=rust&logoColor=white" alt="Rust">
  <img src="https://img.shields.io/badge/axum-0.8-000000?logo=rust&logoColor=white" alt="axum 0.8">
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black" alt="React 19">
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white" alt="Vite 7">
  <br>
  <img src="https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss&logoColor=white" alt="Tailwind CSS 4">
  <img src="https://img.shields.io/badge/Recharts-3-22B5BF" alt="Recharts 3">
  <img src="https://img.shields.io/badge/Amazon%20S3-569A31?logo=amazons3&logoColor=white" alt="Amazon S3">
  <img src="https://img.shields.io/badge/AWS%20Lambda-FF9900?logo=awslambda&logoColor=white" alt="AWS Lambda">
  <img src="https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=white" alt="Docker">
</p>

Interactive slide deck about train delays in Belgium. A Rust API reads the exported delay and weather data from S3, and a React page lets you filter it, click through it and draw your own charts.

## <img src="https://api.iconify.design/octicon/rocket-24.svg?color=%232F81F7" width="22" height="22" alt="Rocket"> Getting started

You need:

- Docker with Compose, or Rust (stable) and Node.js 24.x with [pnpm](https://pnpm.io) to run the parts yourself
- AWS credentials in `~/.aws/credentials` that can read the data bucket, and the bucket name (`de-lake-<account>-us-east-1`)

Run commands from this folder unless stated otherwise.

### 🐳 With Docker

```sh
cp -n .env.example .env     # then set BUCKET in .env
docker compose up --build
```

- Page: `http://127.0.0.1:8080`
- API: `http://127.0.0.1:3000`, health check at `/api/health`
- The first build compiles the Rust API and takes a few minutes. It uses two build jobs to stay light on memory.
- The container reads your `~/.aws` folder read only. The data bucket stays private.
- On Fedora and other SELinux systems, Compose turns off the SELinux label for the API container so it can read `~/.aws`.
- Stop with `docker compose down`.

### 🖥️ Without Docker

Backend:

```sh
cd backend
export AWS_DEFAULT_REGION=us-east-1
export BUCKET=de-lake-<account>-us-east-1
cargo run
```

- Runs on `http://127.0.0.1:3000`. Set `BIND_ADDR` to listen somewhere else.
- `BUCKET` is required, or the API won't start.
- The API reads the newest file in `export/<name>/` of that bucket, so the pipeline must have run at least once.

Frontend, in a second terminal:

```sh
cd frontend
cp -n .env.example .env
pnpm install
pnpm dev
```

Open `http://127.0.0.1:5173/`. With the backend running, every slide fills with data. Without it, each chart says `Could not load: Failed to fetch` instead of staying blank.

### Starting again after a restart

Temporary AWS session credentials expire, and a running API keeps the ones it started with. After you refresh `~/.aws/credentials`, restart the API:

```sh
docker compose restart backend     # with Docker
# without Docker: stop cargo run with Ctrl+C and start it again
```

If the page shows an HTTP 500 error, the credentials are the first thing to check.

### 🧪 Tests and build

```sh
cd backend
cargo test

cd ../frontend
pnpm exec tsc --noEmit
pnpm test
pnpm build
```

The backend tests cover the percentile and statistics helpers, grouping by hour, the rain join and the departure join. The frontend tests cover the story texts, filters, URL state, aggregations, histogram bins and the scatter data. None of them need AWS.

## <img src="https://api.iconify.design/octicon/graph-24.svg?color=%232F81F7" width="22" height="22" alt="Graph"> What the page does

The API sends one row per departure. The browser filters and aggregates those rows, so every chart reacts to the same filters.

- **Filter bar** at the top of every slide: day, station, train type, hour range, weather (all, dry, rainy) and what counts as late (1, 3 or 5 minutes). The counter shows how many departures are in view, and each active filter is a chip you can remove.
- **Click to select.** Clicking a bar, heatmap cell, scatter dot or map station toggles the same filters. The clicked chart keeps all its marks and dims the unselected ones.
- **Controls on each chart.** Bin size and log axis on the distribution, metric on the hour and train type charts, x axis on the weather scatter, free row and column choice on the heatmap.
- **Compare with all.** The title numbers and the cumulative curve show the filtered selection next to all departures.
- **Share and export.** Filters are written to the URL (`?hours=16&late=3`). Each chart has a table view and a CSV download.
- **Honest statistics.** Delays are right skewed, so the median and 90th percentile sit next to the mean. Groups under 10 departures are faded, and heatmap cells under 5 are hatched.

| Slide | Chart |
| :---- | :---- |
| Title | Summary numbers with the all-departures comparison |
| Distribution | Histogram with median and 90th percentile lines, plus a cumulative curve |
| Time of day | Bars per hour with the median as a dot |
| Train type | Horizontal bars per train type |
| Weather | Scatter of rain, wind or temperature against delay, with a trend line |
| Map | Belgium with one circle per station, sized by departures |
| Over time | Lines per day with a 90th percentile band |
| Stations | Heatmap of any two dimensions |
| Explore | Your own chart: any dimension, measure and chart type |
| Pipeline | The data flow behind the numbers |

## <img src="https://api.iconify.design/octicon/server-24.svg?color=%232F81F7" width="22" height="22" alt="Server"> API

All endpoints are `GET`, return JSON and send `Cache-Control: public, max-age=60`.

| Endpoint | Returns |
| :------- | :------ |
| `/api/health` | `ok` |
| `/api/departures` | One row per departure with station, coordinates, train type, delay, cancellation, occupancy and the weather of that hour. The page uses only this one. |
| `/api/summary` | Count, mean, median, 90th and 95th percentile, maximum, on-time and late shares |
| `/api/delay-by-hour` | Statistics per scheduled hour |
| `/api/delay-per-day` | Statistics per day |
| `/api/delay-by-type` | Statistics per train type |
| `/api/rain-vs-delay` | Mean delay per station and hour next to its precipitation |
| `/api/delay-distribution` | Histogram bins |
| `/api/delay-heatmap` | Mean delay per station and hour |

Errors are logged with the real cause and returned as a generic `internal error`, so nothing from AWS leaks to the browser.

## <img src="https://api.iconify.design/octicon/file-directory-24.svg?color=%232F81F7" width="22" height="22" alt="Folder"> Layout

```
.
├── docker-compose.yml   API on :3000, page on :8080
├── .env.example         BUCKET for Docker Compose
├── docs/
│   ├── architecture-*.png   the four architecture pictures
│   └── logo.png
├── backend/             Rust API (axum), runs locally, in Docker or as a Lambda
│   ├── Cargo.toml
│   ├── Dockerfile
│   ├── src/
│   │   ├── main.rs      starts the server (Lambda or local)
│   │   ├── lib.rs       module list
│   │   ├── config.rs    BUCKET and BIND_ADDR, read once at start
│   │   ├── error.rs     ApiError: a short message for the client, the cause in the log
│   │   ├── store.rs     the only code that reads S3
│   │   ├── rows.rs      CSV row types
│   │   ├── dto.rs       JSON types the page receives
│   │   ├── stats.rs     percentiles, histogram and other pure math, with the named thresholds
│   │   ├── join.rs      joins departures with stations, train types and weather
│   │   ├── time.rs      cuts day, hour and minute out of the CSV timestamps
│   │   └── routes/      URL paths and one file per group of endpoints
│   └── tests/api.rs     router checks that need no AWS
└── frontend/            React page
    ├── Dockerfile       builds the page and serves it with nginx
    ├── index.html
    ├── package.json
    └── src/
        ├── App.tsx      slides and shared filter state
        ├── charts.tsx   Recharts charts
        ├── map.tsx      SVG map of Belgium
        ├── ui.tsx       filter bar, menus, table view
        ├── agg.ts       aggregations done in the browser
        ├── filters.ts   filter logic and URL state
        ├── stats.ts     ECDF, Spearman correlation, trend line
        ├── story.ts     headline texts computed from the data
        └── api.ts       fetch helper
```

## <img src="https://api.iconify.design/octicon/cloud-24.svg?color=%232F81F7" width="22" height="22" alt="Cloud"> AWS

### 🏗️ Architecture

The collection, cleaning and database steps run on AWS. This repository is the last step: the API reads the CSV files in `export/` and the page draws them. The picture is split into four parts, in the order the data travels.

**Collect.** EventBridge starts the ingest Lambdas every 15 minutes. They pull iRail, De Lijn and Open-Meteo into `raw/` and park failed polls in a dead-letter queue.

<p align="center">
  <img src="docs/architecture-collect.png" alt="EventBridge starts three ingest Lambdas that copy iRail, De Lijn and Open-Meteo into the raw bucket; failed polls go to an SQS dead-letter queue" width="100%">
</p>

**Clean and curate.** `clean_data` turns the raw JSON into typed Parquet in `trusted/` and sets bad rows aside in `rejected/`. Athena joins delays and weather into `curated/`, and a Glue crawler keeps the table list up to date.

<p align="center">
  <img src="docs/architecture-clean.png" alt="clean_data writes trusted and rejected files, Athena builds curated, a Glue crawler fills the data catalog" width="100%">
</p>

**Load and serve.** Step Functions runs the daily pipeline: `load_mysql` fills RDS, `db_export` writes CSV files to `export/`, and the Rust API in this repository reads them for the React page.

<p align="center">
  <img src="docs/architecture-serve.png" alt="Step Functions starts load_mysql and db_export; curated data goes to RDS MySQL and then to export CSV files, which the Rust API serves to the React page" width="100%">
</p>

**Around the pipeline.** Local tools read the same data, and a few services watch over the whole thing.

<p align="center">
  <img src="docs/architecture-around.png" alt="MySQL Workbench, matplotlib and Neo4j on a laptop; CloudWatch, SNS, SSM, an IAM role and a security group for operations and security" width="100%">
</p>

### ☁️ Deploying

Not deployed yet. The plan is a Lambda with a Function URL for the API (the same binary starts as a Lambda when `AWS_LAMBDA_RUNTIME_API` is set) and a separate public S3 bucket for the built page, with `VITE_API_URL` pointing at the Function URL. The data bucket stays private. Those two deploy scripts are not written.

Known limits:

- CORS allows any origin for `GET` only, which is fine for public read-only data and should be restricted to the website origin once it has one.
- The map outline is hand drawn from about 50 points, good enough to place stations but not to measure distances.
- The data covers a few days, and it only has the hours the collector ran.

## <img src="https://api.iconify.design/octicon/book-24.svg?color=%232F81F7" width="22" height="22" alt="Book"> Documentation

| Read this | For |
| :-------- | :-- |
| [Architecture pictures](docs/) | Data flow from the three sources to S3, MySQL and this website |
| [API](#api) | Endpoints and what they return |
| [docker-compose.yml](docker-compose.yml) | The two services, their ports and environment |
