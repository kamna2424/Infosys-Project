let availableAssessmentTopics = [];
let selectedAssessmentTopics = [];
let activeAssessmentQuiz = null;
let assessmentBusy = false;
let assessmentTopicSearch = "";
let currentQuestionIndex = 0;
let assessmentAnswers = {};

document.addEventListener("DOMContentLoaded", loadSkillAssessmentPage);

async function loadSkillAssessmentPage() {
  const status = document.getElementById("assessment-status");
  status.innerText = "Loading your assessment details…";

  try {
    const [configResponse, statusResponse] = await Promise.all([
      fetch("/api/config"),
      fetch("/api/skill-assessment/status")
    ]);
    const config = await configResponse.json();
    const saved = await statusResponse.json();

    if (!statusResponse.ok || !saved.success) {
      status.innerText = saved.error || "Please sign in as a student to continue.";
      const generateButton = document.getElementById("generate-assessment");
      if (generateButton) generateButton.disabled = true;
      return;
    }

    availableAssessmentTopics = config.common_skills || [];
    selectedAssessmentTopics = (saved.topics || [])
      .filter(topic => availableAssessmentTopics.includes(topic))
      .slice(0, 8);
    const isQuizPage = window.location.pathname.endsWith("/quiz");
    if (!isQuizPage) renderAssessmentTopics();

    if (isQuizPage && saved.quiz && saved.quiz.questions) {
      showQuiz(saved.quiz);
      status.innerText = "Your saved assessment is ready to continue.";
    } else if (isQuizPage && saved.completed && saved.assessment) {
      status.innerText = "Your latest assessment is saved.";
      showResults(saved.assessment, null);
    } else if (isQuizPage) {
      status.innerText = "No assessment questions are waiting. Choose your skills first.";
      document.getElementById("submit-assessment").disabled = true;
    } else if (saved.completed && saved.assessment) {
      status.innerText = "Your latest assessment is saved. You can review it below or generate a new one.";
      showResults(saved.assessment, null);
    } else {
      status.innerText = "Choose the skills you want to assess, then generate your quiz.";
    }
  } catch (error) {
    console.error("Failed to load skill assessment:", error);
    status.innerText = "Unable to load the assessment. Refresh the page and try again.";
  }

  document.getElementById("generate-assessment")?.addEventListener("click", generateAssessment);
  document.getElementById("assessment-form")?.addEventListener("submit", submitAssessment);
  document.getElementById("assessment-previous")?.addEventListener("click", showPreviousQuestion);
  document.getElementById("assessment-next")?.addEventListener("click", showNextQuestion);
  document.getElementById("assessment-topics-search")?.addEventListener("input", event => {
    assessmentTopicSearch = event.target.value.trim().toLowerCase();
    renderAssessmentTopics();
  });
}

function renderAssessmentTopics() {
  const container = document.getElementById("assessment-topics");
  container.replaceChildren();

  availableAssessmentTopics
    .filter(topic => topic.toLowerCase().includes(assessmentTopicSearch))
    .forEach(topic => {
    const label = document.createElement("label");
    label.className = `flex items-center gap-2 p-2.5 rounded-xl border cursor-pointer transition-colors ${
      selectedAssessmentTopics.includes(topic)
        ? "bg-brand-500/15 border-brand-500/40 text-brand-200"
        : "bg-surface-input border-surface-border text-slate-400 hover:border-slate-700"
    }`;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = topic;
    checkbox.checked = selectedAssessmentTopics.includes(topic);
    checkbox.className = "rounded border-slate-700 text-brand-500 focus:ring-0";
    checkbox.addEventListener("change", () => {
      if (checkbox.checked && selectedAssessmentTopics.length >= 8) {
        checkbox.checked = false;
        setAssessmentStatus("Choose up to eight topics per assessment.", true);
        return;
      }
      selectedAssessmentTopics = checkbox.checked
        ? [...selectedAssessmentTopics, topic]
        : selectedAssessmentTopics.filter(item => item !== topic);
      renderAssessmentTopics();
    });

    const text = document.createElement("span");
    text.className = "text-xs font-medium";
    text.innerText = topic;
    label.append(checkbox, text);
    container.appendChild(label);
  });

  document.getElementById("assessment-topic-count").innerText =
    `${selectedAssessmentTopics.length} of 8 selected`;
}

async function generateAssessment() {
  if (assessmentBusy) return;
  if (selectedAssessmentTopics.length === 0) {
    setAssessmentStatus("Choose at least one skill to assess.", true);
    return;
  }

  setAssessmentBusy(true);
  setAssessmentStatus("Preparing questions for your selected skills. This can take a short while.");
  document.getElementById("assessment-quiz").classList.add("hidden");
  document.getElementById("assessment-results").classList.add("hidden");

  try {
    const response = await fetch("/api/skill-assessment/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topics: selectedAssessmentTopics })
    });
    const data = await response.json();
    if (!response.ok || !data.success) {
      setAssessmentStatus(data.error || "Could not generate the assessment.", true);
      return;
    }
    window.location.href = "/skill-assessment/quiz";
  } catch (error) {
    console.error("Assessment generation failed:", error);
    setAssessmentStatus("Could not reach the assessment service. Check the server and try again.", true);
  } finally {
    setAssessmentBusy(false);
  }
}

function showQuiz(quiz) {
  activeAssessmentQuiz = quiz;
  currentQuestionIndex = 0;
  assessmentAnswers = {};
  document.getElementById("assessment-results").classList.add("hidden");
  document.getElementById("assessment-quiz").classList.remove("hidden");
  document.getElementById("submit-assessment").disabled = false;
  renderCurrentQuestion();
}

function renderCurrentQuestion() {
  if (!activeAssessmentQuiz) return;
  const question = activeAssessmentQuiz.questions[currentQuestionIndex];
  const container = document.getElementById("assessment-questions");
  container.replaceChildren();

  const fieldset = document.createElement("fieldset");
  fieldset.className = "rounded-2xl border border-surface-border bg-surface-input/60 p-5 sm:p-7 space-y-5 min-h-[17rem]";

  const topic = document.createElement("p");
  topic.className = "text-[10px] uppercase tracking-wider text-teal-300 font-bold";
  topic.innerText = `${question.topic} · ${question.difficulty}`;

  const legend = document.createElement("legend");
  legend.className = "text-base sm:text-lg font-semibold leading-relaxed text-white";
  legend.innerText = question.question;

  const options = document.createElement("div");
  options.className = "space-y-2.5";
  question.options.forEach((option, optionIndex) => {
    const label = document.createElement("label");
    label.className = "flex items-start gap-3 rounded-xl border border-surface-border p-3.5 text-sm text-slate-300 hover:border-brand-500/50 hover:bg-brand-500/5 cursor-pointer transition-colors";
    const input = document.createElement("input");
    input.type = "radio";
    input.name = question.id;
    input.value = String(optionIndex);
    input.checked = assessmentAnswers[question.id] === optionIndex;
    input.className = "mt-0.5 border-slate-600 text-brand-500 focus:ring-brand-500";
    input.addEventListener("change", () => {
      assessmentAnswers[question.id] = optionIndex;
      updateAssessmentProgress();
    });
    const text = document.createElement("span");
    text.innerText = option;
    label.append(input, text);
    options.appendChild(label);
  });

  fieldset.append(topic, legend, options);
  container.appendChild(fieldset);

  const atLastQuestion = currentQuestionIndex === activeAssessmentQuiz.questions.length - 1;
  document.getElementById("assessment-previous").disabled = currentQuestionIndex === 0;
  document.getElementById("assessment-next").classList.toggle("hidden", atLastQuestion);
  document.getElementById("submit-assessment").classList.toggle("hidden", !atLastQuestion);
  updateAssessmentProgress();
}

function showPreviousQuestion() {
  if (!activeAssessmentQuiz || currentQuestionIndex <= 0) return;
  currentQuestionIndex -= 1;
  renderCurrentQuestion();
}

function showNextQuestion() {
  if (!activeAssessmentQuiz || currentQuestionIndex >= activeAssessmentQuiz.questions.length - 1) return;
  currentQuestionIndex += 1;
  renderCurrentQuestion();
}

function updateAssessmentProgress() {
  if (!activeAssessmentQuiz) return;
  const total = activeAssessmentQuiz.questions.length;
  const answered = Object.keys(assessmentAnswers).length;
  document.getElementById("assessment-progress").innerText =
    `Question ${currentQuestionIndex + 1} of ${total} · ${answered} answered`;
  document.getElementById("assessment-progress-bar").style.width =
    `${((currentQuestionIndex + 1) / total) * 100}%`;
}

async function submitAssessment(event) {
  event.preventDefault();
  if (assessmentBusy || !activeAssessmentQuiz) return;

  const unansweredIndex = activeAssessmentQuiz.questions.findIndex(
    question => !Object.hasOwn(assessmentAnswers, question.id)
  );
  if (unansweredIndex !== -1) {
    currentQuestionIndex = unansweredIndex;
    renderCurrentQuestion();
    setAssessmentStatus("Please answer this question before submitting.", true);
    return;
  }
  const answers = { ...assessmentAnswers };

  setAssessmentBusy(true);
  setAssessmentStatus("Scoring your answers and saving your results…");
  document.getElementById("submit-assessment").disabled = true;

  try {
    const response = await fetch("/api/skill-assessment/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers })
    });
    const data = await response.json();
    if (!response.ok || !data.success) {
      setAssessmentStatus(data.error || "Could not save your assessment.", true);
      document.getElementById("submit-assessment").disabled = false;
      return;
    }

    activeAssessmentQuiz = null;
    showResults(data.assessment, data.review);
    setAssessmentStatus("Assessment complete. Your results are saved to your profile.");
  } catch (error) {
    console.error("Assessment submission failed:", error);
    setAssessmentStatus("Could not save your results. Please try again.", true);
    document.getElementById("submit-assessment").disabled = false;
  } finally {
    setAssessmentBusy(false);
  }
}

function showResults(result, review) {
  const summary = document.getElementById("assessment-results-summary");
  summary.replaceChildren();

  const title = document.createElement("h2");
  title.className = "text-xl font-bold text-white";
  title.innerText = "Your skill assessment results";
  const score = document.createElement("p");
  score.className = "mt-2 text-sm text-slate-300";
  score.innerText = `Overall score: ${result.score_percent}% (${result.correct_answers} of ${result.total_questions} correct)`;
  summary.append(title, score);

  const areaContainer = document.getElementById("assessment-area-results");
  areaContainer.replaceChildren();
  (result.areas || []).forEach(area => {
    const card = document.createElement("article");
    card.className = "rounded-xl border border-surface-border bg-surface-input p-4";
    const name = document.createElement("h3");
    name.className = "font-bold text-white";
    name.innerText = area.topic;
    const detail = document.createElement("p");
    detail.className = "mt-1 text-xs text-slate-300";
    detail.innerText = `${area.level} · ${area.score_percent}% · ${area.correct}/${area.total} correct`;
    card.append(name, detail);
    areaContainer.appendChild(card);
  });

  const reviewContainer = document.getElementById("assessment-review");
  reviewContainer.replaceChildren();
  if (review && review.length) {
    const reviewTitle = document.createElement("h3");
    reviewTitle.className = "text-base font-bold text-white";
    reviewTitle.innerText = "Answer review";
    reviewContainer.appendChild(reviewTitle);
    review.forEach((item, index) => {
      const card = document.createElement("article");
      card.className = "rounded-xl border border-surface-border p-4 space-y-1";
      const question = document.createElement("p");
      question.className = "text-sm font-semibold text-white";
      question.innerText = `${index + 1}. ${item.question}`;
      const resultText = document.createElement("p");
      resultText.className = item.correct ? "text-xs text-emerald-300" : "text-xs text-amber-300";
      resultText.innerText = item.correct
        ? "Correct"
        : `Review the concept · Correct option: ${item.correct_option || "see explanation"}`;
      const explanation = document.createElement("p");
      explanation.className = "text-xs text-slate-400";
      explanation.innerText = item.explanation;
      card.append(question, resultText, explanation);
      reviewContainer.appendChild(card);
    });
  }

  document.getElementById("assessment-quiz").classList.add("hidden");
  document.getElementById("assessment-results").classList.remove("hidden");
}

function setAssessmentStatus(message, isError = false) {
  const status = document.getElementById("assessment-status");
  status.innerText = message;
  status.className = isError ? "text-sm text-rose-300" : "text-sm text-slate-300";
}

function setAssessmentBusy(busy) {
  assessmentBusy = busy;
  document.getElementById("assessment-spinner").classList.toggle("hidden", !busy);
  const generateButton = document.getElementById("generate-assessment");
  const submitButton = document.getElementById("submit-assessment");
  const previousButton = document.getElementById("assessment-previous");
  const nextButton = document.getElementById("assessment-next");
  if (generateButton) generateButton.disabled = busy;
  if (submitButton) submitButton.disabled = busy;
  if (previousButton) previousButton.disabled = busy || currentQuestionIndex === 0;
  if (nextButton) nextButton.disabled = busy;
}
