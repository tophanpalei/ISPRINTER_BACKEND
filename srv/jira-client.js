const JIRA_BASE_URL = 'https://jira.tools.sap/';

const JIRA_COOKIE =
    'dtCookie=v_4_srv_15_sn_769387DA530EFEA9C46349A06AD2289D_perc_100000_ol_0_mul_1_app-3Aea7c4b59f27d43eb_1; GCILB="8853c4bbd4b75dd4"; rxVisitor=17974014729129LGMT35JV5N0DFEIFOD69DCHCRC64550; dtSa=-; seraph.rememberme.cookie=13022303%3A31aa0da69e348500f7349a89abdd277750dc70e9; rxvt=1797403293132|1797401472914; dtPC=15$401491124_673h-vUAJCVKAMLQFJFMWNPMKMFBCIUUKLVVTU-0e0; atlassian.xsrf.token=BL21-PM8G-VRX3-HE7F_07b897b8f77d1ad296700f6dd12dd6ef8760f342_lin; JSESSIONID=F65804FDC8909E1D27DE5426C69201E9';

export async function getJiraData(url) {

    const response = await fetch(
        `${JIRA_BASE_URL}${url}`,
        {
            method: 'GET',
            headers: {
                'Accept': 'application/json',
                'Cookie': JIRA_COOKIE
            }
        }
    );

    const responseText = await response.text();

    if (!response.ok) {
        throw new Error(
            `Jira request failed: ${response.status} - ${responseText}`
        );
    }

    return JSON.parse(responseText);
}

export async function postJiraData(url, body) {

    const response = await fetch(
        `${JIRA_BASE_URL}${url}`,
        {
            method: 'POST',
            headers: {
                'Accept': 'application/json',
                'Content-Type': 'application/json',
                'Cookie': JIRA_COOKIE
            },
            body: JSON.stringify(body)
        }
    );

    const responseText = await response.text();

    if (!response.ok) {
        throw new Error(
            `Jira POST failed: ${response.status} - ${responseText}`
        );
    }

    return responseText ? JSON.parse(responseText) : {};
}