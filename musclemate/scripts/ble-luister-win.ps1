# Bouwt en start het luisterprogramma voor een Bluetooth-weegschaal op een Windows-pc.
#
#   .\musclemate\scripts\ble-luister-win.ps1                       zoekt, verbindt en luistert
#   .\musclemate\scripts\ble-luister-win.ps1 --alleen-zoeken --zoeken 15
#
# Het programma en het logboek komen in musclemate\ble-log\ (staat in .gitignore: de regels bevatten je gewicht).
# Nodig: Windows 10 of 11 met Bluetooth. De compiler zit bij Windows; er wordt niets gedownload.
$ErrorActionPreference = 'Stop'
$fw = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319'
$md = 'C:\Windows\System32\WinMetadata'
$out = Join-Path $PSScriptRoot '..\ble-log'
New-Item -ItemType Directory -Force $out | Out-Null
$exe = Join-Path $out 'ble-luister.exe'
$src = Join-Path $PSScriptRoot 'ble-luister-win.cs'

if (-not (Test-Path $exe) -or (Get-Item $src).LastWriteTime -gt (Get-Item $exe).LastWriteTime) {
  $refs = @(
    "$fw\System.Runtime.dll", "$fw\System.Runtime.InteropServices.WindowsRuntime.dll",
    "$fw\System.Threading.Tasks.dll", "$fw\System.Collections.dll", "$fw\System.Linq.dll",
    "$md\Windows.Devices.winmd", "$md\Windows.Foundation.winmd", "$md\Windows.Storage.winmd"
  ) | Where-Object { Test-Path $_ } | ForEach-Object { "/r:$_" }
  & "$fw\csc.exe" /nologo /target:exe /platform:x64 "/out:$exe" $refs $src
  if ($LASTEXITCODE -ne 0) { throw "bouwen mislukt" }
}

$log = Join-Path $out ("win-sessie-" + (Get-Date -Format 'yyyy-MM-ddTHH-mm-ss') + '.txt')
& $exe --log $log @args
"logboek: $log"
