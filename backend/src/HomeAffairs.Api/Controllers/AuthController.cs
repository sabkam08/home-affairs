using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using MediatR;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using HomeAffairs.Api.Authorization;
using HomeAffairs.Application.Abstractions.Identity;
using HomeAffairs.Application.Identity.Login;
using HomeAffairs.Application.Identity.Register;
using HomeAffairs.Application.Identity.Logout;
using HomeAffairs.Application.Identity.Refresh;
using HomeAffairs.Contracts.Identity;

namespace HomeAffairs.Api.Controllers;

[ApiController]
[Route("api/v1/auth")]
public sealed class AuthController(
    ISender sender,
    IUserRepository userRepository,
    IUserPermissionRepository permissionRepository,
    ICurrentUser currentUser,
    IConfiguration configuration,
    IWebHostEnvironment environment) : ControllerBase
{
    private const string RefreshCookieName =
        "home-affairs.refresh";

    private const string RefreshCookiePath =
        "/api/v1/auth";

    [AllowAnonymous]
    [HttpPost("register")]
    [ProducesResponseType(typeof(AuthenticationResponse), StatusCodes.Status201Created)]
    [ProducesResponseType(typeof(ValidationProblemDetails), StatusCodes.Status400BadRequest)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status409Conflict)]
    public async Task<ActionResult<AuthenticationResponse>> Register(RegisterRequest request, CancellationToken cancellationToken)
    {
        var result = await sender.Send(
            new RegisterCommand(
                request.Email,
                request.Password,
                request.FirstName,
                request.LastName),
            cancellationToken);

        var response = new AuthenticationResponse(
            result.UserId,
            result.Email,
            result.FirstName,
            result.LastName,
            result.Roles,
            result.AccessToken,
            result.AccessTokenExpiresAtUtc,
            result.RefreshToken,
            result.RefreshTokenExpiresAtUtc);

        SetRefreshCookieForBrowser(response);

        return Created(
            $"/api/v1/auth/users/{result.UserId}",
            CreateAuthenticationResponse(response));
    }

    [AllowAnonymous]
    [HttpPost("login")]
    [ProducesResponseType(typeof(AuthenticationResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult<AuthenticationResponse>> Login(LoginRequest request, CancellationToken cancellationToken)
    {
        var result = await sender.Send(
            new LoginCommand(
                request.Email,
                request.Password),
            cancellationToken);

        var response = new AuthenticationResponse(
                result.UserId,
                result.Email,
                result.FirstName,
                result.LastName,
                result.Roles,
                result.AccessToken,
                result.AccessTokenExpiresAtUtc,
                result.RefreshToken,
                result.RefreshTokenExpiresAtUtc);

        SetRefreshCookieForBrowser(response);
        return Ok(CreateAuthenticationResponse(response));
    }

    [Authorize(Policy = AuthorizationPolicies.ProfileReadSelf)]
    [HttpGet("me")]
    [ProducesResponseType(typeof(CurrentUserResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<CurrentUserResponse>> GetCurrentUser(CancellationToken cancellationToken)
    {
        var userIdValue =
            User.FindFirstValue(
                ClaimTypes.NameIdentifier)
            ?? User.FindFirstValue(
                JwtRegisteredClaimNames.Sub);

        if (!Guid.TryParse(userIdValue, out var userId))
        {
            return Unauthorized();
        }

        var user =
            await userRepository.GetByIdAsync(
                userId,
                cancellationToken);

        if (user is null)
        {
            return NotFound();
        }

        var roles =
            await userRepository.GetRolesAsync(
                userId,
                cancellationToken);

        return Ok(
            new CurrentUserResponse(
                user.UserId,
                user.Email,
                user.FirstName,
                user.LastName,
                roles));
    }

    [AllowAnonymous]
    [HttpPost("refresh")]
    [ProducesResponseType(typeof(AuthenticationResponse), StatusCodes.Status200OK)]
    [ProducesResponseType(typeof(ProblemDetails), StatusCodes.Status401Unauthorized)]
    public async Task<ActionResult> RefreshAccessToken(RefreshTokenRequest? request, CancellationToken cancellationToken)
    {
        if (!TryGetRefreshToken(
                request?.RefreshToken,
                out var refreshToken))
        {
            return Unauthorized();
        }

        var result = await sender.Send(
            new RefreshTokenCommand(
                refreshToken),
            cancellationToken);

        var response = new AuthenticationResponse(
                result.UserId,
                result.Email,
                result.FirstName,
                result.LastName,
                result.Roles,
                result.AccessToken,
                result.AccessTokenExpiresAtUtc,
                result.RefreshToken,
                result.RefreshTokenExpiresAtUtc);

        SetRefreshCookieForBrowser(response);
        return Ok(CreateAuthenticationResponse(response));
    }

    [Authorize]
    [HttpGet("permissions")]
    [ProducesResponseType(
    typeof(CurrentUserPermissionsResponse),
    StatusCodes.Status200OK)]
    [ProducesResponseType(
    StatusCodes.Status401Unauthorized)]
    public async Task<
    ActionResult<CurrentUserPermissionsResponse>>
    GetPermissions(
        CancellationToken cancellationToken)
    {
        if (!currentUser.UserId.HasValue)
        {
            return Unauthorized();
        }

        var permissions =
            await permissionRepository
                .GetPermissionsAsync(
                    currentUser.UserId.Value,
                    cancellationToken);

        return Ok(
            new CurrentUserPermissionsResponse(
                currentUser.UserId.Value,
                currentUser.Roles,
                permissions));
    }

    [AllowAnonymous]
    [HttpPost("logout")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Logout(LogoutRequest? request, CancellationToken cancellationToken)
    {
        if (!TryGetRefreshToken(
                request?.RefreshToken,
                out var refreshToken))
        {
            return Unauthorized();
        }

        await sender.Send(
            new LogoutCommand(refreshToken),
            cancellationToken);

        DeleteRefreshCookie();
        return NoContent();
    }

    private bool TryGetRefreshToken(
        string? requestToken,
        out string refreshToken)
    {
        if (Request.Cookies.TryGetValue(
                RefreshCookieName,
                out var cookieToken))
        {
            refreshToken = cookieToken;
            return IsTrustedBrowserOrigin();
        }

        refreshToken = requestToken ?? string.Empty;
        return !string.IsNullOrWhiteSpace(refreshToken);
    }

    private bool IsTrustedBrowserOrigin()
    {
        var origin = Request.Headers["Origin"].ToString();
        var allowedOrigins =
            configuration.GetSection("Cors:AllowedOrigins")
                .Get<string[]>()
            ?? ["http://localhost:4200"];

        return !string.IsNullOrWhiteSpace(origin)
            && allowedOrigins.Contains(
                origin,
                StringComparer.OrdinalIgnoreCase);
    }

    private void SetRefreshCookieForBrowser(
        AuthenticationResponse response)
    {
        if (!IsTrustedBrowserOrigin())
        {
            return;
        }

        Response.Cookies.Append(
            RefreshCookieName,
            response.RefreshToken,
            new CookieOptions
            {
                HttpOnly = true,
                Secure = configuration.GetValue<bool?>(
                    "Auth:RefreshCookie:Secure")
                    ?? !environment.IsDevelopment(),
                SameSite = RefreshCookieSameSite,
                Path = RefreshCookiePath,
                Expires = response.RefreshTokenExpiresAtUtc,
                IsEssential = true
            });
    }

    private void DeleteRefreshCookie()
    {
        Response.Cookies.Delete(
            RefreshCookieName,
            new CookieOptions
            {
                HttpOnly = true,
                Secure = configuration.GetValue<bool?>(
                    "Auth:RefreshCookie:Secure")
                    ?? !environment.IsDevelopment(),
                SameSite = RefreshCookieSameSite,
                Path = RefreshCookiePath
            });
    }

    private SameSiteMode RefreshCookieSameSite =>
        Enum.Parse<SameSiteMode>(
            configuration.GetValue<string>(
                "Auth:RefreshCookie:SameSite")
            ?? nameof(SameSiteMode.Lax),
            ignoreCase: true);

    private object CreateAuthenticationResponse(
        AuthenticationResponse response)
    {
        if (Request.Headers.ContainsKey("Origin"))
        {
            return new BrowserAuthenticationResponse(
                response.UserId,
                response.Email,
                response.FirstName,
                response.LastName,
                response.Roles,
                response.AccessToken,
                response.AccessTokenExpiresAtUtc);
        }

        return response;
    }
}
