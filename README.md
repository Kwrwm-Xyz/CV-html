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

## Interest blogs

Each interest on the Interests page (`hobbies.html`) has its own blog page (`interest.html?i=<slug>`),
and each post has its own page (`post.html?id=<id>`). Posts are stored in MongoDB.

To write a post, open `write.html` (it is not linked from the menu), unlock it with your `ADMIN_KEY`,
pick an interest, write, add photos/videos or YouTube links, and press Publish. You can also edit and delete posts there.

Photos and videos are uploaded straight from the browser to **Cloudinary** (free plan): the API only signs
the upload (`POST /api/posts/upload-url`). Photos are resized in the browser first and served in the best
format for each browser. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` (or one `CLOUDINARY_URL`) in `.env` / Render to turn uploads on. Free plan limits:
10 MB per photo, 100 MB per video.

| Method | Endpoint                 | Description                                   |
|--------|--------------------------|-----------------------------------------------|
| GET    | `/api/posts`             | List posts (`?topic=`, `?before=`, `?limit=`) |
| GET    | `/api/posts/counts`      | Number of posts per interest                  |
| GET    | `/api/posts/:id`         | One post                                      |
| POST   | `/api/posts`             | Publish (admin)                               |
| PUT    | `/api/posts/:id`         | Edit (admin)                                  |
| DELETE | `/api/posts/:id`         | Delete with its photos/videos (admin)         |
| POST   | `/api/posts/upload-url`  | Signed upload for a photo/video (admin)       |

The interest list lives in `config/interests.js` (server) and `public/js/blog.js` (website); keep the slugs the same.
