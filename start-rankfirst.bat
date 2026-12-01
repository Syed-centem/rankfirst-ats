@echo off
title RankFirst ATS — Full-Stack Launcher
echo ============================================================
echo   RankFirst ATS — Starting Backend (8080) & Frontend (5173)
echo ============================================================
echo.
echo Ensure MySQL 8.x is running on localhost:3306 (default user: root / pass: root)
echo Override credentials via MYSQL_USER and MYSQL_PASSWORD env vars if needed.
echo.
set MYSQL_USER=root
set MYSQL_PASSWORD=Raichurtokurdi@2004
start "RankFirst Backend (Spring Boot)" cmd /k "cd /d %~dp0backend && mvn spring-boot:run"
start "RankFirst Frontend (Vite React)" cmd /k "cd /d %~dp0frontend && npm run dev"

echo Both servers are launching in separate windows:
echo   - Frontend: http://localhost:5173
echo   - Backend:  http://localhost:8080
echo   - Demo User: demo@rankfirst.ai / Demo@123
pause
