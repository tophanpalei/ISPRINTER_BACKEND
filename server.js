import cds from '@sap/cds';

const MOCK_USER = {
    name: 'C5375739',
    firstName: 'Tophan',
    lastname: 'Palei',
    firstname: 'Tophan',
    lastName: 'Palei',
    email: 'tophan.palei@sap.com',
    displayName: 'Tophan Palei'
};

cds.on('bootstrap', (app) => {
    app.get('/services/userapi/currentUser', (_req, res) => res.json(MOCK_USER));
    app.get('/services/userapi/attributes',  (_req, res) => res.json(MOCK_USER));
});

export default cds.server;
