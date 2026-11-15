$WshShell = New-Object -ComObject WScript.Shell

$target = "cmd.exe"
$args = "/c `"`"C:\Users\passo\OneDrive\Desktop\PROJECTS\chesscom_clone\avvia_gioco.bat`"`""
$workDir = "C:\Users\passo\OneDrive\Desktop\PROJECTS\chesscom_clone"
$icon = "C:\Users\passo\OneDrive\Desktop\PROJECTS\chesscom_clone\src-tauri\icons\icon.ico"
$desc = "Avvia En Croissant Moddato (con Allenamento con Coach)"

# 1. Project folder shortcut
$shortcutPath1 = Join-Path $workDir "En Croissant (Moddato).lnk"
$s1 = $WshShell.CreateShortcut($shortcutPath1)
$s1.TargetPath = $target
$s1.Arguments = $args
$s1.WorkingDirectory = $workDir
$s1.IconLocation = $icon
$s1.Description = $desc
$s1.Save()
Write-Output "Created: $shortcutPath1"

# 2. Desktop shortcut
$desktopPath = [Environment]::GetFolderPath("Desktop")
$shortcutPath2 = Join-Path $desktopPath "En Croissant (Moddato).lnk"
$s2 = $WshShell.CreateShortcut($shortcutPath2)
$s2.TargetPath = $target
$s2.Arguments = $args
$s2.WorkingDirectory = $workDir
$s2.IconLocation = $icon
$s2.Description = $desc
$s2.Save()
Write-Output "Created: $shortcutPath2"
