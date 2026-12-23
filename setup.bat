@echo off
TITLE Setup and Run Early Warning System

echo ==========================================================
echo    One-Click Setup and Run: Early Warning System
echo ==========================================================
echo.

echo [1/3] Installing Python Requirements...
echo ----------------------------------------------------------
pip install -r requirements.txt
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Failed to install requirements. Please ensure Python and pip are installed.
    pause
    exit /b %errorlevel%
)
echo.

echo [2/3] Setting up the Database...
echo ----------------------------------------------------------
echo Ensure your MySQL database 'ml_statistical_models' is created!
python manage.py makemigrations
python manage.py migrate
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Database migration failed. Check your MySQL connection in settings.py!
    pause
    exit /b %errorlevel%
)
echo.

echo [3/3] Starting the Django Development Server...
echo ----------------------------------------------------------
echo The server is starting. A browser window will open automatically.

:: Give the server a few seconds to start before opening the browser
timeout /t 3 /nobreak >nul
start http://127.0.0.1:8000/

python manage.py runserver

pause
