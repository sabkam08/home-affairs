namespace HomeAffairs.Contracts.Applications;

public sealed record AssignableStaffResponse(
    Guid UserId,
    string FirstName,
    string LastName,
    IReadOnlyCollection<string> RoleCodes);
