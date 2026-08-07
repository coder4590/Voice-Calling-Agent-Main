# How to Run Locally in VS Code

Follow these simple steps to run the app on your local machine:

## 1. Prerequisites
- **Node.js** (v18 or higher)
- **VS Code**

## 2. Install Dependencies
Open a terminal in VS Code (`Ctrl + ~` or `Terminal -> New Terminal`) and run:
```bash
npm install
```

## 3. Setup Environment Variables
Copy the example environment file to create `.env`:
```bash
cp .env.example .env
```
Open `.env` in VS Code and enter your Gemini API Key:
```env
GEMINI_API_KEY="your_gemini_api_key_here"
```

## 4. Start the Dev Server
Run the development server:
```bash
npm run dev
```

Open `http://localhost:3000` in your browser.
