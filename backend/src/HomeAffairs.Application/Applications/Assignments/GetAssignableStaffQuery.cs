using HomeAffairs.Application.Abstractions.Identity;
using MediatR;

namespace HomeAffairs.Application.Applications.Assignments;

public sealed record GetAssignableStaffQuery
    : IRequest<IReadOnlyCollection<AssignableStaffMember>>;
