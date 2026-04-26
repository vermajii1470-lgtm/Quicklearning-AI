# QuickLearn AI

QuickLearn AI is a simple college project for micro-learning recommendations.

The project tracks student quiz performance and recommends small learning content using simple AI rule logic.

## Modules

1. User Authentication
2. Student Dashboard
3. Learning Content
4. Quiz and Activity Tracking
5. AI Recommendation Engine

## Tech Used

- Frontend: HTML, CSS, JavaScript
- Backend: Node.js, Express
- AI Logic: Python
- Database: JSON file for simple demo

MongoDB can be added later by replacing the JSON file with MongoDB collections.

## How to Run

Install dependencies:

```bash
npm install
```

Start project:

```bash
npm start
```

Open:

```text
http://localhost:3000
```

## Demo Login

```text
Email: demo@gmail.com
Password: 123456
```

## API Routes

- `POST /register`
- `POST /login`
- `GET /get-content`
- `POST /submit-quiz`
- `GET /get-recommendations/:userId`
- `GET /progress/:userId`

## AI Logic

The Python file checks latest quiz score:

- Score below 40: Easy content
- Score 40 to 70: Medium content
- Score above 70: Hard content

This is rule-based AI, which is simple and easy to explain in a college demo.
