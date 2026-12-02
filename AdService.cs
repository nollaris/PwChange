using System.DirectoryServices.Protocols;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Options;

public static class AdService
{
    public static string Change(AdOptions o, string sam, string oldPw, string newPw) =>
        o.Method.Equals("netapi", StringComparison.OrdinalIgnoreCase)
            ? ChangeNetApi(o, sam, oldPw, newPw)
            : ChangeLdaps(o, sam, oldPw, newPw);

    // ---------- LDAPS ----------
    // Connect to the DC with the App Pool identity (machine account, Kerberos) over SSL and submit delete(old)+add(new).
    // Active Directory validates the old password and policy. The Change Password right is available by default, so no service account is needed.
    static string ChangeLdaps(AdOptions o, string sam, string oldPw, string newPw)
    {
        var host = string.IsNullOrWhiteSpace(o.Server) ? o.Domain : o.Server;
        using var conn = new LdapConnection(new LdapDirectoryIdentifier(host, o.Port));
        conn.SessionOptions.ProtocolVersion = 3;
        conn.SessionOptions.SecureSocketLayer = true;
        conn.SessionOptions.Signing = false;   // SSL provides transport protection.
        conn.SessionOptions.Sealing = false;
        if (o.IgnoreCertErrors) conn.SessionOptions.VerifyServerCertificate = (_, _) => true;
        conn.AuthType = AuthType.Negotiate;
        conn.Timeout = TimeSpan.FromSeconds(15);

        try
        {
            conn.Bind();

            var root = (SearchResponse)conn.SendRequest(new SearchRequest("", "(objectClass=*)", SearchScope.Base, "defaultNamingContext"));
            var baseDn = (string)root.Entries[0].Attributes["defaultNamingContext"][0];

            var find = new SearchRequest(baseDn,
                $"(&(objectCategory=person)(objectClass=user)(sAMAccountName={Esc(sam)}))",
                SearchScope.Subtree, "distinguishedName");
            var found = (SearchResponse)conn.SendRequest(find);
            if (found.Entries.Count != 1) return "INVALID_CREDENTIALS"; // Return the same result as an invalid credential to prevent user enumeration.
            var dn = found.Entries[0].DistinguishedName;

            var del = new DirectoryAttributeModification { Name = "unicodePwd", Operation = DirectoryAttributeOperation.Delete };
            del.Add(Enc(oldPw));
            var add = new DirectoryAttributeModification { Name = "unicodePwd", Operation = DirectoryAttributeOperation.Add };
            add.Add(Enc(newPw));
            conn.SendRequest(new ModifyRequest(dn, del, add));
            return "OK";
        }
        catch (DirectoryOperationException ex)
        {
            var msg = ex.Message + " " + ex.Response?.ErrorMessage;
            if (msg.Contains("00000056")) return "INVALID_CREDENTIALS";            // Incorrect old password
            if (msg.Contains("00000775")) return "LOCKED";                          // Account locked
            if (msg.Contains("0000052D")) return "AD_POLICY";                       // Password rejected by policy
            var rc = ex.Response?.ResultCode;
            if (rc is ResultCode.ConstraintViolation or ResultCode.UnwillingToPerform) return "AD_POLICY";
            return "ERROR:" + rc + " " + msg.Trim();
        }
        catch (LdapException ex)
        {
            return "ERROR:LDAP " + ex.ErrorCode + " " + ex.Message;
        }
    }

    static byte[] Enc(string pw) => Encoding.Unicode.GetBytes("\"" + pw + "\"");
    static string Esc(string s) => s.Replace("\\", "\\5c").Replace("*", "\\2a").Replace("(", "\\28").Replace(")", "\\29").Replace("\0", "\\00");

    // ---------- NetUserChangePassword fallback (set Method = "netapi") ----------
    [DllImport("netapi32.dll", CharSet = CharSet.Unicode)]
    static extern int NetUserChangePassword(string? domainname, string username, string oldpassword, string newpassword);

    static string ChangeNetApi(AdOptions o, string sam, string oldPw, string newPw)
    {
        var host = string.IsNullOrWhiteSpace(o.Server) ? o.Domain : o.Server;
        var rc = NetUserChangePassword(host, sam, oldPw, newPw);
        return rc switch
        {
            0 => "OK",
            86 or 1326 or 2221 => "INVALID_CREDENTIALS",
            1909 => "LOCKED",
            1325 or 2243 or 2244 or 2245 or 2246 => "AD_POLICY",
            _ => "ERROR:" + rc + " " + new System.ComponentModel.Win32Exception(rc).Message
        };
    }
}

public sealed record PasswordChangeOutcome(string Code, string? Detail = null);

public sealed class PasswordChangeService
{
    private readonly AdOptions _options;
    private readonly AuditLog _audit;
    private readonly ILogger<PasswordChangeService> _logger;

    public PasswordChangeService(IOptions<AdOptions> options, AuditLog audit,
        ILogger<PasswordChangeService> logger)
    {
        _options = options.Value;
        _audit = audit;
        _logger = logger;
    }

    public PasswordChangeOutcome Change(ChangeReq req, string ip)
    {
        var sam = NormalizeUsername(req.Username);
        var auditedUser = sam.Length == 0 ? "(invalid)" : sam;
        string result;

        if (sam.Length == 0)
            result = "INVALID_CREDENTIALS";
        else if (string.IsNullOrEmpty(req.OldPassword) || string.IsNullOrEmpty(req.NewPassword))
            result = "INVALID_CREDENTIALS";
        else if (!PolicyOk(req.NewPassword, sam))
            result = "POLICY";
        else if (req.NewPassword == req.OldPassword)
            result = "SAME_PASSWORD";
        else
        {
            try
            {
                result = AdService.Change(_options, sam, req.OldPassword, req.NewPassword);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Unexpected Active Directory password change failure");
                result = "ERROR";
            }
        }

        var code = result.StartsWith("ERROR", StringComparison.Ordinal) ? "ERROR" : result;
        _audit.Write(auditedUser, ip, code);
        var detail = _options.Debug && result.StartsWith("ERROR", StringComparison.Ordinal)
            ? result
            : null;
        return new PasswordChangeOutcome(code, detail);
    }

    private string NormalizeUsername(string? username)
    {
        var raw = (username ?? "").Trim();
        var separator = raw.IndexOf('\\');
        var sam = separator >= 0 ? raw[(separator + 1)..] : raw;

        if (separator >= 0)
        {
            var domain = raw[..separator];
            if (!domain.Equals(_options.NetbiosName, StringComparison.OrdinalIgnoreCase))
                return "";
        }

        if (sam.Length == 0 || sam.Length > 64 || sam.Any(char.IsControl) ||
            "\"/\\[]:;|=,+*?<>@".Any(sam.Contains))
            return "";

        return sam;
    }

    private static bool PolicyOk(string password, string sam)
    {
        return password.Length is >= 8 and <= 256
            && password.Any(char.IsLower)
            && password.Any(char.IsUpper)
            && password.Any(char.IsDigit)
            && password.Any(c => !char.IsLetterOrDigit(c))
            && (sam.Length < 3 || !password.Contains(sam, StringComparison.OrdinalIgnoreCase));
    }
}

// Audit log: 1 JSON line per event. Password values are never included.
public class AuditLog
{
    readonly string _dir;
    readonly object _lock = new();
    readonly ILogger<AuditLog>? _logger;

    public AuditLog(IWebHostEnvironment env, ILogger<AuditLog>? logger = null)
    {
        _dir = Path.Combine(env.ContentRootPath, "logs");
        _logger = logger;
        try
        {
            Directory.CreateDirectory(_dir);
        }
        catch (Exception ex)
        {
            _logger?.LogError(ex, "Unable to create audit log directory {Directory}", _dir);
        }
    }
    public void Write(string user, string ip, string result)
    {
        var now = DateTimeOffset.Now;
        var line = JsonSerializer.Serialize(new
        {
            time = now.ToString("yyyy-MM-dd'T'HH:mm:ssK"),
            user,
            ip,
            result
        });
        try
        {
            lock (_lock)
                File.AppendAllText(Path.Combine(_dir, $"audit-{now:yyyyMMdd}.log"),
                    line + Environment.NewLine);
        }
        catch (Exception ex)
        {
            _logger?.LogError(ex, "Unable to append audit event for user {Username}", user);
        }
    }
}
