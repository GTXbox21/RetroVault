RETROVAULT — WINDOWS BUILD 0.3.1
=================================

WHAT'S INCLUDED
- index.html — RetroVault interface.
- main.cjs and preload.cjs — Windows app shell and secure local-file bridge.
- RetroVault_локальная_база.txt — editable TXT database template for console/model hints.
- BUILD_EXE.bat — automatic Windows EXE build.

BUILD THE APP
1. Extract the whole RetroVault-Windows folder.
2. Install Node.js LTS from https://nodejs.org/ if needed.
3. Make sure internet is available for the first dependency installation.
4. Run BUILD_EXE.bat and wait for the build to finish.
5. The release folder will contain the portable EXE and installer.

DATA LOCATION
The collection database and app settings are stored in:
%APPDATA%\RetroVault
Your existing collection from earlier RetroVault versions is kept in the same location.
Make a JSON backup before updating, as a precaution.

LOCAL HINT DATABASE
On first launch, RetroVault creates:
%APPDATA%\RetroVault\RetroVault_локальная_база.txt
Open it from the Library settings or the Settings window. It is an ordinary UTF-8 text file.

Format:
[CONSOLES]
PlayStation 2
Nintendo 64

[MODELS]
PlayStation 2=SCPH-30000;SCPH-39000;SCPH-50000
Nintendo 64=NUS-001

Put one console name on each line. For models, use ConsoleName=model1;model2.
The name before '=' must match an entry in [CONSOLES]. Lines beginning with # are comments.
After editing the file, return to RetroVault and press "Обновить подсказки".

VERSION 0.3.1 CHANGES
- Deleting a library section now permanently deletes all items assigned to it.
- Added a Settings button at the bottom of the sidebar.
- Added Russian/English language selection for main navigation and dashboard controls.
- Added custom background image selection; the choice is saved locally.
- Replaced the old text-reference label with Local Hint Database and added an editable TXT file in the user's app-data folder.
- IndexedDB schema upgraded safely from version 1 to version 2; existing categories and items are retained.

NOTES
- The language switch currently covers the main navigation and dashboard controls. User-created names and collection content are intentionally not translated.
- EXE building requires Windows, Node.js LTS, and internet access during the first build.
- Windows SmartScreen may show a warning because the app is not digitally signed.


VERSION 0.3.1 FIX
- Fixed a startup-blocking stale event handler that referenced a removed Load Dictionary button.
- Added a CSS failsafe so the intro splash cannot remain over the app if a JavaScript startup error occurs.
