@echo off
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js 20 or newer is required. Install it from https://nodejs.org/ then reopen this file.
  pause
  exit /b 1
)
start "Loot Lockdown Server" cmd /k "node server\index.js"
timeout /t 2 /nobreak >nul
start "" "http://localhost:8080"
echo Keep the Loot Lockdown Server window open while playing.
echo Friends on the same trusted Wi-Fi can open this computer's private IPv4 address with port 8080.
echo Use ipconfig to find the Wi-Fi IPv4 address. Do not publish the local HTTP server directly to the internet.
pause
