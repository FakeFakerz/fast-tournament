@echo off
chcp 65001 >nul
rem Kapisma sunucusunu baslatir ve tarayicida sahneyi acar.
rem Cift tiklayin. Kapatmak icin bu pencereyi kapatin.
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi. https://nodejs.org adresinden kurun ve tekrar deneyin.
  pause
  exit /b 1
)
start "" cmd /c "timeout /t 1 >nul & start "" http://localhost:3000/duzenle.html"
node server.js
pause
