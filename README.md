# PwChange

PwChange is a self-service password-change web application for Active Directory. It runs on ASP.NET Core 10 and Windows/IIS and allows a user to change their password by supplying the current password.

The application supports:

- LDAPS on port 636 using the IIS application pool identity and Kerberos/Negotiate
- A netAPI fallback using `NetUserChangePassword`
- Thai and English interface languages
- Daily JSON Lines audit logs
- Fixed-window rate limiting
- Offline build workflow and manual IIS deployment

## Requirements

### Build machine

- .NET 10 SDK
- Windows PowerShell 5.1 or PowerShell 7
- Optional internet access only when preparing offline packages

### IIS server

- Windows Server joined to the Active Directory domain
- IIS with the ASP.NET Core Module v2/.NET 10 Hosting Bundle
- An HTTPS certificate for the website hostname
- Outbound TCP 636 access to an LDAPS-capable domain controller
- A trusted LDAPS certificate chain on the IIS server
- Permission for the IIS application pool identity to operate on the domain

When using LDAPS, no Active Directory service account or stored application password is required.

## Quick start

### 1. Prepare packages offline

On an internet-connected machine:

```powershell
.\scripts\get-packages.ps1
```

Copy the complete project folder to the build machine, including `packages\`.

### 2. Build

On the build machine:

```powershell
.\scripts\build.ps1
```

The publish output is created in `publish\`.

### 3. Configure

Edit `appsettings.json` before deployment or on the IIS server:

```json
{
  "Ad": {
    "Domain": "corp.example",
    "Server": "dc01.corp.example",
    "NetbiosName": "CORP",
    "Method": "ldaps",
    "Port": 636,
    "IgnoreCertErrors": false,
    "Debug": false
  }
}
```

| Setting | Description |
| --- | --- |
| `Ad:Domain` | DNS domain name, such as `corp.example` |
| `Ad:Server` | Optional LDAPS DC hostname. When set, it must match the server certificate name |
| `Ad:NetbiosName` | NETBIOS prefix accepted by the login form |
| `Ad:Method` | `ldaps` or `netapi` |
| `Ad:Port` | LDAPS port; normally `636` |
| `Ad:IgnoreCertErrors` | Certificate bypass for troubleshooting only; keep `false` in production |
| `Ad:Debug` | Exposes limited internal error details to API callers; keep `false` in production |

Startup validates the domain and port settings. `Ad:Domain` is required for LDAPS.

### 4. Build the deploy package

Run:

```powershell
.\scripts\build.ps1
```

This creates only the `publish\` folder and does not modify IIS.

Copy the contents of `publish\` to the destination website directory on the IIS server, then configure the existing IIS application pool and website manually:

- Use a no-managed-code application pool.
- Assign the desired application pool identity and folder permissions.
- Point the website or application to the destination folder.
- Configure HTTPS and the binding in IIS.
- Edit `appsettings.json` and `wwwroot\logo.png` in the deployed folder as required.

## Password policy

The application pre-validates passwords with these rules:

- At least 8 characters
- At least one lowercase letter
- At least one uppercase letter
- At least one digit
- At least one non-alphanumeric character
- Maximum 256 characters
- Does not contain the username (3 characters or longer)
- Is different from the current password

Active Directory may apply additional domain policy rules, including password history and minimum password age.

## API

### `GET /api/config`

Returns the configured NETBIOS prefix:

```json
{
  "prefix": "CORP"
}
```

### `POST /api/change-password`

Request:

```json
{
  "username": "CORP\\jsmith",
  "oldPassword": "CurrentPassword!",
  "newPassword": "NewPassword123!"
}
```

Success:

```json
{
  "ok": true
}
```

Failure responses use an `error` code such as `INVALID_CREDENTIALS`, `POLICY`, `SAME_PASSWORD`, `AD_POLICY`, `LOCKED`, or `ERROR`. HTTP 429 is used after the fixed-window rate limit is exceeded.

## Audit logging

Audit events are written as JSON Lines:

```text
<site>\logs\audit-yyyyMMdd.log
```

Each event contains a timestamp, username, source IP, and outcome code. Password values are not written to the audit log.

## Security notes

- Keep `IgnoreCertErrors` set to `false` in production.
- Keep `Debug` set to `false` after troubleshooting.
- Use HTTPS and restrict the site to approved users/network locations where possible.
- Protect `appsettings.json` and the `logs` directory according to organizational policy.
- Audit log failures are reported through ASP.NET Core logging and do not block password-change responses.

## Troubleshooting

### Build cannot restore packages

- Confirm `packages\system.directoryservices.protocols.10.0.0.nupkg` exists.
- Confirm `nuget.config` contains the offline package source.
- Run `dotnet --info` and confirm the .NET 10 SDK is available.

### LDAPS certificate errors

- Confirm the server in `Ad:Server` matches the LDAPS certificate DNS name.
- Confirm the IIS server trusts the issuing certificate authority.
- Confirm TCP 636 is reachable from the IIS server.
- Do not permanently enable `IgnoreCertErrors`.

### 500 or LDAP errors

- Set `Debug: true` only while troubleshooting.
- Review the application and Windows event logs.
- Restore `Debug: false` after diagnosis.

### Deployment script reports AspNetCoreModuleV2 missing

Install the matching .NET 10 Hosting Bundle on the IIS server, then restart IIS.
