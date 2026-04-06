@echo off
chcp 65001 >nul
title 기안문 자동화 - Gianbogosu Manager

cd /d "%~dp0"

echo.
echo [1/2] 의존성 설치 중 (npm install)...
echo.
call npm install
if errorlevel 1 (
    echo.
    echo npm install 실패. 위 오류를 확인하세요.
    pause
    exit /b 1
)

echo.
echo [2/2] 개발 서버 실행 중 (npm run dev)...
echo.
echo 브라우저에서 http://localhost:3000 으로 접속하세요.
echo 종료하려면 이 창을 닫거나 Ctrl+C 를 누르세요.
echo.
call npm run dev

pause
