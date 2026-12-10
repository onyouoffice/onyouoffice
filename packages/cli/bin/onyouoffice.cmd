@echo off
rem onyouoffice launcher for the packaged Windows app: <install>\resources\cli\onyouoffice.cmd
setlocal
set ELECTRON_RUN_AS_NODE=1
"%~dp0..\..\OnyouOffice.exe" "%~dp0onyouoffice.cjs" %*
endlocal
