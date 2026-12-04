USE [HomeAffairsDb];
GO

CREATE OR ALTER FUNCTION
    [applications].Application_CanReadForUser
(
    @ApplicationId UNIQUEIDENTIFIER,
    @UserId UNIQUEIDENTIFIER
)
RETURNS TABLE
AS
RETURN
(
    SELECT CAST(1 AS BIT) AS CanRead
    WHERE EXISTS
    (
        SELECT 1
        FROM [applications].Applications AS application
        INNER JOIN [citizens].Citizens AS applicant
            ON applicant.CitizenId =
                application.ApplicantCitizenId
        WHERE application.ApplicationId =
                @ApplicationId
          AND applicant.UserId =
                @UserId
          AND applicant.IsActive = 1
    )
    OR EXISTS
    (
        SELECT 1
        FROM [applications].ApplicationAssignments AS assignment
        INNER JOIN [identity].Users AS assignedUser
            ON assignedUser.UserId =
                assignment.AssignedToUserId
        INNER JOIN [identity].UserRoles AS userRole
            ON userRole.UserId =
                assignedUser.UserId
        INNER JOIN [identity].RolePermissions AS rolePermission
            ON rolePermission.RoleId =
                userRole.RoleId
        INNER JOIN [identity].Permissions AS permission
            ON permission.PermissionId =
                rolePermission.PermissionId
        WHERE assignment.ApplicationId =
                @ApplicationId
          AND assignment.AssignedToUserId =
                @UserId
          AND assignment.IsActive = 1
          AND assignedUser.IsActive = 1
          AND permission.Code =
                N'APPLICATION.PROCESS'
    )
    OR EXISTS
    (
        SELECT 1
        FROM [applications].Applications AS application
        INNER JOIN [identity].Users AS reviewer
            ON reviewer.UserId =
                @UserId
        INNER JOIN [identity].UserRoles AS userRole
            ON userRole.UserId =
                reviewer.UserId
        INNER JOIN [identity].RolePermissions AS rolePermission
            ON rolePermission.RoleId =
                userRole.RoleId
        INNER JOIN [identity].Permissions AS permission
            ON permission.PermissionId =
                rolePermission.PermissionId
        WHERE application.ApplicationId =
                @ApplicationId
          AND application.Status =
                N'AWAITING_APPROVAL'
          AND reviewer.IsActive = 1
          AND permission.Code =
                N'APPLICATION.APPROVE'
    )
);
GO

CREATE OR ALTER PROCEDURE
    [applications].Application_GetAssignedById
    @ApplicationId UNIQUEIDENTIFIER,
    @UserId UNIQUEIDENTIFIER
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        application.ApplicationId,
        application.ApplicationNumber,
        application.ApplicationType,
        application.ApplicantCitizenId,
        application.SubjectCitizenId,
        application.Status,
        application.SubmittedAtUtc,
        application.CreatedAtUtc,
        application.UpdatedAtUtc,
        application.RowVersion
    FROM [applications].Applications AS application
    WHERE application.ApplicationId =
            @ApplicationId
      AND EXISTS
      (
          SELECT 1
          FROM [applications].Application_CanReadForUser(
              @ApplicationId,
              @UserId)
      );
END;
GO
