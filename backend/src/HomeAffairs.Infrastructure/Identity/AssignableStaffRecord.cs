namespace HomeAffairs.Infrastructure.Identity;

internal sealed class AssignableStaffRecord
{
    public Guid UserId { get; init; }

    public string FirstName { get; init; } = string.Empty;

    public string LastName { get; init; } = string.Empty;

    public string RoleCode { get; init; } = string.Empty;
}
