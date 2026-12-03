using HomeAffairs.Application.Abstractions.Identity;
using MediatR;

namespace HomeAffairs.Application.Applications.Assignments;

internal sealed class GetAssignableStaffQueryHandler(
    IUserRepository userRepository)
    : IRequestHandler<
        GetAssignableStaffQuery,
        IReadOnlyCollection<AssignableStaffMember>>
{
    public Task<IReadOnlyCollection<AssignableStaffMember>> Handle(
        GetAssignableStaffQuery request,
        CancellationToken cancellationToken)
    {
        return userRepository.GetAssignableStaffAsync(
            cancellationToken);
    }
}
