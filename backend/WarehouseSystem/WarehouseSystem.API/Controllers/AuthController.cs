using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Cryptography;
using WarehouseSystem.Application.DTOs.Auth;
using WarehouseSystem.Application.Interfaces;

namespace WarehouseSystem.API.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(IAuthService auth, IUserService userService) : ControllerBase
{
    // ── Cookie helpers ────────────────────────────────────────────────────────
    private void SetAuthCookies(string accessToken, string refreshToken,
                                string csrfToken, string expiresAt)
    {
        var exp     = DateTimeOffset.Parse(expiresAt);
        var refresh = DateTimeOffset.UtcNow.AddDays(7);
        var secure  = Request.IsHttps;

        Response.Cookies.Append("access_token", accessToken, new CookieOptions
        {
            HttpOnly = true,
            Secure   = secure,
            SameSite = SameSiteMode.Strict,
            Expires  = exp,
            Path     = "/"
        });
        Response.Cookies.Append("refresh_token", refreshToken, new CookieOptions
        {
            HttpOnly = true,
            Secure   = secure,
            SameSite = SameSiteMode.Strict,
            Expires  = refresh,
            Path     = "/api/auth"
        });

        // Only set CSRF if we have one (not rotated on token refresh)
        if (!string.IsNullOrEmpty(csrfToken))
        {
            Response.Cookies.Append("XSRF-TOKEN", csrfToken, new CookieOptions
            {
                HttpOnly = false,
                Secure   = secure,
                SameSite = SameSiteMode.Strict,
                Expires  = refresh,
                Path     = "/"
            });
        }
    }

    // ── Endpoints ─────────────────────────────────────────────────────────────
    [HttpPost("register")]
    [AllowAnonymous]
    public async Task<IActionResult> Register([FromBody] WarehouseSystem.Application.DTOs.Users.RegisterRequest request)
    {
        await userService.RegisterAsync(request);
        return Ok(new { message = "Registration successful" });
    }

    [HttpPost("login")]
    [AllowAnonymous]
    public async Task<IActionResult> Login([FromBody] LoginRequest request)
    {
        var deviceInfo = Request.Headers.UserAgent.ToString();
        var response   = await auth.LoginAsync(request, deviceInfo);

        SetAuthCookies(response.AccessToken, response.RefreshToken,
                       response.CsrfToken,  response.ExpiresAt);

        return Ok(new { expiresAt = response.ExpiresAt });
    }

    [HttpPost("logout")]
    [Authorize]
    public async Task<IActionResult> Logout()
    {
        var refreshToken = Request.Cookies["refresh_token"] ?? string.Empty;
        await auth.LogoutAsync(refreshToken);

        Response.Cookies.Delete("access_token",  new CookieOptions { Path = "/" });
        Response.Cookies.Delete("refresh_token", new CookieOptions { Path = "/api/auth" });
        Response.Cookies.Delete("XSRF-TOKEN",    new CookieOptions { Path = "/" });

        return NoContent();
    }

    [HttpPost("refresh")]
    [AllowAnonymous]
    public async Task<IActionResult> Refresh()
    {
        var refreshToken = Request.Cookies["refresh_token"]
            ?? throw new UnauthorizedAccessException("Refresh token not found.");

        var response = await auth.RefreshAsync(refreshToken);

        SetAuthCookies(response.AccessToken, response.RefreshToken,
                       GenerateCsrfToken(),  response.ExpiresAt);

        return Ok(new { expiresAt = response.ExpiresAt });
    }

    private static string GenerateCsrfToken() =>
        Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));

    [HttpGet("me")]
    [Authorize]
    public async Task<ActionResult<CurrentUserResponse>> Me(
        [FromServices] ICurrentUserService currentUser)
    {
        var user = await auth.GetCurrentUserAsync(currentUser.UserId!.Value);
        return Ok(user);
    }
}
