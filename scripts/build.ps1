$ErrorActionPreference = "Stop"

$env:DOTNET_CLI_TELEMETRY_OPTOUT = "1"
$env:DOTNET_NOLOGO = "1"
$env:DOTNET_SKIP_FIRST_TIME_EXPERIENCE = "1"

$root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$offlinePackages = Join-Path $root "packages"
$project = Join-Path $root "PwChange.csproj"
$out = Join-Path $root "publish"

if (-not (Get-ChildItem "$offlinePackages\*.nupkg" -ErrorAction SilentlyContinue))
{
    throw "No package found in packages. Run scripts\get-packages.ps1 on an internet-connected machine first."
}

if (Test-Path $out)
{
    Remove-Item $out -Recurse -Force
}

Push-Location $root
try
{
    dotnet publish $project -c Release -o $out
    if ($LASTEXITCODE -ne 0)
    {
        throw "dotnet publish failed"
    }
}
finally
{
    Pop-Location
}

Write-Host "OK -> $out"
