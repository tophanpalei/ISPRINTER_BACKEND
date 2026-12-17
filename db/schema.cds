namespace capacity.planning;

entity UserPreferences {
    key userId             : String(100);
        isEmailEnabled     : String(5) default 'Yes';
        isCommentEnabled   : String(5) default 'No';
        isPredictedEffort  : String(5) default 'No';
        isSubTaskLavelView : String(5) default 'No';
}

entity UserJiraProjects {
    key userId   : String(20);
        teamName : String(100);
}

entity Teams {
    key name              : String(100);
        isPlanningInHours : Boolean;

        users             : Composition of many TeamUsers
                                on users.team = $self;
}

entity TeamUsers {
    key ID           : UUID @cds.on.insert: cuid;
        userId       : String(20);
        name         : String(100);
        email        : String(255);
        role         : String(50);
        isProductive : Boolean;

        team         : Association to Teams;
}

entity Assignee {
    key ID         : UUID;
        userId     : String(20);
        name       : String;
        isAssigned : Boolean;

        jiraItem   : Association to JiraItem;
}

entity dor {
    key ID          : UUID;
        name        : String;
        description : String;
}

entity Employee {
    key ID        : Integer64;
        firstName : String;
        lastName  : String;
        email     : String;
        contact   : String;
}

entity JiraEpicConfiguration {
    key ID              : UUID;
        oldJiraEpicId   : String;
        oldJiraEpicName : String;
        newJiraEpicId   : String;
        newJiraEpicName : String;
        teamName        : String;
}

entity JiraItemsDetail {
    key ID               : Integer;

        jirakey          : String;
        summary          : String;
        priority         : String;
        sprint           : String;
        status           : String;
        originalEstimate : String;
        assignee         : String;
        scrumTeam        : String;
        remark           : String;
        component        : String;
        jiralabel        : String;
        epic             : String;
        link             : String;
        fixVersions      : String;
}


entity JiraProject {
    key ID                : UUID;
        jiraProject       : String(100);
        scrumMaster       : String(100);
        productOwner      : String(100);
        manager           : String(100);
        isPlanninginHours : Boolean;
        users             : Composition of many UserD
                                on users.jiraProject = $self;
}


entity UserD {
    key ID               : UUID;
        userId           : String(100);
        name             : String(200);
        email            : String(200);
        reservedCapacity : Integer default 0;
        role             : String(50) default 'User';
        isProductive     : Boolean;
        userType         : Integer;
        jiraProject      : Association to JiraProject;
}


entity JiraSyncLogs {
    key ID         : String;
        jiraItem   : String;
        time       : String;
        statusCode : Integer;
        message    : String;
        jiraKey    : String;
        teamName   : String;
}

entity OriginalEstimate {
    key ID               : UUID;
        userId           : String(20);
        username         : String;
        originalestimate : Decimal;
        jiraItem         : Association to JiraItem;
}

entity SkillMatrix {
    key ID           : String;

        employeeId   : String;
        employeeName : String;
        scrumTeam    : String;
}


entity Users {
    key ID        : Integer;
        name      : String;
        salary    : Integer;
        teamName  : String;
        usersLogs : Composition of many UsersProject
                        on usersLogs.user = $self;
}

entity UsersContact {
    key ID      : Integer;
        phoneNo : Integer;
        user    : Association to Users;
}

entity UsersProject {
    key ID           : Integer;
        teamName     : String;
        productOwner : Integer;
        scrummaster  : Integer;
        user         : Association to Users;
}

entity JiraItemDoR {
    key ID       : UUID;
        jiraItem : Association to JiraItem;
        dor      : Association to dor;
}

entity JiraItemDoD {
    key ID       : UUID;
        jiraItem : Association to JiraItem;
        dod      : Association to dor;
}

entity JiraItem {
    key ID                : UUID;
        jirakey           : String;
        summary           : String;
        priority          : String;
        skills            : String;
        status            : String;
        isupdated         : Boolean default false;
        jiralabel         : String;
        scrumTeam         : String;
        version           : String;
        epicName          : String;
        epicId            : String;
        component         : String;
        remark            : String;
        assignees         : Composition of many Assignee
                                on assignees.jiraItem = $self;
        originalEstimates : Composition of many OriginalEstimate
                                on originalEstimates.jiraItem = $self;
        dor               : Composition of many JiraItemDoR
                                on dor.jiraItem = $self;
        dod               : Composition of many JiraItemDoD
                                on dod.jiraItem = $self;
}

entity SpillOverItems : JiraItem {
    spillOverType   : String;
    spillOverSprint : String;
    isCloned        : Boolean default false;
    teamName        : String;
}

entity SpillOverJiraItems {

    key ID              : UUID;

        spillOverType   : String;
        spillOverSprint : String;
        isCloned        : Boolean default false;
        teamName        : String;

        jiraItem        : Association to JiraItem;
}

entity SprintDetails {
    key ID        : UUID @cds.on.insert: cuid;
        sprint    : String(100);
        startDate : String(30);
        endDate   : String(30);
        remark    : String(500);
        isRunning : Boolean default false;
}

entity SprintDetailsUIH2 {
    key id            : UUID @cds.on.insert: cuid;
        currentSprint : String;
        lastSprint    : String;
        draftSprint   : String;
        teamName      : String;
        active        : String;
}

entity SprintStatus {
    key ID            : UUID @cds.on.insert: cuid;
        currentSprint : String;
        lastSprint    : String;
        draftSprint   : String;
        teamName      : String;
}

entity JiraEpic {
    key ID        : UUID;
        epicName  : String;
        summary   : String;
        epicId    : String;
        teamName  : String;
        sprint    : String(100);
        jiraItems : Association to many JiraItem
                        on jiraItems.epicId = $self.epicId;
}

entity CompanyHoliday {
    key ID            : UUID;

        holiday       : String;
        startDate     : Date;
        endDate       : Date;
        remark        : String;
        location      : String;
        type          : String;

        sprintDetails : Association to SprintDetailsUI;
}

entity EmployeeLeavesDetails {
    key ID            : UUID;
        employeeId    : String;
        employeeName  : String;
        startDate     : String;
        endDate       : String;
        remark        : String;
        location      : String;
        type          : String;
        sprintDetails : Association to SprintDetailsUI;
}

entity SprintDetailsUI {
    key ID                    : UUID;

        sprint                : String(100);
        startDate             : String(30);
        endDate               : String(30);
        remark                : String(500);

        isRunning             : Boolean default false;

        workingDays           : Integer;

        lastJiraSyncedUser    : String(100);
        lastJiraSyncedTime    : String(50);

        teamName              : String(100);

        planningInHrs         : Boolean default true;

        epics                 : Association to many JiraEpic
                                    on epics.sprint = $self.sprint;

        companyHolidays       : Composition of many CompanyHoliday
                                    on companyHolidays.sprintDetails = $self;

        employeeLeavesDetails : Composition of many EmployeeLeavesDetails
                                    on employeeLeavesDetails.sprintDetails = $self;
}


// Types

// type Attributes {
//     attributeName  : String;
//     attributeValue : String;
// }

// type DefaultItem {
//     id       : String;
//     epicName : String;
//     jiraItem : many JiraItem;
// }

// type DefinitionofDoneReady {
//     isHeader    : Boolean;
//     name        : String;
//     checked     : Boolean;
//     rank        : Integer;
//     mandatory   : Boolean;
//     assigneeIds : many String;
// }

// type JsonInput {
//     url : String;
// }

// type MailDetails {
//     customMessage           : String;
//     user                    : many String;
//     mailType                : String;
//     sprintName              : String;
//     teamName                : String;
//     sprintTotalCapacity     : many CapacityEntry;
//     sprintAvailableCapacity : many CapacityEntry;
// }

// type CapacityEntry {
//     key   : String;
//     value : Integer;
// }

// type UserD {
//     id               : Integer64;
//     userId           : String;
//     name             : String;
//     email            : String;
//     reservedCapacity : Integer default 0;
//     role             : String default 'User';
//     isProductive     : Boolean;
// }
