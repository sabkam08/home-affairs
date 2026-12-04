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
);
GO

CREATE OR ALTER PROCEDURE
    [applications].Application_GetStatusHistoryForApplicant
    @ApplicationId UNIQUEIDENTIFIER,
    @UserId UNIQUEIDENTIFIER
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS
    (
        SELECT 1
        FROM [applications].Application_CanReadForUser(
            @ApplicationId,
            @UserId)
    )
    BEGIN;
        THROW 52410,
            'The application could not be found.',
            1;
    END;

    SELECT
        history.ApplicationStatusHistoryId,
        history.ApplicationId,
        history.FromStatus,
        history.ToStatus,
        history.ChangedByUserId,
        history.Reason,
        history.ChangedAtUtc
    FROM [applications].ApplicationStatusHistory AS history
    WHERE history.ApplicationId =
        @ApplicationId
    ORDER BY
        history.ChangedAtUtc,
        history.ApplicationStatusHistoryId;
END;
GO

CREATE OR ALTER PROCEDURE
    [documents].Document_GetByApplicationForApplicant
    @ApplicationId UNIQUEIDENTIFIER,
    @UserId UNIQUEIDENTIFIER
AS
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS
    (
        SELECT 1
        FROM [applications].Application_CanReadForUser(
            @ApplicationId,
            @UserId)
    )
    BEGIN;
        THROW 53101,
            'The application could not be found.',
            1;
    END;

    SELECT
        document.DocumentId,
        document.LogicalDocumentId,
        document.VersionNumber,
        document.ApplicationId,
        document.DocumentType,
        document.FileName,
        document.ContentType,
        document.FileExtension,
        document.FileSizeBytes,
        document.ContentHash,
        document.UploadedByUserId,
        document.IsActive,
        document.CreatedAtUtc,
        document.UpdatedAtUtc,
        document.RowVersion
    FROM [documents].Documents AS document
    WHERE document.ApplicationId =
            @ApplicationId
      AND document.IsActive = 1
    ORDER BY
        document.CreatedAtUtc,
        document.DocumentId;
END;
GO

CREATE OR ALTER PROCEDURE
    [documents].DocumentRequirement_GetReadinessForApplicant
    @ApplicationId UNIQUEIDENTIFIER,
    @UserId UNIQUEIDENTIFIER
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @ApplicationType NVARCHAR(60);

    SELECT
        @ApplicationType = application.ApplicationType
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

    IF @ApplicationType IS NULL
    BEGIN;
        THROW 53301,
            'The application could not be found.',
            1;
    END;

    SELECT
        requirement.DocumentRequirementId,
        requirement.ApplicationType,
        requirement.DocumentType,
        requirement.DisplayName,
        requirement.Description,
        requirement.IsRequired,
        requirement.MinimumCount,
        COUNT(document.DocumentId) AS UploadedCount,
        CAST(
            CASE
                WHEN COUNT(document.DocumentId) >=
                     requirement.MinimumCount
                THEN 1
                ELSE 0
            END
            AS BIT
        ) AS IsSatisfied
    FROM [documents].DocumentRequirements AS requirement
    LEFT JOIN [documents].Documents AS document
        ON document.ApplicationId =
            @ApplicationId
       AND document.DocumentType =
            requirement.DocumentType
       AND document.IsActive = 1
    WHERE requirement.ApplicationType =
            @ApplicationType
      AND requirement.IsActive = 1
      AND requirement.IsRequired = 1
    GROUP BY
        requirement.DocumentRequirementId,
        requirement.ApplicationType,
        requirement.DocumentType,
        requirement.DisplayName,
        requirement.Description,
        requirement.IsRequired,
        requirement.MinimumCount
    ORDER BY
        requirement.DocumentType;
END;
GO

CREATE OR ALTER PROCEDURE
    [documents].Document_GetContentForApplicant
    @DocumentId UNIQUEIDENTIFIER,
    @ApplicationId UNIQUEIDENTIFIER,
    @UserId UNIQUEIDENTIFIER
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        document.DocumentId,
        document.FileName,
        document.ContentType,
        document.FileSizeBytes,
        document.ContentHash,
        document.Content
    FROM [documents].Documents AS document
    WHERE document.DocumentId =
            @DocumentId
      AND document.ApplicationId =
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

CREATE OR ALTER PROCEDURE
    [workflow].WorkflowInstance_GetForApplicant
    @ApplicationId UNIQUEIDENTIFIER,
    @UserId UNIQUEIDENTIFIER
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        instance.WorkflowInstanceId,
        instance.WorkflowDefinitionId,
        instance.ApplicationId,
        instance.CurrentStateCode,
        instance.StartedAtUtc,
        instance.CompletedAtUtc,
        instance.CreatedAtUtc,
        instance.UpdatedAtUtc,
        instance.RowVersion,
        definition.ApplicationType,
        definition.Name AS WorkflowName,
        definition.Version AS WorkflowVersion
    FROM [workflow].WorkflowInstances AS instance
    INNER JOIN [workflow].WorkflowDefinitions AS definition
        ON definition.WorkflowDefinitionId =
            instance.WorkflowDefinitionId
    WHERE instance.ApplicationId =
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

CREATE OR ALTER PROCEDURE
    [birth].BirthServiceDetails_GetForApplicant
    @ApplicationId UNIQUEIDENTIFIER,
    @UserId UNIQUEIDENTIFIER
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        detail.BirthServiceDetailsId,
        detail.ApplicationId,
        application.ApplicationType,
        detail.ChildFirstName,
        detail.ChildMiddleNames,
        detail.ChildLastName,
        detail.ChildDateOfBirth,
        detail.ChildSex,
        detail.PlaceOfBirth,
        detail.ProvinceOfBirth,
        detail.CountryOfBirth,
        detail.MotherFirstName,
        detail.MotherLastName,
        detail.MotherIdNumber,
        detail.FatherFirstName,
        detail.FatherLastName,
        detail.FatherIdNumber,
        detail.CurrentCertificateNumber,
        detail.RequestReason,
        detail.CreatedAtUtc,
        detail.UpdatedAtUtc,
        detail.RowVersion
    FROM [birth].BirthServiceDetails AS detail
    INNER JOIN [applications].Applications AS application
        ON application.ApplicationId =
            detail.ApplicationId
    WHERE detail.ApplicationId =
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

CREATE OR ALTER PROCEDURE
    [smartid].SmartIdServiceDetails_GetForApplicant
    @ApplicationId UNIQUEIDENTIFIER,
    @UserId UNIQUEIDENTIFIER
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        detail.SmartIdServiceDetailsId,
        detail.ApplicationId,
        application.ApplicationType,
        detail.ExistingSmartIdNumber,
        detail.RequestedFirstName,
        detail.RequestedMiddleNames,
        detail.RequestedLastName,
        detail.RequestedDateOfBirth,
        detail.RequestedSex,
        detail.ReplacementReason,
        detail.IncidentDate,
        detail.PoliceCaseNumber,
        detail.PoliceStation,
        detail.DamageDescription,
        detail.CorrectionField,
        detail.CurrentValue,
        detail.RequestedValue,
        detail.RequestReason,
        detail.CreatedAtUtc,
        detail.UpdatedAtUtc,
        detail.RowVersion
    FROM [smartid].SmartIdServiceDetails AS detail
    INNER JOIN [applications].Applications AS application
        ON application.ApplicationId =
            detail.ApplicationId
    WHERE detail.ApplicationId =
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
