@echo off
chcp 65001 >nul
title 기안문 자동화 - 개발 서버

cd /d "%~dp0"

echo.
echo 개발 서버 실행 중...
echo 브라우저에서 http://localhost:3000 으로 접속하세요.
echo 종료: 이 창 닫기 또는 Ctrl+C
echo.
call npm run dev

pause
