# Migrate PwChange to .NET 10 (LTS)

## Goals

- Upgrade the `PwChange` ASP.NET Core web application from `.NET 8` (`net8.0`) to `.NET 10` (`net10.0`, LTS).
- Update the offline NuGet packaging workflow and documentation to match `System.DirectoryServices.Protocols` `10.0.0` and `.NET 10` SDK / Hosting Bundle requirements.
- Verify the build, publish output, and local HTTP startup on `.NET 10`.

## Affected Files

- `PwChange.csproj`
- `scripts/get-packages.ps1`
- `packages/README.txt`
- `README.md`

## Implementation Steps

1. Update `PwChange.csproj` `<TargetFramework>` to `net10.0` and `System.DirectoryServices.Protocols` `Version` to `10.0.0`.
2. Update `scripts/get-packages.ps1` and `packages/README.txt` to reference `system.directoryservices.protocols.10.0.0.nupkg` and NuGet package version `10.0.0`.
3. Update `README.md` to reference `.NET 10` / `ASP.NET Core 10`, `.NET 10 SDK`, `.NET 10 Hosting Bundle`, and `10.0.0` offline package details.
4. Ensure `.NET 10 SDK` is available and run `scripts/get-packages.ps1` to download `system.directoryservices.protocols.10.0.0.nupkg` into `packages\`.
5. Run `scripts/build.ps1` and verify `publish\` artifacts and local HTTP smoke test.

## Verification

- `dotnet --list-sdks` includes `10.0.x`.
- `.\scripts\get-packages.ps1` downloads `packages\system.directoryservices.protocols.10.0.0.nupkg`.
- `.\scripts\build.ps1` succeeds and generates `publish\PwChange.runtimeconfig.json` targeting `net10.0` and `publish\PwChange.deps.json` referencing `System.DirectoryServices.Protocols` `10.0.0`.
- Starting the published app and calling `GET /api/config` returns HTTP `200` with expected JSON and security headers.
