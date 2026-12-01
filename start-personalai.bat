@echo off
setlocal
set "ROOT=%~dp0"
cd /d "%ROOT%"

echo ============================================
echo   PersonalAI - Local AI Assistant
echo ============================================
echo.

if not exist ".env" (
  echo Creating .env from .env.example...
  copy /Y ".env.example" ".env" >nul
)

if not exist "backend\.env" (
  echo Creating backend\.env...
  > "backend\.env" echo DATABASE_URL="file:../../database/personalai.db"
)

if not exist "database" mkdir "database"

if not exist "backend\node_modules" (
  echo Installing backend dependencies...
  pushd "backend"
  call npm install
  if errorlevel 1 goto :error
  popd
)

if not exist "frontend\node_modules" (
  echo Installing frontend dependencies...
  pushd "frontend"
  call npm install
  if errorlevel 1 goto :error
  popd
)

echo Preparing local database...
pushd "backend"
call npx prisma generate
if errorlevel 1 goto :errorDb
call npx prisma migrate deploy
if errorlevel 1 goto :errorDb
popd

echo.
echo Started:
echo   Frontend: http://localhost:5173
echo   Backend:  http://localhost:3001
echo.
echo If this is your first run, add your DASHSCOPE_API_KEY to .env
echo and restart the application.
echo.

start "PersonalAI Backend" /D "%ROOT%backend" cmd /k "npm run dev"
ping -n 3 127.0.0.1 >nul
start "PersonalAI Frontend" /D "%ROOT%frontend" cmd /k "npm run dev"
ping -n 4 127.0.0.1 >nul
start "" "http://localhost:5173"

endlocal
exit /b 0

:errorDb
popd
:error
echo.
echo Setup failed. Check the messages above, then try again.
pause
endlocal
exit /b 1
