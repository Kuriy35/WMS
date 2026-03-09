namespace WarehouseSystem.API.Middleware;

/// <summary>
/// Double Submit Cookie CSRF protection.
/// For mutating requests (POST/PUT/PATCH/DELETE), validates that the
/// X-XSRF-TOKEN request header matches the XSRF-TOKEN cookie value.
/// GET/HEAD/OPTIONS are skipped (safe methods).
/// Auth endpoints are also skipped — they are what ESTABLISHES the session/cookie,
/// so no CSRF token exists yet when they are called.
/// </summary>
public class CsrfValidationMiddleware(RequestDelegate next)
{
    private static readonly HashSet<string> SafeMethods =
        ["GET", "HEAD", "OPTIONS"];

    // These endpoints create the session — CSRF token doesn't exist yet
    private static readonly HashSet<string> ExcludedPaths =
        ["/api/auth/login", "/api/auth/refresh", "/api/auth/logout"];

    public async Task InvokeAsync(HttpContext ctx)
    {
        var path   = ctx.Request.Path.Value?.ToLowerInvariant() ?? "";
        var method = ctx.Request.Method;

        var isExcluded = ExcludedPaths.Any(ep => path.StartsWith(ep));
        var isSafe     = SafeMethods.Contains(method);

        if (!isSafe && !isExcluded)
        {
            var cookieToken = ctx.Request.Cookies["XSRF-TOKEN"];
            var headerToken = ctx.Request.Headers["X-XSRF-TOKEN"].FirstOrDefault();

            if (string.IsNullOrEmpty(cookieToken) || cookieToken != headerToken)
            {
                ctx.Response.StatusCode  = 403;
                ctx.Response.ContentType = "application/json";
                await ctx.Response.WriteAsync(
                    "{\"error\":\"CSRF token validation failed.\",\"field\":null,\"code\":\"CSRF_INVALID\"}");
                return;
            }
        }

        await next(ctx);
    }
}
