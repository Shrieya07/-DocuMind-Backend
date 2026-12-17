# DocuMind AI — Simple Version

A beginner-friendly document chatbot built with Node.js, Gemini AI and Retrieval-Augmented Generation (RAG).

## What it does
1. Upload a PDF, TXT or Markdown document.
2. The app extracts text and splits it into smaller chunks.
3. Gemini creates an embedding for each chunk.
4. The app stores embeddings locally in `data/vectors.json`.
5. When a question is asked, it embeds the question, finds the most similar chunks using cosine similarity, and sends those chunks to Gemini to generate an answer.

## Requirements
- Node.js 20 or newer
- A Gemini API key from Google AI Studio

## Run it
1. Open this folder in VS Code.
2. Open the VS Code terminal (Terminal → New Terminal).
3. Run `npm install`.
4. Copy `.env.example` and rename the copy to `.env`.
5. Open `.env` and paste your Gemini API key after `GEMINI_API_KEY=`.
6. Run `npm start`.
7. Open `http://localhost:3000` in your browser.

## Important
- No Pinecone account or database setup is needed.
- The local JSON vector store is used for simple similarity-based retrieval. This is a lightweight local implementation, not FAISS or Pinecone.
- Do not upload `.env` to GitHub. The `.gitignore` file excludes it.
- Uploaded document embeddings are stored locally in `data/vectors.json`.
- For a public deployment, use a persistent storage solution and keep the Gemini API key in the hosting provider's environment variables.

## Technologies
Node.js, Express, Gemini API, text embeddings, cosine similarity, local vector storage, and Retrieval-Augmented Generation (RAG).
