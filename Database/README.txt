RETROVAULT DATABASE SYSTEM
===========================

The application creates the editable database in:
%APPDATA%\RetroVault\Database

FOLDERS
-------
PICS\Consoles  - console images
PICS\Games     - game images
WIKI            - standalone HTML encyclopedia articles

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
Map exact item names to HTML filenames:

[CONSOLES]
PlayStation 2 = PlayStation_2.html
Dreamcast = Dreamcast.html

[GAMES]
Grand Theft Auto: San Andreas = GTA_San_Andreas.html

Put the matching HTML files in the WIKI folder.
Articles are displayed inside RetroVault. For best offline results,
use self-contained HTML and embed images directly into the article.
Scripts are disabled in the built-in article viewer.

After editing files, press "Refresh database" in RetroVault settings.
