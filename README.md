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

## Contact form email (SMTP)

Every message saved by `POST /api/contact` is also emailed to `MAIL_TO` with Reply-To set to the visitor.
Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` and `SMTP_PASS` in `.env` (for Gmail, use a 16-character App Password).
If SMTP is not set, messages are only saved to MongoDB.

## Hosting the API (Render + MongoDB Atlas)

GitHub Pages only serves the static site, so the contact form calls the API hosted on Render
(`data-api` on the form in `public/contact.html`).

1. In MongoDB Atlas, allow network access from `0.0.0.0/0` and copy the `mongodb+srv://...` connection string.
2. On [Render](https://render.com), choose **New > Blueprint** and select this repository; `render.yaml` sets everything up.
3. Enter the secret values `MONGODB_URI` and `SMTP_PASS` when Render asks for them.
4. If the service URL is not `https://kwrwm-cv.onrender.com`, update `data-api` in `public/contact.html`.
