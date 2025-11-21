; Monarch AI Web - Custom NSIS Installer Script
; Modern UI with custom branding

!include "MUI2.nsh"
!include "FileFunc.nsh"

; Installer Information
!define PRODUCT_NAME "Monarch AI Web"
!define PRODUCT_VERSION "1.0.0"
!define PRODUCT_PUBLISHER "Monarch AI Team"
!define PRODUCT_WEB_SITE "https://github.com/Borutoplay/Monarch-AI"
!define PRODUCT_DIR_REGKEY "Software\Microsoft\Windows\CurrentVersion\App Paths\Monarch-AI-Web.exe"
!define PRODUCT_UNINST_KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${PRODUCT_NAME}"

; MUI Settings
!define MUI_ABORTWARNING
!define MUI_ICON "${NSISDIR}\Contrib\Graphics\Icons\modern-install-blue.ico"
!define MUI_UNICON "${NSISDIR}\Contrib\Graphics\Icons\modern-uninstall-blue.ico"

; Welcome page
!define MUI_WELCOMEPAGE_TITLE "Добро пожаловать в установку Monarch AI Web"
!define MUI_WELCOMEPAGE_TEXT "Этот мастер установит Monarch AI Web на ваш компьютер.$\r$\n$\r$\nMonarch AI Web - это десктопное приложение для доступа к AI ассистенту с голосовым управлением.$\r$\n$\r$\nРекомендуется закрыть все другие приложения перед началом установки.$\r$\n$\r$\nНажмите 'Далее' для продолжения."
!insertmacro MUI_PAGE_WELCOME

; License page
!insertmacro MUI_PAGE_LICENSE "LICENSE.txt"

; Directory page
!define MUI_DIRECTORYPAGE_TEXT_TOP "Выберите папку для установки Monarch AI Web"
!insertmacro MUI_PAGE_DIRECTORY

; Components page
!define MUI_COMPONENTSPAGE_TEXT_TOP "Выберите компоненты для установки"
!insertmacro MUI_PAGE_COMPONENTS

; Instfiles page
!insertmacro MUI_PAGE_INSTFILES

; Finish page
!define MUI_FINISHPAGE_TITLE "Установка завершена"
!define MUI_FINISHPAGE_TEXT "Monarch AI Web успешно установлен на ваш компьютер.$\r$\n$\r$\nНажмите 'Завершить' для выхода из мастера установки."
!define MUI_FINISHPAGE_RUN "$INSTDIR\Monarch-AI-Web.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Запустить Monarch AI Web"
!define MUI_FINISHPAGE_SHOWREADME "$INSTDIR\README.txt"
!define MUI_FINISHPAGE_SHOWREADME_TEXT "Показать README"
!insertmacro MUI_PAGE_FINISH

; Uninstaller pages
!insertmacro MUI_UNPAGE_INSTFILES

; Language
!insertmacro MUI_LANGUAGE "Russian"
!insertmacro MUI_LANGUAGE "English"

; Installer attributes
Name "${PRODUCT_NAME} ${PRODUCT_VERSION}"
OutFile "Monarch-AI-Web-Installer.exe"
InstallDir "$PROGRAMFILES64\Monarch AI Web"
InstallDirRegKey HKLM "${PRODUCT_DIR_REGKEY}" ""
ShowInstDetails show
ShowUnInstDetails show

; Version Information
VIProductVersion "1.0.0.0"
VIAddVersionKey "ProductName" "${PRODUCT_NAME}"
VIAddVersionKey "CompanyName" "${PRODUCT_PUBLISHER}"
VIAddVersionKey "FileVersion" "${PRODUCT_VERSION}"
VIAddVersionKey "FileDescription" "Monarch AI Web Installer"

Section "Основные файлы" SEC01
  SectionIn RO
  SetOutPath "$INSTDIR"
  
  ; Add your files here
  File /r "release-web\win-unpacked\*.*"
  
  ; Create shortcuts
  CreateDirectory "$SMPROGRAMS\Monarch AI Web"
  CreateShortCut "$SMPROGRAMS\Monarch AI Web\Monarch AI Web.lnk" "$INSTDIR\Monarch-AI-Web.exe"
  CreateShortCut "$DESKTOP\Monarch AI Web.lnk" "$INSTDIR\Monarch-AI-Web.exe"
  CreateShortCut "$SMPROGRAMS\Monarch AI Web\Удалить Monarch AI Web.lnk" "$INSTDIR\uninst.exe"
SectionEnd

Section "Автозапуск" SEC02
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "MonarchAIWeb" "$INSTDIR\Monarch-AI-Web.exe"
SectionEnd

Section "Ассоциации файлов" SEC03
  ; Add file associations if needed
SectionEnd

; Section descriptions
!insertmacro MUI_FUNCTION_DESCRIPTION_BEGIN
  !insertmacro MUI_DESCRIPTION_TEXT ${SEC01} "Основные файлы приложения (обязательно)"
  !insertmacro MUI_DESCRIPTION_TEXT ${SEC02} "Запускать Monarch AI Web при старте Windows"
  !insertmacro MUI_DESCRIPTION_TEXT ${SEC03} "Создать ассоциации файлов"
!insertmacro MUI_FUNCTION_DESCRIPTION_END

Section -Post
  WriteUninstaller "$INSTDIR\uninst.exe"
  WriteRegStr HKLM "${PRODUCT_DIR_REGKEY}" "" "$INSTDIR\Monarch-AI-Web.exe"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "DisplayName" "$(^Name)"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "UninstallString" "$INSTDIR\uninst.exe"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "DisplayIcon" "$INSTDIR\Monarch-AI-Web.exe"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "DisplayVersion" "${PRODUCT_VERSION}"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "URLInfoAbout" "${PRODUCT_WEB_SITE}"
  WriteRegStr ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}" "Publisher" "${PRODUCT_PUBLISHER}"
SectionEnd

Section Uninstall
  Delete "$INSTDIR\uninst.exe"
  Delete "$INSTDIR\*.*"
  
  Delete "$SMPROGRAMS\Monarch AI Web\*.*"
  RMDir "$SMPROGRAMS\Monarch AI Web"
  Delete "$DESKTOP\Monarch AI Web.lnk"
  
  RMDir /r "$INSTDIR"
  
  DeleteRegKey ${PRODUCT_UNINST_ROOT_KEY} "${PRODUCT_UNINST_KEY}"
  DeleteRegKey HKLM "${PRODUCT_DIR_REGKEY}"
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "MonarchAIWeb"
  SetAutoClose true
SectionEnd
