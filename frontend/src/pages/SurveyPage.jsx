import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { surveyAPI } from '../services/api';
import './Survey.css';

const QUESTIONS = [
  { id: 0, trait: 'E', text: 'I feel comfortable around people and enjoy being the center of attention.' },
  { id: 1, trait: 'N', text: 'I often feel anxious or worried about things that might go wrong.' },
  { id: 2, trait: 'A', text: 'I tend to be suspicious of others\' intentions and prefer to keep my distance.' },
  { id: 3, trait: 'C', text: 'I always follow through on my commitments and pay attention to details.' },
  { id: 4, trait: 'O', text: 'I enjoy trying new experiences and exploring abstract ideas.' },
  { id: 5, trait: 'E', text: 'I prefer to stay in the background and let others take the lead.' },
  { id: 6, trait: 'N', text: 'I rarely feel stressed or overwhelmed by unexpected changes.' },
  { id: 7, trait: 'A', text: 'I naturally empathize with others and go out of my way to help them.' },
  { id: 8, trait: 'C', text: 'I enjoy creating routines and sticking to organized schedules.' },
  { id: 9, trait: 'O', text: 'I prefer familiar routines over exploring unconventional approaches.' },
  { id: 10, trait: 'E', text: 'I feel energized after spending time in large social gatherings.' },
  { id: 11, trait: 'N', text: 'My mood can shift quickly from calm to irritated or upset.' },
  { id: 12, trait: 'A', text: 'I tend to be direct and honest even if it might upset others.' },
  { id: 13, trait: 'C', text: 'I sometimes struggle to finish tasks once the initial excitement fades.' },
  { id: 14, trait: 'O', text: 'I am drawn to art, music, and creative self-expression.' }
];

const SCALE = [
  { value: 1, label: 'Strongly Disagree' },
  { value: 2, label: 'Disagree' },
  { value: 3, label: 'Neutral' },
  { value: 4, label: 'Agree' },
  { value: 5, label: 'Strongly Agree' }
];

export default function SurveyPage() {
  const [answers, setAnswers] = useState(Array(15).fill(null));
  const [currentQ, setCurrentQ] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleAnswer = (value) => {
    const newAnswers = [...answers];
    newAnswers[currentQ] = value;
    setAnswers(newAnswers);
  };

  const handleNext = () => {
    if (answers[currentQ] === null) {
      setError('Please select an answer');
      return;
    }
    setError('');
    if (currentQ < 14) {
      setCurrentQ(currentQ + 1);
    }
  };

  const handlePrev = () => {
    setError('');
    if (currentQ > 0) {
      setCurrentQ(currentQ - 1);
    }
  };

  const handleSubmit = async () => {
    if (answers.includes(null)) {
      setError('Please answer all questions');
      return;
    }

    setLoading(true);
    setError('');

    try {
      await surveyAPI.submit(answers);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit survey');
    } finally {
      setLoading(false);
    }
  };

  const progress = ((answers.filter(a => a !== null).length) / 15) * 100;
  const question = QUESTIONS[currentQ];

  return (
    <div className="survey-page">
      <div className="survey-container">
        <div className="survey-header">
          <h1>Personality Assessment</h1>
          <p>Answer honestly for the most accurate results</p>
        </div>

        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${progress}%` }}></div>
        </div>
        <div className="progress-text">
          {answers.filter(a => a !== null).length} of 15 questions answered
        </div>

        {error && <div className="survey-error">{error}</div>}

        <div className="question-card">
          <div className="question-number">
            Question {currentQ + 1} of 15
            <span className="trait-badge">{question.trait}</span>
          </div>
          
          <h2 className="question-text">{question.text}</h2>

          <div className="scale-options">
            {SCALE.map(({ value, label }) => (
              <button
                key={value}
                className={`scale-btn ${answers[currentQ] === value ? 'selected' : ''}`}
                onClick={() => handleAnswer(value)}
              >
                <span className="scale-value">{value}</span>
                <span className="scale-label">{label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="survey-nav">
          <button 
            className="nav-btn prev" 
            onClick={handlePrev}
            disabled={currentQ === 0}
          >
            Previous
          </button>

          {currentQ === 14 ? (
            <button 
              className="nav-btn submit" 
              onClick={handleSubmit}
              disabled={loading || answers.includes(null)}
            >
              {loading ? 'Analyzing...' : 'Submit & Analyze'}
            </button>
          ) : (
            <button 
              className="nav-btn next" 
              onClick={handleNext}
              disabled={answers[currentQ] === null}
            >
              Next
            </button>
          )}
        </div>

        <div className="question-dots">
          {QUESTIONS.map((q, i) => (
            <button
              key={i}
              className={`dot ${i === currentQ ? 'active' : ''} ${answers[i] !== null ? 'answered' : ''}`}
              onClick={() => { setCurrentQ(i); setError(''); }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
