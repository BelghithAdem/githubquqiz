const state = {
  questions: [],
  currentIndex: 0,
  score: 0,
  answered: 0,
  userAnswers: [],
  isLocked: false
};

const elements = {};

document.addEventListener('DOMContentLoaded', init);

function init() {
  cacheElements();
  attachEventListeners();
  loadQuizData();
}

function cacheElements() {
  elements.loadingScreen = document.getElementById('loading-screen');
  elements.quizScreen = document.getElementById('quiz-screen');
  elements.resultsScreen = document.getElementById('results-screen');
  elements.progressBar = document.getElementById('progress-bar');
  elements.questionNumber = document.getElementById('question-number');
  elements.score = document.getElementById('score');
  elements.accuracy = document.getElementById('accuracy');
  elements.questionTitle = document.getElementById('question-title');
  elements.questionPrompt = document.getElementById('question-prompt');
  elements.codeBlock = document.getElementById('code-block');
  elements.codeContent = document.getElementById('code-content');
  elements.optionsList = document.getElementById('options-list');
  elements.quizForm = document.getElementById('quiz-form');
  elements.submitBtn = document.getElementById('submit-btn');
  elements.nextBtn = document.getElementById('next-btn');
  elements.restartBtn = document.getElementById('restart-btn');
  elements.feedback = document.getElementById('feedback');
  elements.finalScore = document.getElementById('final-score');
  elements.finalAccuracy = document.getElementById('final-accuracy');
  elements.resultsMessage = document.getElementById('results-message');
  elements.reviewList = document.getElementById('review-list');
  elements.retakeBtn = document.getElementById('retake-btn');
}

function attachEventListeners() {
  elements.quizForm.addEventListener('submit', handleSubmit);
  elements.nextBtn.addEventListener('click', handleNext);
  elements.restartBtn.addEventListener('click', restartQuiz);
  elements.retakeBtn.addEventListener('click', restartQuiz);
}

async function loadQuizData() {
  try {
    const response = await fetch('quiz.json');
    if (!response.ok) throw new Error('Failed to load quiz data');
    
    const data = await response.json();
    
    if (!data.questions || data.questions.length === 0) {
      throw new Error('No questions found');
    }

    state.questions = data.questions;
    showScreen('quiz');
    renderQuestion();
  } catch (error) {
    elements.loadingScreen.innerHTML = `
      <div class="error">
        <h3>Error Loading Quiz</h3>
        <p>${error.message}</p>
      </div>
    `;
  }
}

function showScreen(screen) {
  elements.loadingScreen.classList.add('hidden');
  elements.quizScreen.classList.add('hidden');
  elements.resultsScreen.classList.add('hidden');

  if (screen === 'quiz') {
    elements.quizScreen.classList.remove('hidden');
  } else if (screen === 'results') {
    elements.resultsScreen.classList.remove('hidden');
  }
}

function renderQuestion() {
  const question = state.questions[state.currentIndex];
  const total = state.questions.length;
  const progress = ((state.currentIndex + 1) / total) * 100;

  elements.progressBar.style.width = `${progress}%`;
  elements.questionNumber.textContent = `Question ${state.currentIndex + 1} of ${total}`;

  updateScoreboard();

  elements.questionTitle.textContent = `Question ${question.number}`;
  
  if (question.prompt) {
    elements.questionPrompt.innerHTML = formatText(question.prompt);
    elements.questionPrompt.style.display = 'block';
  } else {
    elements.questionPrompt.style.display = 'none';
  }

  if (question.code) {
    elements.codeContent.textContent = question.code;
    elements.codeBlock.style.display = 'block';
  } else {
    elements.codeBlock.style.display = 'none';
  }

  renderOptions(question);

  elements.submitBtn.style.display = 'block';
  elements.nextBtn.style.display = 'none';
  elements.feedback.style.display = 'none';
  elements.restartBtn.style.display = 'none';
  state.isLocked = false;
}

function renderOptions(question) {
  const isMultiple = question.options.filter(opt => opt.is_correct).length > 1;
  const inputType = isMultiple ? 'checkbox' : 'radio';
  const inputName = isMultiple ? `answer-${question.number}[]` : `answer-${question.number}`;

  let html = '';
  question.options.forEach((option, index) => {
    const optionId = `q${question.number}-opt${index}`;
    html += `
      <label class="option" for="${optionId}">
        <input 
          type="${inputType}" 
          id="${optionId}"
          name="${inputName}" 
          value="${index}"
        >
        <span class="option-text">
          <strong>${option.order}.</strong> ${formatInlineCode(option.text)}
        </span>
      </label>
    `;
  });
  
  elements.optionsList.innerHTML = html;
  
  // Add limit of 2 checkboxes for multiple choice questions
  if (isMultiple) {
    const checkboxes = elements.optionsList.querySelectorAll('input[type="checkbox"]');
    let selectionOrder = [];
    
    checkboxes.forEach(checkbox => {
      checkbox.addEventListener('change', (e) => {
        const checkedBoxes = Array.from(checkboxes).filter(cb => cb.checked);
        
        if (checkedBoxes.length > 2) {
          // More than 2 selected - uncheck the first one that was selected
          const firstChecked = selectionOrder[0];
          if (firstChecked) {
            firstChecked.checked = false;
            selectionOrder.shift();
          }
        }
        
        // Update selection order
        if (e.target.checked) {
          if (!selectionOrder.includes(e.target)) {
            selectionOrder.push(e.target);
          }
        } else {
          selectionOrder = selectionOrder.filter(cb => cb !== e.target);
        }
        
        // Show visual feedback
        updateCheckboxCount();
      });
    });
  }
}

function updateCheckboxCount() {
  const checkboxes = elements.optionsList.querySelectorAll('input[type="checkbox"]');
  const checkedCount = Array.from(checkboxes).filter(cb => cb.checked).length;
  
  // Optional: Show a message or update UI
  console.log(`Selected: ${checkedCount}/2 answers`);
}

function handleSubmit(e) {
  e.preventDefault();
  if (state.isLocked) return;

  const question = state.questions[state.currentIndex];
  const inputs = Array.from(elements.optionsList.querySelectorAll('input'));
  const selected = inputs
    .map((input, index) => input.checked ? index : null)
    .filter(index => index !== null);

  if (selected.length === 0) {
    alert('Please select an answer');
    return;
  }

  const correctIndices = question.options
    .map((opt, index) => opt.is_correct ? index : null)
    .filter(index => index !== null);

  const isCorrect = arraysEqual(selected.sort(), correctIndices.sort());

  if (isCorrect) state.score++;
  state.answered++;
  
  state.userAnswers.push({
    questionId: question.number,
    isCorrect,
    selected,
    correct: correctIndices
  });

  highlightOptions(selected, correctIndices, question.options);
  showFeedback(isCorrect, question, selected.length);

  state.isLocked = true;
  elements.submitBtn.style.display = 'none';
  elements.nextBtn.style.display = 'block';
  elements.nextBtn.querySelector('span').textContent = 
    state.currentIndex === state.questions.length - 1 ? 'See Results' : 'Next Question';
  
  if (state.currentIndex < state.questions.length - 1) {
    elements.restartBtn.style.display = 'block';
  }

  updateScoreboard();
}

function highlightOptions(selected, correct, options) {
  const optionLabels = elements.optionsList.querySelectorAll('.option');
  const inputs = elements.optionsList.querySelectorAll('input');
  
  inputs.forEach(input => {
    input.disabled = true;
  });
  
  optionLabels.forEach((label, index) => {
    const input = label.querySelector('input');
    
    if (correct.includes(index)) {
      label.classList.add('correct');
    }

    if (selected.includes(index) && !correct.includes(index)) {
      label.classList.add('incorrect');
    }
    
    label.classList.add('disabled');
  });
}

function showFeedback(isCorrect, question, selectedCount) {
  const feedbackClass = isCorrect ? 'correct' : 'incorrect';
  const icon = isCorrect ? '✓' : '✗';
  const title = isCorrect ? 'Correct!' : 'Incorrect';
  
  let content = '';
  
  if (question.answer) {
    content += `<div class="answer-summary">Answer: ${formatInlineCode(question.answer)}</div>`;
  }
  
  if (question.explanation) {
    content += `<div class="feedback-content">${formatText(question.explanation)}</div>`;
  }

  elements.feedback.innerHTML = `
    <div class="feedback-section ${feedbackClass}">
      <div class="feedback-title ${feedbackClass}">
        <span>${icon}</span>
        <span>${title}</span>
      </div>
      ${content}
    </div>
  `;
  
  elements.feedback.style.display = 'block';
}

function handleNext() {
  if (state.currentIndex < state.questions.length - 1) {
    state.currentIndex++;
    renderQuestion();
  } else {
    showResults();
  }
}

function showResults() {
  const total = state.questions.length;
  const accuracy = Math.round((state.score / total) * 100);

  elements.finalScore.textContent = `${state.score} / ${total}`;
  elements.finalAccuracy.textContent = `${accuracy}% Accuracy`;

  let message = '';
  if (accuracy === 100) {
    message = 'Perfect Score! Outstanding!';
  } else if (accuracy >= 90) {
    message = 'Excellent! You have mastered Python!';
  } else if (accuracy >= 75) {
    message = 'Great job! Strong understanding!';
  } else if (accuracy >= 60) {
    message = 'Good work! Keep learning!';
  } else {
    message = 'Keep practicing! You will improve!';
  }
  
  elements.resultsMessage.textContent = message;

  elements.reviewList.innerHTML = state.userAnswers.map((answer, index) => {
    const statusClass = answer.isCorrect ? 'correct' : 'incorrect';
    const icon = answer.isCorrect ? '✓' : '✗';
    const statusText = answer.isCorrect ? 'Correct' : 'Review';
    
    return `
      <div class="review-item ${statusClass}">
        <span>Question ${answer.questionId}</span>
        <span class="review-status ${statusClass}">
          ${icon} ${statusText}
        </span>
      </div>
    `;
  }).join('');

  showScreen('results');
}

function restartQuiz() {
  state.currentIndex = 0;
  state.score = 0;
  state.answered = 0;
  state.userAnswers = [];
  state.isLocked = false;
  
  showScreen('quiz');
  renderQuestion();
}

function updateScoreboard() {
  elements.score.textContent = `${state.score} / ${state.answered}`;
  
  const accuracy = state.answered > 0 
    ? Math.round((state.score / state.answered) * 100) 
    : 0;
  
  elements.accuracy.textContent = `${accuracy}%`;
}

function arraysEqual(arr1, arr2) {
  if (arr1.length !== arr2.length) return false;
  return arr1.every((val, index) => val === arr2[index]);
}

function formatText(text) {
  if (!text) return '';
  
  const lines = text.split('\n').map(line => line.trim()).filter(Boolean);
  const isList = lines.every(line => line.startsWith('-'));
  
  if (isList) {
    const items = lines.map(line => 
      `<li>${formatInlineCode(line.substring(1).trim())}</li>`
    ).join('');
    return `<ul>${items}</ul>`;
  }
  
  return lines.map(line => 
    `<p>${formatInlineCode(line)}</p>`
  ).join('');
}

function formatInlineCode(text) {
  return text.replace(/`([^`]+)`/g, '<code>$1</code>');
}
