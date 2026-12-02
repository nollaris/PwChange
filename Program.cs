using System.Text.Json;
using System.Threading.RateLimiting;
using Microsoft.Extensions.Options;

var builder = WebApplication.CreateBuilder(args);
builder.Services
    .AddOptions<AdOptions>()
    .Bind(builder.Configuration.GetSection("Ad"))
    .Validate(o => !string.IsNullOrWhiteSpace(o.Domain) || o.Method.Equals("netapi", StringComparison.OrdinalIgnoreCase),
        "Ad:Domain is required for the ldaps method.")
    .Validate(o => o.Port is >= 1 and <= 65535, "Ad:Port must be between 1 and 65535.")
    .ValidateOnStart();
builder.Services.AddSingleton<AuditLog>();
builder.Services.AddSingleton<PasswordChangeService>();
builder.Services.AddRateLimiter(o =>
{
    o.RejectionStatusCode = 429;
    o.AddPolicy("pw", ctx => RateLimitPartition.GetFixedWindowLimiter(
        ctx.Connection.RemoteIpAddress?.ToString() ?? "unknown",
        _ => new FixedWindowRateLimiterOptions { PermitLimit = 5, Window = TimeSpan.FromMinutes(5) }));
});

var app = builder.Build();
app.UseExceptionHandler(a => a.Run(async c =>
{
    c.Response.StatusCode = 500;
    c.Response.ContentType = "application/json";
    await c.Response.WriteAsync("{\"ok\":false,\"error\":\"ERROR\"}");
}));
if (!app.Environment.IsDevelopment()) { app.UseHsts(); app.UseHttpsRedirection(); }
app.Use(async (c, next) =>
{
    c.Response.Headers["X-Content-Type-Options"] = "nosniff";
    c.Response.Headers["X-Frame-Options"] = "DENY";
    c.Response.Headers["Referrer-Policy"] = "no-referrer";
    c.Response.Headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
    c.Response.Headers["Cache-Control"] = "no-store";
    c.Response.Headers["Content-Security-Policy"] = "default-src 'self'; base-uri 'self'; object-src 'none'; form-action 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'";
    await next();
});
app.UseRateLimiter();
app.UseDefaultFiles();
app.UseStaticFiles();

app.MapGet("/api/config", (IOptions<AdOptions> o) => Results.Ok(new { prefix = o.Value.NetbiosName }));

app.MapPost("/api/change-password", (ChangeReq req, HttpContext ctx, PasswordChangeService service) =>
{
    var outcome = service.Change(req, ctx.Connection.RemoteIpAddress?.ToString() ?? "-");
    return outcome.Code == "OK"
        ? Results.Ok(new { ok = true })
        : Results.Json(new { ok = false, error = outcome.Code, detail = outcome.Detail },
            statusCode: outcome.Code == "ERROR" ? 500 : 400);
}).RequireRateLimiting("pw");

app.Run();

public record ChangeReq(string? Username, string? OldPassword, string? NewPassword);
public class AdOptions
{
    public string Domain { get; set; } = "";
    public string Server { get; set; } = "";
    public string NetbiosName { get; set; } = "";
    public string Method { get; set; } = "ldaps";   // "ldaps" (recommended) or "netapi" (RPC/SMB fallback)
    public int Port { get; set; } = 636;
    public bool IgnoreCertErrors { get; set; } = false; // True disables DC certificate validation; testing only.
    public bool Debug { get; set; } = false; // True exposes internal error details; enable only while troubleshooting.
}
