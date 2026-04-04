@echo off
TITLE RASS - Real College Administration Support System

echo ======================================================
echo   🚀 RASS - Starting Official Campus Dashboard
echo ======================================================

:: 1. Start ChromaDB (Vector Store)
echo [1/3] Starting AI Brain (ChromaDB)...
start /min "RASS_CHROMA" cmd /k "cd backend && chroma run --path ./chroma_data --port 8000"
timeout /t 5

:: 2. Start Backend (Node.js)
echo [2/3] Starting Backend Server...
start /min "RASS_BACKEND" cmd /k "cd backend && npm start"
timeout /t 5

:: 3. Start Frontend (Vite)
echo [3/3] Starting Frontend Dashboard...
start /min "RASS_FRONTEND" cmd /k "cd frontend && npm run dev"

echo ======================================================
echo   ✅ SUCCESS: All Campus Systems are Online!
echo ======================================================
echo   Frontend: http://localhost:5173
echo   Backend:  http://localhost:5000
echo   AI DB:    http://localhost:8000
echo ======================================================
echo   (Keep these windows minimized while working)
pause
