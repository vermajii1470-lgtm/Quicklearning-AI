let currentUser = null;
let allContent = [];
let quizStartTime = null;

async function api(url, method = "GET", body = null) {
  const options = {
    method,
    headers: { "Content-Type": "application/json" }
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  const response = await fetch(url, options);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.message || "Something went wrong");
  }

  return data;
}

function getAuthData() {
  return {
    name: document.getElementById("name").value,
    email: document.getElementById("email").value,
    password: document.getElementById("password").value
  };
}

async function register() {
  try {
    const data = await api("/register", "POST", getAuthData());
    setUser(data.user);
    document.getElementById("authMessage").innerText = data.message;
  } catch (error) {
    document.getElementById("authMessage").innerText = error.message;
  }
}

async function login() {
  try {
    const { email, password } = getAuthData();
    const data = await api("/login", "POST", { email, password });
    setUser(data.user);
    document.getElementById("authMessage").innerText = data.message;
  } catch (error) {
    document.getElementById("authMessage").innerText = error.message;
  }
}

async function setUser(user) {
  currentUser = user;
  document.getElementById("authSection").classList.add("hidden");
  document.getElementById("topNav").classList.remove("hidden");
  document.getElementById("dashboardSection").classList.remove("hidden");
  document.getElementById("learningSection").classList.add("hidden");
  document.getElementById("welcomeText").innerText = "Welcome, " + user.name;

  await loadContent();
  await loadProgress();
  await loadReport();
  await loadRecommendations();
  showDashboard();
}

function showDashboard() {
  document.getElementById("dashboardSection").classList.remove("hidden");
  document.getElementById("learningSection").classList.add("hidden");
  document.getElementById("dashboardBtn").classList.add("active");
  document.getElementById("learningBtn").classList.remove("active");
}

function showLearning() {
  document.getElementById("dashboardSection").classList.add("hidden");
  document.getElementById("learningSection").classList.remove("hidden");
  document.getElementById("dashboardBtn").classList.remove("active");
  document.getElementById("learningBtn").classList.add("active");
  document.getElementById("learningSection").scrollIntoView({ behavior: "smooth" });
}

async function loadContent() {
  allContent = await api("/get-content");
  const select = document.getElementById("contentSelect");
  select.innerHTML = "";

  allContent.forEach((item) => {
    const option = document.createElement("option");
    option.value = item.contentId;
    option.innerText = item.topic + " - " + item.title;
    select.appendChild(option);
  });

  showContent();
}

function showContent() {
  const contentId = document.getElementById("contentSelect").value;
  const item = allContent.find((content) => content.contentId === contentId);

  if (!item) {
    return;
  }

  const videoHtml = item.videoUrl
    ? `
      <iframe
        class="video-player"
        src="${item.videoUrl}"
        title="${item.title}"
        allowfullscreen>
      </iframe>
    `
    : "";
  const questions = item.questions || [];
  const quizHtml = questions
    .map((quiz, index) => {
      const options = quiz.options
        .map((option) => {
          return `
            <label class="option-line">
              <input type="radio" name="question${index}" value="${option}">
              <span>${option}</span>
            </label>
          `;
        })
        .join("");

      return `
        <div class="quiz-question">
          <p><b>${index + 1}. ${quiz.question}</b></p>
          ${options}
        </div>
      `;
    })
    .join("");

  document.getElementById("contentBox").innerHTML = `
    <div class="learning-grid">
      <div class="content-card video-section">
        <div class="tag-row">
          <span class="tag">${item.type}</span>
          <span class="tag">${item.difficulty}</span>
          <span class="tag">${item.duration} min</span>
        </div>
        <h3>${item.title}</h3>
        ${videoHtml}
        <p>${item.notes}</p>
      </div>

      <div class="content-card test-section">
        <h3>Test Section</h3>
        <p>Answer all 5 questions and submit the test.</p>
        <p id="timeInfo">Timer started now.</p>
        ${quizHtml}
        <button onclick="submitQuiz()">Submit Quiz</button>
        <p id="quizMessage"></p>
      </div>
    </div>
  `;
  quizStartTime = Date.now();
}

async function submitQuiz() {
  const contentId = document.getElementById("contentSelect").value;
  const item = allContent.find((content) => content.contentId === contentId);
  const questions = item.questions || [];
  let correctAnswers = 0;

  questions.forEach((quiz, index) => {
    const selected = document.querySelector(`input[name="question${index}"]:checked`);
    if (selected && selected.value === quiz.answer) {
      correctAnswers++;
    }
  });

  const totalQuestions = questions.length;
  const quizScore = totalQuestions === 0 ? 0 : Math.round((correctAnswers / totalQuestions) * 100);
  const timeSpent = Math.max(1, Math.round((Date.now() - quizStartTime) / 60000));

  try {
    await api("/submit-quiz", "POST", {
      userId: currentUser.userId,
      contentId,
      timeSpent,
      quizScore,
      correctAnswers,
      totalQuestions
    });

    document.getElementById("quizMessage").innerText =
      "Quiz submitted. Correct: " + correctAnswers + "/" + totalQuestions +
      " | Score: " + quizScore + "% | Time: " + timeSpent + " min";

    await loadProgress();
    await loadReport();
    await loadRecommendations();
  } catch (error) {
    document.getElementById("quizMessage").innerText = error.message;
  }
}

async function loadReport() {
  const data = await api("/student-report/" + currentUser.userId);
  const box = document.getElementById("studentReport");

  box.innerHTML = `
    <div class="report-box">
      <span>Completed</span>
      <b>${data.completedTopics}/${data.totalTopics}</b>
    </div>
    <div class="report-box">
      <span>Tests Given</span>
      <b>${data.testsGiven}</b>
    </div>
    <div class="report-box">
      <span>Average Score</span>
      <b>${data.averageScore}%</b>
    </div>
    <div class="report-box">
      <span>Correct Answers</span>
      <b>${data.totalCorrect}/${data.totalQuestions}</b>
    </div>
    <div class="report-box">
      <span>Avg Time</span>
      <b>${data.averageTime} min</b>
    </div>
    <div class="report-box">
      <span>Level</span>
      <b>${data.level}</b>
    </div>
  `;
}

async function loadProgress() {
  const data = await api("/progress/" + currentUser.userId);
  const percent = data.total === 0 ? 0 : Math.round((data.completed / data.total) * 100);

  document.getElementById("progressBar").style.width = percent + "%";
  document.getElementById("progressText").innerText =
    data.completed + " of " + data.total + " topics completed";
}

async function loadRecommendations() {
  const data = await api("/get-recommendations/" + currentUser.userId);
  const box = document.getElementById("recommendations");

  if (data.recommendations.length === 0) {
    box.innerHTML = "<p>No new recommendation found.</p>";
    return;
  }

  box.innerHTML = data.recommendations
    .map((item) => {
      return `
        <div class="content-card">
          <div class="tag-row">
            <span class="tag">${item.difficulty}</span>
            <span class="tag">${item.type}</span>
            <span class="tag">5 Questions</span>
          </div>
          <h3>${item.title}</h3>
          <p>${item.topic}</p>
          <button onclick="openLearning('${item.contentId}')">Start Learning</button>
        </div>
      `;
    })
    .join("");
}

function openLearning(contentId) {
  document.getElementById("contentSelect").value = contentId;
  showContent();
  showLearning();
}
