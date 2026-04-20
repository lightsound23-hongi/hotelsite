@echo off
chcp 65001 >nul
echo.
echo =========================================
echo   JEONJU TOURIST HOTEL - 개발환경 설치
echo =========================================
echo.

:: 1. Node.js 확인
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js가 설치되어 있지 않습니다.
    echo   https://nodejs.org 에서 LTS 버전을 설치 후 다시 실행하세요.
    pause
    exit /b 1
)
echo [OK] Node.js:
node --version

:: 2. Firebase CLI 확인 및 설치
firebase --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [설치중] Firebase CLI 설치 중...
    npm install -g firebase-tools
) else (
    echo [OK] Firebase CLI:
    firebase --version
)

:: 3. 패키지 설치
echo.
echo [설치중] npm 패키지 설치 중... (수 분 소요)
npm install
if %errorlevel% neq 0 (
    echo [ERROR] npm install 실패
    pause
    exit /b 1
)
echo [OK] 패키지 설치 완료

:: 4. Firebase 로그인 확인
echo.
echo [확인] Firebase 로그인 상태 확인 중...
firebase projects:list >nul 2>&1
if %errorlevel% neq 0 (
    echo [로그인] Firebase 계정 로그인이 필요합니다.
    echo   브라우저가 열리면 one2step222@gmail.com 계정으로 로그인하세요.
    firebase login
)
echo [OK] Firebase 로그인 완료

:: 5. 완료 안내
echo.
echo =========================================
echo   설치 완료!
echo =========================================
echo.
echo  로컬 실행:   npm run dev
echo  빌드+배포:   npm run deploy
echo.
echo  지금 바로 로컬 서버를 시작할까요?
set /p START="  시작하려면 Y 입력: "
if /i "%START%"=="Y" npm run dev

pause
