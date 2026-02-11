import { QUESTIONS } from '../data/questions.js';
import { CONFIG } from '../config.js';

export class Quiz {
  constructor() {
    this.overlay = document.getElementById('quiz-overlay');
    this.title = document.getElementById('quiz-title');
    this.progress = document.getElementById('quiz-progress');
    this.timerEl = document.getElementById('quiz-timer');
    this.questionEl = document.getElementById('quiz-question');
    this.answersEl = document.getElementById('quiz-answers');

    this.onComplete = null;
    this.current = 0;
    this.correct = 0;
    this.total = CONFIG.QUIZ_QUESTIONS_COUNT;
    this.timeLeft = CONFIG.QUIZ_TIME_LIMIT;
    this.timerInterval = null;
    this.questions = [];
    this.answered = false;
  }

  show(callback, opts) {
    this.onComplete = callback;
    this.current = 0;
    this.correct = 0;
    this.total = (opts && opts.count) || CONFIG.QUIZ_QUESTIONS_COUNT;
    this.timeLeft = (opts && opts.time) || CONFIG.QUIZ_TIME_LIMIT;
    this.requiredCorrect = (opts && opts.requiredCorrect) || this.total;
    if (opts && opts.title) this.title.textContent = opts.title;
    else this.title.textContent = 'Quiz Time!';
    this.overlay.style.display = 'flex';

    // pick random questions
    const shuffled = [...QUESTIONS].sort(() => Math.random() - 0.5);
    this.questions = shuffled.slice(0, this.total);

    this._showQuestion();
    this._startTimer();
  }

  hide() {
    this.overlay.style.display = 'none';
    clearInterval(this.timerInterval);
  }

  _startTimer() {
    clearInterval(this.timerInterval);
    this.timerInterval = setInterval(() => {
      this.timeLeft -= 1;
      this.timerEl.textContent = Math.max(0, this.timeLeft);
      if (this.timeLeft <= 0) {
        clearInterval(this.timerInterval);
        this._finish(false);
      }
    }, 1000);
  }

  _showQuestion() {
    const q = this.questions[this.current];
    this.progress.textContent = `Question ${this.current + 1} / ${this.total}`;
    this.questionEl.textContent = q.q;
    this.answersEl.innerHTML = '';
    this.answered = false;

    q.a.forEach((ans, i) => {
      const btn = document.createElement('button');
      btn.className = 'quiz-btn';
      btn.textContent = ans;
      btn.addEventListener('click', () => this._answer(i));
      this.answersEl.appendChild(btn);
    });
  }

  _answer(idx) {
    if (this.answered) return;
    this.answered = true;

    const q = this.questions[this.current];
    const btns = this.answersEl.querySelectorAll('.quiz-btn');

    btns[q.correct].classList.add('correct');
    if (idx !== q.correct) {
      btns[idx].classList.add('wrong');
    } else {
      this.correct++;
    }

    setTimeout(() => {
      this.current++;
      if (this.current >= this.total) {
        this._finish(this.correct >= this.requiredCorrect);
      } else {
        this._showQuestion();
      }
    }, 700);
  }

  _finish(passed) {
    this.hide();
    if (this.onComplete) this.onComplete(passed);
  }
}
