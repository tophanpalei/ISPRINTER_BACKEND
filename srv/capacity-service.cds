using {capacity.planning as db} from '../db/schema';

service CapacityPlanningService {

    entity UserJiraProjects      as projection on db.UserJiraProjects;
    entity Teams                 as projection on db.Teams;
    entity TeamUsers             as projection on db.TeamUsers;
    entity SprintDetails         as projection on db.SprintDetails;
    entity SprintDetailsUIH2     as projection on db.SprintDetailsUIH2;
    entity SprintDetailsUI       as projection on db.SprintDetailsUI;
    entity JiraEpic              as projection on db.JiraEpic;
    entity JiraItem              as projection on db.JiraItem;
    entity Assignee              as projection on db.Assignee;
    entity OriginalEstimate      as projection on db.OriginalEstimate;
    entity JiraItemDoR           as projection on db.JiraItemDoR;
    entity JiraItemDoD           as projection on db.JiraItemDoD;
    entity dor                   as projection on db.dor;
    entity CompanyHoliday        as projection on db.CompanyHoliday;
    entity EmployeeLeavesDetails as projection on db.EmployeeLeavesDetails;
    entity UserD                 as projection on db.UserD;
    entity JiraProject           as projection on db.JiraProject;
    entity JiraEpicConfiguration as projection on db.JiraEpicConfiguration;
    entity JiraSyncLogs          as projection on db.JiraSyncLogs;
    entity SprintStatus          as projection on db.SprintStatus;
    entity UserPreferences        as projection on db.UserPreferences;
    entity SpillOverJiraItems    as projection on db.SpillOverJiraItems;

    // Fetch Team Details

    action   fetchTeamDetails(teamName: String)                              returns JiraProjectUIH3Response;

    //Fetch version data
    action   fetchVersionData(teamName: String(100))                         returns array of VersionResponse;
    //Fetch Epic Data
    action   fetchEpicData(teamName: String(100))                            returns LargeString;
    //Fetch Active Spring
    action   fetchLastSprintItems(teamName: String)                          returns SprintDetailsUIH2;
    //Fetch Complete sprint items details
    action   fetchCompleteDetails(sprint: String(50), teamName: String(100)) returns LargeString;
    action   fetchCurrentSprint(teamName: String)                            returns SprintDetailsUIH2;
    function fetchTopicData(teamName: String)                                returns many Component;
    function fetchSpillOverItems(teamName: String)                           returns array of JiraItem;
    action   updateSprintDetails(data: SprintDetailsUIUpdate)                returns SprintDetailsUI;

    // Jira sync actions
    action   syncWithJira(teamName: String, sprintData: LargeString)                   returns LargeString;
    action   jiraSyncOne(teamName: String, item: LargeString)                          returns LargeString;
    action   checkBulkClosureProgress(sprintName: String, teamName: String)            returns String;
    action   closeMassItems(sprintName: String, teamName: String)                       returns String;
    action   sendNotificationMail(teamName: String, mailDetails: LargeString)          returns String;
    action   fetchReleaseViewData(teamName: String, fixVersion: String)                returns LargeString;
    action   fetchJiraItemByKey(key: String)                                           returns JiraItemKeyResponse;

    type UserDResponse {
        userId           : String(100);
        name             : String(200);
        email            : String(200);
        reservedCapacity : Integer;
        role             : String(50);
        isProductive     : Boolean;
    }

    type VersionResponse {
        id          : String(100);
        name        : String(200);
        description : String(500);
        archived    : Boolean;
        released    : Boolean;
        projectId   : Integer;
        self        : String(500);
    }

    type JiraProjectUIH3Response {
        ID                : UUID;
        isPlanninginHours : Boolean;
        scrumMaster       : String(100);
        productOwner      : String(100);
        teamName          : String(100);
        active            : String(30);
        fieldvalue        : LargeString;

        users             : array of UserDResponse;
        productiveUsers   : array of UserDResponse;
    }

    type Component {
        componentId         : String(50);
        componentName       : String(200);
        assigneeUserId      : String(50);
        assigneeDisplayName : String(200);
        active              : Boolean;
        project             : String(100);
        projectId           : Integer;
    }
    // ============================================================
    // DEEP UPDATE TYPES
    // ============================================================

    type SprintDetailsUIUpdate {
        ID                    : UUID;
        sprint                : String(100);
        startDate             : String(30);
        endDate               : String(30);
        remark                : String(500);
        isRunning             : Boolean;
        workingDays           : Integer;
        lastJiraSyncedUser    : String(100);
        lastJiraSyncedTime    : String(50);
        teamName              : String(100);
        planningInHrs         : Boolean;
        companyHolidays       : many CompanyHolidayUpdate;
        employeeLeavesDetails : many EmployeeLeavesDetailsUpdate;
        epics                 : many JiraEpicUpdate;
    }


    // ============================================================
    // COMPANY HOLIDAY
    // ============================================================

    type CompanyHolidayUpdate {
        ID        : UUID;
        holiday   : String;
        startDate : Date;
        endDate   : Date;
        remark    : String;
        location  : String;
        type      : String;
    }


    // ============================================================
    // EMPLOYEE LEAVE
    // ============================================================

    type EmployeeLeavesDetailsUpdate {
        ID           : UUID;
        employeeId   : String;
        employeeName : String;
        startDate    : String;
        endDate      : String;
        remark       : String;
        location     : String;
        type         : String;
    }


    // ============================================================
    // JIRA EPIC
    // ============================================================

    type JiraEpicUpdate {
        ID        : UUID;
        summary   : String;
        epicName  : String;
        epicId    : String;
        teamName  : String;
        sprint    : String(100);

        jiraItems : many JiraItemUpdate;
    }


    // ============================================================
    // JIRA ITEM
    // ============================================================

    type JiraItemUpdate {
        ID                : UUID;
        jirakey           : String;
        summary           : String;
        priority          : String;
        skills            : String;
        status            : String;
        isupdated         : Boolean;
        jiralabel         : String;
        scrumTeam         : String;
        version           : String;
        epicName          : String;
        epicId            : String;
        component         : String;
        remark            : String;
        assignees         : many AssigneeUpdate;
        originalEstimates : many OriginalEstimateUpdate;
        dor               : many JiraItemDoRUpdate;
        dod               : many JiraItemDoDUpdate;
    }


    // ============================================================
    // ASSIGNEE
    // ============================================================

    type AssigneeUpdate {
        ID         : UUID;
        userId     : String(20);
        name       : String;
        isAssigned : Boolean;
    }


    // ============================================================
    // ORIGINAL ESTIMATE
    // ============================================================

    type OriginalEstimateUpdate {
        ID               : UUID;
        userId           : String(20);
        username         : String;
        originalestimate : Decimal;
    }


    // ============================================================
    // JIRA ITEM - DOR
    // ============================================================

    type JiraItemDoRUpdate {
        ID  : UUID;

        dor : DorUpdate;
    }


    // ============================================================
    // JIRA ITEM - DOD
    // ============================================================

    type JiraItemDoDUpdate {
        ID  : UUID;
        dod : DorUpdate;
    }


    // ============================================================
    // DOR
    // ============================================================

    type DorUpdate {
        ID          : UUID;
        name        : String;
        description : String;
    }

    type JiraItemKeyResponse {
        Json : String;
    }

}
