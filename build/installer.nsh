; =====================================================================
; TodoList 自定义 NSIS 安装脚本
; 安装时向用户提供"数据选项"自定义页面（位于选择安装路径之后、开始安装之前）：
;   - 保留原有任务数据（推荐，升级 / 重装场景）
;   - 清空原有任务数据（写入标记文件 reset-data.flag，应用首次启动时据此清空数据库）
; 说明：任务数据库位于 <安装目录>\data\todo.db；安装程序本身不会覆盖 data 目录，
;       "清空"通过标记文件交给应用在下次启动时执行（应用启动后删除标记文件）。
; 注意：本文件在 MUI2 头文件之前被引入，页面函数必须放在 customHeader 宏内
;       （该宏在模板中于 MUI2 之后展开），否则 MUI_HEADER_TEXT 等宏不可用。
; =====================================================================

!macro customHeader
  !include "nsDialogs.nsh"
  !ifndef BUILD_UNINSTALLER
  Var dlgKeepData
  Var dlgClearData
  Var ClearDataChoice

  Function TodoDataChoicePageCreate
    !insertmacro MUI_HEADER_TEXT "数据选项" "请选择如何处理计算机上已有的任务数据"
    nsDialogs::Create 1018
    Pop $0
    ${If} $0 == error
      Abort
    ${EndIf}

    ${NSD_CreateLabel} 0 2u 100% 12u "检测到可能存在旧版本的任务数据（位于安装目录 data 文件夹），请选择本次安装的处理方式："
    Pop $0

    ${NSD_CreateRadioButton} 16 20u 100% 10u "保留原有任务数据（推荐，适用于升级 / 重装）"
    Pop $dlgKeepData

    ${NSD_CreateRadioButton} 16 34u 100% 10u "清空原有任务数据（删除现有任务数据库，全新开始）"
    Pop $dlgClearData

    ${NSD_SetState} $dlgKeepData ${BST_CHECKED}

    nsDialogs::Show
  FunctionEnd

  Function TodoDataChoicePageLeave
    ${NSD_GetState} $dlgClearData $ClearDataChoice
    ; ---- 安装前备份数据目录（升级防丢数据的关键） ----
    ; 覆盖安装时安装器会先静默运行"旧版本"的卸载器（uninstallOldVersion → ExecWait 旧 uninstall.exe），
    ; 旧卸载器（1.0.2 及更早）没有 customRemoveFiles 保留逻辑，会 RMDir /r $INSTDIR 连带删除 data；
    ; 因此在运行卸载器之前，先把 data 备份到用户临时目录，安装完成后按用户选择还原（见 customInstall）。
    RMDir /r "$TEMP\todolist-data-keep"
    CopyFiles /SILENT "$INSTDIR\data" "$TEMP\todolist-data-keep"
  FunctionEnd
  !endif ; BUILD_UNINSTALLER
!macroend

; 自定义页面：在选择安装路径之后、开始安装之前展示
!macro customPageAfterChangeDir
  Page custom TodoDataChoicePageCreate TodoDataChoicePageLeave
!macroend

; 安装阶段：
;  - 用户选择"清空" → 不还原备份，直接写重置标记（应用首次启动清空数据库）
;  - 用户选择"保留" → 旧卸载器删除了 data 时从备份还原（旧卸载器未删则跳过，避免覆盖更新的数据）
; 最后清理临时备份
!macro customInstall
  ${If} $ClearDataChoice == ${BST_CHECKED}
    CreateDirectory "$INSTDIR\data"
    FileOpen $0 "$INSTDIR\data\reset-data.flag" w
    FileWrite $0 "reset"
    FileClose $0
  ${Else}
    ${If} ${FileExists} "$TEMP\todolist-data-keep\todo.db"
    ${AndIfNot} ${FileExists} "$INSTDIR\data\todo.db"
      CopyFiles /SILENT "$TEMP\todolist-data-keep" "$INSTDIR\data"
    ${EndIf}
  ${EndIf}
  RMDir /r "$TEMP\todolist-data-keep"
!macroend

; ---------- 卸载/覆盖安装时保留用户数据（关键修复） ----------
; 默认卸载器执行 RMDir /r $INSTDIR 会把 <安装目录>\data 一并删除，导致重装后数据为空；
; 且安装新版本前会先静默运行旧卸载器（uninstallOldVersion），"覆盖安装"同样触发该问题。
; 自定义删除逻辑：删除安装目录前先把 data 目录复制到临时目录，删除完成后再还原。
; （安装器在安装前会先结束应用进程，因此数据库文件不会被占用；跨盘符场景用 CopyFiles 而非 Rename）
!macro customRemoveFiles
  ${if} ${FileExists} "$INSTDIR\data"
    CopyFiles /SILENT "$INSTDIR\data" "$PLUGINSDIR\todolist-data-keep"
    RMDir /r $INSTDIR
    CopyFiles /SILENT "$PLUGINSDIR\todolist-data-keep" "$INSTDIR\data"
  ${else}
    RMDir /r $INSTDIR
  ${endIf}
!macroend
