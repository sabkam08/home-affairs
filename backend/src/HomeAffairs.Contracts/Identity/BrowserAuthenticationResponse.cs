namespace HomeAffairs.Contracts.Identity;

public sealed record BrowserAuthenticationResponse(
    Guid UserId,
    string Email,
    string FirstName,
    string LastName,
    IReadOnlyCollection<string> Roles,
    string AccessToken,
    DateTimeOffset AccessTokenExpiresAtUtc);
