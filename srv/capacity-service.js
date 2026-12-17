import cds from '@sap/cds';
import { getJiraData, postJiraData } from './jira-client.js';

const { SELECT, UPDATE, INSERT } = cds.ql;

export default cds.service.impl(function () {

    // Fetch complete team details
    this.on("fetchTeamDetails", async (req) => {

        const { teamName } = req.data;

        if (!teamName) {
            return req.error(400, "teamName is required");
        }

        const { JiraProject, UserD } =
            cds.entities("capacity.planning");

        // 1. Fetch Jira project using team name
        const project = await SELECT.one
            .from(JiraProject)
            .where({
                jiraProject: teamName
            });

        if (!project) {
            return req.error(
                404,
                `Jira project not found for team ${teamName}`
            );
        }

        // 2. Fetch all users belonging to this Jira project
        const users = await SELECT
            .from(UserD)
            .where({
                jiraProject_ID: project.ID
            });

        // 3. Fetch productive users
        const productiveUsers = users.filter(
            user => user.isProductive === true
        );

        // 4. Map UserD to UserDResponse
        const mapUser = (user) => ({
            userId: user.userId,
            name: user.name,
            email: user.email,
            reservedCapacity: user.reservedCapacity,
            role: user.role,
            isProductive: user.isProductive
        });

        return {
            ID: project.ID,
            isPlanninginHours: project.isPlanninginHours,
            scrumMaster: project.scrumMaster,
            productOwner: project.productOwner,
            teamName: project.jiraProject,
            active: "Active",
            fieldvalue: null,
            users: users.map(mapUser),
            productiveUsers: productiveUsers.map(mapUser)
        };
    });

    //Fetch Version Data
    this.on('fetchVersionData', async (req) => {

        const { teamName } = req.data;

        const jiraUrl =
            `rest/api/2/project/` +
            `${encodeURIComponent(teamName)}/versions`;

        try {

            const data = await getJiraData(jiraUrl);

            return data;

        } catch (error) {

            return req.reject(
                500,
                'Unable to connect to Jira'
            );
        }
    });

    //Fetch Epic Data
    this.on('fetchEpicData', async (req) => {

        const { teamName } = req.data;

        const jql =
            `project = ${teamName} ` +
            `AND status not in (Done,Resolved,Closed) ` +
            `and type in (Epic)`;

        const jiraUrl =
            `rest/api/2/search?jql=${encodeURIComponent(jql)}`;

        try {
            return await getJiraData(jiraUrl);
        } catch (error) {
            return req.reject(
                500,
                'Unable to connect to Jira'
            );
        }
    });

    //Fetch Active Spring
    this.on("fetchLastSprintItems", async (req) => {

        const { teamName } = req.data;
        // Get the CAP entity exposed by this service
        const { SprintDetailsUIH2 } = this.entities;

        try {
            // 1. Get existing sprint details from DB
            const sprintDetails = await SELECT.one
                .from(SprintDetailsUIH2)
                .where({ teamName });

            // 2. Find Jira board
            const boardUrl = `rest/agile/1.0/board?name=${encodeURIComponent(teamName)}&type=scrum`;
            const boardData = await getJiraData(boardUrl);

            const board = boardData.values?.find(
                item => item.name === teamName
            );

            if (!board) {
                return req.reject(
                    404,
                    `No Jira board found for team ${teamName}`
                );
            }

            // 3. Find active sprint
            const sprintUrl =
                `rest/agile/1.0/board/${board.id}/sprint?state=active`;
            const sprintData = await getJiraData(sprintUrl);
            const activeSprint = sprintData.values?.[0];

            // 4. No active sprint
            if (!activeSprint) {
                return {
                    id: sprintDetails?.id || "",
                    currentSprint: "",
                    lastSprint: sprintDetails?.lastSprint || "",
                    draftSprint: sprintDetails?.draftSprint || "",
                    teamName: teamName,
                    active: "Inactive"
                };
            }
            // 5. Active sprint found
            return {
                id: sprintDetails?.id || "",
                // From Jira
                currentSprint: activeSprint.name || "",
                // From SprintDetailsUIH2 DB
                lastSprint: sprintDetails?.lastSprint || "",
                draftSprint: sprintDetails?.draftSprint || "",
                teamName: teamName,
                active: activeSprint.state || ""
            };

        } catch (error) {
            console.error(
                "fetchLastSprintItems failed:",
                error
            );
            return req.reject(
                500,
                `Unable to fetch sprint data from Jira: ${error.message}`
            );
        }
    });

    // Fetch complete sprint items details
    this.on("fetchCompleteDetails", async (req) => {
        const { sprint, teamName } = req.data;
        const { SprintDetailsUI } = cds.entities("capacity.planning");
        const sprintDetails = await SELECT.one
            .from(SprintDetailsUI)
            .columns(
                "*",
                // Sprint → Epics → Jira Items → all linked entities
                {
                    ref: ["epics"],
                    expand: [
                        "*",
                        {
                            ref: ["jiraItems"],
                            expand: [
                                "*",

                                // JiraItem → Assignees
                                {
                                    ref: ["assignees"],
                                    expand: ["*"]
                                },

                                // JiraItem → Original Estimates
                                {
                                    ref: ["originalEstimates"],
                                    expand: ["*"]
                                },

                                // JiraItem → DoR → dor master
                                {
                                    ref: ["dor"],
                                    expand: [
                                        "*",
                                        {
                                            ref: ["dor"],
                                            expand: ["*"]
                                        }
                                    ]
                                },

                                // JiraItem → DoD → dor master
                                {
                                    ref: ["dod"],
                                    expand: [
                                        "*",
                                        {
                                            ref: ["dod"],
                                            expand: ["*"]
                                        }
                                    ]
                                }
                            ]
                        }
                    ]
                },

                // Sprint → Company Holidays
                {
                    ref: ["companyHolidays"],
                    expand: ["*"]
                },

                // Sprint → Employee Leaves
                {
                    ref: ["employeeLeavesDetails"],
                    expand: ["*"]
                }
            )
            .where({
                sprint: sprint,
                teamName: teamName
            });

        if (!sprintDetails) {
            return req.error(
                404,
                `Sprint ${sprint} not found for team ${teamName}`
            );
        }

        return sprintDetails;
    });

    //Fetch Currentsprint details
    this.on("fetchCurrentSprint", async (req) => {

        const { teamName } = req.data;

        const { SprintDetailsUIH2 } = cds.entities("capacity.planning");

        const currentSprint = await SELECT.one
            .from(SprintDetailsUIH2)
            .where({
                teamName: teamName
            });

        if (!currentSprint) {
            return {};
        }

        return currentSprint;
    });

    //Fetch Topic Data
    this.on("fetchTopicData", async (req) => {

        const { teamName } = req.data;

        if (!teamName) {
            return req.error(400, "Team name is required");
        }

        try {

            const components = await getJiraData(
                `rest/api/2/project/${teamName}/components`
            );

            return components.map(component => ({
                componentId: component.id,
                componentName: component.name,
                assigneeUserId: component.assignee?.name || null,
                assigneeDisplayName: component.assignee?.displayName || null,
                active: component.assignee?.active ?? false,
                project: component.project,
                projectId: component.projectId
            }));

        } catch (error) {

            console.error("Jira component API error:", error);

            return req.error(
                500,
                `Failed to fetch Jira components: ${error.message}`
            );
        }
    });
    //Fetch Spill Over Items
    this.on("fetchSpillOverItems", async (req) => {

        const { teamName } = req.data;

        // 1. Fetch Jira items for the team
        const jiraItems = await SELECT.from("capacity.planning.JiraItem")
            .where({ scrumTeam: teamName });

        if (!jiraItems || jiraItems.length === 0) {
            return [];
        }

        // 2. Fetch spill-over information
        const spillOverItems = await SELECT.from("capacity.planning.SpillOverItems")
            .where({
                teamName: teamName
            });

        // 3. Create lookup by Jira key
        const spillOverMap = new Map();

        for (const spillItem of spillOverItems) {
            if (!spillItem.isCloned) {
                spillOverMap.set(spillItem.jirakey, spillItem);
            }
        }

        // 4. Extend each JiraItem with spill-over information
        return jiraItems.map(jiraItem => {

            const spillItem = spillOverMap.get(jiraItem.jirakey);

            return {
                ...jiraItem,

                spillOverType: spillItem?.spillOverType ?? "",
                spillOverSprint: spillItem?.spillOverSprint ?? "",
                isCloned: spillItem?.isCloned ?? false,
                teamName: spillItem?.teamName ?? teamName
            };
        });
    });

    // =========================================================
    // UPDATE SPRINT DETAILS - DEEP UPSERT
    // Existing  -> UPDATE
    // New       -> INSERT
    // Missing   -> UNTOUCHED
    // =========================================================

    this.on("updateSprintDetails", async (req) => {
        const tx = cds.tx(req);
        try {
            const data = req.data.data;
            if (!data) {
                return req.error(
                    400,
                    "SprintDetailsUI data is required"
                );
            }

            if (!data.ID) {
                return req.error(
                    400,
                    "SprintDetailsUI ID is required"
                );
            }
            // Check SprintDetailsUI exists
            const existingSprint = await tx.run(
                SELECT.one
                    .from("capacity.planning.SprintDetailsUI")
                    .where({
                        ID: data.ID
                    })
            );

            if (!existingSprint) {
                return req.error(
                    404,
                    `SprintDetailsUI ${data.ID} not found`
                );
            }
            // 1. UPDATE SPRINT DETAILS UI
            await tx.run(
                UPDATE("capacity.planning.SprintDetailsUI")
                    .set({
                        sprint: data.sprint,
                        startDate: data.startDate,
                        endDate: data.endDate,
                        remark: data.remark,
                        isRunning: data.isRunning,
                        workingDays: data.workingDays,
                        lastJiraSyncedUser: data.lastJiraSyncedUser,
                        lastJiraSyncedTime: data.lastJiraSyncedTime,
                        teamName: data.teamName,
                        planningInHrs: data.planningInHrs
                    })
                    .where({
                        ID: data.ID
                    })
            );
            // 2. COMPANY HOLIDAYS
            if (Array.isArray(data.companyHolidays)) {

                await syncCompanyHolidays(
                    tx,
                    data.ID,
                    data.companyHolidays
                );
            }

            // 3. EMPLOYEE LEAVES

            if (Array.isArray(data.employeeLeavesDetails)) {

                await syncEmployeeLeaves(
                    tx,
                    data.ID,
                    data.employeeLeavesDetails
                );
            }

            // 4. JIRA EPICS

            if (Array.isArray(data.epics)) {

                await syncEpics(
                    tx,
                    data.sprint,
                    data.epics
                );
            }

            // 5. FETCH RESULT BEFORE COMMIT (tx must still be open)

            const result = await tx.run(
                SELECT.one
                    .from("capacity.planning.SprintDetailsUI")
                    .where({ ID: data.ID })
            );

            // 6. COMMIT TRANSACTION

            await tx.commit();

            return result;

        } catch (error) {

            await tx.rollback();

            console.error(
                "updateSprintDetails failed:",
                error
            );

            return req.error(
                500,
                error.message
            );
        }
    });
    // =============================================================
    // COMPANY HOLIDAY
    // Existing -> UPDATE
    // New      -> INSERT
    // Missing  -> UNTOUCHED
    // =============================================================

    async function syncCompanyHolidays(
        tx,
        sprintDetailsID,
        incoming
    ) {

        for (const item of incoming) {
            const values = {
                holiday: item.holiday,
                startDate: item.startDate,
                endDate: item.endDate,
                remark: item.remark,
                location: item.location,
                type: item.type,
                sprintDetails_ID: sprintDetailsID
            };

            let existing = null;
            // Find existing by ID
            if (item.ID) {

                existing = await tx.run(
                    SELECT.one
                        .from("capacity.planning.CompanyHoliday")
                        .where({
                            ID: item.ID
                        })
                );
            }

            // Existing -> UPDATE

            if (existing) {

                await tx.run(
                    UPDATE("capacity.planning.CompanyHoliday")
                        .set(values)
                        .where({
                            ID: existing.ID
                        })
                );

            }

            // New -> INSERT

            else {

                values.ID = item.ID || cds.utils.uuid();

                await tx.run(
                    INSERT.into(
                        "capacity.planning.CompanyHoliday"
                    ).entries(values)
                );
            }
        }
    }


    // =============================================================
    // EMPLOYEE LEAVES
    // Existing -> UPDATE
    // New      -> INSERT
    // Missing  -> UNTOUCHED
    // =============================================================

    async function syncEmployeeLeaves(
        tx,
        sprintDetailsID,
        incoming
    ) {

        for (const item of incoming) {

            const values = {
                employeeId: item.employeeId,
                employeeName: item.employeeName,
                startDate: item.startDate,
                endDate: item.endDate,
                remark: item.remark,
                location: item.location,
                type: item.type,
                sprintDetails_ID: sprintDetailsID
            };
            let existing = null;

            // Find by ID

            if (item.ID) {

                existing = await tx.run(
                    SELECT.one
                        .from(
                            "capacity.planning.EmployeeLeavesDetails"
                        )
                        .where({
                            ID: item.ID
                        })
                );
            }

            // UPDATE

            if (existing) {

                await tx.run(
                    UPDATE(
                        "capacity.planning.EmployeeLeavesDetails"
                    )
                        .set(values)
                        .where({
                            ID: existing.ID
                        })
                );

            }

            // INSERT

            else {

                values.ID = item.ID || cds.utils.uuid();

                await tx.run(
                    INSERT.into(
                        "capacity.planning.EmployeeLeavesDetails"
                    ).entries(values)
                );
            }
        }
    }


    // =============================================================
    // JIRA EPIC
    //
    // Existing -> UPDATE
    // New      -> INSERT
    // Missing  -> UNTOUCHED
    //
    // Existing Epic is identified by:
    //     1. ID
    //     2. epicId + sprint
    // =============================================================

    async function syncEpics(
        tx,
        sprint,
        incoming
    ) {

        for (const epic of incoming) {

            if (!epic.epicId) {

                throw new Error(
                    "epicId is required for JiraEpic"
                );
            }


            let existingEpic = null;

            // 1. Find by ID

            if (epic.ID) {

                existingEpic = await tx.run(
                    SELECT.one
                        .from("capacity.planning.JiraEpic")
                        .where({
                            ID: epic.ID
                        })
                );
            }

            // 2. Find by epicId + sprint

            if (!existingEpic) {

                existingEpic = await tx.run(
                    SELECT.one
                        .from("capacity.planning.JiraEpic")
                        .where({
                            epicId: epic.epicId,
                            sprint: sprint
                        })
                );
            }

            const values = {

                epicName: epic.epicName,
                epicId: epic.epicId,
                teamName: epic.teamName,
                summary: epic.summary,

                // Always use parent sprint
                sprint: sprint
            };

            let epicID;

            // EXISTING -> UPDATE

            if (existingEpic) {

                epicID = existingEpic.ID;

                await tx.run(
                    UPDATE("capacity.planning.JiraEpic")
                        .set(values)
                        .where({
                            ID: epicID
                        })
                );
            }

            // NEW -> INSERT

            else {

                epicID = epic.ID || cds.utils.uuid();

                await tx.run(
                    INSERT.into(
                        "capacity.planning.JiraEpic"
                    ).entries({

                        ID: epicID,

                        ...values
                    })
                );
            }

            // SYNC JIRA ITEMS

            if (Array.isArray(epic.jiraItems)) {

                await syncJiraItems(
                    tx,
                    epic.epicId,
                    epic.jiraItems
                );
            }
        }
    }


    // =============================================================
    // JIRA ITEM
    //
    // Existing -> UPDATE
    // New      -> INSERT
    // Missing  -> UNTOUCHED
    //
    // Existing JiraItem identified by:
    //     1. ID
    //     2. jirakey + epicId
    // =============================================================

    async function syncJiraItems(
        tx,
        epicId,
        incoming
    ) {

        for (const item of incoming) {

            if (!item.jirakey) {

                throw new Error(
                    "jirakey is required for JiraItem"
                );
            }

            let existingItem = null;

            // 1. Find by ID

            if (item.ID) {

                existingItem = await tx.run(
                    SELECT.one
                        .from("capacity.planning.JiraItem")
                        .where({
                            ID: item.ID
                        })
                );
            }

            // 2. Find by Jira Key + Epic

            if (!existingItem) {

                existingItem = await tx.run(
                    SELECT.one
                        .from("capacity.planning.JiraItem")
                        .where({
                            jirakey: item.jirakey,
                            epicId: epicId
                        })
                );
            }


            const values = {

                jirakey: item.jirakey,
                summary: item.summary,
                priority: item.priority,
                skills: item.skills,
                status: item.status,
                isupdated: item.isupdated,
                jiralabel: item.jiralabel,
                scrumTeam: item.scrumTeam,
                version: item.version,
                epicName: item.epicName,

                // Parent Epic is the source of truth
                epicId: epicId,

                component: item.component,
                remark: item.remark
            };


            let jiraItemID;

            // EXISTING -> UPDATE

            if (existingItem) {

                jiraItemID = existingItem.ID;

                await tx.run(
                    UPDATE("capacity.planning.JiraItem")
                        .set(values)
                        .where({
                            ID: jiraItemID
                        })
                );
            }

            // NEW -> INSERT

            else {

                jiraItemID = item.ID || cds.utils.uuid();

                await tx.run(
                    INSERT.into(
                        "capacity.planning.JiraItem"
                    ).entries({

                        ID: jiraItemID,

                        ...values
                    })
                );
            }

            // ASSIGNEES

            if (Array.isArray(item.assignees)) {

                await syncAssignees(
                    tx,
                    jiraItemID,
                    item.assignees
                );
            }

            // ORIGINAL ESTIMATES

            if (Array.isArray(item.originalEstimates)) {

                await syncOriginalEstimates(
                    tx,
                    jiraItemID,
                    item.originalEstimates
                );
            }

            // DOR

            if (Array.isArray(item.dor)) {

                await syncDoR(
                    tx,
                    jiraItemID,
                    item.dor
                );
            }

            // DOD

            if (Array.isArray(item.dod)) {

                await syncDoD(
                    tx,
                    jiraItemID,
                    item.dod
                );
            }
        }
    }


    // =============================================================
    // ASSIGNEE
    //
    // Existing -> UPDATE
    // New      -> INSERT
    // Missing  -> UNTOUCHED
    // =============================================================

    async function syncAssignees(
        tx,
        jiraItemID,
        incoming
    ) {

        for (const item of incoming) {

            const values = {
                userId: item.userId,
                name: item.name,
                isAssigned: item.isAssigned,
                jiraItem_ID: jiraItemID
            };


            let existing = null;


            if (item.ID) {

                existing = await tx.run(
                    SELECT.one
                        .from("capacity.planning.Assignee")
                        .where({
                            ID: item.ID
                        })
                );
            }


            // UPDATE
            if (existing) {

                await tx.run(
                    UPDATE("capacity.planning.Assignee")
                        .set(values)
                        .where({
                            ID: existing.ID
                        })
                );
            }

            // INSERT
            else {

                values.ID = item.ID || cds.utils.uuid();

                await tx.run(
                    INSERT.into(
                        "capacity.planning.Assignee"
                    ).entries(values)
                );
            }
        }
    }


    // =============================================================
    // ORIGINAL ESTIMATE
    //
    // Existing -> UPDATE
    // New      -> INSERT
    // Missing  -> UNTOUCHED
    // =============================================================

    async function syncOriginalEstimates(
        tx,
        jiraItemID,
        incoming
    ) {

        for (const item of incoming) {

            const values = {
                userId: item.userId,
                username: item.username,
                originalestimate: item.originalestimate,
                jiraItem_ID: jiraItemID
            };

            // Always look up by userId + jiraItem_ID (stable natural key)
            // Frontend sends a fresh UUID each time so ID is not reliable
            const existing = await tx.run(
                SELECT.one
                    .from("capacity.planning.OriginalEstimate")
                    .where({ userId: item.userId, jiraItem_ID: jiraItemID })
            );

            // UPDATE
            if (existing) {

                await tx.run(
                    UPDATE("capacity.planning.OriginalEstimate")
                        .set(values)
                        .where({ ID: existing.ID })
                );
            }

            // INSERT
            else {

                values.ID = cds.utils.uuid();

                await tx.run(
                    INSERT.into(
                        "capacity.planning.OriginalEstimate"
                    ).entries(values)
                );
            }
        }
    }


    // =============================================================
    // DOR
    //
    // Current model:
    //
    // JiraItemDoR
    //     -> jiraItem
    //     -> dor : Association to dor
    //
    // Existing link -> UPDATE
    // New link      -> INSERT
    // Existing dor  -> UPDATE
    // New dor       -> INSERT
    // =============================================================

    async function syncDoR(
        tx,
        jiraItemID,
        incoming
    ) {

        for (const item of incoming) {

            let dorID = null;

            // 1. UPSERT DOR MASTER

            if (item.dor) {

                let existingDor = null;


                if (item.dor.ID) {

                    existingDor = await tx.run(
                        SELECT.one
                            .from("capacity.planning.dor")
                            .where({
                                ID: item.dor.ID
                            })
                    );
                }


                // Existing dor -> UPDATE
                if (existingDor) {

                    dorID = existingDor.ID;

                    await tx.run(
                        UPDATE("capacity.planning.dor")
                            .set({
                                name: item.dor.name,
                                description: item.dor.description
                            })
                            .where({
                                ID: dorID
                            })
                    );
                }

                // New dor -> INSERT
                else {

                    dorID = item.dor.ID || cds.utils.uuid();

                    await tx.run(
                        INSERT.into(
                            "capacity.planning.dor"
                        ).entries({

                            ID: dorID,
                            name: item.dor.name,
                            description: item.dor.description

                        })
                    );
                }
            }

            // 2. UPSERT JiraItemDoR LINK

            const values = {
                jiraItem_ID: jiraItemID
            };


            if (dorID) {
                values.dor_ID = dorID;
            }


            let existingLink = null;


            if (item.ID) {

                existingLink = await tx.run(
                    SELECT.one
                        .from("capacity.planning.JiraItemDoR")
                        .where({
                            ID: item.ID
                        })
                );
            }


            // Existing link -> UPDATE
            if (existingLink) {

                await tx.run(
                    UPDATE(
                        "capacity.planning.JiraItemDoR"
                    )
                        .set(values)
                        .where({
                            ID: existingLink.ID
                        })
                );
            }

            // New link -> INSERT
            else {

                values.ID = item.ID || cds.utils.uuid();

                await tx.run(
                    INSERT.into(
                        "capacity.planning.JiraItemDoR"
                    ).entries(values)
                );
            }
        }
    }


    // =============================================================
    // DOD
    //
    // IMPORTANT:
    // Your CDS currently has:
    //
    // dod : Association to dor;
    //
    // Therefore this code uses the `dor` entity for DOD too.
    // =============================================================

    async function syncDoD(
        tx,
        jiraItemID,
        incoming
    ) {

        for (const item of incoming) {

            let dodID = null;

            // 1. UPSERT DOD MASTER

            if (item.dod) {

                let existingDod = null;


                if (item.dod.ID) {

                    existingDod = await tx.run(
                        SELECT.one
                            .from("capacity.planning.dor")
                            .where({
                                ID: item.dod.ID
                            })
                    );
                }


                // Existing -> UPDATE
                if (existingDod) {

                    dodID = existingDod.ID;

                    await tx.run(
                        UPDATE("capacity.planning.dor")
                            .set({
                                name: item.dod.name,
                                description: item.dod.description
                            })
                            .where({
                                ID: dodID
                            })
                    );
                }

                // New -> INSERT
                else {

                    dodID = item.dod.ID || cds.utils.uuid();

                    await tx.run(
                        INSERT.into(
                            "capacity.planning.dor"
                        ).entries({

                            ID: dodID,
                            name: item.dod.name,
                            description: item.dod.description

                        })
                    );
                }
            }

            // 2. UPSERT JiraItemDoD LINK

            const values = {
                jiraItem_ID: jiraItemID
            };


            if (dodID) {
                values.dod_ID = dodID;
            }


            let existingLink = null;


            if (item.ID) {

                existingLink = await tx.run(
                    SELECT.one
                        .from("capacity.planning.JiraItemDoD")
                        .where({
                            ID: item.ID
                        })
                );
            }


            // Existing -> UPDATE
            if (existingLink) {

                await tx.run(
                    UPDATE(
                        "capacity.planning.JiraItemDoD"
                    )
                        .set(values)
                        .where({
                            ID: existingLink.ID
                        })
                );
            }

            // New -> INSERT
            else {

                values.ID = item.ID || cds.utils.uuid();

                await tx.run(
                    INSERT.into(
                        "capacity.planning.JiraItemDoD"
                    ).entries(values)
                );
            }
        }
    }

    // =========================================================
    // SYNC WITH JIRA - Fetch current Jira statuses and update local DB
    // =========================================================
    this.on("syncWithJira", async (req) => {
        const { teamName, sprintData } = req.data;
        const { JiraItem, JiraSyncLogs } = cds.entities("capacity.planning");
        const timestamp = new Date().toISOString();

        try {
            const jql =
                `project="${teamName}" ` +
                `AND sprint in openSprints("${teamName}") ` +
                `AND issuetype in (Activity,"Backlog Item",Bug,Idea,"Customer Message","Internal Message",Task)` +
                `&maxResults=-1`;
            const jiraResponse = await getJiraData(
                `rest/api/2/search?jql=${encodeURIComponent(jql)}`
            );
            const issues = jiraResponse.issues || [];

            for (const issue of issues) {
                await UPDATE(JiraItem)
                    .set({ status: issue.fields.status.name })
                    .where({ jirakey: issue.key, scrumTeam: teamName });

                await INSERT.into(JiraSyncLogs).entries({
                    ID: cds.utils.uuid(),
                    jiraItem: issue.key,
                    time: timestamp,
                    statusCode: 200,
                    message: `Synced: ${issue.fields.status.name}`,
                    jiraKey: issue.key,
                    teamName: teamName
                });
            }

            return JSON.stringify({
                message: `Jira sync completed. ${issues.length} items updated.`
            });

        } catch (error) {
            return req.reject(500, `Jira sync failed: ${error.message}`);
        }
    });

    // =========================================================
    // JIRA SYNC ONE - Sync a single Jira item and update local DB
    // =========================================================
    this.on("jiraSyncOne", async (req) => {
        const { teamName, item } = req.data;
        const itemData = JSON.parse(item);
        const { JiraItem, JiraSyncLogs } = cds.entities("capacity.planning");
        const timestamp = new Date().toISOString();

        try {
            const issue = await getJiraData(
                `rest/api/2/issue/${itemData.jirakey}`
            );

            await UPDATE(JiraItem)
                .set({ status: issue.fields.status.name })
                .where({ jirakey: itemData.jirakey });

            await INSERT.into(JiraSyncLogs).entries({
                ID: cds.utils.uuid(),
                jiraItem: itemData.jirakey,
                time: timestamp,
                statusCode: 200,
                message: `Synced: ${issue.fields.status.name}`,
                jiraKey: itemData.jirakey,
                teamName: teamName
            });

            return JSON.stringify({
                message: `Item ${itemData.jirakey} synced`,
                status: issue.fields.status.name
            });

        } catch (error) {
            return req.reject(500, `Jira sync failed: ${error.message}`);
        }
    });

    // =========================================================
    // FETCH JIRA ITEM BY KEY
    // =========================================================
    this.on("fetchJiraItemByKey", async (req) => {
        const { key } = req.data;
        try {
            const issue = await getJiraData(`rest/api/2/issue/${encodeURIComponent(key)}`);
            return { Json: JSON.stringify(issue) };
        } catch (error) {
            return req.reject(500, `Failed to fetch Jira item: ${error.message}`);
        }
    });

    // =========================================================
    // CHECK BULK CLOSURE PROGRESS - Query recent JiraSyncLogs
    // =========================================================
    this.on("checkBulkClosureProgress", async (req) => {
        const { teamName } = req.data;
        const { JiraSyncLogs } = cds.entities("capacity.planning");

        const logs = await SELECT.from(JiraSyncLogs)
            .where({ teamName })
            .orderBy({ time: 'desc' })
            .limit(1);

        return logs.length > 0
            ? (logs[0].message || 'Bulk closure in progress')
            : 'No bulk closure status found';
    });

    // =========================================================
    // CLOSE MASS ITEMS - Transition all sprint items to Done in Jira
    // =========================================================
    this.on("closeMassItems", async (req) => {
        const { sprintName, teamName } = req.data;
        const { JiraItem } = cds.entities("capacity.planning");

        const items = await SELECT.from(JiraItem)
            .where({ scrumTeam: teamName })
            .columns('jirakey');

        let closed = 0;
        for (const item of items) {
            try {
                const tData = await getJiraData(
                    `rest/api/2/issue/${item.jirakey}/transitions`
                );
                const done = (tData.transitions || []).find(
                    t => /done|closed|resolved/i.test(t.name)
                );
                if (done) {
                    await postJiraData(
                        `rest/api/2/issue/${item.jirakey}/transitions`,
                        { transition: { id: done.id } }
                    );
                    closed++;
                }
            } catch (_) { /* skip failed items, continue */ }
        }

        return `Closed ${closed} of ${items.length} items`;
    });

    // =========================================================
    // SEND NOTIFICATION MAIL - Stub; wire email service in production
    // =========================================================
    this.on("sendNotificationMail", async (req) => {
        // Replace with real SMTP/SAP mail service call when available
        console.log("sendNotificationMail called for team:", req.data.teamName);
        return 'Mail scheduled';
    });

    // =========================================================
    // FETCH RELEASE VIEW DATA - Get open epics for a fix version
    // =========================================================
    this.on("fetchReleaseViewData", async (req) => {
        const { teamName, fixVersion } = req.data;

        try {
            const jql =
                `project="${teamName}" ` +
                `AND fixVersion="${fixVersion}" ` +
                `AND issuetype=Epic ` +
                `AND status not in (Done,Closed,Resolved)`;

            const data = await getJiraData(
                `rest/api/2/search?jql=${encodeURIComponent(jql)}`
            );

            return JSON.stringify(data.issues || []);

        } catch (error) {
            return req.reject(500, `Failed to fetch release data: ${error.message}`);
        }
    });

});
