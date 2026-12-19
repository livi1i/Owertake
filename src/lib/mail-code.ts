// Fragments stay client-side. Clear before the app starts and never persist the digits.
const match=location.pathname==='/register' && /^#copy-([0-9]{4})$/.exec(location.hash);
export const mailCode=match ? match[1] : '';
if(mailCode) history.replaceState(null,'',location.pathname);
