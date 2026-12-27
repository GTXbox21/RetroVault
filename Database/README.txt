RETROVAULT DATABASE SYSTEM
===========================

The application creates the editable database in:
%APPDATA%\RetroVault\Database

FOLDERS
-------
PICS\Consoles  - console images
PICS\Games     - game images
WIKI            - HTML and PDF encyclopedia articles

CONFIG.txt
----------
[DATABASE]
DatabasePath=.

[PICS]
Consoles=PICS/Consoles
Games=PICS/Games

[WIKI]
Articles=WIKI
TagsFile=TAGS.txt
IndexFile=WIKI_INDEX.txt

Paths in CONFIG.txt are relative to the Database folder.
DatabasePath may also be an absolute path, for example:
DatabasePath=D:/RetroVault/Database

TAGS.txt
--------
Use exact item names and image filenames:

[CONSOLES]
PlayStation 2 = PlayStation_2.jpg
Dreamcast = Dreamcast.gif

[GAMES]
Grand Theft Auto: San Andreas = GTA_San_Andreas.png

Supported image formats: JPG, JPEG, PNG, GIF, WEBP, BMP.
GIF images remain animated.

WIKI_INDEX.txt
--------------
Map exact item names to HTML or PDF filenames:

[CONSOLES]
PlayStation 2 = PlayStation_2.pdf
Dreamcast = Dreamcast.html

[GAMES]
Grand Theft Auto: San Andreas = GTA_San_Andreas.html

Put the matching HTML or PDF files in the WIKI folder.
HTML articles use the restricted built-in viewer. PDF files open in the
embedded Chromium PDF viewer. Text search works when the PDF contains
selectable text; scanned pages need OCR first.
For best offline HTML results, use self-contained files and embed images.

After editing files, press "Refresh database" in RetroVault settings.


RETROVAULT 0.7.0 ADDITIONS
-------------------------

PDF IMPORT FROM AN ITEM FORM
----------------------------
When adding or editing a collection item, attach a PDF in the
"Encyclopedia article" field. On save, RetroVault copies it to the configured
WIKI folder and updates WIKI_INDEX.txt automatically. The maximum PDF size
is 50 MB. The item name is used to create the PDF filename.

STORAGE LOCATIONS
-----------------
Settings > Storage locations lets you choose separate folders for:
- Application data and settings (including the IndexedDB collection database)
- Chromium cache
- The editable Database folder (pictures and Wiki articles)

For application data and Database moves, choose an empty destination folder.
RetroVault copies the existing files and leaves the original files untouched.
The application restarts after changing a location. Keep the small
%APPDATA%\\RetroVault-StoragePaths.json bootstrap file: it tells RetroVault
where the relocated application data and cache are stored.
