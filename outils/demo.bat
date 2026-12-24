@echo off
cd /d "%~dp0.."
echo Demo : affiche REMATCH et simule 2 deblocages (dont un rare) sans lancer le jeu.
"node_modules\electron\dist\electron.exe" . 2138720 demo
