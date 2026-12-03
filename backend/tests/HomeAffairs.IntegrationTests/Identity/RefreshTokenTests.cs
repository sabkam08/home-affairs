using System.Net;
using System.Net.Http.Json;
using FluentAssertions;
using HomeAffairs.Contracts.Identity;
using HomeAffairs.IntegrationTests.Infrastructure;
using Microsoft.AspNetCore.Mvc.Testing;
using System.Text.Json;

namespace HomeAffairs.IntegrationTests.Identity;

[Collection(IntegrationTestCollection.Name)]
public sealed class RefreshTokenTests(
    HomeAffairsApiFactory factory)
{
    [Fact]
    public async Task Refresh_should_rotate_token()
    {
        var registered =
            await IdentityTestHelper
                .RegisterCitizenAsync(factory);

        var response =
            await factory.Client.PostAsJsonAsync(
                "/api/v1/auth/refresh",
                new RefreshTokenRequest(
                    registered.RefreshToken));

        response.StatusCode
            .Should()
            .Be(HttpStatusCode.OK);

        var refreshed =
            await response.Content.ReadFromJsonAsync<
                TestAuthenticationResponse>();

        refreshed.Should().NotBeNull();

        refreshed!.AccessToken
            .Should()
            .NotBeNullOrWhiteSpace();

        refreshed.RefreshToken
            .Should()
            .NotBeNullOrWhiteSpace();

        refreshed.RefreshToken
            .Should()
            .NotBe(registered.RefreshToken);

        var revokedCount =
            await factory.QueryScalarAsync<int>(
                $"""
                 SELECT COUNT(1)
                 FROM [identity].RefreshTokens
                 WHERE UserId = '{registered.UserId}'
                   AND RevokedAtUtc IS NOT NULL
                   AND ReplacedByTokenId IS NOT NULL;
                 """);

        revokedCount
            .Should()
            .BeGreaterThanOrEqualTo(1);
    }

    [Fact]
    public async Task Reusing_rotated_token_should_revoke_active_family()
    {
        var registered =
            await IdentityTestHelper
                .RegisterCitizenAsync(factory);

        var firstRefreshResponse =
            await factory.Client.PostAsJsonAsync(
                "/api/v1/auth/refresh",
                new RefreshTokenRequest(
                    registered.RefreshToken));

        firstRefreshResponse.EnsureSuccessStatusCode();

        var firstRefresh =
            await firstRefreshResponse.Content
                .ReadFromJsonAsync<
                    TestAuthenticationResponse>();

        firstRefresh.Should().NotBeNull();

        var reuseResponse =
            await factory.Client.PostAsJsonAsync(
                "/api/v1/auth/refresh",
                new RefreshTokenRequest(
                    registered.RefreshToken));

        reuseResponse.StatusCode
            .Should()
            .Be(HttpStatusCode.Unauthorized);

        var replacementResponse =
            await factory.Client.PostAsJsonAsync(
                "/api/v1/auth/refresh",
                new RefreshTokenRequest(
                    firstRefresh!.RefreshToken));

        replacementResponse.StatusCode
            .Should()
            .Be(HttpStatusCode.Unauthorized);

        var eventCount =
            await factory.QueryScalarAsync<int>(
                $"""
                 SELECT COUNT(1)
                 FROM [identity].SecurityEvents
                 WHERE UserId = '{registered.UserId}'
                   AND EventType =
                       'REFRESH_TOKEN_REUSE_DETECTED';
                 """);

        eventCount.Should().BeGreaterThanOrEqualTo(1);
    }

    [Fact]
    public async Task Browser_refresh_cookie_should_rotate_and_logout_should_revoke_it()
    {
        using var client = factory.CreateClient(
            new WebApplicationFactoryClientOptions
            {
                HandleCookies = false
            });

        using var registerRequest = new HttpRequestMessage(
            HttpMethod.Post,
            "/api/v1/auth/register")
        {
            Content = JsonContent.Create(
                new RegisterRequest(
                    IdentityTestHelper.UniqueEmail("browser"),
                    IdentityTestHelper.ValidPassword,
                    "Browser",
                    "Citizen"))
        };
        registerRequest.Headers.Add("Origin", "http://localhost:4200");

        var registerResponse = await client.SendAsync(registerRequest);
        registerResponse.StatusCode.Should().Be(HttpStatusCode.Created);
        var setCookieHeader = registerResponse.Headers
            .GetValues("Set-Cookie")
            .Single();
        setCookieHeader.ToLowerInvariant()
            .Should()
            .Contain("httponly")
            .And.Contain("samesite=lax");
        var registrationBody = await registerResponse.Content.ReadAsStringAsync();
        using (var json = JsonDocument.Parse(registrationBody))
        {
            json.RootElement.TryGetProperty("refreshToken", out _).Should().BeFalse();
        }

        var initialCookie = ReadRefreshCookie(registerResponse);

        using var refreshRequest = new HttpRequestMessage(
            HttpMethod.Post,
            "/api/v1/auth/refresh")
        {
            Content = JsonContent.Create(new RefreshTokenRequest())
        };
        refreshRequest.Headers.Add("Origin", "http://localhost:4200");
        refreshRequest.Headers.Add("Cookie", initialCookie);

        var refreshResponse = await client.SendAsync(refreshRequest);
        refreshResponse.StatusCode.Should().Be(HttpStatusCode.OK);
        var refreshBody = await refreshResponse.Content.ReadAsStringAsync();
        using (var json = JsonDocument.Parse(refreshBody))
        {
            json.RootElement.TryGetProperty("refreshToken", out _).Should().BeFalse();
        }
        var rotatedCookie = ReadRefreshCookie(refreshResponse);
        rotatedCookie.Should().NotBe(initialCookie);

        using var logoutRequest = new HttpRequestMessage(
            HttpMethod.Post,
            "/api/v1/auth/logout")
        {
            Content = JsonContent.Create(new LogoutRequest())
        };
        logoutRequest.Headers.Add("Origin", "http://localhost:4200");
        logoutRequest.Headers.Add("Cookie", rotatedCookie);

        var logoutResponse = await client.SendAsync(logoutRequest);
        logoutResponse.StatusCode.Should().Be(HttpStatusCode.NoContent);

        using var reusedCookieRequest = new HttpRequestMessage(
            HttpMethod.Post,
            "/api/v1/auth/refresh")
        {
            Content = JsonContent.Create(new RefreshTokenRequest())
        };
        reusedCookieRequest.Headers.Add("Origin", "http://localhost:4200");
        reusedCookieRequest.Headers.Add("Cookie", rotatedCookie);

        var reusedCookieResponse = await client.SendAsync(reusedCookieRequest);
        reusedCookieResponse.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task Browser_refresh_cookie_should_reject_untrusted_origin()
    {
        using var client = factory.CreateClient(
            new WebApplicationFactoryClientOptions
            {
                HandleCookies = false
            });

        using var registerRequest = new HttpRequestMessage(
            HttpMethod.Post,
            "/api/v1/auth/register")
        {
            Content = JsonContent.Create(
                new RegisterRequest(
                    IdentityTestHelper.UniqueEmail("browser-origin"),
                    IdentityTestHelper.ValidPassword,
                    "Browser",
                    "Citizen"))
        };
        registerRequest.Headers.Add("Origin", "http://localhost:4200");
        var registerResponse = await client.SendAsync(registerRequest);
        registerResponse.StatusCode.Should().Be(HttpStatusCode.Created);
        var cookie = ReadRefreshCookie(registerResponse);

        using var refreshRequest = new HttpRequestMessage(
            HttpMethod.Post,
            "/api/v1/auth/refresh")
        {
            Content = JsonContent.Create(new RefreshTokenRequest())
        };
        refreshRequest.Headers.Add("Origin", "https://untrusted.example");
        refreshRequest.Headers.Add("Cookie", cookie);

        var response = await client.SendAsync(refreshRequest);
        response.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    private static string ReadRefreshCookie(
        HttpResponseMessage response)
    {
        var cookieHeader = response.Headers
            .GetValues("Set-Cookie")
            .Single(value => value.StartsWith(
                "home-affairs.refresh=",
                StringComparison.Ordinal));

        return cookieHeader[..cookieHeader.IndexOf(';')];
    }
}
