@echo off
cd /d "%~dp0.."
rem Lance PSSN Achievement Tracker avec une fenetre de journal, pour voir les messages en cas de souci.
"node_modules\electron\dist\electron.exe" . %*
