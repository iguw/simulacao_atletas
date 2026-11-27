@echo off
setlocal
cd /d "%~dp0" || goto pasta_invalida
if not exist app.py goto pasta_invalida

python -c "import sys; sys.exit(sys.version_info < (3, 10))" >nul 2>&1
if not errorlevel 1 (
    python app.py %*
    goto fim
)

py -3 -c "import sys; sys.exit(sys.version_info < (3, 10))" >nul 2>&1
if not errorlevel 1 (
    py -3 app.py %*
    goto fim
)

echo Python 3.10 ou superior nao encontrado.
pause
exit /b 1

:pasta_invalida
echo Extraia o ZIP completo e mantenha este arquivo na mesma pasta de app.py.
pause
exit /b 1

:fim
set "codigo=%errorlevel%"
if not "%codigo%"=="0" pause
exit /b %codigo%
