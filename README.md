# Smart Civic Complaint System MVP

A fully functional civic complaint platform built with plain HTML, CSS, and JavaScript.  
The app supports complaint posting, social-style feed, voting, reporting, status tracking, and admin moderation with localStorage persistence.

## Features

- Signup/login/logout with a seeded admin account
- Complaint posting with:
  - Title
  - Description
  - Category
  - Location
  - Image upload
  - Automatic timestamp
- Feed cards with:
  - Complaint image
  - Metadata
  - Upvote/downvote buttons
  - Report button
  - Status badge
- Duplicate vote prevention (per user per complaint)
- Basic abuse prevention:
  - Post rate limiting (3 posts per hour per user)
  - Single report per user per complaint
- Admin dashboard:
  - Update complaint status
  - Delete complaint
- Priority sorting using upvotes + recency
- Responsive, styled UI

## Demo Admin Credentials

- Username: `admin`
- Password: `admin123`

## 1) How To Install Dependencies

No install is required for this MVP because it uses plain HTML/CSS/JavaScript and browser localStorage.

Optional static server (recommended):

```bash
npm install -g serve
```

or use one-time command:

```bash
npx serve .
```

## 2) How To Run The Project

### Option A: VS Code / Cursor Live Server

1. Open `index.html`
2. Run "Open with Live Server"

### Option B: Command line

From the project root:

```bash
npx serve .
```

Then open the displayed local URL (for example `http://localhost:3000`).

## 3) Where CSS Is Defined

All styles are defined in:

- `styles.css`

## 4) How CSS Is Connected To Components/UI

CSS is connected through the stylesheet link in:

- `index.html`

Using:

```html
<link rel="stylesheet" href="styles.css" />
```

The JavaScript (`app.js`) renders and updates UI elements that use these CSS classes.

## 5) Command That Ensures Styles Are Applied

Run from project root:

```bash
npx serve .
```

Serving over a local HTTP server ensures the browser loads all static assets consistently, including `styles.css`.

## Project Structure

```text
project/
├── index.html
├── styles.css
├── app.js
└── README.md
```
