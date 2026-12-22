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
</p>

Interactive slide deck about train delays in Belgium. A Rust API reads the exported delay and weather data from S3, and a React page lets you filter it, click through it and draw your own charts.

This is the website part (Category 3, option 3) of the Data Engineering project. The pipeline that collects and cleans the data is in the [parent folder](../README.md).

## <img src="https://api.iconify.design/octicon/people-24.svg?color=%232F81F7" width="22" height="22" alt="Team"> Author

| Name              | Course                                  |
| :---------------- | :-------------------------------------- |
| Denys Herasymchuk | 3ACS Data Engineering, Thomas More      |

## <img src="https://api.iconify.design/octicon/rocket-24.svg?color=%232F81F7" width="22" height="22" alt="Rocket"> Getting started

You need:

- Rust (stable) with Cargo, installed through [rustup](https://rustup.rs)
- Node.js 24.x with [pnpm](https://pnpm.io)
- AWS credentials for the Learner Lab in `~/.aws/credentials`, and the name of the data bucket (`de-lake-<account>-us-east-1`)

Run commands from this folder unless stated otherwise.

### 🖥️ Backend

```sh
cd backend
export AWS_DEFAULT_REGION=us-east-1
export BUCKET=de-lake-<account>-us-east-1
cargo run
```

- Runs on `http://127.0.0.1:3000`
- Health check: `/api/health`
- `BUCKET` is required, or the API won't start.
- The API reads the newest file in `export/<name>/` of that bucket. The `db_export` Lambda writes those files, so the pipeline must have run at least once.

### 🎨 Frontend

```sh
cd frontend
cp -n .env.example .env
pnpm install
pnpm dev
```

Open `http://127.0.0.1:5173/`. With the backend running, every slide fills with data. Without it, each chart says `Could not load: Failed to fetch` instead of staying blank.

### Starting again after a restart

Learner Lab credentials stop working when the lab stops, and a running API keeps the old ones. After you start the lab again:

```sh
# 1. Paste the new AWS CLI credentials into ~/.aws/credentials

# 2. Restart the API (Ctrl+C the old one first)
cd backend
export AWS_DEFAULT_REGION=us-east-1
export BUCKET=de-lake-<account>-us-east-1
cargo run

# 3. Frontend, in another terminal
cd frontend
pnpm dev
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
website/
├── backend/             Rust API (axum), runs locally or as a Lambda
│   ├── Cargo.toml
│   └── src/main.rs
└── frontend/            React page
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

## <img src="https://api.iconify.design/octicon/rocket-24.svg?color=%232F81F7" width="22" height="22" alt="Deploy"> Deploying to AWS

Not deployed yet. The page runs on localhost. The plan is a Lambda with a Function URL for the API (the same binary starts as a Lambda when `AWS_LAMBDA_RUNTIME_API` is set) and a separate public S3 bucket for the built page, with `VITE_API_URL` pointing at the Function URL. The data bucket stays private. Those two scripts are not written.

Known limits:

- CORS allows any origin for `GET` only, which is fine for public read-only data and should be restricted to the website origin once it has one.
- The map outline is hand drawn from about 50 points, good enough to place stations but not to measure distances.
- The data covers a few days, and it only has the hours the Learner Lab was running.

## <img src="https://api.iconify.design/octicon/book-24.svg?color=%232F81F7" width="22" height="22" alt="Book"> Documentation

| Read this | For |
| :-------- | :-- |
| [Build folder README](../README.md) | Scripts that build the pipeline, in run order |
| [Medium build guide](../../MEDIUM-BUILD-GUIDE.md) | The architecture, the AWS steps and what each one checks |
| [Architecture diagram](../../architecture-medium.excalidraw) | Data flow from the three sources to S3, MySQL and Athena |

<a href="https://thomasmore.instructure.com/courses/56182"><img src="https://img.shields.io/badge/TM%20Course-Canvas-E13F29?style=for-the-badge&logo=instructure&logoColor=white" alt="TM Course"></a>
