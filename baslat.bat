@echo off
chcp 65001 >nul
rem Fast Tournament sunucusunu baslatir ve tarayicida duzenleme sayfasini acar. (Starts the server and opens the editor.)
rem Cift tiklayin; kapatmak icin pencereyi kapatin. (Double-click; close the window to stop.)
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi / Node.js not found: https://nodejs.org
  pause
  exit /b 1
)
start "" cmd /c "timeout /t 1 >nul & start "" http://localhost:3000/duzenle.html"
node server.js
pause
