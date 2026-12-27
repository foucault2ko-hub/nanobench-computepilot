@echo off
setlocal
"%SystemRoot%\System32\wsl.exe" -d Ubuntu --cd "%~dp0." --exec python3 -B -X utf8 update_ui.py
if errorlevel 1 (
  echo Mise a jour interrompue. Voir le diagnostic ci-dessus.
  pause
  exit /b 1
)
echo Rechargez la page de Studio sur le port 8767.
pause
