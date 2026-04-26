const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const app = express();
const PORT = 3000;
const DB_FILE = path.join(__dirname, "data", "db.json");

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "frontend")));

function readDb() {
  return JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
}

function writeDb(data) {
  fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
}

function publicUser(user) {
  return {
    userId: user.userId,
    name: user.name,
    email: user.email
  };
}

function chooseLevel(score) {
  if (score < 40) {
    return "Easy";
  }

  if (score <= 70) {
    return "Medium";
  }

  return "Hard";
}

function recommendWithJavascript(activity, contents) {
  if (activity.length === 0) {
    return contents.filter((item) => item.difficulty === "Easy").slice(0, 3);
  }

  const latest = activity[activity.length - 1];
  const wantedLevel = chooseLevel(latest.quizScore || 0);
  const completedIds = new Set(activity.map((item) => item.contentId));
  const lastContent = contents.find((item) => item.contentId === latest.contentId);
  const topic = lastContent ? lastContent.topic : null;

  let result = contents.filter((item) => {
    const sameTopic = topic === null || item.topic === topic;
    const notCompleted = !completedIds.has(item.contentId);
    const goodLevel = item.difficulty === wantedLevel;
    return sameTopic && notCompleted && goodLevel;
  });

  if (result.length === 0) {
    result = contents.filter((item) => {
      return item.difficulty === wantedLevel && !completedIds.has(item.contentId);
    });
  }

  if (result.length === 0) {
    result = contents.filter((item) => !completedIds.has(item.contentId));
  }

  return result.slice(0, 5);
}

function recommendWithPython(activity, contents) {
  const args = [
    path.join(__dirname, "ai_recommend.py"),
    JSON.stringify(activity),
    JSON.stringify(contents)
  ];

  const pythonResult = spawnSync("python", args);
  if (!pythonResult.error && pythonResult.status === 0) {
    return JSON.parse(pythonResult.stdout.toString().trim());
  }

  const pyResult = spawnSync("py", args);
  if (!pyResult.error && pyResult.status === 0) {
    return JSON.parse(pyResult.stdout.toString().trim());
  }

  return recommendWithJavascript(activity, contents);
}

app.post("/register", (req, res) => {
  const { name, email, password } = req.body;
  const db = readDb();

  if (!name || !email || !password) {
    return res.status(400).json({ message: "All fields are required" });
  }

  const alreadyExists = db.users.find((user) => user.email === email);
  if (alreadyExists) {
    return res.status(400).json({ message: "Email already registered" });
  }

  const user = {
    userId: "u" + Date.now(),
    name,
    email,
    password
  };

  db.users.push(user);
  writeDb(db);

  res.json({ message: "Registration successful", user: publicUser(user) });
});

app.post("/login", (req, res) => {
  const { email, password } = req.body;
  const db = readDb();

  const user = db.users.find(
    (item) => item.email === email && item.password === password
  );

  if (!user) {
    return res.status(401).json({ message: "Invalid email or password" });
  }

  res.json({ message: "Login successful", user: publicUser(user) });
});

app.get("/get-content", (req, res) => {
  const db = readDb();
  res.json(db.learningContent);
});

app.post("/submit-quiz", (req, res) => {
  const { userId, contentId, timeSpent, quizScore, correctAnswers, totalQuestions } = req.body;
  const db = readDb();

  if (!userId || !contentId) {
    return res.status(400).json({ message: "User and content are required" });
  }

  const activity = {
    userId,
    contentId,
    timeSpent: Number(timeSpent),
    quizScore: Number(quizScore),
    correctAnswers: Number(correctAnswers),
    totalQuestions: Number(totalQuestions),
    date: new Date().toISOString()
  };

  db.userActivity.push(activity);
  writeDb(db);

  res.json({ message: "Quiz submitted", activity });
});

app.get("/get-recommendations/:userId", (req, res) => {
  const db = readDb();
  const userId = req.params.userId;
  const activity = db.userActivity.filter((item) => item.userId === userId);
  const recommendations = recommendWithPython(activity, db.learningContent);

  res.json({
    userId,
    learningDataCount: activity.length,
    recommendations
  });
});

app.get("/progress/:userId", (req, res) => {
  const db = readDb();
  const userId = req.params.userId;
  const completedIds = new Set(
    db.userActivity
      .filter((item) => item.userId === userId)
      .map((item) => item.contentId)
  );

  res.json({
    completed: completedIds.size,
    total: db.learningContent.length
  });
});

app.get("/student-report/:userId", (req, res) => {
  const db = readDb();
  const userId = req.params.userId;
  const activity = db.userActivity.filter((item) => item.userId === userId);
  const completedIds = new Set(activity.map((item) => item.contentId));

  const totalScore = activity.reduce((sum, item) => sum + item.quizScore, 0);
  const totalTime = activity.reduce((sum, item) => sum + item.timeSpent, 0);
  const totalCorrect = activity.reduce((sum, item) => sum + (item.correctAnswers || 0), 0);
  const totalQuestions = activity.reduce((sum, item) => sum + (item.totalQuestions || 0), 0);
  const averageScore = activity.length === 0 ? 0 : Math.round(totalScore / activity.length);
  const averageTime = activity.length === 0 ? 0 : Math.round(totalTime / activity.length);

  let level = "New Student";
  if (averageScore > 0 && averageScore < 40) {
    level = "Beginner";
  } else if (averageScore <= 70 && averageScore > 0) {
    level = "Intermediate";
  } else if (averageScore > 70) {
    level = "Advanced";
  }

  res.json({
    completedTopics: completedIds.size,
    totalTopics: db.learningContent.length,
    testsGiven: activity.length,
    averageScore,
    averageTime,
    totalCorrect,
    totalQuestions,
    level
  });
});

app.listen(PORT, () => {
  console.log(`QuickLearn AI running at http://localhost:${PORT}`);
});
