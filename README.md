# CV Website – Kwrwmsat Basumatary

A professional, responsive CV website with a Node.js/Express back end. Messages sent from the contact form are saved in MongoDB.

## Project structure

```
public/          Website (HTML, CSS, JS, images)
config/db.js     MongoDB connection (reads .env)
models/          Mongoose models
routes/          API routes
server.js        Express server
.env             Your private settings (not committed)
.env.example     Template for .env
```

## Setup

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and set `MONGODB_URI` (a local MongoDB or a MongoDB Atlas connection string).
3. Start the server: `npm start` (or `npm run dev` to restart automatically on changes)
4. Open http://localhost:5000

## API

| Method | Endpoint       | Description                                          |
|--------|----------------|------------------------------------------------------|
| POST   | `/api/contact` | Save a contact message                               |
| GET    | `/api/contact` | List messages (send header `x-admin-key: ADMIN_KEY`) |
| GET    | `/api/health`  | Server and database status                           |

## Live site

The static website (everything in `public/`) is published with GitHub Pages:
https://kwrwm-xyz.github.io/kwrwm-cv/

GitHub Pages only serves static files, so the contact form needs the Node.js server
hosted elsewhere (for example Render) with a MongoDB Atlas database.

## Downloadable CV (PDF)

The "Download CV (PDF)" button serves `public/Kwrwmsat-Basumatary-CV.pdf`, which is generated
from `public/cv.html` (a one-page A4 layout). After editing `cv.html`, rebuild the PDF with:

```
npm run build:cv
```
