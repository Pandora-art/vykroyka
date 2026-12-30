; «КройКрафт» — установщик для Windows 10/11 x64 (Inno Setup 6.3+).
;
; Обычно этот файл компилируется не вручную, а командой:
;   node tools/package-win-installer.mjs
; Она сама передаёт версию, пути к приложению и картинкам мастера.
;
; Установка идёт в папку пользователя (%LOCALAPPDATA%\Programs\Vykroyka) и не требует
; прав администратора. AppId постоянный: новые версии обновляют старую установку.

#ifndef AppVersion
  #define AppVersion "0.0.0"
#endif
#ifndef SourceDir
  #define SourceDir "..\.cache\build\win-x64"
#endif
#ifndef OutputDir
  #define OutputDir "..\release"
#endif
#ifndef AssetsDir
  #define AssetsDir "..\.cache\build\installer"
#endif
#ifndef DocsDir
  #define DocsDir "..\.cache\build\installer\docs"
#endif
#ifndef IconFile
  #define IconFile "..\assets\icons\icon.ico"
#endif

#define AppName "КройКрафт"
#define AppPublisher "Козлов Кирилл Витальевич"
#define AppExeName "KroyKraft.exe"

[Setup]
AppId={{81553B58-C0B9-4E02-9A05-96A44CC0FE37}
AppName={#AppName}
AppVersion={#AppVersion}
AppVerName={#AppName} {#AppVersion}
AppPublisher={#AppPublisher}
AppPublisherURL=https://github.com/Pandora-art/vykroyka
AppSupportURL=https://github.com/Pandora-art/vykroyka/issues
AppComments=Бесплатная офлайн-программа: выкройки одежды по вашим меркам
AppCopyright=© 2026 {#AppName}
VersionInfoCompany={#AppPublisher}
VersionInfoDescription=Установщик программы «КройКрафт»
VersionInfoProductName={#AppName}
VersionInfoVersion={#AppVersion}
VersionInfoProductVersion={#AppVersion}
VersionInfoTextVersion={#AppVersion}
VersionInfoProductTextVersion={#AppVersion}
VersionInfoCopyright=© 2026 {#AppName}

; Только текущий пользователь: без запроса UAC и без прав администратора.
PrivilegesRequired=lowest
DefaultDirName={localappdata}\Programs\Vykroyka
DefaultGroupName={#AppName}
DisableProgramGroupPage=yes
DisableDirPage=auto
AllowNoIcons=no
UsePreviousAppDir=yes
UsePreviousTasks=yes

; Приложение собрано для Windows x64 (Electron win32-x64).
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763

OutputDir={#OutputDir}
OutputBaseFilename=KroyKraft-Setup-{#AppVersion}-x64
SetupIconFile={#IconFile}
UninstallDisplayIcon={app}\{#AppExeName}
UninstallDisplayName={#AppName}

Compression=lzma2/ultra64
SolidCompression=yes
WizardStyle=modern
WizardImageFile={#AssetsDir}\wizard.bmp
WizardSmallImageFile={#AssetsDir}\wizard-small.png
ShowLanguageDialog=no
SetupMutex=VykroykaSetup
CloseApplications=yes
RestartApplications=no
ChangesAssociations=no

[Languages]
Name: "russian"; MessagesFile: "compiler:Languages\Russian.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: checkedonce

[Files]
; Само приложение Electron. Портативную инструкцию CHITAY-MENYA.txt не кладём:
; для установленной версии ниже добавляется отдельная инструкция.
Source: "{#SourceDir}\*"; DestDir: "{app}"; Excludes: "CHITAY-MENYA.txt"; Flags: ignoreversion recursesubdirs createallsubdirs
; Руководство пользователя и лицензии.
Source: "{#DocsDir}\*"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\{#AppName}"; Filename: "{app}\{#AppExeName}"; WorkingDir: "{app}"; IconFilename: "{app}\{#AppExeName}"; Comment: "Выкройки одежды по вашим меркам"
Name: "{group}\Руководство пользователя"; Filename: "{app}\ЧИТАЙ-МЕНЯ.txt"; WorkingDir: "{app}"
Name: "{group}\Удалить КройКрафт"; Filename: "{uninstallexe}"; Comment: "Удалить программу с этого компьютера"
Name: "{userdesktop}\{#AppName}"; Filename: "{app}\{#AppExeName}"; WorkingDir: "{app}"; IconFilename: "{app}\{#AppExeName}"; Comment: "Выкройки одежды по вашим меркам"; Tasks: desktopicon

[Run]
Filename: "{app}\{#AppExeName}"; Description: "{cm:LaunchProgram,{#AppName}}"; WorkingDir: "{app}"; Flags: nowait postinstall skipifsilent
