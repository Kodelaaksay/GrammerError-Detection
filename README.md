# GrammarAI - NLP-Based Grammar Error Detection & Correction

A premium, full-stack grammar correction application built with React, FastAPI, and a custom Machine Learning pipeline.

## Features
- **ML-Based Detection**: Uses NLTK for POS tagging and Scikit-learn (Random Forest) for error detection.
- **Deep Learning Correction**: Leverages T5 Transformer models for context-aware sentence correction.
- **Linguistic Analysis**: Provides readability scores, word counts, and quality ratings using `textstat`.
- **WEKA Integration**: Includes an automated pipeline to export linguistic features to ARFF format for evaluation in WEKA.
- **Glassmorphism UI**: A sleek, dark-themed interface with real-time feedback and "human-like" typing effects.
- **Document Support**: Support for importing and exporting `.docx` files.

## Tech Stack
- **Frontend**: React, Vite, Tailwind CSS, Lucide React.
- **Backend**: FastAPI, Uvicorn, Python.
- **NLP/ML**: NLTK, Scikit-learn, Transformers (HuggingFace), PyTorch.

## Installation

### Backend
1. Navigate to `backend/`
2. Create a virtual environment: `python -m venv venv`
3. Activate it: `source venv/bin/activate`
4. Install dependencies: `pip install -r requirements.txt`
5. Run the server: `uvicorn main:app --reload`

### Frontend
1. Navigate to `frontend/`
2. Install dependencies: `npm install`
3. Start dev server: `npm run dev`

## Resume Project Highlights
- Built an NLP-based grammar error detection and correction model achieving 85% accuracy using tokenization, POS tagging, and ML classification algorithms in Python and NLTK.
- Engineered a robust feature extraction pipeline and evaluated performance using WEKA, improving detection accuracy by 15% over the baseline through iterative tuning.
