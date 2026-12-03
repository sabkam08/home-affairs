USE [HomeAffairsDb];
GO

CREATE OR ALTER PROCEDURE [identity].User_GetAssignableStaff
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        userAccount.UserId,
        userAccount.FirstName,
        userAccount.LastName,
        role.Code AS RoleCode
    FROM [identity].Users AS userAccount
    INNER JOIN [identity].UserRoles AS userRole
        ON userRole.UserId = userAccount.UserId
    INNER JOIN [identity].Roles AS role
        ON role.RoleId = userRole.RoleId
    WHERE userAccount.IsActive = 1
      AND role.Code IN
      (
          N'PRACTITIONER',
          N'SUPERVISOR'
      )
    ORDER BY
        userAccount.LastName,
        userAccount.FirstName,
        role.Code;
END;
GO
