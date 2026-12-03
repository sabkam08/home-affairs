namespace HomeAffairs.Application.Abstractions.Identity;

public sealed record AssignableStaffMember(
    Guid UserId,
    string FirstName,
    string LastName,
    IReadOnlyCollection<string> RoleCodes);
