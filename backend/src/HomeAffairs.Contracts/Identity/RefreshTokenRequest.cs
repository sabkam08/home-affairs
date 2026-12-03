namespace HomeAffairs.Contracts.Identity;

public sealed record RefreshTokenRequest(
    string? RefreshToken = null);
