const JIRA_BASE_URL = 'https://jira.tools.sap/';

const JIRA_COOKIE =
    'seraph.rememberme.cookie=12301369%3Acc8ea0bd4456b8daabccdab4eca4d62231278bc8; JSESSIONID=AEEC06A986DBDB6B3B54CABEBE598905; atlassian.xsrf.token=BL21-PM8G-VRX3-HE7F_85abf34c2a39df4f7580602a74ebc9fca3447d7e_lin; GCILB="0bd338f467936019"; dtCookie=v_4_srv_14_sn_A428069EA8584282A87577ABC0266D7F_perc_100000_ol_0_mul_1_app-3Aea7c4b59f27d43eb_1; rxVisitor=1789892320908QPRLT9H28PV1SQPO9PRSF0MQJ5I1UADA; dtSa=-; rxvt=1789894122349|1789892320909; dtPC=14$92320905_451h-vNVITUFNRAOAPMMCPPRGBQRRRTAHAQESM-0e0';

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