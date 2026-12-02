# Run once on an internet-connected machine, then copy the project including packages.
$ErrorActionPreference = "Stop"

[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$dir = Join-Path $root "packages"
New-Item -ItemType Directory -Force $dir | Out-Null

$f = Join-Path $dir "system.directoryservices.protocols.10.0.0.nupkg"
Invoke-WebRequest "https://www.nuget.org/api/v2/package/System.DirectoryServices.Protocols/10.0.0" -OutFile $f

Write-Host "OK -> $f ($((Get-Item $f).Length) bytes)"
